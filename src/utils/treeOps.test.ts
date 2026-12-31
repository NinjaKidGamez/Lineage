import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addChildToUnion,
  addPersonFromGod,
  addRelativeToPerson,
  addSpouseToPerson,
  deletePersonFromTree,
  filterPeople,
  inferConnectionTypeId,
  wouldCreateDuplicateEdge,
} from './treeOps';
import { buildCustomCursorSet } from './cursor';
import { buildCustomThemeVars, CUSTOM_THEME_CSS_KEYS } from './themeColors';
import {
  buildGitHubPagesScriptSh,
  buildGitHubPagesWorkflowYaml,
  buildLinuxDesktopEntry,
  buildMacCommandLauncher,
  buildStandaloneHtmlApp,
  buildWebAppManifestJson,
  buildWindowsUrlShortcut,
} from './appDownloads';
import {
  buildBibleGatewayUrl,
  isValidEntityId,
  isValidShareCode,
  normalizeShareCode,
  parseScriptureReferences,
} from './validation';
import { createBiblicalSeedSnapshot, createEmptyTreeSnapshot } from '../data/biblicalSeed';
import { NODE_HEIGHT_MINIMAL } from '../data/connectionTypes';

const actor = { name: 'Karson', color: '#7C5C38' };

test('addChildToUnion creates linked child node connected from union junction', () => {
  const seed = createBiblicalSeedSnapshot();
  const result = addChildToUnion(
    seed,
    'u-david-bathsheba',
    'Nathan',
    'parent-child',
    actor,
    NODE_HEIGHT_MINIMAL,
    123456
  );
  assert.ok(result);
  assert.equal(result.newNode.name, 'Nathan');
  assert.equal(result.newNode.createdBy, 'Karson');
  assert.equal(result.newEdge.sourceKind, 'union');
  assert.equal(result.newEdge.sourceId, 'u-david-bathsheba');
  assert.equal(result.newEdge.targetId, result.newNode.id);
  assert.equal(result.snapshot.nodes.length, seed.nodes.length + 1);
});

test('addSpouseToPerson creates partner and union junction', () => {
  const seed = createBiblicalSeedSnapshot();
  const result = addSpouseToPerson(seed, 'enoch', 'Edna', 'spouse', actor, 123456);
  assert.ok(result);
  assert.equal(result.newNode.name, 'Edna');
  assert.equal(result.newUnion.connectionTypeId, 'spouse');
  assert.equal(result.snapshot.unions.length, seed.unions.length + 1);
});

test('addRelativeToPerson links parent above and sibling beside', () => {
  const seed = createBiblicalSeedSnapshot();
  const parentRes = addRelativeToPerson(
    seed,
    'enoch',
    'parent',
    'Jared',
    'messianic',
    actor,
    NODE_HEIGHT_MINIMAL
  );
  assert.ok(parentRes);
  const enoch = seed.nodes.find((n) => n.id === 'enoch')!;
  assert.ok(parentRes.newNode.y < enoch.y);
  assert.equal(parentRes.newEdge.targetId, 'enoch');
  assert.equal(parentRes.newEdge.sourceId, parentRes.newNode.id);

  const sibRes = addRelativeToPerson(
    seed,
    'abel',
    'sibling',
    'Awan',
    'sibling',
    actor,
    NODE_HEIGHT_MINIMAL
  );
  assert.ok(sibRes);
  assert.equal(sibRes.newEdge.sourcePort, 'right');
  assert.equal(sibRes.newEdge.targetPort, 'left');
});

test('deletePersonFromTree cascades unions and edges cleanly', () => {
  const seed = createBiblicalSeedSnapshot();
  const cleaned = deletePersonFromTree(seed, 'adam');
  assert.equal(cleaned.nodes.some((n) => n.id === 'adam'), false);
  assert.equal(cleaned.unions.some((u) => u.id === 'u-adam-eve'), false);
  assert.equal(cleaned.edges.some((e) => e.sourceId === 'u-adam-eve'), false);
});

test('filterPeople filters by query, era, and testament', () => {
  const seed = createBiblicalSeedSnapshot();
  assert.ok(filterPeople(seed.nodes, 'abraham', 'all', 'all').some((n) => n.id === 'abraham'));
  assert.ok(filterPeople(seed.nodes, 'Genesis 4', 'all', 'all').some((n) => n.id === 'cain'));
  assert.ok(
    filterPeople(seed.nodes, '', 'Gospels', 'new').every((n) => n.testament === 'new')
  );
});

test('wouldCreateDuplicateEdge prevents redundant links', () => {
  const seed = createBiblicalSeedSnapshot();
  assert.equal(wouldCreateDuplicateEdge(seed.edges, 'u-adam-eve', 'union', 'cain'), true);
  assert.equal(wouldCreateDuplicateEdge(seed.edges, 'u-adam-eve', 'union', 'david'), false);
});

test('validation helpers enforce blueprint formats and safe links', () => {
  assert.equal(isValidEntityId('adam-1_test'), true);
  assert.equal(isValidEntityId('bad/id space'), false);
  assert.equal(isValidShareCode('AB34CD78'), true);
  assert.equal(isValidShareCode('short'), false);
  assert.equal(normalizeShareCode('ab-34 cd!'), 'AB34CD');
  assert.deepEqual(parseScriptureReferences('Genesis 1:1, Luke 3:38; John 1:1'), [
    'Genesis 1:1',
    'Luke 3:38',
    'John 1:1',
  ]);
  assert.ok(buildBibleGatewayUrl('Genesis 1:1').startsWith('https://www.biblegateway.com/'));
});

