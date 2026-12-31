import type {
  ConnectionTypeDef,
  LineStyleId,
  PersonNode,
  PortSide,
  TreeEdge,
  UnionNode,
} from '../types/tree';

export interface Point {
  x: number;
  y: number;
}

export const GOD_NODE_ID = 'god-origin';
export const GOD_ANCHOR: Point = { x: 0, y: 0 };
export const GOD_STAR_RADIUS = 44;
export const GOD_PORT_BOTTOM: Point = { x: GOD_ANCHOR.x, y: GOD_ANCHOR.y + GOD_STAR_RADIUS + 4 };

export interface SnapPortTarget {
  personId: string;
  port: 'left' | 'top' | 'right';
  point: Point;
  distance: number;
}

export function findNearestPortTarget(
  worldPoint: Point,
  nodes: PersonNode[],
  excludePersonId: string | null,
  width: number,
  height: number,
  maxDistance = 42
): SnapPortTarget | null {
  let best: SnapPortTarget | null = null;
  for (const node of nodes) {
    if (node.id === excludePersonId) continue;
    const ports: ('left' | 'top' | 'right')[] = ['left', 'top', 'right'];
    for (const port of ports) {
      const pt = getPortPosition(node, port, width, height);
      const dist = Math.hypot(worldPoint.x - pt.x, worldPoint.y - pt.y);
      if (dist <= maxDistance && (!best || dist < best.distance)) {
        best = { personId: node.id, port, point: pt, distance: dist };
      }
    }
  }
  return best;
}

export interface UnionGeometry {
  leftNode: PersonNode;
  rightNode: PersonNode;
  leftPort: Point;
  rightPort: Point;
  junction: Point;
  leftNodePortSide: 'left' | 'right';
  rightNodePortSide: 'left' | 'right';
}

export interface NodePortColors {
  left: string[];
  top: string[];
  right: string[];
}

export function getPortPosition(
  node: Pick<PersonNode, 'x' | 'y'>,
  port: PortSide,
  width: number,
  height: number
): Point {
  switch (port) {
    case 'left':
      return { x: node.x, y: node.y + height / 2 };
    case 'right':
      return { x: node.x + width, y: node.y + height / 2 };
    case 'top':
      return { x: node.x + width / 2, y: node.y };
    case 'bottom':
      return { x: node.x + width / 2, y: node.y + height };
  }
}

export function getUnionGeometry(
  nodeA: PersonNode,
  nodeB: PersonNode,
  width: number,
  height: number
): UnionGeometry {
  const isALeft = nodeA.x + width / 2 <= nodeB.x + width / 2;
  const leftNode = isALeft ? nodeA : nodeB;
  const rightNode = isALeft ? nodeB : nodeA;

  const leftPort = getPortPosition(leftNode, 'right', width, height);
  const rightPort = getPortPosition(rightNode, 'left', width, height);

  // If nodes overlap horizontally, fall back cleanly to center-to-center midpoint
  const junction: Point = {
    x: (leftPort.x + rightPort.x) / 2,
    y: (leftPort.y + rightPort.y) / 2,
  };

  return {
    leftNode,
    rightNode,
    leftPort,
    rightPort,
    junction,
    leftNodePortSide: 'right',
    rightNodePortSide: 'left',
  };
}

