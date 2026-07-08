'use strict';

function getApi() {
  return window.screenPilot || window.assistant;
}

const api = new Proxy({}, {
  get(_t, prop) {
    const a = getApi();
    if (!a) return undefined;
    const v = a[prop];
    return typeof v === 'function' ? v.bind(a) : v;
  },
});

const state = {
  permissionGranted: false,
  monitoring: false,
  grantInProgress: false,
  pendingMonitor: false,
  activeChatId: null,
  ctxChatId: null,
  sending: false,
  settingsSection: 'general',
  currentView: 'chat',
  config: null,
};

const $ = (id) => document.getElementById(id);

function toast(msg, err = false) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  t.classList.toggle('error', err);
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 4200);
}

const VIEW_IDS = {
  chat: 'viewChat',
  screen: 'viewScreen',
  settings: 'viewSettings',
  profile: 'viewProfile',
  library: 'viewLibrary',
  projects: 'viewProjects',
  apps: 'viewApps',
  codex: 'viewCodex',
  upgrade: 'viewUpgrade',
  auth: 'viewAuth',
};

function updateNavActive(name) {
  document.querySelectorAll('.nav-item[data-view]').forEach((el) => {
    el.classList.toggle('active', el.dataset.view === name);
  });
  $('btnSettings')?.classList.toggle('active', name === 'settings');
  $('btnScreenPanel')?.classList.toggle('active', name === 'screen');
  $('btnUpgrade')?.classList.toggle('active', name === 'upgrade');
}

function showView(name) {
  const viewId = VIEW_IDS[name];
  if (!viewId) {
    console.warn('Unknown view:', name);
    return false;
  }
  const target = document.getElementById(viewId);
  if (!target) {
    console.warn('View element missing:', viewId);
    return false;
  }
  document.querySelectorAll('.main > .view').forEach((v) => {
    v.classList.remove('view-active');
    v.setAttribute('aria-hidden', 'true');
  });
  target.classList.add('view-active');
  target.setAttribute('aria-hidden', 'false');
  state.currentView = name;
  updateNavActive(name);
  return true;
}

async function applySettingsAppearance(cfg) {
  state.config = cfg || state.config || await api.getConfig();
  ThemeManager.applyFromConfig(state.config);
}

async function persistSettings(partial) {
  const clean = Object.fromEntries(Object.entries(partial).filter(([, v]) => v !== undefined));
  await api.setSettings(clean);
  state.config = await api.getConfig();
  ThemeManager.applyFromConfig(state.config);
  if (partial.voiceEnabled != null || partial.voiceActivationEnabled != null || partial.voiceInputEnabled != null) {
    initVoice(state.config);
  }
}

function setLoading(active) {
  let bar = document.querySelector('.loading-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'loading-bar';
    document.querySelector('.main')?.prepend(bar);
  }
  bar.classList.toggle('active', active);
}

/* ── Messages ── */
async function renderMessages() {
  const box = $('messages');
  box.innerHTML = '';
  const res = await api.chatsMessages(state.activeChatId);
  if (!res.ok) return;
  for (const m of res.messages) {
    if (m.role === 'system') continue;
    appendMsg(m.role, m.content);
  }
  box.scrollTop = box.scrollHeight;
}

