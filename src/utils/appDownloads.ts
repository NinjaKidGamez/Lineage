import type { TreeSnapshot } from '../types/tree';
import { getNodeHeight, NODE_WIDTH } from '../data/connectionTypes';
import { buildCustomThemeVars, DEFAULT_CUSTOM_THEME } from './themeColors';

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function sanitizeHttpUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fall back to empty
  }
  return '';
}

function getActivePalette(snapshot: TreeSnapshot) {
  if (snapshot.config.theme === 'custom') {
    const v = buildCustomThemeVars(snapshot.config.customTheme ?? DEFAULT_CUSTOM_THEME);
    return {
      bg: v['--canvas-bg'],
      surface: v['--surface'],
      ink: v['--ink'],
      muted: v['--ink-muted'],
      line: v['--line-strong'],
      accent: v['--accent'],
      accentInk: v['--accent-ink'],
      grid: v['--canvas-grid'],
    };
  }
  const presets: Record<string, { bg: string; surface: string; ink: string; muted: string; line: string; accent: string; accentInk: string; grid: string }> = {
    alabaster: { bg: '#FAF9F6', surface: '#FFFFFF', ink: '#1C1917', muted: '#57534E', line: 'rgba(28,25,23,0.2)', accent: '#7C5C38', accentInk: '#FFFFFF', grid: 'rgba(28,25,23,0.12)' },
    moonlit: { bg: '#131317', surface: '#1E1D24', ink: '#F3EFEA', muted: '#B8B1A9', line: 'rgba(243,239,234,0.24)', accent: '#D4A373', accentInk: '#17151A', grid: 'rgba(243,239,234,0.14)' },
    sage: { bg: '#F2F5F1', surface: '#FFFFFF', ink: '#1C2620', muted: '#4C5C52', line: 'rgba(28,38,32,0.2)', accent: '#3D6B52', accentInk: '#FFFFFF', grid: 'rgba(28,38,32,0.12)' },
    rose: { bg: '#FBF6F7', surface: '#FFFFFF', ink: '#2B1F24', muted: '#69535C', line: 'rgba(43,31,36,0.2)', accent: '#9E4B63', accentInk: '#FFFFFF', grid: 'rgba(43,31,36,0.12)' },
  };
  return presets[snapshot.config.theme] ?? presets.alabaster;
}

