const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const SHARE_CODE_REGEX = /^[A-Z0-9]{6,12}$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{3,8}$/;

export function isValidEntityId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && SAFE_ID_REGEX.test(id);
}

export function isValidShareCode(code: string): boolean {
  return typeof code === 'string' && SHARE_CODE_REGEX.test(code.trim().toUpperCase());
}

export function normalizeShareCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

export function generateShareCode(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function sanitizeHexColor(input: string, fallback = '#7C5C38'): string {
  const trimmed = input.trim();
  return HEX_COLOR_REGEX.test(trimmed) ? trimmed : fallback;
}

export function parseScriptureReferences(raw: string): string[] {
  return raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 80)
    .slice(0, 12);
}

export function buildBibleGatewayUrl(reference: string): string {
  const encoded = encodeURIComponent(reference.trim());
  return `https://www.biblegateway.com/passage/?search=${encoded}&version=ESV`;
}

export function buildSafeText(value: string, maxLength: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}