function appendMsg(role, content) {
  const row = document.createElement('div');
  row.className = `msg-row ${role}`;
  const av = document.createElement('div');
  av.className = `msg-avatar ${role}`;
  av.textContent = role === 'user' ? 'You' : 'SP';
  const body = document.createElement('div');
  body.className = 'msg-body';
  body.innerHTML = role === 'assistant' ? renderMarkdown(content) : escapeHtml(content).replace(/\n/g, '<br>');
  row.appendChild(av);
  row.appendChild(body);
  $('messages').appendChild(row);
  $('messages').scrollTop = $('messages').scrollHeight;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function sendMessage(includeScreenshot = false) {
  const input = $('messageInput');
  const text = input.value.trim();
  if (!text || state.sending) return;
  state.sending = true;
  $('btnSend').disabled = true;
  setLoading(true);
  appendMsg('user', text);
  input.value = '';
  const thinking = document.createElement('div');
  thinking.className = 'msg-row assistant';
  thinking.innerHTML = '<div class="msg-avatar assistant">SP</div><div class="msg-body">Thinking…</div>';
  $('messages').appendChild(thinking);
  const result = includeScreenshot ? await api.sendWithScreen(text) : await api.sendMessage(text);
  thinking.remove();
  state.sending = false;
  setLoading(false);
  $('btnSend').disabled = false;
  if (!result.ok) {
    toast(result.error, true);
    appendMsg('assistant', `Sorry, something went wrong: ${result.error}`);
    return;
  }
  appendMsg('assistant', result.reply);
  await refreshChatList();
}

/* ── Chat list ── */
function renderChatItems(chats, container, activeId) {
  container.innerHTML = '';
  for (const c of chats) {
    const item = document.createElement('div');
    item.className = `chat-item${c.id === activeId ? ' active' : ''}${c.pinned ? ' pinned' : ''}`;
    item.innerHTML = `<span class="chat-item-title">${escapeHtml(c.title)}</span><button type="button" class="chat-item-menu" data-id="${c.id}">⋯</button>`;
    item.addEventListener('click', (e) => {
      if (e.target.classList.contains('chat-item-menu')) return;
      selectChat(c.id);
    });
    item.querySelector('.chat-item-menu').addEventListener('click', (e) => {
      e.stopPropagation();
      openCtxMenu(e, c.id);
    });
    container.appendChild(item);
  }
}

async function refreshChatList(query = '') {
  const res = await api.chatsList({ query, includeArchived: false });
  if (!res.ok) return;
  state.activeChatId = res.activeChatId;
  const pinned = res.chats.filter((c) => c.pinned);
  const regular = res.chats.filter((c) => !c.pinned);
  renderChatItems(pinned, $('pinnedChats'), res.activeChatId);
  renderChatItems(regular, $('chatHistory'), res.activeChatId);
  const active = res.chats.find((c) => c.id === res.activeChatId);
  if (active) $('chatTitle').textContent = active.title;
}

async function selectChat(id) {
  await api.chatsSelect(id);
  state.activeChatId = id;
  showView('chat');
  await renderMessages();
  await refreshChatList($('searchChats').value);
}

async function newChat() {
  const res = await api.chatsCreate('New Chat');
  if (!res.ok) {
    toast(res.error || 'Could not create chat', true);
    return;
  }
  state.activeChatId = res.chat.id;
  $('chatTitle').textContent = 'New Chat';
  $('messageInput').value = '';
  showView('chat');
  await renderMessages();
  await refreshChatList();
  $('messageInput').focus();
  toast('New chat created');
}

/* ── Context menu ── */
function openCtxMenu(e, chatId) {
  state.ctxChatId = chatId;
  const menu = $('ctxMenu');
  menu.hidden = false;
  menu.style.left = `${Math.min(e.clientX, window.innerWidth - 220)}px`;
  menu.style.top = `${e.clientY}px`;
}

function closeCtxMenu() {
  $('ctxMenu').hidden = true;
}

async function handleCtxAction(action) {
  const id = state.ctxChatId;
  closeCtxMenu();
  if (!id) return;
  switch (action) {
    case 'pin': await api.chatsPin(id, true); break;
    case 'rename': {
      const title = prompt('Rename chat:');
      if (title) await api.chatsRename(id, title);
      break;
    }
    case 'archive': await api.chatsArchive(id, true); break;
    case 'export': {
      const res = await api.chatsExport(id);
      if (res.ok) {
        const blob = new Blob([res.data], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'screenpilot-chat.json';
        a.click();
      }
      break;
    }
    case 'delete':
      if (confirm('Delete this chat?')) await api.chatsDelete(id);
      await renderMessages();
      break;
    case 'group': {
      const res = await api.chatsCreate('Group Chat');
      if (res.ok) { await selectChat(res.chat.id); toast('Group chat created'); }
      break;
    }
    case 'files': {
      const msgs = await api.chatsMessages(id);
      const files = (msgs.messages || []).filter((m) => m.content?.includes('[Screen]') || m.content?.includes('Attached'));
      toast(files.length ? `${files.length} screen/file message(s) in this chat` : 'No files in this chat yet');
      break;
    }
    case 'share': {
      const res = await api.chatsExport(id);
      if (res.ok) {
        const blob = new Blob([res.data], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'screenpilot-chat-share.json';
        a.click();
        toast('Chat exported for sharing');
      }
      break;
    }
    case 'report':
      toast('Report submitted. Thank you for your feedback.');
      break;
    default: break;
  }
  await refreshChatList();
}

/* ── Screen permission (fixed modal) ── */
function showPermissionModal() {
  api.prepareModal().catch(() => {});
  $('modalError').hidden = true;
  $('permissionModal').classList.add('is-open');
  document.body.classList.add('modal-open');
  requestAnimationFrame(() => $('modalAllow').focus());
}

function hidePermissionModal() {
  $('permissionModal').classList.remove('is-open');
  document.body.classList.remove('modal-open');
  api.restoreOverlays().catch(() => {});
}

async function openWindowsScreenPicker() {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { cursor: 'always' },
    audio: false,
  });
  stream.getTracks().forEach((t) => t.stop());
}

async function grantPermission(e) {
  e?.preventDefault?.();
  e?.stopPropagation?.();
  if (state.grantInProgress) return;
  state.grantInProgress = true;
  $('modalAllow').disabled = true;
  $('modalDeny').disabled = true;
  $('modalAllow').textContent = 'Opening picker…';
  try {
    await openWindowsScreenPicker();
    hidePermissionModal();
    const result = await api.grantScreenPermission();
    if (!result.ok) throw new Error(result.error);
    setPermissionUI(true);
    toast('Screen access granted.');
    if (state.pendingMonitor) {
      state.pendingMonitor = false;
      await startMonitor(true);
    }
  } catch (err) {
    const n = err?.name || '';
    if (n === 'NotAllowedError') {
      $('modalError').textContent = 'Permission denied. Allow access in the Windows dialog.';
      $('modalError').hidden = false;
      toast('Screen permission denied.', true);
    } else if (n === 'AbortError') {
      toast('Screen selection cancelled.');
    } else {
      toast(err.message || 'Could not access screen.', true);
    }
  } finally {
    state.grantInProgress = false;
    $('modalAllow').disabled = false;
    $('modalDeny').disabled = false;
    $('modalAllow').textContent = 'Allow Screen Access';
  }
}

function setPermissionUI(granted) {
  state.permissionGranted = granted;
  $('permissionStatus').textContent = granted ? 'Permission granted' : 'Permission not granted';
  $('permissionStatus').className = `badge ${granted ? 'ok' : 'warn'}`;
  $('btnRevokePermission').hidden = !granted;
  ['btnCapture', 'btnAnalyze', 'btnMonitor'].forEach((id) => { $(id).disabled = !granted; });
}

async function startMonitor(skipConfirm = false) {
  if (!state.permissionGranted) {
    state.pendingMonitor = true;
    showPermissionModal();
    return;
  }
  if (!skipConfirm && !confirm('Start live screen monitoring?')) return;
  const res = await api.startAnalysis();
  if (!res.ok) return toast(res.error, true);
  state.monitoring = true;
  $('btnMonitor').textContent = 'Stop Live Monitoring';
  $('monitorStatus').textContent = 'Monitoring: on';
  toast('Live monitoring started.');
}

/* ── Section pages ── */
async function renderLibraryPage() {
  const res = await api.chatsList({ includeArchived: true });
  const el = $('libraryContent');
  if (!el) return;
  const archived = (res.chats || []).filter((c) => c.archived);
  const pinned = (res.chats || []).filter((c) => c.pinned);
  el.innerHTML = `
    <p class="section-desc">Saved and archived conversations.</p>
    <h3>Pinned (${pinned.length})</h3>
    <div class="page-list" id="libPinned"></div>
    <h3>Archived (${archived.length})</h3>
    <div class="page-list" id="libArchived"></div>
    <button type="button" class="btn secondary" id="libExportAll">Export active chat</button>
  `;
  const renderList = (containerId, items) => {
    const box = el.querySelector(containerId);
    if (!items.length) { box.innerHTML = '<p class="hint">None</p>'; return; }
    items.forEach((c) => {
      const row = document.createElement('div');
      row.className = 'page-list-item';
      row.innerHTML = `<strong>${escapeHtml(c.title)}</strong><span>${new Date(c.updatedAt).toLocaleDateString()}</span>`;
      row.onclick = () => selectChat(c.id);
      box.appendChild(row);
    });
  };
  renderList('#libPinned', pinned);
  renderList('#libArchived', archived);
  el.querySelector('#libExportAll').onclick = async () => {
    const ex = await api.chatsExport(state.activeChatId);
    if (ex.ok) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([ex.data], { type: 'application/json' }));
      a.download = 'screenpilot-library-export.json';
      a.click();
    }
  };
}

