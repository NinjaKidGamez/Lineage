function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 3 && clean.length !== 6) return false;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 180;
}

function encodeSvgCursor(svg: string, hotX: number, hotY: number, fallback: string): string {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, '%27')
    .replace(/"/g, '%22');
  return `url("data:image/svg+xml,${encoded}") ${hotX} ${hotY}, ${fallback}`;
}

export interface CustomCursorSet {
  defaultCursor: string;
  pointerCursor: string;
  crosshairCursor: string;
}

export function buildCustomCursorSet(rawColor: string): CustomCursorSet | null {
  const color = rawColor.trim();
  if (!color || !/^#[0-9a-fA-F]{3,8}$/.test(color)) return null;

  const outline = isLightHex(color) ? '#1C1917' : '#FFFFFF';

  const arrowSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M5 3L19 12.5L12.2 13.7L9.3 20.5L5 3Z" fill="${color}" stroke="${outline}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

  const pointerSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M5 3L18.5 12L12.4 13.3L9.8 19.5L5 3Z" fill="${color}" stroke="${outline}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="17.5" cy="17.5" r="3" fill="${color}" stroke="${outline}" stroke-width="1.4"/></svg>`;

  const crosshairSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 2V9M12 15V22M2 12H9M15 12H22" stroke="${outline}" stroke-width="3.6" stroke-linecap="round"/><path d="M12 2V9M12 15V22M2 12H9M15 12H22" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="${color}" stroke="${outline}" stroke-width="1.2"/></svg>`;

  return {
    defaultCursor: encodeSvgCursor(arrowSvg, 5, 3, 'grab'),
    pointerCursor: encodeSvgCursor(pointerSvg, 5, 3, 'pointer'),
    crosshairCursor: encodeSvgCursor(crosshairSvg, 12, 12, 'crosshair'),
  };
}