export function buildStandaloneHtmlApp(snapshot: TreeSnapshot, liveUrl: string): string {
  const safeUrl = sanitizeHttpUrl(liveUrl);
  const title = escapeHtml(snapshot.title || 'Lineage — Biblical Family Tree');
  const palette = getActivePalette(snapshot);
  const nodeHeight = getNodeHeight(snapshot.config.nodeDensity);
  const payload = safeJsonForScript({
    title: snapshot.title || 'Lineage',
    nodes: snapshot.nodes,
    unions: snapshot.unions,
    edges: snapshot.edges,
    connectionTypes: snapshot.config.connectionTypes,
    nodeWidth: NODE_WIDTH,
    nodeHeight,
    nodeRadius: snapshot.config.nodeRadius,
    lineWidth: snapshot.config.lineWidth,
    liveUrl: safeUrl,
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<title>${title} — Offline App</title>
<style>
  :root {
    --bg: ${palette.bg};
    --surface: ${palette.surface};
    --ink: ${palette.ink};
    --muted: ${palette.muted};
    --line: ${palette.line};
    --accent: ${palette.accent};
    --accent-ink: ${palette.accentInk};
    --grid: ${palette.grid};
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg); color: var(--ink); overflow: hidden; }
  header { height: 54px; padding: 0 18px; background: var(--surface); border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .brand { font-family: Georgia, serif; font-size: 20px; font-weight: 600; letter-spacing: -0.02em; }
  .controls { display: flex; align-items: center; gap: 8px; }
  input[type="search"] { height: 34px; width: 190px; max-width: 40vw; border-radius: 9px; border: 1px solid var(--line); background: var(--bg); color: var(--ink); padding: 0 10px; font-size: 13px; }
  a.btn, button.btn { height: 34px; padding: 0 12px; border-radius: 9px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 12px; font-weight: 600; text-decoration: none; display: inline-flex; align-items: center; cursor: pointer; }
  a.btn.primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
  #stage { position: relative; width: 100%; height: calc(100% - 54px); background-image: radial-gradient(var(--grid) 1.2px, transparent 1.2px); background-size: 26px 26px; cursor: grab; overflow: hidden; touch-action: none; }
  #stage:active { cursor: grabbing; }
  svg { width: 100%; height: 100%; display: block; }
  #card { position: fixed; right: 16px; bottom: 16px; width: min(320px, calc(100% - 32px)); background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px; box-shadow: 0 12px 32px rgba(0,0,0,0.12); display: none; }
  #card h3 { margin: 0 0 4px; font-family: Georgia, serif; font-size: 20px; }
  #card p { margin: 4px 0; font-size: 13px; color: var(--muted); line-height: 1.45; }
  #closeCard { position: absolute; top: 10px; right: 12px; border: 0; background: transparent; color: var(--muted); font-size: 18px; cursor: pointer; }
</style>
</head>
<body>
<header>
  <div class="brand">${title}</div>
  <div class="controls">
    <input id="q" type="search" placeholder="Search people..." aria-label="Search people" />
    <button class="btn" id="fit" type="button">Fit</button>
    ${safeUrl ? `<a class="btn primary" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">Open Live</a>` : ''}
  </div>
</header>
<div id="stage"><svg id="svg"></svg></div>
<aside id="card" role="dialog" aria-label="Person details">
  <button id="closeCard" type="button" aria-label="Close">&times;</button>
  <h3 id="cName"></h3>
  <p id="cMeta"></p>
  <p id="cNotes"></p>
</aside>
<script>
const DATA = ${payload};
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};
const colorFor = (id) => (DATA.connectionTypes.find(t => t.id === id) || {}).color || '#7C5C38';
const svg = document.getElementById('svg');
const stage = document.getElementById('stage');
const root = el('g');
svg.appendChild(root);

let view = { x: window.innerWidth / 2, y: 120, scale: 0.92 };
const apply = () => root.setAttribute('transform', 'translate(' + view.x + ',' + view.y + ') scale(' + view.scale + ')');
const nodesById = new Map(DATA.nodes.map(n => [n.id, n]));
const w = DATA.nodeWidth || 190, h = DATA.nodeHeight || 62;

function render(query) {
  root.innerHTML = '';
  const q = (query || '').trim().toLowerCase();
  const godColor = colorFor('creation');
  const godPort = { x: 0, y: 40 };

  // Edges
  for (const e of DATA.edges) {
    const tgt = nodesById.get(e.targetId);
    if (!tgt) continue;
    let s = null;
    if (e.sourceKind === 'god') s = godPort;
    else if (e.sourceKind === 'union') {
      const u = DATA.unions.find(x => x.id === e.sourceId);
      if (u) {
        const a = nodesById.get(u.partnerAId), b = nodesById.get(u.partnerBId);
        if (a && b) s = { x: (a.x + b.x + w) / 2, y: (a.y + b.y + h) / 2 + 8 };
      }
    } else {
      const src = nodesById.get(e.sourceId);
      if (src) s = { x: src.x + w / 2, y: src.y + h };
    }
    if (!s) continue;
    const t = { x: tgt.x + w / 2, y: tgt.y };
    const my = (s.y + t.y) / 2;
    root.appendChild(el('path', {
      d: 'M ' + s.x + ' ' + s.y + ' C ' + s.x + ' ' + my + ', ' + t.x + ' ' + my + ', ' + t.x + ' ' + t.y,
      fill: 'none', stroke: colorFor(e.connectionTypeId), 'stroke-width': DATA.lineWidth || 2
    }));
  }

  // Unions
  for (const u of DATA.unions) {
    const a = nodesById.get(u.partnerAId), b = nodesById.get(u.partnerBId);
    if (!a || !b) continue;
    const left = a.x <= b.x ? a : b, right = a.x <= b.x ? b : a;
    const y = (left.y + right.y + h) / 2;
    const c = colorFor(u.connectionTypeId);
    root.appendChild(el('line', { x1: left.x + w, y1: y, x2: right.x, y2: y, stroke: c, 'stroke-width': (DATA.lineWidth || 2) + 0.3 }));
    root.appendChild(el('circle', { cx: (left.x + w + right.x) / 2, cy: y, r: 6, fill: c, stroke: getComputedStyle(document.documentElement).getPropertyValue('--surface'), 'stroke-width': 2 }));
  }

  // GOD star
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const ang = i * Math.PI / 8 - Math.PI / 2;
    const r = i % 2 === 0 ? 40 : 22;
    pts.push((Math.cos(ang) * r).toFixed(1) + ',' + (Math.sin(ang) * r).toFixed(1));
  }
  root.appendChild(el('polygon', { points: pts.join(' '), fill: 'var(--surface)', stroke: godColor, 'stroke-width': 2.2 }));
  const gt = el('text', { x: 0, y: 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 12, 'font-weight': 700, fill: godColor, 'letter-spacing': '0.16em' });
  gt.textContent = 'GOD';
  root.appendChild(gt);

  // Nodes
  for (const n of DATA.nodes) {
    const hit = !q || n.name.toLowerCase().includes(q) || (n.title || '').toLowerCase().includes(q) || (n.scriptureRefs || '').toLowerCase().includes(q);
    const g = el('g', { opacity: hit ? 1 : 0.25, style: 'cursor:pointer' });
    g.appendChild(el('rect', { x: n.x, y: n.y, width: w, height: h, rx: DATA.nodeRadius || 16, fill: 'var(--surface)', stroke: n.accentColor || 'var(--ink)', 'stroke-width': 2 }));
    const label = el('text', { x: n.x + w / 2, y: n.y + h / 2 + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 17, 'font-weight': 600, fill: 'var(--ink)', 'font-family': 'Georgia, serif' });
    label.textContent = n.name.length > 20 ? n.name.slice(0, 19) + '…' : n.name;
    g.appendChild(label);
    g.addEventListener('click', () => {
      document.getElementById('cName').textContent = n.name;
      document.getElementById('cMeta').textContent = [n.title, n.era, n.scriptureRefs].filter(Boolean).join(' · ') || 'No metadata added yet.';
      document.getElementById('cNotes').textContent = n.notes || '';
      document.getElementById('card').style.display = 'block';
    });
    root.appendChild(g);
  }
  apply();
}

function fit() {
  if (DATA.nodes.length === 0) { view = { x: window.innerWidth / 2, y: 150, scale: 1 }; apply(); return; }
  const xs = [0, ...DATA.nodes.map(n => n.x), ...DATA.nodes.map(n => n.x + w)];
  const ys = [-50, ...DATA.nodes.map(n => n.y), ...DATA.nodes.map(n => n.y + h)];
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = Math.max(0.3, Math.min(1.05, Math.min((window.innerWidth - 80) / Math.max(240, maxX - minX), (window.innerHeight - 130) / Math.max(240, maxY - minY))));
  view = { scale, x: window.innerWidth / 2 - ((minX + maxX) / 2) * scale, y: (window.innerHeight - 54) / 2 - ((minY + maxY) / 2) * scale };
  apply();
}

let drag = null;
stage.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('g[style]')) return; drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; });
window.addEventListener('pointermove', (e) => { if (!drag) return; view.x = drag.vx + e.clientX - drag.x; view.y = drag.vy + e.clientY - drag.y; apply(); });
window.addEventListener('pointerup', () => drag = null);
stage.addEventListener('wheel', (e) => { e.preventDefault(); const f = Math.exp(-e.deltaY * 0.0014); view.scale = Math.max(0.22, Math.min(2.6, view.scale * f)); apply(); }, { passive: false });
document.getElementById('q').addEventListener('input', (e) => render(e.target.value));
document.getElementById('fit').addEventListener('click', fit);
document.getElementById('closeCard').addEventListener('click', () => document.getElementById('card').style.display = 'none');
render('');
fit();
</script>
</body>
</html>
`;
}

export function buildWindowsUrlShortcut(liveUrl: string): string {
  const url = sanitizeHttpUrl(liveUrl) || 'https://github.com';
  return `[InternetShortcut]\r\nURL=${url}\r\nIconIndex=0\r\n`;
}

export function buildMacCommandLauncher(liveUrl: string): string {
  const url = sanitizeHttpUrl(liveUrl) || 'https://github.com';
  return `#!/usr/bin/env bash