async function renderProjectsPage() {
  const res = await api.chatsList({});
  const el = $('projectsContent');
  if (!el) return;
  const folders = res.folders || [];
  el.innerHTML = `
    <p class="section-desc">Organize chats into project folders.</p>
    <button type="button" class="btn primary" id="btnNewFolder">+ New Project</button>
    <div class="page-list" id="projectList"></div>
  `;
  const list = el.querySelector('#projectList');
  if (!folders.length) {
    list.innerHTML = '<p class="hint">No projects yet. Create one to organize your chats.</p>';
  } else {
    folders.forEach((f) => {
      const chatsInFolder = (res.chats || []).filter((c) => c.folderId === f.id);
      const row = document.createElement('div');
      row.className = 'page-list-item';
      row.innerHTML = `<strong>${escapeHtml(f.name)}</strong><span>${chatsInFolder.length} chat(s)</span>`;
      row.onclick = () => toast(`Project "${f.name}" — ${chatsInFolder.length} chats`);
      list.appendChild(row);
    });
  }
  el.querySelector('#btnNewFolder').onclick = async () => {
    const name = prompt('Project name:');
    if (!name) return;
    await api.chatsFolderCreate(name);
    await renderProjectsPage();
    toast(`Project "${name}" created`);
  };
}

function renderAppsPage() {
  const el = $('appsContent');
  if (!el) return;
  const apps = [
    { name: 'Screen Sharing', desc: 'Live screen capture and AI analysis', action: () => showView('screen') },
    { name: 'Voice Assistant', desc: 'Premium neural voice input and output', action: () => { voice?.startPushToTalk?.(); showView('chat'); } },
    { name: 'Floating Bubble', desc: 'Always-on assistant bubble', action: () => api.bubbleSetVisible(true) },
    { name: 'Floating Panel', desc: 'Compact chat overlay', action: () => api.togglePanel(true) },
  ];
  el.innerHTML = '<p class="section-desc">ScreenPilot apps and integrations.</p><div class="page-list" id="appsList"></div>';
  const list = el.querySelector('#appsList');
  apps.forEach((appItem) => {
    const row = document.createElement('div');
    row.className = 'page-list-item';
    row.innerHTML = `<div><strong>${appItem.name}</strong><br><span>${appItem.desc}</span></div>`;
    row.onclick = () => appItem.action();
    list.appendChild(row);
  });
}