test('addPersonFromGod creates first two people side-by-side beneath GOD with gold creation edges', () => {
  const empty = createEmptyTreeSnapshot();
  const first = addPersonFromGod(empty, 'Adam', actor, NODE_HEIGHT_MINIMAL, 1000);
  assert.equal(first.newNode.name, 'Adam');
  assert.equal(first.newEdge.sourceKind, 'god');
  assert.equal(first.newEdge.connectionTypeId, 'creation');
  assert.equal(first.newEdge.targetId, first.newNode.id);
  assert.equal(first.snapshot.nodes.length, 1);

  const second = addPersonFromGod(first.snapshot, 'Eve', actor, NODE_HEIGHT_MINIMAL, 2000);
  assert.equal(second.newNode.name, 'Eve');
  assert.equal(second.newEdge.sourceKind, 'god');
  assert.equal(second.newEdge.connectionTypeId, 'creation');
  assert.equal(second.snapshot.nodes.length, 2);
  assert.equal(second.newNode.y, first.newNode.y);
  assert.ok(second.newNode.x > first.newNode.x);
});

test('inferConnectionTypeId auto-picks the right connection type for each intent', () => {
  const empty = createEmptyTreeSnapshot();
  const types = empty.config.connectionTypes;
  assert.equal(inferConnectionTypeId(types, 'creation'), 'creation');
  assert.equal(inferConnectionTypeId(types, 'union'), 'spouse');
  assert.equal(inferConnectionTypeId(types, 'parent-child'), 'parent-child');
  assert.equal(inferConnectionTypeId(types, 'sibling'), 'sibling');
  assert.equal(inferConnectionTypeId(types, 'relation'), 'sibling');
});

test('buildCustomCursorSet returns contrasting arrow, pointer, and crosshair data URIs', () => {
  assert.equal(buildCustomCursorSet(''), null);
  assert.equal(buildCustomCursorSet('not-a-color'), null);

  const dark = buildCustomCursorSet('#2563EB');
  assert.ok(dark);
  assert.ok(dark.defaultCursor.includes('data:image/svg+xml'));
  assert.ok(dark.defaultCursor.includes('%232563EB'));
  assert.ok(dark.defaultCursor.includes('%23FFFFFF')); // white outline on dark color

  const light = buildCustomCursorSet('#FDE047');
  assert.ok(light);
  assert.ok(light.crosshairCursor.includes('%231C1917')); // dark outline on light color
});

test('buildCustomThemeVars emits all CSS vars with automatic accent contrast and dark-mode lines', () => {
  const darkVars = buildCustomThemeVars({
    bg: '#111827',
    surface: '#1E293B',
    accent: '#FDE047',
    ink: '#F8FAFC',
  });
  for (const key of CUSTOM_THEME_CSS_KEYS) {
    assert.ok(darkVars[key], `missing CSS variable ${key}`);
  }
  assert.equal(darkVars['--canvas-bg'], '#111827');
  assert.equal(darkVars['--node-bg'], '#1E293B');
  assert.equal(darkVars['--accent-ink'], '#17151A'); // dark text on bright yellow accent
  assert.ok(darkVars['--canvas-grid'].includes('0.14'));

  const lightVars = buildCustomThemeVars({
    bg: '#F4F1FA',
    surface: '#FFFFFF',
    accent: '#6D28D9',
    ink: '#221C2E',
  });
  assert.equal(lightVars['--accent-ink'], '#FFFFFF'); // white text on deep purple accent
  assert.ok(lightVars['--canvas-grid'].includes('0.11'));
});

test('appDownloads generates safe standalone HTML, OS launchers, manifest, and GitHub Pages scripts', () => {
  const seed = createBiblicalSeedSnapshot();
  const xssTitle = 'Test <script>alert(1)</script> & Tree';
  const html = buildStandaloneHtmlApp({ ...seed, title: xssTitle }, 'https://example.com/lineage/');
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('\\u003cscript\\u003ealert(1)\\u003c/script\\u003e'));
  assert.ok(html.includes('Open Live'));

  assert.ok(buildWindowsUrlShortcut('https://example.com/lineage').includes('[InternetShortcut]'));
  assert.ok(buildMacCommandLauncher('https://example.com/lineage').includes('--app='));
  assert.ok(buildLinuxDesktopEntry('https://example.com/lineage').includes('[Desktop Entry]'));

  const manifest = JSON.parse(buildWebAppManifestJson('https://example.com/lineage'));
  assert.equal(manifest.short_name, 'Lineage');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.icons.length, 3);
  assert.equal(manifest.icons[2].purpose, 'maskable');

  const yml = buildGitHubPagesWorkflowYaml();
  assert.ok(yml.includes('actions/configure-pages@v5'));
  assert.ok(yml.includes('--legacy-peer-deps'));
  assert.ok(yml.includes('.nojekyll'));
  assert.ok(yml.includes('actions/deploy-pages@v4'));
  assert.ok(yml.includes('VITE_BASE_PATH'));
  assert.ok(buildGitHubPagesScriptSh().includes('gh-pages -d dist'));
});
