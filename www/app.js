'use strict';

const API_BASE = 'https://api.meshapi.ai';
const MODEL = 'openai/gpt-4o-mini';

const state = {
  apiKey: '',
  sharing: false,
  monitoring: false,
  monitorTimer: null,
  permissionGranted: false,
  language: 'en-US',
  voiceEnabled: true,
  bubbleSize: 'medium',
};

const els = {
  status: document.getElementById('status'),
  permStatus: document.getElementById('permStatus'),
  btnShare: document.getElementById('btnShare'),
  btnStopShare: document.getElementById('btnStopShare'),
  btnOverlay: document.getElementById('btnOverlay'),
  preview: document.getElementById('preview'),
  messages: document.getElementById('messages'),
  chatForm: document.getElementById('chatForm'),
  input: document.getElementById('input'),
  btnMic: document.getElementById('btnMic'),
  setMonitor: document.getElementById('setMonitor'),
  setVoice: document.getElementById('setVoice'),
  setBubbleSize: document.getElementById('setBubbleSize'),
  setLanguage: document.getElementById('setLanguage'),
  modal: document.getElementById('modal'),
  modalAllow: document.getElementById('modalAllow'),
  modalDeny: document.getElementById('modalDeny'),
};

function isNative() {
  return window.Capacitor?.isNativePlatform?.();
}

async function getPlugin() {
  if (!isNative()) return null;
  return window.Capacitor?.Plugins?.ScreenCapture || null;
}

function append(role, text, live = false) {
  const node = document.createElement('div');
  node.className = `msg ${role}${live ? ' live' : ''}`;
  node.textContent = text;
  els.messages.appendChild(node);
  els.messages.scrollTop = els.messages.scrollHeight;
}

function speak(text) {
  if (!state.voiceEnabled || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = state.language;
  window.speechSynthesis.speak(u);
}

async function meshChat(messages) {
  const response = await fetch(`${API_BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${state.apiKey}`,
    },
    body: JSON.stringify({ model: MODEL, messages, temperature: 0.7, max_tokens: 1024 }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body?.error?.message || 'Mesh API error');
  return body.choices[0].message.content;
}

async function analyzeFrame(base64) {
  const prompt = `Analyze this Android screen. Explain what is happening and guide step by step in ${state.language}. Under 120 words.`;
  return meshChat([
    { role: 'system', content: 'You are ScreenPilot AI. Only analyze when a screenshot is provided.' },
    {
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } },
      ],
    },
  ]);
}

async function startShare() {
  els.modal.hidden = true;
  const plugin = await getPlugin();
  if (!plugin) {
    append('assistant', 'Screen sharing requires the Android app with MediaProjection.');
    return;
  }
  const result = await plugin.requestPermission();
  if (!result.granted) {
    els.permStatus.textContent = 'Permission denied';
    els.permStatus.className = 'badge warn';
    return;
  }
  state.permissionGranted = true;
  state.sharing = true;
  els.permStatus.textContent = 'Sharing active';
  els.permStatus.className = 'badge ok';
  els.btnShare.hidden = true;
  els.btnStopShare.hidden = false;
  await plugin.startCapture();
  if (state.monitoring) startMonitoringLoop();
}

async function stopShare() {
  const plugin = await getPlugin();
  if (plugin) await plugin.stopCapture();
  state.sharing = false;
  state.permissionGranted = false;
  stopMonitoringLoop();
  els.permStatus.textContent = 'Permission not granted';
  els.permStatus.className = 'badge warn';
  els.btnShare.hidden = false;
  els.btnStopShare.hidden = true;
}

async function captureFrame() {
  const plugin = await getPlugin();
  if (!plugin) return null;
  const frame = await plugin.captureFrame();
  if (frame?.dataUrl) {
    els.preview.src = frame.dataUrl;
    els.preview.hidden = false;
  }
  return frame?.base64 || null;
}

function startMonitoringLoop() {
  stopMonitoringLoop();
  state.monitorTimer = setInterval(async () => {
    if (!state.sharing || !state.monitoring) return;
    try {
      const base64 = await captureFrame();
      if (!base64) return;
      const reply = await analyzeFrame(base64);
      append('assistant', reply, true);
      speak(reply);
    } catch (error) {
      append('assistant', error.message);
    }
  }, 8000);
}

function stopMonitoringLoop() {
  if (state.monitorTimer) clearInterval(state.monitorTimer);
  state.monitorTimer = null;
}

els.btnShare.addEventListener('click', () => { els.modal.hidden = false; });
els.modalAllow.addEventListener('click', startShare);
els.modalDeny.addEventListener('click', () => { els.modal.hidden = true; });
els.btnStopShare.addEventListener('click', stopShare);
els.btnOverlay.addEventListener('click', async () => {
  const plugin = await getPlugin();
  if (plugin) await plugin.showBubble({ size: state.bubbleSize });
});
els.setMonitor.addEventListener('change', () => {
  state.monitoring = els.setMonitor.checked;
  if (state.monitoring && state.sharing) startMonitoringLoop();
  else stopMonitoringLoop();
});
els.setVoice.addEventListener('change', () => { state.voiceEnabled = els.setVoice.checked; });
els.setBubbleSize.addEventListener('change', () => { state.bubbleSize = els.setBubbleSize.value; });
els.setLanguage.addEventListener('change', () => { state.language = els.setLanguage.value; });

els.chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = els.input.value.trim();
  if (!text) return;
  append('user', text);
  els.input.value = '';
  try {
    const reply = await meshChat([
      { role: 'system', content: 'You are ScreenPilot AI.' },
      { role: 'user', content: text },
    ]);
    append('assistant', reply);
    speak(reply);
  } catch (error) {
    append('assistant', error.message);
  }
});

append('assistant', 'Welcome to ScreenPilot AI for Android. Permission is always requested before screen sharing.');