export function buildConnectionPath(
  start: Point,
  end: Point,
  style: LineStyleId,
  orientation: 'vertical' | 'horizontal' | 'auto' = 'auto'
): string {
  if (style === 'straight') {
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  }

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const mode =
    orientation === 'auto'
      ? Math.abs(dy) >= Math.abs(dx) * 0.6
        ? 'vertical'
        : 'horizontal'
      : orientation;

  if (style === 'orthogonal') {
    if (mode === 'vertical') {
      if (Math.abs(dx) < 2) {
        return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
      }
      const midY = start.y + dy * 0.5;
      const r = Math.min(14, Math.abs(dx) / 2, Math.abs(dy) / 2);
      const sx = dx > 0 ? 1 : -1;
      const sy = dy > 0 ? 1 : -1;
      return [
        `M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`,
        `L ${start.x.toFixed(1)} ${(midY - r * sy).toFixed(1)}`,
        `Q ${start.x.toFixed(1)} ${midY.toFixed(1)} ${(start.x + r * sx).toFixed(1)} ${midY.toFixed(1)}`,
        `L ${(end.x - r * sx).toFixed(1)} ${midY.toFixed(1)}`,
        `Q ${end.x.toFixed(1)} ${midY.toFixed(1)} ${end.x.toFixed(1)} ${(midY + r * sy).toFixed(1)}`,
        `L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
      ].join(' ');
    } else {
      if (Math.abs(dy) < 2) {
        return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
      }
      const midX = start.x + dx * 0.5;
      const r = Math.min(14, Math.abs(dx) / 2, Math.abs(dy) / 2);
      const sx = dx > 0 ? 1 : -1;
      const sy = dy > 0 ? 1 : -1;
      return [
        `M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`,
        `L ${(midX - r * sx).toFixed(1)} ${start.y.toFixed(1)}`,
        `Q ${midX.toFixed(1)} ${start.y.toFixed(1)} ${midX.toFixed(1)} ${(start.y + r * sy).toFixed(1)}`,
        `L ${midX.toFixed(1)} ${(end.y - r * sy).toFixed(1)}`,
        `Q ${midX.toFixed(1)} ${end.y.toFixed(1)} ${(midX + r * sx).toFixed(1)} ${end.y.toFixed(1)}`,
        `L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
      ].join(' ');
    }
  }

  // Smooth flowy cubic Bezier
  if (mode === 'vertical') {
    const pull = Math.max(42, Math.abs(dy) * 0.52);
    const c1y = start.y + (dy >= 0 ? pull : -pull);
    const c2y = end.y - (dy >= 0 ? pull : -pull);
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${start.x.toFixed(1)} ${c1y.toFixed(1)}, ${end.x.toFixed(1)} ${c2y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  } else {
    const pull = Math.max(40, Math.abs(dx) * 0.48);
    const c1x = start.x + (dx >= 0 ? pull : -pull);
    const c2x = end.x - (dx >= 0 ? pull : -pull);
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1x.toFixed(1)} ${start.y.toFixed(1)}, ${c2x.toFixed(1)} ${end.y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  }
}

export function getConnectionColor(
  connectionTypeId: string,
  connectionTypes: ConnectionTypeDef[]
): string {
  return (
    connectionTypes.find((t) => t.id === connectionTypeId)?.color ?? '#6B7280'
  );
}

function pushUnique(arr: string[], color: string) {
  if (!arr.includes(color)) arr.push(color);
}

export function resolveAllPortColors(
  nodes: PersonNode[],
  unions: UnionNode[],
  edges: TreeEdge[],
  connectionTypes: ConnectionTypeDef[],
  width: number,
  height: number
): Record<string, NodePortColors> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const result: Record<string, NodePortColors> = {};

  for (const n of nodes) {
    result[n.id] = { left: [], top: [], right: [] };
  }

  for (const u of unions) {
    const a = byId.get(u.partnerAId);
    const b = byId.get(u.partnerBId);
    if (!a || !b) continue;
    const color = getConnectionColor(u.connectionTypeId, connectionTypes);
    const geom = getUnionGeometry(a, b, width, height);
    pushUnique(result[geom.leftNode.id][geom.leftNodePortSide], color);
    pushUnique(result[geom.rightNode.id][geom.rightNodePortSide], color);
  }

  for (const e of edges) {
    const color = getConnectionColor(e.connectionTypeId, connectionTypes);

    if (e.sourceKind === 'person' && result[e.sourceId]) {
      const mappedPort = e.sourcePort === 'bottom' ? 'top' : e.sourcePort;
      if (e.sourcePort !== 'bottom') {
        pushUnique(result[e.sourceId][mappedPort], color);
      }
    }

    if (result[e.targetId]) {
      const mappedTarget = e.targetPort === 'bottom' ? 'top' : e.targetPort;
      pushUnique(result[e.targetId][mappedTarget], color);
    }
  }

  return result;
}