function renderCodexPage() {
  const el = $('codexContent');
  if (!el) return;
  el.innerHTML = `
    <p class="section-desc">Code-focused workspace with syntax highlighting.</p>
    <button type="button" class="btn primary" id="codexNew">Start Codex Chat</button>
    <button type="button" class="btn secondary" id="codexScreen">Analyze Screen for Code</button>
  `;
  el.querySelector('#codexNew').onclick = async () => {
    const res = await api.chatsCreate('Codex Session');
    if (res.ok) {
      await selectChat(res.chat.id);
      $('messageInput').value = 'Help me understand and improve this code:';
      $('messageInput').focus();
    }
  };
  el.querySelector('#codexScreen').onclick = () => showView('screen');
}

async function openPage(name) {
  if (!showView(name)) {
    toast(`Could not open ${name}`, true);
    return;
  }
  try {
    if (name === 'library') await renderLibraryPage();
    else if (name === 'projects') await renderProjectsPage();
    else if (name === 'apps') renderAppsPage();
    else if (name === 'codex') renderCodexPage();
    else if (name === 'upgrade') await renderPricing();
    else if (name === 'settings') await renderSettingsPage();
    else if (name === 'profile') await renderProfilePage();
    else if (name === 'auth') renderAuth('signin');
  } catch (err) {
    console.error('openPage error:', name, err);
    toast(err.message || `Failed to load ${name}`, true);
  }
}
let settingsSaveTimer = null;

async function openSettings(section = 'general') {
  state.settingsSection = section;
  showView('settings');
  try {
    await renderSettingsPage();
  } catch (err) {
    toast(err.message || 'Failed to load settings', true);
  }
}

