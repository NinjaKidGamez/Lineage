import type { CustomThemeColors } from '../types/tree';

export const DEFAULT_CUSTOM_THEME: CustomThemeColors = {
  bg: '#F4F1FA',
  surface: '#FFFFFF',
  accent: '#6D28D9',
  ink: '#221C2E',
};

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6 && /^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

function mixHex(a: string, b: string, weightB: number): string {
  const ra = parseHex(a);
  const rb = parseHex(b);
  if (!ra || !rb) return a;
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    ra[0] * (1 - w) + rb[0] * w,
    ra[1] * (1 - w) + rb[1] * w,
    ra[2] * (1 - w) + rb[2] * w
  );
}

function relativeLuminance(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) return 0.5;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbaFromHex(hex: string, alpha: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return `rgba(28, 25, 23, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

export const CUSTOM_THEME_CSS_KEYS = [
  '--canvas-bg',
  '--canvas-grid',
  '--surface',
  '--surface-muted',
  '--surface-hover',
  '--ink',
  '--ink-muted',
  '--ink-subtle',
  '--line-subtle',
  '--line-strong',
  '--accent',
  '--accent-hover',
  '--accent-ink',
  '--accent-soft',
  '--node-bg',
  '--node-stroke',
  '--node-text',
  '--port-bg',
] as const;

export function buildCustomThemeVars(colors: CustomThemeColors): Record<string, string> {
  const bg = parseHex(colors.bg) ? colors.bg : DEFAULT_CUSTOM_THEME.bg;
  const surface = parseHex(colors.surface) ? colors.surface : DEFAULT_CUSTOM_THEME.surface;
  const accent = parseHex(colors.accent) ? colors.accent : DEFAULT_CUSTOM_THEME.accent;
  const ink = parseHex(colors.ink) ? colors.ink : DEFAULT_CUSTOM_THEME.ink;

  const isDark = relativeLuminance(bg) < 0.3;
  const accentIsLight = relativeLuminance(accent) > 0.42;

  return {
    '--canvas-bg': bg,
    '--canvas-grid': rgbaFromHex(ink, isDark ? 0.14 : 0.11),
    '--surface': surface,
    '--surface-muted': mixHex(surface, ink, isDark ? 0.09 : 0.06),
    '--surface-hover': mixHex(surface, ink, isDark ? 0.15 : 0.1),
    '--ink': ink,
    '--ink-muted': mixHex(ink, bg, 0.28),
    '--ink-subtle': mixHex(ink, bg, 0.46),
    '--line-subtle': rgbaFromHex(ink, isDark ? 0.14 : 0.11),
    '--line-strong': rgbaFromHex(ink, isDark ? 0.26 : 0.22),
    '--accent': accent,
    '--accent-hover': accentIsLight ? mixHex(accent, '#FFFFFF', 0.14) : mixHex(accent, '#000000', 0.14),
    '--accent-ink': accentIsLight ? '#17151A' : '#FFFFFF',
    '--accent-soft': rgbaFromHex(accent, isDark ? 0.2 : 0.12),
    '--node-bg': surface,
    '--node-stroke': ink,
    '--node-text': ink,
    '--port-bg': surface,
  };
}