export function getHiddenNodeIds(
  nodes: PersonNode[],
  unions: UnionNode[],
  edges: TreeEdge[]
): Set<string> {
  const collapsedRoots = new Set(nodes.filter((n) => n.collapsed).map((n) => n.id));
  if (collapsedRoots.size === 0) return new Set();

  // Build adjacency: person -> direct children + children via any union
  const childrenBySource = new Map<string, string[]>();
  const unionPartners = new Map<string, string[]>();

  for (const u of unions) {
    const listA = unionPartners.get(u.partnerAId) ?? [];
    listA.push(u.id);
    unionPartners.set(u.partnerAId, listA);

    const listB = unionPartners.get(u.partnerBId) ?? [];
    listB.push(u.id);
    unionPartners.set(u.partnerBId, listB);
  }

  for (const e of edges) {
    if (e.targetPort === 'top' || e.sourcePort === 'bottom') {
      const list = childrenBySource.get(e.sourceId) ?? [];
      list.push(e.targetId);
      childrenBySource.set(e.sourceId, list);
    }
  }

  const hidden = new Set<string>();
  const queue: string[] = [];

  const enqueueDescendants = (personId: string) => {
    for (const childId of childrenBySource.get(personId) ?? []) {
      if (!hidden.has(childId) && !collapsedRoots.has(childId)) {
        hidden.add(childId);
        queue.push(childId);
      }
    }
    for (const unionId of unionPartners.get(personId) ?? []) {
      for (const childId of childrenBySource.get(unionId) ?? []) {
        if (!hidden.has(childId) && !collapsedRoots.has(childId)) {
          hidden.add(childId);
          queue.push(childId);
        }
      }
    }
  };

  for (const rootId of collapsedRoots) {
    enqueueDescendants(rootId);
  }

  const visited = new Set<string>(collapsedRoots);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    enqueueDescendants(cur);
  }

  return hidden;
}

export function countDescendants(
  personId: string,
  unions: UnionNode[],
  edges: TreeEdge[]
): number {
  const childrenBySource = new Map<string, string[]>();
  const unionIdsByPerson = new Map<string, string[]>();

  for (const u of unions) {
    unionIdsByPerson.set(u.partnerAId, [...(unionIdsByPerson.get(u.partnerAId) ?? []), u.id]);
    unionIdsByPerson.set(u.partnerBId, [...(unionIdsByPerson.get(u.partnerBId) ?? []), u.id]);
  }
  for (const e of edges) {
    if (e.targetPort === 'top' || e.sourcePort === 'bottom') {
      childrenBySource.set(e.sourceId, [...(childrenBySource.get(e.sourceId) ?? []), e.targetId]);
    }
  }

  const seen = new Set<string>();
  const stack: string[] = [personId];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    for (const child of childrenBySource.get(cur) ?? []) {
      if (!seen.has(child) && child !== personId) {
        seen.add(child);
        stack.push(child);
      }
    }
    for (const uid of unionIdsByPerson.get(cur) ?? []) {
      for (const child of childrenBySource.get(uid) ?? []) {
        if (!seen.has(child) && child !== personId) {
          seen.add(child);
          stack.push(child);
        }
      }
    }
  }
  return seen.size;
}