async function renderSettingsPage() {
  if (typeof SettingsUI === 'undefined') {
    $('settingsContent').innerHTML = '<p class="hint">Settings module failed to load. Restart the app.</p>';
    return;
  }
  const cfg = state.config || await api.getConfig();
  const nav = $('settingsNav');
  const content = $('settingsContent');
  nav.innerHTML = '';
  SettingsUI.NAV.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `settings-nav-btn${item.id === state.settingsSection ? ' active' : ''}`;
    btn.innerHTML = `<span>${item.icon}</span> ${item.label}`;
    btn.onclick = () => { state.settingsSection = item.id; renderSettingsPage(); };
    nav.appendChild(btn);
  });

  content.innerHTML = '<div class="settings-section"><p>Loading…</p></div>';
  const section = await SettingsUI.render(state.settingsSection, cfg, api, {
    onChange: (partial) => {
      clearTimeout(settingsSaveTimer);
      settingsSaveTimer = setTimeout(() => persistSettings(partial), 180);
    },
    onUpgrade: () => { renderPricing(); showView('upgrade'); },
    onScreen: () => showView('screen'),
    onImport: async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const res = await api.chatsImport(text);
      if (res.ok) { toast('Chat imported.'); await refreshChatList(); await renderMessages(); }
      else toast(res.error, true);
    },
    onExport: async () => {
      const res = await api.chatsExport(state.activeChatId);
      if (res.ok) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([res.data], { type: 'application/json' }));
        a.download = 'screenpilot-chat.json';
        a.click();
      }
    },
    onResetAppearance: async () => {
      await persistSettings({
        themeMode: 'dark', accentColor: 'green', backgroundBlur: 12, roundedCorners: 12,
        windowTransparency: 100, fontSize: 'medium', uiScale: 100, chatWidth: 768, sidebarWidth: 260,
      });
      await renderSettingsPage();
      toast('Appearance reset.');
    },
  });
  content.innerHTML = '';
  content.appendChild(section);
}

/* ── Profile page ── */
async function renderProfilePage() {
  const res = await api.authSession();
  const page = $('profilePage');
  if (!res.loggedIn || !res.session) {
    page.innerHTML = `<p class="hint">Sign in to view your profile.</p><button type="button" class="btn primary" id="btnGoSignIn">Sign In</button>`;
    $('btnGoSignIn').onclick = () => { renderAuth('signin'); showView('auth'); };
    return;
  }
  const s = res.session;
  const cfg = state.config || await api.getConfig();
  const act = await api.authActivity();
  const avatarHtml = s.avatar
    ? `<img src="${escapeHtml(s.avatar)}" alt="" class="profile-photo" />`
    : `<div class="avatar xl">${(s.name || 'SP').slice(0, 2).toUpperCase()}</div>`;
  page.innerHTML = `
    <div class="profile-header">${avatarHtml}
      <div>
        <h2 style="margin:0 0 4px">${escapeHtml(s.name || 'User')}</h2>
        <p class="hint" style="margin:0">${escapeHtml(s.email || '')}</p>
        <span class="badge ok" style="margin-top:8px;display:inline-block">${(s.plan || 'free').toUpperCase()} · ${s.provider || 'email'}</span>
      </div>
    </div>
    <div class="profile-grid">
      <div class="profile-stat"><strong>Language</strong>${cfg.languageMode || 'auto'}</div>
      <div class="profile-stat"><strong>Theme</strong>${cfg.themeMode || 'dark'}</div>
      <div class="profile-stat"><strong>Subscription</strong>${(s.plan || 'free').charAt(0).toUpperCase()}${(s.plan || 'free').slice(1)}</div>
      <div class="profile-stat"><strong>Devices</strong>1 active</div>
      <div class="profile-stat"><strong>Usage</strong>Unlimited chats</div>
      <div class="profile-stat"><strong>Voice</strong>${cfg.voiceEnabled ? 'On' : 'Off'}</div>
    </div>
    <h3>Recent Activity</h3>
    <div class="page-list" id="profileActivity"></div>
    <div style="margin-top:24px;display:flex;gap:8px;flex-wrap:wrap">
      <button type="button" class="btn secondary" id="btnEditProfile">Preferences</button>
      <button type="button" class="btn secondary" id="btnProfileUpgrade">Upgrade</button>
      <button type="button" class="btn ghost" id="btnProfileLogout">Log Out</button>
    </div>
  `;
  const actList = page.querySelector('#profileActivity');
  (act.activity || []).forEach((a) => {
    const row = document.createElement('div');
    row.className = 'page-list-item';
    row.innerHTML = `<strong>${escapeHtml(a.action)}</strong><span>${new Date(a.time).toLocaleString()}</span>`;
    actList.appendChild(row);
  });
  $('btnEditProfile').onclick = () => openSettings('general');
  $('btnProfileUpgrade').onclick = () => openPage('upgrade');
  $('btnProfileLogout').onclick = async () => {
    await api.authLogout();
    toast('Logged out.');
    await loadProfile();
    renderAuth('signin');
    showView('auth');
  };
}

