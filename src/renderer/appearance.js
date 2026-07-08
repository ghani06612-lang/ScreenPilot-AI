'use strict';

/** Instant theme management — no page refresh required */
const ThemeManager = {
  _media: null,

  init() {
    this._media = window.matchMedia('(prefers-color-scheme: dark)');
    this._media.addEventListener('change', () => {
      if (window.__spThemeMode === 'system') this.applyResolved('system');
    });
  },

  resolve(mode) {
    const m = mode || window.__spThemeMode || 'dark';
    if (m === 'system') return this._media?.matches ? 'dark' : 'light';
    return m === 'light' ? 'light' : 'dark';
  },

  applyResolved(themeMode) {
    window.__spThemeMode = themeMode;
    const resolved = this.resolve(themeMode);
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.classList.add('theme-switching');
    clearTimeout(this._t);
    this._t = setTimeout(() => root.classList.remove('theme-switching'), 320);
    this.updateToggleButton(themeMode, resolved);
    return resolved;
  },

  applyFromConfig(cfg) {
    if (!cfg) return;
    window.__spThemeMode = cfg.themeMode || 'dark';
    const resolved = cfg.resolvedTheme || this.resolve(cfg.themeMode);
    document.documentElement.setAttribute('data-theme', resolved);
    this.updateToggleButton(cfg.themeMode, resolved);
    if (cfg.appearanceCss && window.applyAppearance) {
      window.applyAppearance({ theme: resolved, css: cfg.appearanceCss });
    }
  },

  updateToggleButton(themeMode, resolved) {
    const btn = document.getElementById('btnTheme');
    if (!btn) return;
    const isDark = resolved === 'dark';
    btn.setAttribute('data-theme-mode', themeMode);
    btn.setAttribute('data-resolved', resolved);
    btn.title = themeMode === 'system'
      ? `System theme (${resolved}) — click to toggle`
      : isDark ? 'Switch to light mode' : 'Switch to dark mode';
    btn.setAttribute('aria-label', btn.title);
    const sun = btn.querySelector('.icon-sun');
    const moon = btn.querySelector('.icon-moon');
    if (sun) sun.hidden = !isDark;
    if (moon) moon.hidden = isDark;
  },

  /** ChatGPT-style: click toggles light ↔ dark instantly */
  async toggle(api, state) {
    const resolved = this.resolve(window.__spThemeMode);
    const next = resolved === 'dark' ? 'light' : 'dark';
    this.applyResolved(next);
    window.__spThemeMode = next;
    if (api) {
      await api.setSettings({ themeMode: next });
      if (state) state.config = await api.getConfig();
    }
    return next;
  },

  async setMode(mode, api, state) {
    this.applyResolved(mode);
    if (api) {
      await api.setSettings({ themeMode: mode });
      if (state) state.config = await api.getConfig();
    }
  },
};

window.ThemeManager = ThemeManager;

window.applyAppearance = function applyAppearance(appearance) {
  if (!appearance) return;
  const root = document.documentElement;
  if (appearance.theme) root.setAttribute('data-theme', appearance.theme);
  const css = appearance.css || {};
  for (const [key, value] of Object.entries(css)) {
    root.style.setProperty(key, value);
  }
  const sidebar = document.getElementById('sidebar');
  if (sidebar && css['--sidebar-width']) {
    sidebar.style.width = css['--sidebar-width'];
    sidebar.style.minWidth = css['--sidebar-width'];
  }
  const shell = document.querySelector('.shell');
  if (shell && css['--window-opacity']) shell.style.opacity = css['--window-opacity'];
  document.body.classList.toggle('glass-enabled', parseInt(css['--blur'] || '0', 10) > 0);
};

window.applyAppearanceFromConfig = function applyAppearanceFromConfig(cfg) {
  ThemeManager.applyFromConfig(cfg);
};

ThemeManager.init();
