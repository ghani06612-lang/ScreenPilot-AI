'use strict';

const ACCENTS = ['green', 'blue', 'purple', 'orange', 'red', 'pink', 'cyan'];
const SWATCH = { green: '#10a37f', blue: '#2563eb', purple: '#7c3aed', orange: '#ea580c', red: '#dc2626', pink: '#db2777', cyan: '#06b6d4' };

function row(label, inner) {
  return `<div class="setting-row"><label>${label}</label>${inner}</div>`;
}

function accentSwatches(selected) {
  return ACCENTS.map((c) =>
    `<button type="button" class="accent-swatch${c === selected ? ' active' : ''}" data-accent="${c}" style="background:${SWATCH[c]}" title="${c}"></button>`
  ).join('');
}

function readSettings(container) {
  const g = (id) => container.querySelector(`#${id}`);
  return {
    accentColor: g('sAccent')?.value,
    backgroundBlur: parseInt(g('sBlur')?.value || '12', 10),
    roundedCorners: parseInt(g('sRadius')?.value || '12', 10),
    windowTransparency: parseInt(g('sTransparency')?.value || '100', 10),
    fontSize: g('sFontSize')?.value,
    uiScale: parseInt(g('sUiScale')?.value || '100', 10),
    chatWidth: parseInt(g('sChatWidth')?.value || '768', 10),
    sidebarWidth: parseInt(g('sSidebarWidth')?.value || '260', 10),
    voiceId: g('sVoiceId')?.value,
    languageMode: g('sLang')?.value,
    language: g('sLang')?.value,
    voiceEnabled: g('sVoice')?.checked,
    voiceInputEnabled: g('sVoiceIn')?.checked,
    voiceActivationEnabled: g('sVoiceAct')?.checked,
    voiceGender: g('sVoiceGender')?.value,
    voiceSpeed: parseFloat(g('sSpeed')?.value || '1'),
    voicePitch: parseInt(g('sPitch')?.value || '0', 10),
    voiceVolume: parseFloat(g('sVol')?.value || '1'),
    micSensitivity: parseInt(g('sMic')?.value || '50', 10),
    bubbleVisible: g('sBubbleShow')?.checked,
    bubbleSize: g('sBubbleSize')?.value,
    bubbleOpacity: parseFloat(g('sBubbleOpacity')?.value || '1'),
    bubbleSnapToEdges: g('sBubbleSnap')?.checked,
    floatingPanelVisible: g('sPanelShow')?.checked,
    screenMonitoring: g('sMonitoring')?.checked,
    analysisIntervalMs: parseInt(g('sInterval')?.value || '8000', 10),
    alwaysOnTop: g('sAlwaysTop')?.checked,
    notificationsEnabled: g('sNotif')?.checked,
    notificationSound: g('sNotifSound')?.checked,
    desktopNotifications: g('sDesktopNotif')?.checked,
    saveChatHistory: g('sSaveHistory')?.checked,
    analyticsEnabled: g('sAnalytics')?.checked,
    shortcutToggleBubble: g('sShortcutBubble')?.value,
    shortcutNewChat: g('sShortcutNew')?.value,
    shortcutShowMain: g('sShortcutMain')?.value,
  };
}