# Double-click on macOS to open Lineage as a standalone app window
URL="${url}"
if [ -d "/Applications/Google Chrome.app" ]; then
  open -na "Google Chrome" --args --app="$URL"
elif [ -d "/Applications/Microsoft Edge.app" ]; then
  open -na "Microsoft Edge" --args --app="$URL"
elif [ -d "/Applications/Brave Browser.app" ]; then
  open -na "Brave Browser" --args --app="$URL"
else
  open "$URL"
fi
`;
}

export function buildLinuxDesktopEntry(liveUrl: string): string {
  const url = sanitizeHttpUrl(liveUrl) || 'https://github.com';
  return `[Desktop Entry]
Version=1.0
Type=Application
Name=Lineage
Comment=Biblical Family Tree Canvas
Exec=sh -c 'command -v google-chrome >/dev/null && google-chrome --app="${url}" || command -v chromium >/dev/null && chromium --app="${url}" || xdg-open "${url}"'
Terminal=false
Categories=Education;Utility;
`;
}

export function buildWebAppManifestJson(liveUrl: string): string {
  const url = sanitizeHttpUrl(liveUrl) || 'https://github.com';
  const base = url.endsWith('/') ? url : `${url}/`;
  return JSON.stringify(
    {
      id: base,
      name: 'Lineage — Biblical Family Tree',
      short_name: 'Lineage',
      description:
        'A customizable, cloud-synced interactive family tree canvas for researching and mapping every person in the Bible together.',
      start_url: base,
      scope: base,
      display: 'standalone',
      theme_color: '#FAF9F6',
      background_color: '#FAF9F6',
      icons: [
        { src: `${base}pwa-192x192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: `${base}pwa-512x512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
        {
          src: `${base}pwa-maskable-512x512.png`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    null,
    2
  );
}

export function buildGitHubPagesWorkflowYaml(): string {
  return `name: Deploy Lineage to GitHub Pages

