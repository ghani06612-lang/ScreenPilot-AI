'use strict';

const bubble = document.getElementById('bubble');
const wrap = document.querySelector('.bubble-wrap');
const ctx = document.getElementById('bubbleCtx');

function applyAppearance(appearance) {
  if (!appearance) return;
  document.documentElement.style.setProperty('--bubble-accent', appearance.accent || '#10a37f');
  document.documentElement.style.setProperty('--bubble-a', appearance.bubbleA || 'rgba(16,163,127,0.35)');
  document.documentElement.style.setProperty('--bubble-b', appearance.bubbleB || 'rgba(16,163,127,0.15)');
  document.documentElement.style.setProperty('--bubble-opacity', String(appearance.opacity ?? 1));
}

document.getElementById('btnClose').addEventListener('click', (e) => {
  e.stopPropagation();
  window.bubble.action('hide-bubble');
});

bubble.addEventListener('dblclick', () => {
  window.bubble.action('open-main');
});

bubble.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  ctx.hidden = false;
  ctx.style.left = `${Math.min(e.clientX, window.innerWidth - 200)}px`;
  ctx.style.top = `${Math.min(e.clientY, window.innerHeight - 280)}px`;
});

document.addEventListener('click', () => {
  ctx.hidden = true;
});

ctx.querySelectorAll('button').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    ctx.hidden = true;
    window.bubble.action(btn.dataset.action);
  });
});

window.bubble.onState((state) => {
  bubble.classList.toggle('monitoring', Boolean(state.monitoring));
  bubble.classList.toggle('analyzing', Boolean(state.analyzing));
  bubble.classList.toggle('speaking', Boolean(state.speaking));
});

window.bubble.onSize(({ size }) => {
  document.documentElement.style.setProperty('--bubble-size', `${size}px`);
});

window.bubble.onAppearance(applyAppearance);

applyAppearance({ accent: '#10a37f', bubbleA: 'rgba(16,163,127,0.35)', bubbleB: 'rgba(16,163,127,0.15)', opacity: 1 });