const SECTIONS = {
  general: (cfg) => `
    <h2>General</h2><p class="section-desc">Basic application preferences.</p>
    ${row('Language', '<select id="sLang"></select>')}
    ${row('Save chat history', `<input type="checkbox" id="sSaveHistory" ${cfg.saveChatHistory !== false ? 'checked' : ''}>`)}
    ${row('Always on top', `<input type="checkbox" id="sAlwaysTop" ${cfg.alwaysOnTop !== false ? 'checked' : ''}>`)}
  `,
  appearance: (cfg) => `
    <h2>Appearance</h2><p class="section-desc">Customize colors and layout. Use the ☀/🌙 button in the chat top bar to switch light/dark instantly.</p>
    <div class="setting-row"><label>Accent color</label><div class="accent-grid" id="sAccentGrid">${accentSwatches(cfg.accentColor || 'green')}</div><input type="hidden" id="sAccent" value="${cfg.accentColor || 'green'}"></div>
    ${row('Background blur', `<input type="range" id="sBlur" min="0" max="24" value="${cfg.backgroundBlur ?? 12}"><span class="range-val" id="sBlurVal">${cfg.backgroundBlur ?? 12}px</span>`)}
    ${row('Rounded corners', `<input type="range" id="sRadius" min="0" max="24" value="${cfg.roundedCorners ?? 12}"><span class="range-val" id="sRadiusVal">${cfg.roundedCorners ?? 12}px</span>`)}
    ${row('Window transparency', `<input type="range" id="sTransparency" min="70" max="100" value="${cfg.windowTransparency ?? 100}"><span class="range-val" id="sTransparencyVal">${cfg.windowTransparency ?? 100}%</span>`)}
    ${row('Font size', '<select id="sFontSize"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select>')}
    ${row('UI scale', `<input type="range" id="sUiScale" min="80" max="120" step="5" value="${cfg.uiScale ?? 100}"><span class="range-val" id="sUiScaleVal">${cfg.uiScale ?? 100}%</span>`)}
    ${row('Chat width', `<input type="range" id="sChatWidth" min="560" max="960" step="8" value="${cfg.chatWidth ?? 768}"><span class="range-val" id="sChatWidthVal">${cfg.chatWidth ?? 768}px</span>`)}
    ${row('Sidebar width', `<input type="range" id="sSidebarWidth" min="220" max="320" step="4" value="${cfg.sidebarWidth ?? 260}"><span class="range-val" id="sSidebarWidthVal">${cfg.sidebarWidth ?? 260}px</span>`)}
  `,
  voice: (cfg) => `
    <h2>Voice</h2><p class="section-desc">Premium neural voices with natural speech.</p>
    ${row('Voice', '<select id="sVoiceId"></select>')}
    ${row('Gender preference', '<select id="sVoiceGender"><option value="female">Female</option><option value="male">Male</option><option value="auto">Auto</option></select>')}
    ${row('Voice output', `<input type="checkbox" id="sVoice" ${cfg.voiceEnabled ? 'checked' : ''}>`)}
    ${row('Voice input', `<input type="checkbox" id="sVoiceIn" ${cfg.voiceInputEnabled !== false ? 'checked' : ''}>`)}
    ${row('Voice activation', `<input type="checkbox" id="sVoiceAct" ${cfg.voiceActivationEnabled ? 'checked' : ''}>`)}
    ${row('Speed', `<input type="range" id="sSpeed" min="0.6" max="1.6" step="0.05" value="${cfg.voiceSpeed || 1}">`)}
    ${row('Pitch', `<input type="range" id="sPitch" min="-20" max="20" value="${cfg.voicePitch || 0}">`)}
    ${row('Volume', `<input type="range" id="sVol" min="0.3" max="1.5" step="0.05" value="${cfg.voiceVolume || 1}">`)}
    ${row('Mic sensitivity', `<input type="range" id="sMic" min="10" max="100" value="${cfg.micSensitivity ?? 50}">`)}
  `,
  languages: () => `
    <h2>Languages</h2><p class="section-desc">Auto-detect and reply in your language.</p>
    ${row('Preferred language', '<select id="sLang"></select>')}
    <ul class="lang-list"><li>English · Urdu · Spanish · Hindi · Arabic · French · German · Italian · Portuguese · Chinese · Japanese · Korean · Turkish · Russian · Bengali · Punjabi · Persian</li></ul>
  `,
  screen: (cfg) => `
    <h2>Screen Sharing</h2><p class="section-desc">Live analysis with permission. Always asks before viewing.</p>
    ${row('Live monitoring', `<input type="checkbox" id="sMonitoring" ${cfg.screenMonitoring ? 'checked' : ''}>`)}
    ${row('Analysis interval (ms)', `<input type="number" id="sInterval" min="3000" max="30000" step="1000" value="${cfg.analysisIntervalMs ?? 8000}">`)}
    <button type="button" class="btn secondary" id="sOpenScreen">Open Screen Sharing Panel</button>
  `,
  bubble: (cfg) => `
    <h2>Floating Bubble</h2><p class="section-desc">Draggable bubble. Right-click for menu. Restore via tray or Ctrl+Shift+B.</p>
    ${row('Show bubble', `<input type="checkbox" id="sBubbleShow" ${cfg.bubbleVisible !== false ? 'checked' : ''}>`)}
    ${row('Bubble size', '<select id="sBubbleSize"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select>')}
    ${row('Bubble transparency', `<input type="range" id="sBubbleOpacity" min="0.4" max="1" step="0.05" value="${cfg.bubbleOpacity ?? 1}"><span class="range-val" id="sBubbleOpacityVal">${Math.round((cfg.bubbleOpacity ?? 1) * 100)}%</span>`)}
    ${row('Snap to screen edges', `<input type="checkbox" id="sBubbleSnap" ${cfg.bubbleSnapToEdges !== false ? 'checked' : ''}>`)}
    ${row('Floating panel', `<input type="checkbox" id="sPanelShow" ${cfg.floatingPanelVisible ? 'checked' : ''}>`)}
  `,
  notifications: (cfg) => `
    <h2>Notifications</h2>
    ${row('Enable notifications', `<input type="checkbox" id="sNotif" ${cfg.notificationsEnabled !== false ? 'checked' : ''}>`)}
    ${row('Notification sounds', `<input type="checkbox" id="sNotifSound" ${cfg.notificationSound !== false ? 'checked' : ''}>`)}
    ${row('Desktop notifications', `<input type="checkbox" id="sDesktopNotif" ${cfg.desktopNotifications !== false ? 'checked' : ''}>`)}
  `,
  privacy: (cfg) => `
    <h2>Privacy</h2>
    ${row('Save chat history locally', `<input type="checkbox" id="sSaveHistory" ${cfg.saveChatHistory !== false ? 'checked' : ''}>`)}
    ${row('Usage analytics', `<input type="checkbox" id="sAnalytics" ${cfg.analyticsEnabled ? 'checked' : ''}>`)}
    <p class="hint">Screen content is never stored without your permission.</p>
  `,
  shortcuts: (cfg) => `
    <h2>Keyboard Shortcuts</h2>
    ${row('Toggle bubble', `<input type="text" id="sShortcutBubble" value="${cfg.shortcutToggleBubble || 'CommandOrControl+Shift+B'}">`)}
    ${row('New chat', `<input type="text" id="sShortcutNew" value="${cfg.shortcutNewChat || 'CommandOrControl+Shift+N'}">`)}
    ${row('Show main window', `<input type="text" id="sShortcutMain" value="${cfg.shortcutShowMain || 'CommandOrControl+Shift+S'}">`)}
    <p class="hint">Restart app after changing shortcuts.</p>
  `,
  devices: () => `
    <h2>Devices</h2>
    <div class="device-card"><strong>This PC</strong><span class="badge ok">Active</span><p class="hint">Windows Desktop</p></div>
    <div class="device-card muted"><strong>Android</strong><span class="badge">Capacitor build</span></div>
  `,
  about: (cfg) => `
    <h2>About</h2>
    <div class="about-card"><img src="../../assets/logo.svg" alt="" class="about-logo" /><h3>ScreenPilot AI</h3><p>Version 3.1.0</p><p class="hint">Model: ${cfg.model || 'Mesh API'}</p></div>
  `,
  subscription: () => `
    <h2>Subscription</h2><p class="section-desc">Payment integration coming soon.</p>
    <button type="button" class="btn primary" id="sGoUpgrade">View Plans & Upgrade</button>
  `,
  advanced: () => `
    <h2>Advanced</h2>
    ${row('Import chat JSON', '<input type="file" id="sImport" accept="application/json,.json">')}
    <button type="button" class="btn secondary" id="sExport">Export active chat</button>
    <button type="button" class="btn ghost" id="sResetAppearance">Reset appearance defaults</button>
  `,
};

