import type {
  CollaboratorProfile,
  ConnectionTypeDef,
  PersonNode,
  PortSide,
  TestamentId,
  TreeEdge,
  TreeSnapshot,
  UnionNode,
} from '../types/tree';
import { NODE_WIDTH } from '../data/connectionTypes';
import { GOD_ANCHOR, GOD_NODE_ID } from './treeLayout';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36);
  return `${prefix}-${stamp}-${rand}`;
}

export function inferConnectionTypeId(
  connectionTypes: ConnectionTypeDef[],
  intent: 'creation' | 'union' | 'parent-child' | 'sibling' | 'relation'
): string {
  if (intent === 'creation') {
    return (
      connectionTypes.find((t) => t.id === 'creation')?.id ??
      connectionTypes.find((t) => t.kind === 'lineage')?.id ??
      connectionTypes[0]?.id ??
      'creation'
    );
  }
  if (intent === 'union') {
    return (
      connectionTypes.find((t) => t.id === 'spouse')?.id ??
      connectionTypes.find((t) => t.kind === 'union')?.id ??
      connectionTypes[0]?.id ??
      'spouse'
    );
  }
  if (intent === 'sibling') {
    return (
      connectionTypes.find((t) => t.id === 'sibling')?.id ??
      connectionTypes.find((t) => t.kind === 'relation')?.id ??
      connectionTypes[0]?.id ??
      'sibling'
    );
  }
  if (intent === 'relation') {
    return (
      connectionTypes.find((t) => t.kind === 'relation')?.id ??
      connectionTypes.find((t) => t.kind === 'lineage')?.id ??
      connectionTypes[0]?.id ??
      'sibling'
    );
  }
  return (
    connectionTypes.find((t) => t.id === 'parent-child')?.id ??
    connectionTypes.find((t) => t.kind === 'lineage' && t.id !== 'creation')?.id ??
    connectionTypes.find((t) => t.kind === 'lineage')?.id ??
    connectionTypes[0]?.id ??
    'parent-child'
  );
}

export function addPersonFromGod(
  snapshot: TreeSnapshot,
  name: string,
  actor: CollaboratorProfile,
  nodeHeight: number,
  now = Date.now()
): { snapshot: TreeSnapshot; newNode: PersonNode; newEdge: TreeEdge } {
  const existingGodEdges = snapshot.edges.filter((e) => e.sourceKind === 'god');
  const count = existingGodEdges.length;

  // Center the first two creations cleanly side by side (ready to connect into a union!)
  const pairGap = 112;
  const pairSpacing = NODE_WIDTH + pairGap;
  let targetX = GOD_ANCHOR.x - NODE_WIDTH / 2;
  if (count === 0) {
    targetX = GOD_ANCHOR.x - pairGap / 2 - NODE_WIDTH;
  } else if (count === 1) {
    targetX = GOD_ANCHOR.x + pairGap / 2;
  } else {
    const side = count % 2 === 0 ? -1 : 1;
    const step = Math.floor(count / 2) + 1;
    targetX = GOD_ANCHOR.x - NODE_WIDTH / 2 + side * step * pairSpacing;
  }

  const targetY = GOD_ANCHOR.y + 150 + Math.max(0, nodeHeight - 58) * 0.25;

  const newNode = createPersonNode(
    {
      name,
      x: Math.round(targetX),
      y: Math.round(targetY),
      era: 'Creation & Antediluvian',
      testament: 'old',
    },
    actor,
    now
  );

  const connectionTypeId =
    snapshot.config.connectionTypes.find((t) => t.id === 'creation')?.id ??
    snapshot.config.connectionTypes.find((t) => t.kind === 'lineage')?.id ??
    'creation';

  const newEdge: TreeEdge = {
    id: makeSafeId('e'),
    sourceId: GOD_NODE_ID,
    sourceKind: 'god',
    sourcePort: 'bottom',
    targetId: newNode.id,
    targetPort: 'top',
    connectionTypeId,
    label: '',
    scriptureRef: count === 0 ? 'Genesis 2:7' : count === 1 ? 'Genesis 2:22' : '',
    createdBy: actor.name.slice(0, 60),
    createdAtMs: now,
  };

  return {
    snapshot: {
      ...snapshot,
      nodes: [...snapshot.nodes, newNode],
      edges: [...snapshot.edges, newEdge],
    },
    newNode,
    newEdge,
  };
}

