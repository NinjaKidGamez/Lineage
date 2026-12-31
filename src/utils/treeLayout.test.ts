import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoLayoutTree,
  buildConnectionPath,
  countDescendants,
  findNearestPortTarget,
  getHiddenNodeIds,
  getPortPosition,
  getUnionGeometry,
  GOD_ANCHOR,
  GOD_STAR_RADIUS,
  resolveAllPortColors,
} from './treeLayout';
import { createBiblicalSeedSnapshot, createEmptyTreeSnapshot } from '../data/biblicalSeed';
import { DEFAULT_CONNECTION_TYPES, NODE_HEIGHT_MINIMAL, NODE_WIDTH } from '../data/connectionTypes';

test('getPortPosition returns exact border midpoints', () => {
  const node = { x: 100, y: 200 };
  assert.deepEqual(getPortPosition(node, 'left', 176, 58), { x: 100, y: 229 });
  assert.deepEqual(getPortPosition(node, 'right', 176, 58), { x: 276, y: 229 });
  assert.deepEqual(getPortPosition(node, 'top', 176, 58), { x: 188, y: 200 });
  assert.deepEqual(getPortPosition(node, 'bottom', 176, 58), { x: 188, y: 258 });
});

test('getUnionGeometry keeps left/right order even when partners are swapped', () => {
  const seed = createBiblicalSeedSnapshot();
  const adam = seed.nodes.find((n) => n.id === 'adam')!;
  const eve = seed.nodes.find((n) => n.id === 'eve')!;

  const g1 = getUnionGeometry(adam, eve, NODE_WIDTH, NODE_HEIGHT_MINIMAL);
  const g2 = getUnionGeometry(eve, adam, NODE_WIDTH, NODE_HEIGHT_MINIMAL);

  assert.equal(g1.leftNode.id, 'adam');
  assert.equal(g2.leftNode.id, 'adam');
  assert.deepEqual(g1.junction, g2.junction);
  assert.equal(g1.junction.x, (adam.x + NODE_WIDTH + eve.x) / 2);
});

test('buildConnectionPath produces valid SVG paths for flowy, orthogonal, and straight styles', () => {
  const start = { x: 500, y: 109 };
  const end = { x: 600, y: 236 };
  const flowy = buildConnectionPath(start, end, 'flowy', 'vertical');
  const ortho = buildConnectionPath(start, end, 'orthogonal', 'vertical');
  const straight = buildConnectionPath(start, end, 'straight', 'vertical');

  assert.ok(flowy.startsWith('M 500.0 109.0 C '));
  assert.ok(ortho.includes('Q '));
  assert.equal(straight, 'M 500.0 109.0 L 600.0 236.0');
});

test('resolveAllPortColors assigns union and lineage colors to exact node ports', () => {
  const seed = createBiblicalSeedSnapshot();
  const ports = resolveAllPortColors(
    seed.nodes,
    seed.unions,
    seed.edges,
    DEFAULT_CONNECTION_TYPES,
    NODE_WIDTH,
    NODE_HEIGHT_MINIMAL
  );

  // Adam right port has Marriage / Union color
  assert.deepEqual(ports['adam'].right, ['#B45309']);
  // Eve left port has Marriage / Union color
  assert.deepEqual(ports['eve'].left, ['#B45309']);
  // Seth top port has Line of Promise color
  assert.deepEqual(ports['seth'].top, ['#9333EA']);
  // Cain top port has Parent to Child color
  assert.deepEqual(ports['cain'].top, ['#2563EB']);
  // Unconnected Adam left & top stay empty (hollow circle)
  assert.deepEqual(ports['adam'].left, []);
  assert.deepEqual(ports['adam'].top, []);
});

test('getHiddenNodeIds collapses descendants when root node is collapsed', () => {
  const seed = createBiblicalSeedSnapshot();
  const updatedNodes = seed.nodes.map((n) =>
    n.id === 'adam' ? { ...n, collapsed: true } : n
  );
  const hidden = getHiddenNodeIds(updatedNodes, seed.unions, seed.edges);
  assert.equal(hidden.has('cain'), true);
  assert.equal(hidden.has('seth'), true);
  assert.equal(hidden.has('noah'), true);
  assert.equal(hidden.has('adam'), false);
  assert.equal(hidden.has('eve'), false);

  const count = countDescendants('adam', seed.unions, seed.edges);
  assert.ok(count > 10);
});

test('autoLayoutTree orders generations monotonically downward without overlap', () => {
  const seed = createBiblicalSeedSnapshot();
  const laid = autoLayoutTree(
    seed.nodes,
    seed.unions,
    seed.edges,
    NODE_WIDTH,
    NODE_HEIGHT_MINIMAL
  );
  const byId = new Map(laid.map((n) => [n.id, n]));

  assert.equal(byId.get('adam')!.y, byId.get('eve')!.y);
  assert.ok(byId.get('adam')!.y > GOD_ANCHOR.y + GOD_STAR_RADIUS);
  assert.ok(byId.get('seth')!.y > byId.get('adam')!.y);
  assert.ok(byId.get('noah')!.y > byId.get('seth')!.y);
  assert.ok(byId.get('jesus')!.y > byId.get('david')!.y);

  // No two nodes occupy identical bounding box
  for (let i = 0; i < laid.length; i++) {
    for (let j = i + 1; j < laid.length; j++) {
      const a = laid[i];
      const b = laid[j];
      const sameRow = Math.abs(a.y - b.y) < NODE_HEIGHT_MINIMAL;
      const horizOverlap = Math.abs(a.x - b.x) < NODE_WIDTH;
      assert.equal(
        sameRow && horizOverlap,
        false,
        `Overlap detected between ${a.name} and ${b.name}`
      );
    }
  }
});

test('createEmptyTreeSnapshot starts with zero nodes, unions, and edges', () => {
  const empty = createEmptyTreeSnapshot();
  assert.equal(empty.nodes.length, 0);
  assert.equal(empty.unions.length, 0);
  assert.equal(empty.edges.length, 0);
  assert.ok(empty.config.connectionTypes.some((ct) => ct.id === 'creation'));
});

test('findNearestPortTarget snaps to closest port excluding source node', () => {
  const seed = createBiblicalSeedSnapshot();
  const adam = seed.nodes.find((n) => n.id === 'adam')!;
  const eve = seed.nodes.find((n) => n.id === 'eve')!;
  const eveLeft = getPortPosition(eve, 'left', NODE_WIDTH, NODE_HEIGHT_MINIMAL);

  const nearEve = findNearestPortTarget(
    { x: eveLeft.x + 12, y: eveLeft.y - 6 },
    [adam, eve],
    adam.id,
    NODE_WIDTH,
    NODE_HEIGHT_MINIMAL,
    46
  );
  assert.ok(nearEve);
  assert.equal(nearEve.personId, eve.id);
  assert.equal(nearEve.port, 'left');

  // Excludes source person even if cursor is directly over their own port
  const adamRight = getPortPosition(adam, 'right', NODE_WIDTH, NODE_HEIGHT_MINIMAL);
  const selfExcluded = findNearestPortTarget(
    adamRight,
    [adam],
    adam.id,
    NODE_WIDTH,
    NODE_HEIGHT_MINIMAL,
    46
  );
  assert.equal(selfExcluded, null);

  // Far away returns null
  const far = findNearestPortTarget(
    { x: 9999, y: 9999 },
    [adam, eve],
    null,
    NODE_WIDTH,
    NODE_HEIGHT_MINIMAL,
    46
  );
  assert.equal(far, null);
});