async function populateVoiceAndLang(container, cfg, api) {
  const cat = await api.voiceGetCatalog();
  const voiceSel = container.querySelector('#sVoiceId');
  if (voiceSel && cat.ok) {
    cat.voices.forEach((v) => {
      const o = document.createElement('option');
      o.value = v.id;
      o.textContent = v.label;
      if (v.id === cfg.voiceId) o.selected = true;
      voiceSel.appendChild(o);
    });
  }
  container.querySelectorAll('#sLang').forEach((sel) => {
    (cfg.languages || []).forEach((l) => {
      const o = document.createElement('option');
      o.value = l.code;
      o.textContent = l.label;
      if (l.code === (cfg.languageMode || cfg.language)) o.selected = true;
      sel.appendChild(o);
    });
  });
  const set = (id, val) => { const n = container.querySelector(`#${id}`); if (n) n.value = val; };
  set('sFontSize', cfg.fontSize || 'medium');
  set('sVoiceGender', cfg.voiceGender || 'female');
  set('sBubbleSize', cfg.bubbleSize || 'medium');
}

function wireRangeLabels(container) {
  const pairs = [
    ['sBlur', 'sBlurVal', (v) => `${v}px`],
    ['sRadius', 'sRadiusVal', (v) => `${v}px`],
    ['sTransparency', 'sTransparencyVal', (v) => `${v}%`],
    ['sUiScale', 'sUiScaleVal', (v) => `${v}%`],
    ['sChatWidth', 'sChatWidthVal', (v) => `${v}px`],
    ['sSidebarWidth', 'sSidebarWidthVal', (v) => `${v}px`],
    ['sBubbleOpacity', 'sBubbleOpacityVal', (v) => `${Math.round(parseFloat(v) * 100)}%`],
  ];
  for (const [inputId, labelId, fmt] of pairs) {
    const input = container.querySelector(`#${inputId}`);
    const label = container.querySelector(`#${labelId}`);
    if (!input || !label) continue;
    input.addEventListener('input', () => { label.textContent = fmt(input.value); });
  }
}

