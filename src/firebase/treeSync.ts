import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './config';
import type {
  ActivityEntry,
  CollaboratorProfile,
  CustomThemeColors,
  PersonNode,
  TreeConfig,
  TreeEdge,
  TreeSnapshot,
  UnionNode,
} from '../types/tree';
import { DEFAULT_CONFIG } from '../data/connectionTypes';
import { generateShareCode, normalizeShareCode } from '../utils/validation';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;

function sanitizeCustomTheme(raw: unknown): CustomThemeColors | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const { bg, surface, accent, ink } = obj;
  if (
    typeof bg === 'string' && HEX_COLOR_RE.test(bg) &&
    typeof surface === 'string' && HEX_COLOR_RE.test(surface) &&
    typeof accent === 'string' && HEX_COLOR_RE.test(accent) &&
    typeof ink === 'string' && HEX_COLOR_RE.test(ink)
  ) {
    return { bg, surface, accent, ink };
  }
  return undefined;
}

export interface CloudTreeMeta {
  treeId: string;
  title: string;
  subtitle: string;
  ownerId: string;
  shareCode: string;
}

export interface TreeMemberInfo {
  uid: string;
  displayName: string;
  color: string;
  role: 'owner' | 'editor';
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export function toNodePayload(node: PersonNode, isCreate: boolean) {
  const base = {
    id: node.id,
    name: node.name.slice(0, 80) || 'Unnamed',
    altName: node.altName.slice(0, 120),
    title: node.title.slice(0, 120),
    era: node.era.slice(0, 60),
    testament: node.testament,
    lifespan: node.lifespan.slice(0, 80),
    scriptureRefs: node.scriptureRefs.slice(0, 300),
    notes: node.notes.slice(0, 2000),
    accentColor: node.accentColor.slice(0, 16),
    x: Math.max(-100000, Math.min(100000, Math.round(node.x))),
    y: Math.max(-100000, Math.min(100000, Math.round(node.y))),
    verified: Boolean(node.verified),
    collapsed: Boolean(node.collapsed),
    createdBy: node.createdBy.slice(0, 60),
    createdByColor: node.createdByColor.slice(0, 16),
    updatedBy: node.updatedBy.slice(0, 60),
    updatedByColor: node.updatedByColor.slice(0, 16),
  };
  if (isCreate) {
    return {
      ...base,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
  }
  return {
    name: base.name,
    altName: base.altName,
    title: base.title,
    era: base.era,
    testament: base.testament,
    lifespan: base.lifespan,
    scriptureRefs: base.scriptureRefs,
    notes: base.notes,
    accentColor: base.accentColor,
    x: base.x,
    y: base.y,
    verified: base.verified,
    collapsed: base.collapsed,
    updatedBy: base.updatedBy,
    updatedByColor: base.updatedByColor,
    updatedAt: serverTimestamp(),
  };
}

export async function ensureUserProfile(
  uid: string,
  fallbackName: string,
  fallbackColor: string
): Promise<{ displayName: string; partnerColor: string; activeTreeId: string }> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const data = snap.data();
      return {
        displayName: String(data.displayName || fallbackName),
        partnerColor: String(data.partnerColor || fallbackColor),
        activeTreeId: String(data.activeTreeId || ''),
      };
    }
    const profile = {
      uid,
      displayName: fallbackName.slice(0, 60) || 'Partner',
      partnerColor: fallbackColor,
      activeTreeId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid), profile);
    return {
      displayName: profile.displayName,
      partnerColor: profile.partnerColor,
      activeTreeId: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateUserActiveTree(
  uid: string,
  activeTreeId: string,
  displayName: string,
  partnerColor: string
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeTreeId,
      displayName: displayName.slice(0, 60) || 'Partner',
      partnerColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudTreeFromSnapshot(
  uid: string,
  profile: CollaboratorProfile,
  snapshot: TreeSnapshot
): Promise<CloudTreeMeta> {
  const treeId = `tree-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const shareCode = generateShareCode(8);
  const path = `trees/${treeId}`;

  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'trees', treeId), {
      title: snapshot.title.slice(0, 120) || 'Bible Family Tree',
      subtitle: snapshot.subtitle.slice(0, 240),
      ownerId: uid,
      shareCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'shareCodes', shareCode), {
      code: shareCode,
      treeId,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'trees', treeId, 'members', uid), {
      uid,
      displayName: profile.name.slice(0, 60) || 'Partner',
      color: profile.color,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    const cleanCustomTheme = sanitizeCustomTheme(snapshot.config.customTheme);
    batch.set(doc(db, 'trees', treeId, 'config', 'settings'), {
      theme: snapshot.config.theme,
      fontPairing: snapshot.config.fontPairing,
      gridStyle: snapshot.config.gridStyle,
      lineStyle: snapshot.config.lineStyle,
      lineWidth: snapshot.config.lineWidth,
      nodeRadius: snapshot.config.nodeRadius,
      nodeDensity: snapshot.config.nodeDensity,
      cursorColor: (snapshot.config.cursorColor ?? '').slice(0, 16),
      connectionTypes: snapshot.config.connectionTypes.slice(0, 20),
      ...(cleanCustomTheme ? { customTheme: cleanCustomTheme } : {}),
      updatedBy: profile.name.slice(0, 60),
      updatedAt: serverTimestamp(),
    });

    for (const node of snapshot.nodes.slice(0, 250)) {
      batch.set(doc(db, 'trees', treeId, 'nodes', node.id), toNodePayload(node, true));
    }
    for (const u of snapshot.unions.slice(0, 200)) {
      batch.set(doc(db, 'trees', treeId, 'unions', u.id), {
        id: u.id,
        partnerAId: u.partnerAId,
        partnerBId: u.partnerBId,
        connectionTypeId: u.connectionTypeId,
        scriptureRef: u.scriptureRef.slice(0, 200),
        notes: u.notes.slice(0, 1000),
        createdBy: u.createdBy.slice(0, 60),
        updatedBy: u.updatedBy.slice(0, 60),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const e of snapshot.edges.slice(0, 300)) {
      batch.set(doc(db, 'trees', treeId, 'edges', e.id), {
        id: e.id,
        sourceId: e.sourceId,
        sourceKind: e.sourceKind,
        sourcePort: e.sourcePort,
        targetId: e.targetId,
        targetPort: e.targetPort,
        connectionTypeId: e.connectionTypeId,
        label: e.label.slice(0, 80),
        scriptureRef: e.scriptureRef.slice(0, 200),
        createdBy: e.createdBy.slice(0, 60),
        createdAt: serverTimestamp(),
      });
    }

    const actId = `act-${Date.now().toString(36)}`;
    batch.set(doc(db, 'trees', treeId, 'activity', actId), {
      id: actId,
      actorUid: uid,
      actorName: profile.name.slice(0, 60) || 'Partner',
      actorColor: profile.color,
      summary: `Created shared tree with ${snapshot.nodes.length} people`,
      nodeId: snapshot.nodes[0]?.id ?? '',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    await updateUserActiveTree(uid, treeId, profile.name, profile.color);

    return {
      treeId,
      title: snapshot.title,
      subtitle: snapshot.subtitle,
      ownerId: uid,
      shareCode,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function joinCloudTreeByCode(
  uid: string,
  profile: CollaboratorProfile,
  rawCode: string
): Promise<CloudTreeMeta | null> {
  const code = normalizeShareCode(rawCode);
  if (code.length < 6) return null;
  try {
    const codeSnap = await getDoc(doc(db, 'shareCodes', code));
    if (!codeSnap.exists()) return null;
    const { treeId } = codeSnap.data() as { treeId: string };
    const memberRef = doc(db, 'trees', treeId, 'members', uid);
    const existingMember = await getDoc(memberRef);
    if (!existingMember.exists()) {
      await setDoc(memberRef, {
        uid,
        displayName: profile.name.slice(0, 60) || 'Partner',
        color: profile.color,
        role: 'editor',
        inviteCode: code,
        joinedAt: serverTimestamp(),
      });
    }
    const treeSnap = await getDoc(doc(db, 'trees', treeId));
    if (!treeSnap.exists()) return null;
    const d = treeSnap.data();
    await updateUserActiveTree(uid, treeId, profile.name, profile.color);
    return {
      treeId,
      title: String(d.title || 'Bible Family Tree'),
      subtitle: String(d.subtitle || ''),
      ownerId: String(d.ownerId || ''),
      shareCode: String(d.shareCode || code),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `shareCodes/${code}`);
  }
}

export async function fetchCloudTreeMeta(treeId: string): Promise<CloudTreeMeta | null> {
  try {
    const snap = await getDoc(doc(db, 'trees', treeId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      treeId,
      title: String(d.title || 'Bible Family Tree'),
      subtitle: String(d.subtitle || ''),
      ownerId: String(d.ownerId || ''),
      shareCode: String(d.shareCode || ''),
    };
  } catch {
    return null;
  }
}

export async function fetchTreeMembers(treeId: string): Promise<TreeMemberInfo[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'trees', treeId, 'members'), limit(50))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Collaborator'),
        color: String(data.color || '#7C5C38'),
        role: data.role === 'owner' ? 'owner' : 'editor',
      };
    });
  } catch {
    return [];
  }
}

export function subscribeToCloudTree(
  treeId: string,
  callbacks: {
    onNodes: (nodes: PersonNode[]) => void;
    onUnions: (unions: UnionNode[]) => void;
    onEdges: (edges: TreeEdge[]) => void;
    onConfig: (config: TreeConfig) => void;
    onActivity: (activity: ActivityEntry[]) => void;
    onMeta: (meta: Partial<CloudTreeMeta>) => void;
    onMembers: (members: TreeMemberInfo[]) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'trees', treeId),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        callbacks.onMeta({
          title: String(d.title || 'Bible Family Tree'),
          subtitle: String(d.subtitle || ''),
          shareCode: String(d.shareCode || ''),
          ownerId: String(d.ownerId || ''),
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, `trees/${treeId}`)
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'trees', treeId, 'config', 'settings'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const customTheme = sanitizeCustomTheme(d.customTheme);
        callbacks.onConfig({
          theme: d.theme ?? DEFAULT_CONFIG.theme,
          fontPairing: d.fontPairing ?? DEFAULT_CONFIG.fontPairing,
          gridStyle: d.gridStyle ?? DEFAULT_CONFIG.gridStyle,
          lineStyle: d.lineStyle ?? DEFAULT_CONFIG.lineStyle,
          lineWidth: Number(d.lineWidth ?? DEFAULT_CONFIG.lineWidth),
          nodeRadius: Number(d.nodeRadius ?? DEFAULT_CONFIG.nodeRadius),
          nodeDensity: d.nodeDensity ?? DEFAULT_CONFIG.nodeDensity,
          connectionTypes: Array.isArray(d.connectionTypes)
            ? d.connectionTypes
            : DEFAULT_CONFIG.connectionTypes,
          cursorColor: typeof d.cursorColor === 'string' ? d.cursorColor : '',
          ...(customTheme ? { customTheme } : {}),
          updatedBy: String(d.updatedBy ?? ''),
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, `trees/${treeId}/config/settings`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'trees', treeId, 'nodes'), limit(500)),
      (snap) => {
        const list: PersonNode[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            name: String(x.name || ''),
            altName: String(x.altName || ''),
            title: String(x.title || ''),
            era: String(x.era || ''),
            testament: x.testament === 'new' || x.testament === 'both' ? x.testament : 'old',
            lifespan: String(x.lifespan || ''),
            scriptureRefs: String(x.scriptureRefs || ''),
            notes: String(x.notes || ''),
            accentColor: String(x.accentColor || ''),
            x: Number(x.x ?? 0),
            y: Number(x.y ?? 0),
            verified: Boolean(x.verified),
            collapsed: Boolean(x.collapsed),
            createdBy: String(x.createdBy || ''),
            createdByColor: String(x.createdByColor || '#7C5C38'),
            updatedBy: String(x.updatedBy || ''),
            updatedByColor: String(x.updatedByColor || '#7C5C38'),
            createdAtMs: toMillis(x.createdAt),
            updatedAtMs: toMillis(x.updatedAt),
          };
        });
        callbacks.onNodes(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `trees/${treeId}/nodes`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'trees', treeId, 'unions'), limit(500)),
      (snap) => {
        const list: UnionNode[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            partnerAId: String(x.partnerAId || ''),
            partnerBId: String(x.partnerBId || ''),
            connectionTypeId: String(x.connectionTypeId || 'spouse'),
            scriptureRef: String(x.scriptureRef || ''),
            notes: String(x.notes || ''),
            createdBy: String(x.createdBy || ''),
            updatedBy: String(x.updatedBy || ''),
            createdAtMs: toMillis(x.createdAt),
            updatedAtMs: toMillis(x.updatedAt),
          };
        });
        callbacks.onUnions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `trees/${treeId}/unions`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'trees', treeId, 'edges'), limit(800)),
      (snap) => {
        const list: TreeEdge[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            sourceId: String(x.sourceId || ''),
            sourceKind:
              x.sourceKind === 'union'
                ? 'union'
                : x.sourceKind === 'god'
                  ? 'god'
                  : 'person',
            sourcePort: x.sourcePort ?? 'bottom',
            targetId: String(x.targetId || ''),
            targetPort: x.targetPort ?? 'top',
            connectionTypeId: String(x.connectionTypeId || 'parent-child'),
            label: String(x.label || ''),
            scriptureRef: String(x.scriptureRef || ''),
            createdBy: String(x.createdBy || ''),
            createdAtMs: toMillis(x.createdAt),
          };
        });
        callbacks.onEdges(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `trees/${treeId}/edges`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'trees', treeId, 'activity'),
        orderBy('createdAt', 'desc'),
        limit(40)
      ),
      (snap) => {
        const list: ActivityEntry[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            actorUid: String(x.actorUid || ''),
            actorName: String(x.actorName || ''),
            actorColor: String(x.actorColor || '#7C5C38'),
            summary: String(x.summary || ''),
            nodeId: String(x.nodeId || ''),
            createdAtMs: toMillis(x.createdAt),
          };
        });
        callbacks.onActivity(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `trees/${treeId}/activity`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'trees', treeId, 'members'), limit(50)),
      (snap) => {
        callbacks.onMembers(
          snap.docs.map((d) => {
            const x = d.data();
            return {
              uid: String(x.uid || d.id),
              displayName: String(x.displayName || 'Partner'),
              color: String(x.color || '#7C5C38'),
              role: x.role === 'owner' ? 'owner' : 'editor',
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `trees/${treeId}/members`)
    )
  );

  return () => unsubs.forEach((fn) => fn());
}

export async function syncUpsertNode(treeId: string, node: PersonNode, isNew: boolean) {
  const path = `trees/${treeId}/nodes/${node.id}`;
  try {
    const ref = doc(db, 'trees', treeId, 'nodes', node.id);
    if (isNew) {
      await setDoc(ref, toNodePayload(node, true));
    } else {
      await updateDoc(ref, toNodePayload(node, false));
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function syncDeleteNode(
  treeId: string,
  nodeId: string,
  removedUnionIds: string[],
  removedEdgeIds: string[]
) {
  const path = `trees/${treeId}/nodes/${nodeId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'trees', treeId, 'nodes', nodeId));
    for (const uid of removedUnionIds) {
      batch.delete(doc(db, 'trees', treeId, 'unions', uid));
    }
    for (const eid of removedEdgeIds) {
      batch.delete(doc(db, 'trees', treeId, 'edges', eid));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncUpsertUnion(treeId: string, union: UnionNode, isNew: boolean) {
  const path = `trees/${treeId}/unions/${union.id}`;
  try {
    const ref = doc(db, 'trees', treeId, 'unions', union.id);
    if (isNew) {
      await setDoc(ref, {
        id: union.id,
        partnerAId: union.partnerAId,
        partnerBId: union.partnerBId,
        connectionTypeId: union.connectionTypeId,
        scriptureRef: union.scriptureRef.slice(0, 200),
        notes: union.notes.slice(0, 1000),
        createdBy: union.createdBy.slice(0, 60),
        updatedBy: union.updatedBy.slice(0, 60),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        partnerAId: union.partnerAId,
        partnerBId: union.partnerBId,
        connectionTypeId: union.connectionTypeId,
        scriptureRef: union.scriptureRef.slice(0, 200),
        notes: union.notes.slice(0, 1000),
        updatedBy: union.updatedBy.slice(0, 60),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function syncDeleteUnion(treeId: string, unionId: string, removedEdgeIds: string[]) {
  const path = `trees/${treeId}/unions/${unionId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'trees', treeId, 'unions', unionId));
    for (const eid of removedEdgeIds) {
      batch.delete(doc(db, 'trees', treeId, 'edges', eid));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncUpsertEdge(treeId: string, edge: TreeEdge, isNew: boolean) {
  const path = `trees/${treeId}/edges/${edge.id}`;
  try {
    const ref = doc(db, 'trees', treeId, 'edges', edge.id);
    if (isNew) {
      await setDoc(ref, {
        id: edge.id,
        sourceId: edge.sourceId,
        sourceKind: edge.sourceKind,
        sourcePort: edge.sourcePort,
        targetId: edge.targetId,
        targetPort: edge.targetPort,
        connectionTypeId: edge.connectionTypeId,
        label: edge.label.slice(0, 80),
        scriptureRef: edge.scriptureRef.slice(0, 200),
        createdBy: edge.createdBy.slice(0, 60),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        sourceId: edge.sourceId,
        sourceKind: edge.sourceKind,
        sourcePort: edge.sourcePort,
        targetId: edge.targetId,
        targetPort: edge.targetPort,
        connectionTypeId: edge.connectionTypeId,
        label: edge.label.slice(0, 80),
        scriptureRef: edge.scriptureRef.slice(0, 200),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function syncDeleteEdge(treeId: string, edgeId: string) {
  const path = `trees/${treeId}/edges/${edgeId}`;
  try {
    await deleteDoc(doc(db, 'trees', treeId, 'edges', edgeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncConfig(treeId: string, config: TreeConfig, actorName: string) {
  const path = `trees/${treeId}/config/settings`;
  try {
    const cleanCustomTheme = sanitizeCustomTheme(config.customTheme);
    await updateDoc(doc(db, 'trees', treeId, 'config', 'settings'), {
      theme: config.theme,
      fontPairing: config.fontPairing,
      gridStyle: config.gridStyle,
      lineStyle: config.lineStyle,
      lineWidth: config.lineWidth,
      nodeRadius: config.nodeRadius,
      nodeDensity: config.nodeDensity,
      connectionTypes: config.connectionTypes.slice(0, 20),
      cursorColor: (config.cursorColor ?? '').slice(0, 16),
      ...(cleanCustomTheme ? { customTheme: cleanCustomTheme } : {}),
      updatedBy: actorName.slice(0, 60),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncActivity(treeId: string, entry: ActivityEntry) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `trees/${treeId}/activity/${entry.id}`;
  try {
    await setDoc(doc(db, 'trees', treeId, 'activity', entry.id), {
      id: entry.id,
      actorUid: uid,
      actorName: entry.actorName.slice(0, 60),
      actorColor: entry.actorColor.slice(0, 16),
      summary: entry.summary.slice(0, 240),
      nodeId: entry.nodeId.slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking activity log
  }
}

export async function syncBatchPositions(treeId: string, nodes: PersonNode[], actor: CollaboratorProfile) {
  if (nodes.length === 0) return;
  try {
    const chunks: PersonNode[][] = [];
    for (let i = 0; i < nodes.length; i += 400) {
      chunks.push(nodes.slice(i, i + 400));
    }
    for (const chunk of chunks) {
      const batch = writeBatch(db);
      for (const n of chunk) {
        batch.update(doc(db, 'trees', treeId, 'nodes', n.id), {
          x: Math.round(n.x),
          y: Math.round(n.y),
          updatedBy: actor.name.slice(0, 60),
          updatedByColor: actor.color.slice(0, 16),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `trees/${treeId}/nodes`);
  }
}
