'use strict';

const ACCENT_COLORS = {
  green: { accent: '#10a37f', accentHover: '#1a7f64', bubbleA: 'rgba(16,163,127,0.35)', bubbleB: 'rgba(16,163,127,0.15)' },
  blue: { accent: '#2563eb', accentHover: '#1d4ed8', bubbleA: 'rgba(37,99,235,0.35)', bubbleB: 'rgba(37,99,235,0.15)' },
  purple: { accent: '#7c3aed', accentHover: '#6d28d9', bubbleA: 'rgba(124,58,237,0.35)', bubbleB: 'rgba(124,58,237,0.15)' },
  orange: { accent: '#ea580c', accentHover: '#c2410c', bubbleA: 'rgba(234,88,12,0.35)', bubbleB: 'rgba(234,88,12,0.15)' },
  red: { accent: '#dc2626', accentHover: '#b91c1c', bubbleA: 'rgba(220,38,38,0.35)', bubbleB: 'rgba(220,38,38,0.15)' },
  pink: { accent: '#db2777', accentHover: '#be185d', bubbleA: 'rgba(219,39,119,0.35)', bubbleB: 'rgba(219,39,119,0.15)' },
  cyan: { accent: '#06b6d4', accentHover: '#0891b2', bubbleA: 'rgba(6,182,212,0.35)', bubbleB: 'rgba(6,182,212,0.15)' },
};

const FONT_SIZES = { small: 14, medium: 15, large: 17 };

function resolveThemeMode(settings, systemDark = true) {
  const mode = settings.themeMode || settings.theme || 'dark';
  if (mode === 'system') return systemDark ? 'dark' : 'light';
  return mode === 'light' ? 'light' : 'dark';
}

function buildAppearanceVars(settings, systemDark = true) {
  const accentKey = settings.accentColor || 'green';
  const accent = ACCENT_COLORS[accentKey] || ACCENT_COLORS.green;
  const fontPx = FONT_SIZES[settings.fontSize] || FONT_SIZES.medium;
  const scale = (settings.uiScale || 100) / 100;
  const radius = settings.roundedCorners ?? 12;
  const blur = settings.backgroundBlur ?? 12;
  const theme = resolveThemeMode(settings, systemDark);

  return {
    theme,
    themeMode: settings.themeMode || 'dark',
    css: {
      '--accent': accent.accent,
      '--accent-hover': accent.accentHover,
      '--bubble-a': accent.bubbleA,
      '--bubble-b': accent.bubbleB,
      '--radius': `${radius}px`,
      '--radius-lg': `${Math.max(radius, 8) + 4}px`,
      '--blur': `${blur}px`,
      '--font-base': `${Math.round(fontPx * scale)}px`,
      '--chat-width': `${settings.chatWidth || 768}px`,
      '--sidebar-width': `${settings.sidebarWidth || 260}px`,
      '--ui-scale': String(scale),
      '--window-opacity': String((settings.windowTransparency ?? 100) / 100),
      '--bubble-opacity': String(settings.bubbleOpacity ?? 1),
    },
    bubble: {
      accent: accent.accent,
      bubbleA: accent.bubbleA,
      bubbleB: accent.bubbleB,
      opacity: settings.bubbleOpacity ?? 1,
      size: settings.bubbleSize || 'medium',
    },
  };
}

module.exports = { ACCENT_COLORS, FONT_SIZES, resolveThemeMode, buildAppearanceVars };