function bindChange(container, onChange) {
  container.querySelectorAll('select, input:not([type=file])').forEach((node) => {
    node.addEventListener('change', onChange);
    if (node.type === 'range') node.addEventListener('input', onChange);
  });
}

window.SettingsUI = {
  NAV: [
    { id: 'general', label: 'General', icon: '⚙' },
    { id: 'appearance', label: 'Appearance', icon: '◐' },
    { id: 'voice', label: 'Voice', icon: '🎤' },
    { id: 'languages', label: 'Languages', icon: '🌐' },
    { id: 'screen', label: 'Screen Sharing', icon: '◉' },
    { id: 'bubble', label: 'Floating Bubble', icon: '◎' },
    { id: 'notifications', label: 'Notifications', icon: '🔔' },
    { id: 'privacy', label: 'Privacy', icon: '🔒' },
    { id: 'shortcuts', label: 'Keyboard Shortcuts', icon: '⌨' },
    { id: 'devices', label: 'Devices', icon: '💻' },
    { id: 'about', label: 'About', icon: 'ℹ' },
    { id: 'subscription', label: 'Subscription', icon: '★' },
    { id: 'advanced', label: 'Advanced', icon: '⛭' },
  ],
  async render(section, cfg, api, hooks = {}) {
    const fn = SECTIONS[section] || SECTIONS.general;
    const container = document.createElement('div');
    container.className = 'settings-section';
    container.innerHTML = fn(cfg);
    await populateVoiceAndLang(container, cfg, api);
    wireRangeLabels(container);

    container.querySelector('#sAccentGrid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-accent]');
      if (!btn) return;
      container.querySelector('#sAccent').value = btn.dataset.accent;
      container.querySelectorAll('.accent-swatch').forEach((s) => s.classList.toggle('active', s === btn));
      hooks.onChange?.(readSettings(container));
    });

    bindChange(container, () => hooks.onChange?.(readSettings(container)));
    container.querySelector('#sGoUpgrade')?.addEventListener('click', () => hooks.onUpgrade?.());
    container.querySelector('#sOpenScreen')?.addEventListener('click', () => hooks.onScreen?.());
    container.querySelector('#sImport')?.addEventListener('change', (e) => hooks.onImport?.(e));
    container.querySelector('#sExport')?.addEventListener('click', () => hooks.onExport?.());
    container.querySelector('#sResetAppearance')?.addEventListener('click', () => hooks.onResetAppearance?.());
    return container;
  },
  readSettings,
};
