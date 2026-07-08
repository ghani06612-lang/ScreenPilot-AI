'use strict';

const api = window.screenPilot;
const els = {
  messages: document.getElementById('panelMessages'),
  form: document.getElementById('panelForm'),
  input: document.getElementById('panelInput'),
  status: document.getElementById('panelStatus'),
};

let voice = null;

function append(role, text, live = false) {
  const node = document.createElement('div');
  node.className = `panel-msg ${role}${live ? ' live' : ''}`;
  node.textContent = text;
  els.messages.appendChild(node);
  els.messages.scrollTop = els.messages.scrollHeight;
}

els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = els.input.value.trim();
  if (!text) return;
  append('user', text);
  els.input.value = '';
  els.status.textContent = 'Thinking…';
  const result = await api.sendMessage(text);
  els.status.textContent = result.ok ? 'Ready' : 'Error';
  if (result.ok) append('assistant', result.reply);
  else append('assistant', result.error);
});

async function init() {
  const config = await api.getConfig();
  voice = new PremiumVoiceEngine({
    api,
    outputEnabled: config.voiceEnabled,
    volume: config.voiceVolume ?? 1,
  });
  voice.bindEvents();

  api.onAnalysisResult((data) => {
    append('assistant', data.reply, true);
    els.status.textContent = 'Live guidance';
  });

  append('assistant', 'ScreenPilot panel ready. Premium neural voice active.');
}

init();