/* ── Pricing ── */
async function renderPricing() {
  const res = await api.subscriptionPlans();
  if (!res.ok) return;
  const grid = $('pricingGrid');
  grid.innerHTML = '';
  res.plans.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = `plan-card${i === 1 ? ' featured' : ''}`;
    card.innerHTML = `<h3>${p.name}</h3><div class="price">${p.price}</div><ul>${p.features.map((f) => `<li>${f}</li>`).join('')}</ul><button type="button" class="btn primary plan-select" data-plan="${p.id}">Select</button>`;
    card.querySelector('.plan-select').addEventListener('click', async () => {
      await api.subscriptionSetPlan(p.id);
      toast(`Plan set to ${p.name} (payment not connected yet).`);
      await loadProfile();
    });
    grid.appendChild(card);
  });
}

/* ── Auth ── */
async function renderAuth(mode = 'signin') {
  $('authTitle').textContent = mode === 'signup' ? 'Sign Up' : 'Sign In';
  $('authCard').innerHTML = `
    <input type="text" id="authName" placeholder="Name" ${mode === 'signin' ? 'hidden' : ''}>
    <input type="email" id="authEmail" placeholder="Email">
    <input type="password" id="authPass" placeholder="Password">
    <button type="button" class="btn primary" id="authSubmit">${mode === 'signup' ? 'Sign Up' : 'Sign In'}</button>
    <p class="hint" style="text-align:center"><a href="#" id="authForgot">Forgot password?</a></p>
    <div class="oauth-btns">
      <button type="button" data-oauth="google">Continue with Google</button>
      <button type="button" data-oauth="github">Continue with GitHub</button>
      <button type="button" data-oauth="microsoft">Continue with Microsoft</button>
    </div>
    <p class="hint"><a href="#" id="authToggle">${mode === 'signup' ? 'Already have an account?' : 'Create account'}</a></p>
  `;
  $('authSubmit').onclick = async () => {
    const payload = { email: $('authEmail').value.trim(), password: $('authPass').value, name: $('authName')?.value };
    if (!payload.email || !payload.password) return toast('Email and password required', true);
    const fn = mode === 'signup' ? api.authSignUp : api.authSignIn;
    const res = await fn(payload);
    if (res.ok) { toast('Welcome!'); showView('chat'); await loadProfile(); await renderProfilePage(); }
    else toast(res.error, true);
  };
  $('authForgot').onclick = async (e) => {
    e.preventDefault();
    const email = $('authEmail').value.trim() || prompt('Enter your email:');
    if (!email) return;
    const res = await api.authForgotPassword(email);
    toast(res.ok ? res.message : res.error, !res.ok);
  };
  $('authCard').querySelectorAll('[data-oauth]').forEach((b) => {
    b.onclick = async () => {
      b.disabled = true;
      b.textContent = 'Opening login window…';
      const res = await api.authOAuth(b.dataset.oauth);
      b.disabled = false;
      b.textContent = `Continue with ${b.dataset.oauth.charAt(0).toUpperCase()}${b.dataset.oauth.slice(1)}`;
      if (res.ok) {
        toast(`Signed in with ${b.dataset.oauth}`);
        showView('chat');
        await loadProfile();
        await renderProfilePage();
      } else toast(res.error, true);
    };
  });
  $('authToggle').onclick = (e) => { e.preventDefault(); renderAuth(mode === 'signup' ? 'signin' : 'signup'); };
}

async function loadProfile() {
  const res = await api.authSession();
  const s = res.session;
  const name = s?.name || 'Guest';
  const plan = (s?.plan || 'free');
  const initials = (s?.name || 'SP').slice(0, 2).toUpperCase();
  $('profileName').textContent = name;
  $('profilePlan').textContent = plan.charAt(0).toUpperCase() + plan.slice(1);
  if (s?.avatar) {
    $('profileAvatar').innerHTML = `<img src="${escapeHtml(s.avatar)}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover" />`;
  } else {
    $('profileAvatar').textContent = initials;
  }
  const topAv = $('topProfileAvatar');
  if (topAv) {
    if (s?.avatar) {
      topAv.innerHTML = `<img src="${escapeHtml(s.avatar)}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover" />`;
    } else {
      topAv.textContent = initials;
    }
  }
}