on:
  push:
    branches:
      - main
      - master
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Configure GitHub Pages
        id: pages
        uses: actions/configure-pages@v5

      - name: Install dependencies
        run: |
          if [ -f package-lock.json ]; then
            npm ci --legacy-peer-deps --no-audit --no-fund
          else
            npm install --legacy-peer-deps --no-audit --no-fund
          fi

      - name: Build static site for GitHub Pages
        env:
          PAGES_BASE_PATH: \${{ steps.pages.outputs.base_path }}
          REPO_NAME: \${{ github.event.repository.name }}
        run: |
          if [ -n "$PAGES_BASE_PATH" ]; then
            BASE_PATH="$PAGES_BASE_PATH"
          else
            case "$REPO_NAME" in
              *.github.io) BASE_PATH="/" ;;
              *) BASE_PATH="/$REPO_NAME/" ;;
            esac
          fi
          case "$BASE_PATH" in
            */) ;;
            *) BASE_PATH="$BASE_PATH/" ;;
          esac
          echo "Using VITE_BASE_PATH=$BASE_PATH"
          VITE_BASE_PATH="$BASE_PATH" npm run build
          cp dist/index.html dist/404.html
          touch dist/.nojekyll

      - name: Upload Pages artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist

  deploy:
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
`;
}

export function buildGitHubPagesScriptSh(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Optional one-command GitHub Pages deploy script for Lineage
# Usage: bash scripts/deploy-gh-pages.sh [repo-name]

if [ ! -d node_modules ]; then
  npm install --legacy-peer-deps --no-audit --no-fund
fi

REPO_NAME="\${1:-}"
if [ -z "$REPO_NAME" ] && git remote get-url origin >/dev/null 2>&1; then
  REMOTE_URL="$(git remote get-url origin)"
  REPO_NAME="$(basename -s .git "$REMOTE_URL")"
fi

if [[ "$REPO_NAME" == *.github.io ]] || [ -z "$REPO_NAME" ]; then
  BASE_PATH="/"
else
  BASE_PATH="/$REPO_NAME/"
fi

echo "Building Lineage with VITE_BASE_PATH=$BASE_PATH ..."
VITE_BASE_PATH="$BASE_PATH" npm run build
cp dist/index.html dist/404.html
touch dist/.nojekyll

npx --yes gh-pages -d dist
echo "Deployed to GitHub Pages!"
`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