export function createPersonNode(
  input: {
    id?: string;
    name: string;
    x: number;
    y: number;
    era?: string;
    testament?: TestamentId;
    title?: string;
    altName?: string;
    lifespan?: string;
    scriptureRefs?: string;
    notes?: string;
    accentColor?: string;
  },
  actor: CollaboratorProfile,
  now = Date.now()
): PersonNode {
  return {
    id: input.id ?? makeSafeId('p'),
    name: input.name.trim().slice(0, 80) || 'Unnamed Person',
    altName: (input.altName ?? '').slice(0, 120),
    title: (input.title ?? '').slice(0, 120),
    era: (input.era ?? 'Patriarchs').slice(0, 60),
    testament: input.testament ?? 'old',
    lifespan: (input.lifespan ?? '').slice(0, 80),
    scriptureRefs: (input.scriptureRefs ?? '').slice(0, 300),
    notes: (input.notes ?? '').slice(0, 2000),
    accentColor: (input.accentColor ?? '').slice(0, 16),
    x: Math.round(input.x),
    y: Math.round(input.y),
    verified: false,
    collapsed: false,
    createdBy: actor.name.slice(0, 60),
    createdByColor: actor.color.slice(0, 16),
    updatedBy: actor.name.slice(0, 60),
    updatedByColor: actor.color.slice(0, 16),
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export function addChildToUnion(
  snapshot: TreeSnapshot,
  unionId: string,
  childName: string,
  connectionTypeId: string,
  actor: CollaboratorProfile,
  nodeHeight: number,
  now = Date.now()
): { snapshot: TreeSnapshot; newNode: PersonNode; newEdge: TreeEdge } | null {
  const union = snapshot.unions.find((u) => u.id === unionId);
  if (!union) return null;
  const nodeA = snapshot.nodes.find((n) => n.id === union.partnerAId);
  const nodeB = snapshot.nodes.find((n) => n.id === union.partnerBId);
  if (!nodeA || !nodeB) return null;

  const existingChildrenCount = snapshot.edges.filter(
    (e) => e.sourceKind === 'union' && e.sourceId === unionId
  ).length;

  const midX = (nodeA.x + nodeB.x) / 2;
  const baseY = Math.max(nodeA.y, nodeB.y) + nodeHeight + 96;
  const offsetX =
    existingChildrenCount === 0
      ? 0
      : (existingChildrenCount % 2 === 1 ? 1 : -1) *
        Math.ceil(existingChildrenCount / 2) *
        (NODE_WIDTH + 48);

  const newNode = createPersonNode(
    {
      name: childName,
      x: midX + offsetX,
      y: baseY,
      era: nodeA.era || 'Patriarchs',
      testament: nodeA.testament || 'old',
    },
    actor,
    now
  );

  const newEdge: TreeEdge = {
    id: makeSafeId('e'),
    sourceId: unionId,
    sourceKind: 'union',
    sourcePort: 'bottom',
    targetId: newNode.id,
    targetPort: 'top',
    connectionTypeId,
    label: '',
    scriptureRef: '',
    createdBy: actor.name.slice(0, 60),
    createdAtMs: now,
  };

  return {
    snapshot: {
      ...snapshot,
      nodes: [...snapshot.nodes, newNode],
      edges: [...snapshot.edges, newEdge],
    },
    newNode,
    newEdge,
  };
}

export function addSpouseToPerson(
  snapshot: TreeSnapshot,
  personId: string,
  spouseName: string,
  connectionTypeId: string,
  actor: CollaboratorProfile,
  now = Date.now()
): { snapshot: TreeSnapshot; newNode: PersonNode; newUnion: UnionNode } | null {
  const person = snapshot.nodes.find((n) => n.id === personId);
  if (!person) return null;

  const existingUnions = snapshot.unions.filter(
    (u) => u.partnerAId === personId || u.partnerBId === personId
  ).length;
  const side = existingUnions % 2 === 0 ? 1 : -1;
  const dist = NODE_WIDTH + 104;

  const newNode = createPersonNode(
    {
      name: spouseName,
      x: person.x + side * dist,
      y: person.y,
      era: person.era,
      testament: person.testament,
    },
    actor,
    now
  );

  const newUnion: UnionNode = {
    id: makeSafeId('u'),
    partnerAId: side === 1 ? person.id : newNode.id,
    partnerBId: side === 1 ? newNode.id : person.id,
    connectionTypeId,
    scriptureRef: '',
    notes: '',
    createdBy: actor.name.slice(0, 60),
    updatedBy: actor.name.slice(0, 60),
    createdAtMs: now,
    updatedAtMs: now,
  };

  return {
    snapshot: {
      ...snapshot,
      nodes: [...snapshot.nodes, newNode],
      unions: [...snapshot.unions, newUnion],
    },
    newNode,
    newUnion,
  };
}

export function addRelativeToPerson(
  snapshot: TreeSnapshot,
  personId: string,
  relation: 'parent' | 'child' | 'sibling',
  name: string,
  connectionTypeId: string,
  actor: CollaboratorProfile,
  nodeHeight: number,
  now = Date.now()
): { snapshot: TreeSnapshot; newNode: PersonNode; newEdge: TreeEdge } | null {
  const person = snapshot.nodes.find((n) => n.id === personId);
  if (!person) return null;

  const dx = relation === 'sibling' ? NODE_WIDTH + 72 : 0;
  const dy =
    relation === 'parent'
      ? -(nodeHeight + 96)
      : relation === 'child'
        ? nodeHeight + 96
        : 0;

  const newNode = createPersonNode(
    {
      name,
      x: person.x + dx,
      y: person.y + dy,
      era: person.era,
      testament: person.testament,
    },
    actor,
    now
  );

  let sourceId = person.id;
  let targetId = newNode.id;
  let sourcePort: PortSide = 'bottom';
  let targetPort: PortSide = 'top';

  if (relation === 'parent') {
    sourceId = newNode.id;
    targetId = person.id;
    sourcePort = 'bottom';
    targetPort = 'top';
  } else if (relation === 'sibling') {
    sourcePort = 'right';
    targetPort = 'left';
  }

  const newEdge: TreeEdge = {
    id: makeSafeId('e'),
    sourceId,
    sourceKind: 'person',
    sourcePort,
    targetId,
    targetPort,
    connectionTypeId,
    label: '',
    scriptureRef: '',
    createdBy: actor.name.slice(0, 60),
    createdAtMs: now,
  };

  return {
    snapshot: {
      ...snapshot,
      nodes: [...snapshot.nodes, newNode],
      edges: [...snapshot.edges, newEdge],
    },
    newNode,
    newEdge,
  };
}

export function deletePersonFromTree(
  snapshot: TreeSnapshot,
  personId: string
): TreeSnapshot {
  const removedUnionIds = new Set(
    snapshot.unions
      .filter((u) => u.partnerAId === personId || u.partnerBId === personId)
      .map((u) => u.id)
  );
  return {
    ...snapshot,
    nodes: snapshot.nodes.filter((n) => n.id !== personId),
    unions: snapshot.unions.filter((u) => !removedUnionIds.has(u.id)),
    edges: snapshot.edges.filter(
      (e) =>
        e.targetId !== personId &&
        !(e.sourceKind === 'person' && e.sourceId === personId) &&
        !(e.sourceKind === 'union' && removedUnionIds.has(e.sourceId))
    ),
  };
}

export function filterPeople(
  nodes: PersonNode[],
  query: string,
  eraFilter: string,
  testamentFilter: string
): PersonNode[] {
  const q = query.trim().toLowerCase();
  return nodes.filter((n) => {
    if (eraFilter !== 'all' && n.era !== eraFilter) return false;
    if (testamentFilter !== 'all' && n.testament !== testamentFilter) return false;
    if (!q) return true;
    return (
      n.name.toLowerCase().includes(q) ||
      n.altName.toLowerCase().includes(q) ||
      n.title.toLowerCase().includes(q) ||
      n.era.toLowerCase().includes(q) ||
      n.scriptureRefs.toLowerCase().includes(q) ||
      n.notes.toLowerCase().includes(q)
    );
  });
}

export function wouldCreateDuplicateEdge(
  edges: TreeEdge[],
  sourceId: string,
  sourceKind: 'person' | 'union' | 'god',
  targetId: string
): boolean {
  return edges.some(
    (e) =>
      (e.sourceId === sourceId && e.sourceKind === sourceKind && e.targetId === targetId) ||
      (sourceKind === 'person' &&
        e.sourceKind === 'person' &&
        e.sourceId === targetId &&
        e.targetId === sourceId)
  );
}