export function autoLayoutTree(
  nodes: PersonNode[],
  unions: UnionNode[],
  edges: TreeEdge[],
  nodeWidth: number,
  nodeHeight: number
): PersonNode[] {
  if (nodes.length === 0) return nodes;

  const HORIZ_GAP = 72;
  const COUPLE_GAP = 104;
  const ROW_GAP = nodeHeight + 102;
  const byId = new Map(nodes.map((n) => [n.id, n]));

  // Map person -> parents
  const parentPersons = new Map<string, string[]>();
  const unionMap = new Map(unions.map((u) => [u.id, u]));

  for (const e of edges) {
    if (e.sourceKind === 'union') {
      const u = unionMap.get(e.sourceId);
      if (!u) continue;
      const list = parentPersons.get(e.targetId) ?? [];
      list.push(u.partnerAId, u.partnerBId);
      parentPersons.set(e.targetId, list);
    } else if (e.sourcePort === 'bottom' || e.targetPort === 'top') {
      const list = parentPersons.get(e.targetId) ?? [];
      list.push(e.sourceId);
      parentPersons.set(e.targetId, list);
    }
  }

  // Assign generation levels via fixed-point iteration (cycle-safe)
  const level = new Map<string, number>();
  for (const n of nodes) level.set(n.id, 0);

  for (let iter = 0; iter < nodes.length + 2; iter++) {
    let changed = false;
    for (const n of nodes) {
      const parents = parentPersons.get(n.id) ?? [];
      for (const pId of parents) {
        if (!byId.has(pId)) continue;
        const nextLevel = (level.get(pId) ?? 0) + 1;
        if (nextLevel > (level.get(n.id) ?? 0) && nextLevel < nodes.length + 5) {
          level.set(n.id, nextLevel);
          changed = true;
        }
      }
    }
    // Keep union partners on the same row (take max level)
    for (const u of unions) {
      if (!byId.has(u.partnerAId) || !byId.has(u.partnerBId)) continue;
      const la = level.get(u.partnerAId) ?? 0;
      const lb = level.get(u.partnerBId) ?? 0;
      const maxL = Math.max(la, lb);
      if (la !== maxL) {
        level.set(u.partnerAId, maxL);
        changed = true;
      }
      if (lb !== maxL) {
        level.set(u.partnerBId, maxL);
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Group nodes by row
  const rows = new Map<number, PersonNode[]>();
  for (const n of nodes) {
    const l = level.get(n.id) ?? 0;
    const row = rows.get(l) ?? [];
    row.push(n);
    rows.set(l, row);
  }

  // Sort each row so union partners sit adjacent and children center near their parents
  const positions = new Map<string, Point>();
  const sortedLevels = [...rows.keys()].sort((a, b) => a - b);

  // Build quick neighbor map for spouse adjacency
  const spouseAdj = new Map<string, string[]>();
  for (const u of unions) {
    spouseAdj.set(u.partnerAId, [...(spouseAdj.get(u.partnerAId) ?? []), u.partnerBId]);
    spouseAdj.set(u.partnerBId, [...(spouseAdj.get(u.partnerBId) ?? []), u.partnerAId]);
  }

  for (const l of sortedLevels) {
    const rowNodes = rows.get(l) ?? [];
    // Compute ideal X hint from parents (or original x for root row)
    const hint = new Map<string, number>();
    for (const n of rowNodes) {
      const parents = (parentPersons.get(n.id) ?? []).filter((pid) => positions.has(pid));
      if (parents.length > 0) {
        const avg =
          parents.reduce((sum, pid) => sum + (positions.get(pid)?.x ?? 0), 0) / parents.length;
        hint.set(n.id, avg);
      } else {
        hint.set(n.id, n.x);
      }
    }

    const rowIds = new Set(rowNodes.map((n) => n.id));
    rowNodes.sort((a, b) => (hint.get(a.id) ?? 0) - (hint.get(b.id) ?? 0));

    // Order into contiguous spouse chains
    const placedInOrder: PersonNode[] = [];
    const seen = new Set<string>();
    for (const n of rowNodes) {
      if (seen.has(n.id)) continue;
      placedInOrder.push(n);
      seen.add(n.id);
      const queue = [...(spouseAdj.get(n.id) ?? [])];
      while (queue.length > 0) {
        const sId = queue.shift()!;
        if (seen.has(sId) || !rowIds.has(sId)) continue;
        const sNode = byId.get(sId);
        if (!sNode) continue;
        seen.add(sId);
        placedInOrder.push(sNode);
        for (const nextS of spouseAdj.get(sId) ?? []) {
          if (!seen.has(nextS) && rowIds.has(nextS)) queue.push(nextS);
        }
      }
    }

    // Measure total row width
    let totalWidth = 0;
    for (let i = 0; i < placedInOrder.length; i++) {
      totalWidth += nodeWidth;
      if (i < placedInOrder.length - 1) {
        const a = placedInOrder[i].id;
        const b = placedInOrder[i + 1].id;
        const isPair = (spouseAdj.get(a) ?? []).includes(b);
        totalWidth += isPair ? COUPLE_GAP : HORIZ_GAP;
      }
    }

    let cursorX = -totalWidth / 2;
    const rowY = GOD_ANCHOR.y + 150 + l * ROW_GAP;
    for (let i = 0; i < placedInOrder.length; i++) {
      const node = placedInOrder[i];
      positions.set(node.id, { x: Math.round(cursorX), y: Math.round(rowY) });
      cursorX += nodeWidth;
      if (i < placedInOrder.length - 1) {
        const isPair = (spouseAdj.get(node.id) ?? []).includes(placedInOrder[i + 1].id);
        cursorX += isPair ? COUPLE_GAP : HORIZ_GAP;
      }
    }
  }

  return nodes.map((n) => {
    const pos = positions.get(n.id);
    return pos ? { ...n, x: pos.x, y: pos.y } : n;
  });
}

export function getTreeBounds(
  nodes: PersonNode[],
  width: number,
  height: number
): { minX: number; minY: number; maxX: number; maxY: number } {
  if (nodes.length === 0) {
    return { minX: 0, minY: 0, maxX: 600, maxY: 400 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + width);
    maxY = Math.max(maxY, n.y + height);
  }
  return { minX, minY, maxX, maxY };
}