async function showProfileOrAuth() {
  const res = await getApi().authSession();
  if (res.loggedIn && res.session) {
    showView('profile');
    await renderProfilePage();
  } else {
    showView('auth');
    renderAuth('signin');
  }
}

/* ── Voice ── */
let voice = null;
function initVoice(cfg) {
  if (voice) voice.destroy();
  voice = new PremiumVoiceEngine({
    api,
    language: cfg.languageMode || 'en-US',
    inputEnabled: cfg.voiceInputEnabled,
    outputEnabled: cfg.voiceEnabled,
    activationEnabled: cfg.voiceActivationEnabled,
    volume: cfg.voiceVolume ?? 1,
    onTranscript: (text, isFinal) => {
      if (isFinal && text) { $('messageInput').value = text; sendMessage(); }
    },
    onError: (msg) => toast(msg, true),
  });
  voice.bindEvents();
  if (cfg.voiceActivationEnabled) voice.startContinuousListening();
}

function closePopovers() {
  $('quickSettingsPopover').hidden = true;
}

function toggleQuickSettings(e) {
  e.stopPropagation();
  const pop = $('quickSettingsPopover');
  const open = pop.hidden;
  closePopovers();
  if (open) {
    pop.hidden = false;
    const btn = $('btnQuickSettings');
    const rect = btn.getBoundingClientRect();
    pop.style.top = `${rect.bottom + 8}px`;
    pop.style.right = `${window.innerWidth - rect.right}px`;
  }
}

function bindAllHandlers() {
  const click = (id, fn) => {
    const el = $(id);
    if (el && !el.dataset.clickBound) {
      el.dataset.clickBound = '1';
      el.addEventListener('click', (e) => {
        e.preventDefault();
        fn(e);
      });
    }
  };

  // Sidebar delegation — single handler for all sidebar navigation
  const sidebar = $('sidebar');
  if (sidebar && !sidebar.dataset.navBound) {
    sidebar.dataset.navBound = '1';
    sidebar.addEventListener('click', (e) => {
      const nav = e.target.closest('.nav-item[data-view]');
      if (nav) {
        e.preventDefault();
        openPage(nav.dataset.view).catch((err) => toast(err.message, true));
        return;
      }
      if (e.target.closest('#btnNewChat')) {
        e.preventDefault();
        newChat().catch((err) => toast(err.message, true));
        return;
      }
      if (e.target.closest('#btnSettings')) {
        e.preventDefault();
        openPage('settings').catch((err) => toast(err.message, true));
        return;
      }
      if (e.target.closest('#btnUpgrade')) {
        e.preventDefault();
        openPage('upgrade').catch((err) => toast(err.message, true));
        return;
      }
      if (e.target.closest('#btnScreenPanel')) {
        e.preventDefault();
        openPage('screen').catch((err) => toast(err.message, true));
        return;
      }
      if (e.target.closest('#btnProfile')) {
        e.preventDefault();
        showProfileOrAuth().catch((err) => toast(err.message, true));
      }
    });
  }
  click('btnSend', () => sendMessage());
  click('btnTopProfile', () => showProfileOrAuth().catch((e) => toast(e.message, true)));
  click('btnTopScreen', () => openPage('screen').catch((e) => toast(e.message, true)));
  click('btnTopAttach', () => $('fileInput')?.click());
  click('btnTopMic', () => { voice?.startPushToTalk?.(); $('btnTopMic')?.classList.add('active'); setTimeout(() => $('btnTopMic')?.classList.remove('active'), 800); });
  click('btnTheme', (e) => { e.stopPropagation(); ThemeManager.toggle(getApi(), state).catch((err) => toast(err.message, true)); });
  click('btnQuickSettings', toggleQuickSettings);
  click('btnGrantPermission', showPermissionModal);
  click('modalAllow', grantPermission);
  click('modalDeny', (e) => { e.preventDefault(); hidePermissionModal(); state.pendingMonitor = false; });
  click('modalBackdrop', () => { hidePermissionModal(); state.pendingMonitor = false; });
  click('btnRevokePermission', async () => { await api.revokeScreenPermission(); setPermissionUI(false); toast('Permission revoked.'); });
  click('btnCapture', async () => { const r = await api.captureScreen(); if (r.ok) { $('screenPreview').src = r.dataUrl; $('screenPreview').hidden = false; $('previewPlaceholder').hidden = true; } });
  click('btnAnalyze', async () => { const r = await api.analyzeScreenNow(); if (r.ok) { appendMsg('assistant', r.reply); showView('chat'); } });
  click('btnMonitor', async () => {
    if (state.monitoring) {
      await api.stopAnalysis();
      state.monitoring = false;
      $('btnMonitor').textContent = 'Start Live Monitoring';
      $('monitorStatus').textContent = 'Monitoring: off';
    } else await startMonitor();
  });
  click('qsOpenSettings', () => { closePopovers(); openPage('settings'); });

  $('modalCard')?.addEventListener('click', (e) => e.stopPropagation());

  $('messageInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });
  $('messageInput')?.addEventListener('input', function onGrow() {
    this.style.height = 'auto';
    this.style.height = `${Math.min(this.scrollHeight, 200)}px`;
  });

  $('searchChats')?.addEventListener('input', (e) => refreshChatList(e.target.value));
  $('searchChats')?.addEventListener('focus', () => showView('chat'));

  $('fileInput')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (f) toast(`Attached: ${f.name}`);
  });

  document.querySelectorAll('.nav-item').forEach((b) => {
    b.style.cursor = 'pointer';
  });

  $('quickSettingsPopover')?.querySelectorAll('[data-theme-opt]').forEach((b) => {
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      await ThemeManager.setMode(b.dataset.themeOpt, api, state);
      closePopovers();
    });
  });

  $('qsToggleVoice')?.addEventListener('click', async () => {
    const next = !state.config?.voiceEnabled;
    await persistSettings({ voiceEnabled: next });
    toast(next ? 'Voice output on' : 'Voice output off');
    closePopovers();
  });

  $('ctxMenu')?.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', (e) => { e.stopPropagation(); handleCtxAction(b.dataset.action); });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#quickSettingsPopover') && !e.target.closest('#btnQuickSettings')) closePopovers();
    if (!e.target.closest('#ctxMenu') && !e.target.closest('.chat-item-menu')) closeCtxMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('permissionModal')?.classList.contains('is-open')) hidePermissionModal();
      closePopovers();
      closeCtxMenu();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); $('searchChats')?.focus(); }
  });

  const drop = $('dropZone');
  document.addEventListener('dragover', (e) => { e.preventDefault(); drop?.classList.add('active'); });
  document.addEventListener('dragleave', () => drop?.classList.remove('active'));
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    drop?.classList.remove('active');
    if (e.dataTransfer?.files?.length) toast(`${e.dataTransfer.files.length} file(s) ready to send`);
  });

  api.onChatsChanged?.(() => refreshChatList());
  api.onSettingsChanged?.(async (settings) => {
    state.config = { ...state.config, ...settings };
    try { state.config = await api.getConfig(); ThemeManager.applyFromConfig(state.config); } catch { /* ignore */ }
  });
  api.onAppearanceChanged?.((appearance) => {
    if (appearance?.theme) document.documentElement.setAttribute('data-theme', appearance.theme);
    window.applyAppearance?.(appearance);
    ThemeManager.updateToggleButton(state.config?.themeMode, appearance?.theme);
  });
  api.onAuthChanged?.(() => loadProfile());
  api.onNavigate?.(async ({ view, action, section }) => {
    if (view === 'settings') await openSettings(section || 'general');
    else if (view === 'chat') { showView('chat'); if (action === 'new-chat') { await refreshChatList(); await renderMessages(); } }
    else if (view === 'profile') await showProfileOrAuth();
    else if (view) await openPage(view);
  });
  api.onAnalysisResult?.((d) => { appendMsg('assistant', d.reply); if (d.screenshot) { $('screenPreview').src = d.screenshot; $('screenPreview').hidden = false; } });
  api.onScreenPermission?.(({ granted }) => setPermissionUI(granted));
  api.onRequestConfirm?.(showPermissionModal);
  api.onVoiceAudio?.((d) => voice?.playAudio?.(d));
  api.onError?.((e) => toast(e.message, true));
}

async function bootstrap() {
  if (!window.screenPilot) throw new Error('ScreenPilot API failed to load. Restart the application.');
  state.config = await api.getConfig();
  ThemeManager.applyFromConfig(state.config);
  initVoice(state.config);
  setPermissionUI(state.config.screenPermission);
  await refreshChatList();
  await renderMessages();
  await loadProfile();
  renderAuth('signin');
}

bindAllHandlers();
bootstrap().catch((e) => {
  console.error(e);
  toast(e.message || 'Startup error', true);
});
