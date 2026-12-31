import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BookOpen,
  Clock,
  Cloud,
  GitBranch,
  History,
  Info,
  Plus,
  Redo2,
  Search,
  SlidersHorizontal,
  Undo2,
  X,
} from 'lucide-react';
import type {
  ActivityEntry,
  CollaboratorProfile,
  PersonNode,
  PortSide,
  TestamentId,
  TreeConfig,
  TreeSnapshot,
  ViewTabId,
  ViewportState,
} from './types/tree';
import { DEFAULT_CONFIG, getNodeHeight, NODE_WIDTH } from './data/connectionTypes';
import { createEmptyTreeSnapshot } from './data/biblicalSeed';
import {
  autoLayoutTree,
  getTreeBounds,
  GOD_ANCHOR,
} from './utils/treeLayout';
import {
  addChildToUnion,
  addPersonFromGod,
  addRelativeToPerson,
  addSpouseToPerson,
  createPersonNode,
  deletePersonFromTree,
  inferConnectionTypeId,
  makeSafeId,
  wouldCreateDuplicateEdge,
} from './utils/treeOps';
import { buildCustomCursorSet } from './utils/cursor';
import {
  buildCustomThemeVars,
  CUSTOM_THEME_CSS_KEYS,
  DEFAULT_CUSTOM_THEME,
} from './utils/themeColors';
import { auth, googleProvider, testFirestoreConnection } from './firebase/config';
import {
  createCloudTreeFromSnapshot,
  ensureUserProfile,
  fetchCloudTreeMeta,
  joinCloudTreeByCode,
  subscribeToCloudTree,
  syncActivity,
  syncBatchPositions,
  syncConfig,
  syncDeleteEdge,
  syncDeleteNode,
  syncDeleteUnion,
  syncUpsertEdge,
  syncUpsertNode,
  syncUpsertUnion,
  type CloudTreeMeta,
  type TreeMemberInfo,
} from './firebase/treeSync';
import { FamilyCanvas, type NodeMenuTarget } from './components/FamilyCanvas';
import { NodeActionPopover } from './components/NodeActionPopover';
import { PersonInspector } from './components/PersonInspector';
import { UnionInspector } from './components/UnionInspector';
import { CustomizePanel } from './components/CustomizePanel';
import { SyncShareModal } from './components/SyncShareModal';
import { DirectoryView } from './components/DirectoryView';
import { TimelineView } from './components/TimelineView';
import { ActivityView } from './components/ActivityView';
import { AddPersonModal } from './components/AddPersonModal';
import { DownloadAppMenu } from './components/DownloadAppMenu';
import { useOnlineStatus } from './hooks/useOnlineStatus';

const STORAGE_KEY_TREE = 'lineage_bible_tree_v2';
const STORAGE_KEY_PROFILE = 'lineage_partner_profile_v1';

function loadInitialSnapshot(): TreeSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TREE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TreeSnapshot>;
      if (Array.isArray(parsed.nodes) && parsed.config) {
        return {
          title: parsed.title || 'Bible Family Tree',
          subtitle: parsed.subtitle || '',
          nodes: parsed.nodes,
          unions: Array.isArray(parsed.unions) ? parsed.unions : [],
          edges: Array.isArray(parsed.edges) ? parsed.edges : [],
          config: { ...DEFAULT_CONFIG, ...parsed.config },
          activity: Array.isArray(parsed.activity) ? parsed.activity : [],
        };
      }
    }
  } catch {
    // Fall back to empty canvas ready for the couple to build from GOD
  }
  return createEmptyTreeSnapshot();
}

function loadInitialProfile(): CollaboratorProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROFILE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CollaboratorProfile>;
      if (parsed.name && parsed.color) {
        return { name: parsed.name, color: parsed.color };
      }
    }
  } catch {
    // Ignore invalid stored profile
  }
  return { name: 'You', color: '#7C5C38' };
}

function computeInitialViewport(nodes: PersonNode[], nodeHeight: number): ViewportState {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight - 60 : 840;
  const isMobile = vw < 640;

  if (nodes.length === 0) {
    const scale = isMobile ? 0.92 : 1.05;
    return {
      scale,
      x: vw / 2 - GOD_ANCHOR.x * scale,
      y: isMobile ? Math.max(130, vh * 0.28) : Math.max(150, vh * 0.26),
    };
  }

  // Always include the GOD star origin when framing the opening tree
  const focusNodes = nodes.filter((n) => n.y <= 920);
  const rawBounds = getTreeBounds(focusNodes.length > 0 ? focusNodes : nodes, NODE_WIDTH, nodeHeight);
  const bounds = {
    minX: Math.min(rawBounds.minX, GOD_ANCHOR.x - 100),
    minY: Math.min(rawBounds.minY, GOD_ANCHOR.y - 60),
    maxX: Math.max(rawBounds.maxX, GOD_ANCHOR.x + 100),
    maxY: Math.max(rawBounds.maxY, GOD_ANCHOR.y + 80),
  };
  const contentW = Math.max(320, bounds.maxX - bounds.minX);
  const scale = isMobile
    ? Math.max(0.44, Math.min(0.72, (vw - 76) / contentW))
    : Math.max(0.78, Math.min(1.0, (vw - 180) / contentW));

  const centerX = (bounds.minX + bounds.maxX) / 2;
  const topY = bounds.minY;
  return {
    scale,
    x: vw / 2 - centerX * scale,
    y: (isMobile ? 64 : 76) - topY * scale,
  };
}

export default function App() {
  const [snapshot, setSnapshot] = useState<TreeSnapshot>(() => loadInitialSnapshot());
  const [profile, setProfile] = useState<CollaboratorProfile>(() => loadInitialProfile());
  const [history, setHistory] = useState<TreeSnapshot[]>([]);
  const [future, setFuture] = useState<TreeSnapshot[]>([]);

  const [activeView, setActiveView] = useState<ViewTabId>('canvas');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedUnionId, setSelectedUnionId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingIsNew, setEditingIsNew] = useState(false);
  const [menuTarget, setMenuTarget] = useState<NodeMenuTarget | null>(null);

  const [showCustomize, setShowCustomize] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState<string | null>(null);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [canvasSearch, setCanvasSearch] = useState('');
  const [showLegend, setShowLegend] = useState(true);

  const [toast, setToast] = useState<{ message: string; undoable?: boolean } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const isOnline = useOnlineStatus();

  // Firebase Auth & Cloud Sync state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudMeta, setCloudMeta] = useState<CloudTreeMeta | null>(null);
  const [members, setMembers] = useState<TreeMemberInfo[]>([]);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const configSyncTimerRef = useRef<number | null>(null);
  const nodeEditSyncTimersRef = useRef<Map<string, number>>(new Map());

  const nodeHeight = getNodeHeight(snapshot.config.nodeDensity);
  const [viewport, setViewport] = useState<ViewportState>(() =>
    computeInitialViewport(snapshot.nodes, nodeHeight)
  );
  const lastWinWidthRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  // Keep canvas centered across window resizes, MacBook split-screen, and iPad/iPhone rotation
  useEffect(() => {
    const onResize = () => {
      const nextW = window.innerWidth;
      const prevW = lastWinWidthRef.current;
      if (Math.abs(nextW - prevW) > 1) {
        lastWinWidthRef.current = nextW;
        // If crossing desktop <-> mobile breakpoint, cleanly re-frame opening lineage
        if ((prevW >= 640 && nextW < 640) || (prevW < 640 && nextW >= 640)) {
          setViewport(computeInitialViewport(snapshot.nodes, nodeHeight));
        } else {
          setViewport((v) => ({ ...v, x: v.x + (nextW - prevW) / 2 }));
        }
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [nodeHeight, snapshot.nodes]);

  // Apply theme, custom theme colors, typography & custom cursor color to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', snapshot.config.theme);
    root.setAttribute('data-font', snapshot.config.fontPairing);

    let themeBg: string | null = null;
    if (snapshot.config.theme === 'custom') {
      const vars = buildCustomThemeVars(snapshot.config.customTheme ?? DEFAULT_CUSTOM_THEME);
      for (const [k, v] of Object.entries(vars)) {
        root.style.setProperty(k, v);
      }
      themeBg = vars['--canvas-bg'];
    } else {
      for (const k of CUSTOM_THEME_CSS_KEYS) {
        root.style.removeProperty(k);
      }
    }

    const cursors = buildCustomCursorSet(snapshot.config.cursorColor ?? '');
    if (cursors) {
      root.style.setProperty('--cursor-default', cursors.defaultCursor);
      root.style.setProperty('--cursor-pointer', cursors.pointerCursor);
      root.style.setProperty('--cursor-crosshair', cursors.crosshairCursor);
    } else {
      root.style.removeProperty('--cursor-default');
      root.style.removeProperty('--cursor-pointer');
      root.style.removeProperty('--cursor-crosshair');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const colors: Record<string, string> = {
        alabaster: '#FAF9F6',
        moonlit: '#131317',
        sage: '#F2F5F1',
        rose: '#FBF6F7',
      };
      metaTheme.setAttribute('content', themeBg ?? colors[snapshot.config.theme] ?? '#FAF9F6');
    }
  }, [
    snapshot.config.theme,
    snapshot.config.customTheme,
    snapshot.config.fontPairing,
    snapshot.config.cursorColor,
  ]);

  // Persist locally (debounced) for instant offline access on all devices
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY_TREE, JSON.stringify(snapshot));
      } catch {
        // Storage quota full — ignore silently
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [snapshot]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(profile));
    } catch {
      // Ignore storage errors
    }
  }, [profile]);

  // Boot Firestore connection check & auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudMeta(null);
        setMembers([]);
        return;
      }
      try {
        const defaultName = nextUser.displayName?.split(' ')[0] || 'Partner';
        const userDoc = await ensureUserProfile(nextUser.uid, defaultName, profile.color);
        setProfile((prev) => ({
          name: prev.name === 'You' ? userDoc.displayName : prev.name,
          color: userDoc.partnerColor || prev.color,
        }));
        if (userDoc.activeTreeId) {
          const meta = await fetchCloudTreeMeta(userDoc.activeTreeId);
          if (meta) setCloudMeta(meta);
        }
      } catch (err) {
        console.error('Could not load profile:', err);
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe live to active shared cloud tree
  useEffect(() => {
    if (!authReady || !user || !cloudMeta?.treeId) return;
    const unsub = subscribeToCloudTree(cloudMeta.treeId, {
      onNodes: (nodes) => setSnapshot((prev) => ({ ...prev, nodes })),
      onUnions: (unions) => setSnapshot((prev) => ({ ...prev, unions })),
      onEdges: (edges) => setSnapshot((prev) => ({ ...prev, edges })),
      onConfig: (config) => setSnapshot((prev) => ({ ...prev, config })),
      onActivity: (activity) => setSnapshot((prev) => ({ ...prev, activity })),
      onMeta: (meta) =>
        setCloudMeta((prev) => (prev ? { ...prev, ...meta } : prev)),
      onMembers: (list) => setMembers(list),
    });
    return () => unsub();
  }, [authReady, user, cloudMeta?.treeId]);

  const showToast = useCallback((message: string, undoable = false) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, undoable });
    toastTimerRef.current = window.setTimeout(() => setToast(null), undoable ? 5000 : 2800);
  }, []);

  const recordActivity = useCallback(
    (summary: string, nodeId = ''): ActivityEntry => ({
      id: makeSafeId('act'),
      actorUid: user?.uid ?? 'local',
      actorName: profile.name || 'You',
      actorColor: profile.color || '#7C5C38',
      summary: summary.slice(0, 240),
      nodeId,
      createdAtMs: Date.now(),
    }),
    [profile.color, profile.name, user?.uid]
  );

  const commitChange = useCallback(
    (nextSnapshot: TreeSnapshot, activitySummary?: string, nodeId = '') => {
      setHistory((prev) => [...prev.slice(-39), snapshot]);
      setFuture([]);
      if (activitySummary) {
        const entry = recordActivity(activitySummary, nodeId);
        setSnapshot({
          ...nextSnapshot,
          activity: [entry, ...nextSnapshot.activity].slice(0, 60),
        });
        if (cloudMeta?.treeId && user) {
          void syncActivity(cloudMeta.treeId, entry);
        }
      } else {
        setSnapshot(nextSnapshot);
      }
    },
    [cloudMeta?.treeId, recordActivity, snapshot, user]
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setFuture((prev) => [...prev, snapshot]);
    setSnapshot(previous);
    showToast('Undid last change');
  }, [history, showToast, snapshot]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[future.length - 1];
    setFuture((prev) => prev.slice(0, -1));
    setHistory((prev) => [...prev, snapshot]);
    setSnapshot(next);
    showToast('Redid change');
  }, [future, showToast, snapshot]);

  const focusNodeOnCanvas = useCallback(
    (nodeId: string) => {
      const node = snapshot.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      setActiveView('canvas');
      setSelectedNodeId(node.id);
      setSelectedUnionId(null);
      setShowCustomize(false);
      const vw = window.innerWidth;
      const vh = window.innerHeight - 60;
      const panelOffset = vw >= 768 ? 180 : 0;
      const targetScale = Math.max(viewport.scale, vw < 640 ? 0.85 : 0.96);
      setViewport({
        scale: targetScale,
        x: (vw - panelOffset) / 2 - (node.x + NODE_WIDTH / 2) * targetScale,
        y: (vw < 640 ? vh * 0.32 : vh * 0.44) - (node.y + nodeHeight / 2) * targetScale,
      });
    },
    [nodeHeight, snapshot.nodes, viewport.scale]
  );

  const handleFitView = useCallback(() => {
    if (snapshot.nodes.length === 0) {
      setViewport(computeInitialViewport([], nodeHeight));
      return;
    }
    const rawBounds = getTreeBounds(snapshot.nodes, NODE_WIDTH, nodeHeight);
    const bounds = {
      minX: Math.min(rawBounds.minX, GOD_ANCHOR.x - 80),
      minY: Math.min(rawBounds.minY, GOD_ANCHOR.y - 60),
      maxX: Math.max(rawBounds.maxX, GOD_ANCHOR.x + 80),
      maxY: Math.max(rawBounds.maxY, GOD_ANCHOR.y + 80),
    };
    const vw = window.innerWidth;
    const vh = window.innerHeight - 76;
    const cw = Math.max(240, bounds.maxX - bounds.minX + 120);
    const ch = Math.max(240, bounds.maxY - bounds.minY + 120);
    const scale = Math.max(0.24, Math.min(1.05, Math.min(vw / cw, vh / ch)));
    setViewport({
      scale,
      x: vw / 2 - ((bounds.minX + bounds.maxX) / 2) * scale,
      y: (vh / 2 + 20) - ((bounds.minY + bounds.maxY) / 2) * scale,
    });
  }, [nodeHeight, snapshot.nodes]);

  const handleAutoLayout = useCallback(() => {
    if (snapshot.nodes.length === 0) {
      setViewport(computeInitialViewport([], nodeHeight));
      showToast('Click GOD to add your first person');
      return;
    }
    const arranged = autoLayoutTree(
      snapshot.nodes,
      snapshot.unions,
      snapshot.edges,
      NODE_WIDTH,
      nodeHeight
    );
    commitChange({ ...snapshot, nodes: arranged }, 'tidied the tree layout');
    if (cloudMeta?.treeId && user) {
      void syncBatchPositions(cloudMeta.treeId, arranged, profile);
    }
    const rawBounds = getTreeBounds(arranged, NODE_WIDTH, nodeHeight);
    const bounds = {
      minX: Math.min(rawBounds.minX, GOD_ANCHOR.x - 80),
      minY: Math.min(rawBounds.minY, GOD_ANCHOR.y - 60),
      maxX: Math.max(rawBounds.maxX, GOD_ANCHOR.x + 80),
      maxY: Math.max(rawBounds.maxY, GOD_ANCHOR.y + 80),
    };
    const vw = window.innerWidth;
    const vh = window.innerHeight - 76;
    const cw = Math.max(240, bounds.maxX - bounds.minX + 120);
    const scale = Math.max(0.32, Math.min(0.96, vw / cw));
    setViewport({
      scale,
      x: vw / 2 - ((bounds.minX + bounds.maxX) / 2) * scale,
      y: Math.min(vh * 0.14, 80) - bounds.minY * scale,
    });
    showToast('Arranged generations cleanly', true);
  }, [cloudMeta?.treeId, commitChange, nodeHeight, profile, showToast, snapshot, user]);

  const handleQuickAddFromGod = useCallback(() => {
    const res = addPersonFromGod(snapshot, 'New Person', profile, nodeHeight);
    commitChange(res.snapshot, 'created a person from GOD', res.newNode.id);
    if (cloudMeta?.treeId && user) {
      void syncUpsertNode(cloudMeta.treeId, res.newNode, true);
      void syncUpsertEdge(cloudMeta.treeId, res.newEdge, true);
    }
    setActiveView('canvas');
    setSelectedNodeId(null);
    setSelectedUnionId(null);
    setEditingNodeId(res.newNode.id);
    setEditingIsNew(true);
    if (res.snapshot.nodes.length <= 2) {
      setViewport(computeInitialViewport(res.snapshot.nodes, nodeHeight));
    }
  }, [cloudMeta?.treeId, commitChange, nodeHeight, profile, snapshot, user]);

  const handleQuickAddUnionChild = useCallback(
    (unionId: string) => {
      const connTypeId = inferConnectionTypeId(snapshot.config.connectionTypes, 'parent-child');
      const res = addChildToUnion(snapshot, unionId, 'New Person', connTypeId, profile, nodeHeight);
      if (!res) return;
      commitChange(res.snapshot, 'added a child to couple', res.newNode.id);
      if (cloudMeta?.treeId && user) {
        void syncUpsertNode(cloudMeta.treeId, res.newNode, true);
        void syncUpsertEdge(cloudMeta.treeId, res.newEdge, true);
      }
      setActiveView('canvas');
      setSelectedNodeId(null);
      setSelectedUnionId(null);
      setEditingNodeId(res.newNode.id);
      setEditingIsNew(true);
    },
    [cloudMeta?.treeId, commitChange, nodeHeight, profile, snapshot, user]
  );

  const handleQuickAddFromPerson = useCallback(
    (personId: string) => {
      const existingUnion = snapshot.unions.find(
        (u) => u.partnerAId === personId || u.partnerBId === personId
      );
      if (!existingUnion) {
        // No partner yet — auto-create spouse side-by-side with union junction!
        const unionTypeId = inferConnectionTypeId(snapshot.config.connectionTypes, 'union');
        const res = addSpouseToPerson(snapshot, personId, 'New Person', unionTypeId, profile);
        if (!res) return;
        commitChange(res.snapshot, 'added a partner', res.newNode.id);
        if (cloudMeta?.treeId && user) {
          void syncUpsertNode(cloudMeta.treeId, res.newNode, true);
          void syncUpsertUnion(cloudMeta.treeId, res.newUnion, true);
        }
        setSelectedNodeId(null);
        setSelectedUnionId(null);
        setEditingNodeId(res.newNode.id);
        setEditingIsNew(true);
      } else {
        // Already in a union — auto-add a child directly beneath that union!
        handleQuickAddUnionChild(existingUnion.id);
      }
    },
    [cloudMeta?.treeId, commitChange, handleQuickAddUnionChild, profile, snapshot, user]
  );

  const handleCommitEditNode = useCallback(
    (nodeId: string, nextName: string) => {
      const clean = nextName.trim();
      const target = snapshot.nodes.find((n) => n.id === nodeId);
      setEditingNodeId(null);
      setEditingIsNew(false);
      if (!target) return;
      const finalName = clean || (editingIsNew ? 'Unnamed' : target.name);
      if (finalName === target.name) return;
      const updated = {
        ...target,
        name: finalName.slice(0, 80),
        updatedBy: profile.name,
        updatedByColor: profile.color,
        updatedAtMs: Date.now(),
      };
      setSnapshot((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? updated : n)),
      }));
      if (cloudMeta?.treeId && user) {
        void syncUpsertNode(cloudMeta.treeId, updated, false);
      }
    },
    [cloudMeta?.treeId, editingIsNew, profile.color, profile.name, snapshot.nodes, user]
  );

  // Tree mutation handlers
  const handleAddStandalonePerson = useCallback(
    (data: {
      name: string;
      title: string;
      era: string;
      testament: TestamentId;
      scriptureRefs: string;
    }) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight - 60;
      const worldX = (vw / 2 - viewport.x) / viewport.scale - NODE_WIDTH / 2;
      const worldY = (vh / 2 - viewport.y) / viewport.scale - nodeHeight / 2;
      const newNode = createPersonNode(
        {
          name: data.name,
          title: data.title,
          era: data.era,
          testament: data.testament,
          scriptureRefs: data.scriptureRefs,
          x: worldX,
          y: worldY,
        },
        profile
      );
      commitChange(
        { ...snapshot, nodes: [...snapshot.nodes, newNode] },
        `added ${newNode.name}`,
        newNode.id
      );
      if (cloudMeta?.treeId && user) {
        void syncUpsertNode(cloudMeta.treeId, newNode, true);
      }
      setActiveView('canvas');
      setSelectedNodeId(newNode.id);
      setSelectedUnionId(null);
      showToast(`Added ${newNode.name}`);
    },
    [cloudMeta?.treeId, commitChange, nodeHeight, profile, showToast, snapshot, user, viewport]
  );

  const handleAddSpouse = useCallback(
    (personId: string, name: string, connectionTypeId: string) => {
      const res = addSpouseToPerson(snapshot, personId, name, connectionTypeId, profile);
      if (!res) return;
      commitChange(res.snapshot, `added ${res.newNode.name} as partner`, res.newNode.id);
      if (cloudMeta?.treeId && user) {
        void syncUpsertNode(cloudMeta.treeId, res.newNode, true);
        void syncUpsertUnion(cloudMeta.treeId, res.newUnion, true);
      }
      setSelectedNodeId(res.newNode.id);
      showToast(`Connected ${res.newNode.name}`);
    },
    [cloudMeta?.treeId, commitChange, profile, showToast, snapshot, user]
  );

  const handleAddRelative = useCallback(
    (
      personId: string,
      relation: 'parent' | 'child' | 'sibling',
      name: string,
      connectionTypeId: string
    ) => {
      const res = addRelativeToPerson(
        snapshot,
        personId,
        relation,
        name,
        connectionTypeId,
        profile,
        nodeHeight
      );
      if (!res) return;
      commitChange(res.snapshot, `added ${res.newNode.name} (${relation})`, res.newNode.id);
      if (cloudMeta?.treeId && user) {
        void syncUpsertNode(cloudMeta.treeId, res.newNode, true);
        void syncUpsertEdge(cloudMeta.treeId, res.newEdge, true);
      }
      setSelectedNodeId(res.newNode.id);
      showToast(`Added ${res.newNode.name}`);
    },
    [cloudMeta?.treeId, commitChange, nodeHeight, profile, showToast, snapshot, user]
  );

  const handleAddChildToUnion = useCallback(
    (unionId: string, name: string, connectionTypeId: string) => {
      const res = addChildToUnion(
        snapshot,
        unionId,
        name,
        connectionTypeId,
        profile,
        nodeHeight
      );
      if (!res) return;
      commitChange(res.snapshot, `added child ${res.newNode.name}`, res.newNode.id);
      if (cloudMeta?.treeId && user) {
        void syncUpsertNode(cloudMeta.treeId, res.newNode, true);
        void syncUpsertEdge(cloudMeta.treeId, res.newEdge, true);
      }
      setSelectedNodeId(res.newNode.id);
      showToast(`Added ${res.newNode.name} to couple`);
    },
    [cloudMeta?.treeId, commitChange, nodeHeight, profile, showToast, snapshot, user]
  );

  const handleLinkExisting = useCallback(
    (
      sourceId: string,
      sourceKind: 'person' | 'union' | 'god',
      targetId: string,
      connectionTypeId: string
    ) => {
      if (sourceId === targetId) return;
      const ct = snapshot.config.connectionTypes.find((t) => t.id === connectionTypeId);
      if (sourceKind === 'person' && ct?.kind === 'union') {
        const exists = snapshot.unions.some(
          (u) =>
            (u.partnerAId === sourceId && u.partnerBId === targetId) ||
            (u.partnerAId === targetId && u.partnerBId === sourceId)
        );
        if (exists) {
          showToast('Union already exists');
          return;
        }
        const newUnion = {
          id: makeSafeId('u'),
          partnerAId: sourceId,
          partnerBId: targetId,
          connectionTypeId,
          scriptureRef: '',
          notes: '',
          createdBy: profile.name,
          updatedBy: profile.name,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        };
        commitChange(
          { ...snapshot, unions: [...snapshot.unions, newUnion] },
          'linked a couple union',
          sourceId
        );
        if (cloudMeta?.treeId && user) void syncUpsertUnion(cloudMeta.treeId, newUnion, true);
        showToast('Union created');
        return;
      }

      if (wouldCreateDuplicateEdge(snapshot.edges, sourceId, sourceKind, targetId)) {
        showToast('Connection already exists');
        return;
      }
      const resolvedConnType = sourceKind === 'god' ? 'creation' : connectionTypeId;
      const newEdge = {
        id: makeSafeId('e'),
        sourceId,
        sourceKind,
        sourcePort: (sourceKind === 'union' || sourceKind === 'god'
          ? 'bottom'
          : ct?.kind === 'lineage'
            ? 'bottom'
            : 'right') as PortSide,
        targetId,
        targetPort: (sourceKind === 'god' || ct?.kind === 'lineage' ? 'top' : 'left') as PortSide,
        connectionTypeId: resolvedConnType,
        label: '',
        scriptureRef: '',
        createdBy: profile.name,
        createdAtMs: Date.now(),
      };
      commitChange(
        { ...snapshot, edges: [...snapshot.edges, newEdge] },
        sourceKind === 'god' ? 'linked person to GOD' : 'connected two people',
        targetId
      );
      if (cloudMeta?.treeId && user) void syncUpsertEdge(cloudMeta.treeId, newEdge, true);
      showToast('Connected');
    },
    [cloudMeta?.treeId, commitChange, profile.name, showToast, snapshot, user]
  );

  const handleCompletePortLink = useCallback(
    (
      sourceId: string,
      sourceKind: 'person' | 'union' | 'god',
      sourcePort: PortSide,
      targetId: string,
      targetPort: PortSide
    ) => {
      // Linking horizontal ports creates a spouse/union junction automatically!
      const isHorizontalUnion =
        sourceKind === 'person' &&
        (sourcePort === 'left' || sourcePort === 'right') &&
        (targetPort === 'left' || targetPort === 'right');

      if (isHorizontalUnion) {
        const unionType =
          snapshot.config.connectionTypes.find((t) => t.kind === 'union')?.id ?? 'spouse';
        handleLinkExisting(sourceId, 'person', targetId, unionType);
        return;
      }

      if (wouldCreateDuplicateEdge(snapshot.edges, sourceId, sourceKind, targetId)) {
        showToast('Already connected');
        return;
      }
      const connType =
        sourceKind === 'god'
          ? snapshot.config.connectionTypes.find((t) => t.id === 'creation')?.id ?? 'creation'
          : snapshot.config.connectionTypes.find((t) => t.kind === 'lineage')?.id ?? 'parent-child';
      const newEdge = {
        id: makeSafeId('e'),
        sourceId,
        sourceKind,
        sourcePort,
        targetId,
        targetPort,
        connectionTypeId: connType,
        label: '',
        scriptureRef: '',
        createdBy: profile.name,
        createdAtMs: Date.now(),
      };
      commitChange(
        { ...snapshot, edges: [...snapshot.edges, newEdge] },
        sourceKind === 'god' ? 'linked person to GOD' : 'connected nodes via port',
        targetId
      );
      if (cloudMeta?.treeId && user) void syncUpsertEdge(cloudMeta.treeId, newEdge, true);
      showToast('Connection created');
    },
    [cloudMeta?.treeId, commitChange, handleLinkExisting, profile.name, showToast, snapshot, user]
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, patch: Partial<PersonNode>) => {
      const updatedNode = snapshot.nodes.find((n) => n.id === nodeId);
      if (!updatedNode) return;
      const merged: PersonNode = {
        ...updatedNode,
        ...patch,
        updatedBy: profile.name,
        updatedByColor: profile.color,
        updatedAtMs: Date.now(),
      };
      setSnapshot((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? merged : n)),
      }));

      // Debounce Firestore write for typing inside inspector
      if (cloudMeta?.treeId && user) {
        const existingTimer = nodeEditSyncTimersRef.current.get(nodeId);
        if (existingTimer) window.clearTimeout(existingTimer);
        const timer = window.setTimeout(() => {
          void syncUpsertNode(cloudMeta.treeId, merged, false);
          nodeEditSyncTimersRef.current.delete(nodeId);
        }, 900);
        nodeEditSyncTimersRef.current.set(nodeId, timer);
      }
    },
    [cloudMeta?.treeId, profile.color, profile.name, snapshot.nodes, user]
  );

  const handleMoveNodePreview = useCallback((nodeId: string, x: number, y: number) => {
    setSnapshot((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, x, y } : n)),
    }));
  }, []);

  const handleMoveNodeCommit = useCallback(
    (nodeId: string, x: number, y: number, prevX: number, prevY: number) => {
      const node = snapshot.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const prevSnap: TreeSnapshot = {
        ...snapshot,
        nodes: snapshot.nodes.map((n) =>
          n.id === nodeId ? { ...n, x: prevX, y: prevY } : n
        ),
      };
      setHistory((h) => [...h.slice(-39), prevSnap]);
      setFuture([]);
      const updated = { ...node, x, y, updatedBy: profile.name, updatedByColor: profile.color };
      if (cloudMeta?.treeId && user) {
        void syncUpsertNode(cloudMeta.treeId, updated, false);
      }
    },
    [cloudMeta?.treeId, profile.color, profile.name, snapshot, user]
  );

  const handleDeletePerson = useCallback(
    (personId: string) => {
      const target = snapshot.nodes.find((n) => n.id === personId);
      if (!target) return;
      const removedUnionIds = snapshot.unions
        .filter((u) => u.partnerAId === personId || u.partnerBId === personId)
        .map((u) => u.id);
      const removedUnionSet = new Set(removedUnionIds);
      const removedEdgeIds = snapshot.edges
        .filter(
          (e) =>
            e.targetId === personId ||
            (e.sourceKind === 'person' && e.sourceId === personId) ||
            (e.sourceKind === 'union' && removedUnionSet.has(e.sourceId))
        )
        .map((e) => e.id);

      const cleaned = deletePersonFromTree(snapshot, personId);
      commitChange(cleaned, `removed ${target.name}`, '');
      if (selectedNodeId === personId) setSelectedNodeId(null);
      if (cloudMeta?.treeId && user) {
        void syncDeleteNode(cloudMeta.treeId, personId, removedUnionIds, removedEdgeIds);
      }
      showToast(`Removed ${target.name}`, true);
    },
    [cloudMeta?.treeId, commitChange, selectedNodeId, showToast, snapshot, user]
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      commitChange({
        ...snapshot,
        edges: snapshot.edges.filter((e) => e.id !== edgeId),
      });
      if (cloudMeta?.treeId && user) void syncDeleteEdge(cloudMeta.treeId, edgeId);
      showToast('Connection removed', true);
    },
    [cloudMeta?.treeId, commitChange, showToast, snapshot, user]
  );

  const handleUpdateUnion = useCallback(
    (unionId: string, patch: Partial<typeof snapshot.unions[number]>) => {
      const u = snapshot.unions.find((x) => x.id === unionId);
      if (!u) return;
      const merged = { ...u, ...patch, updatedBy: profile.name, updatedAtMs: Date.now() };
      setSnapshot((prev) => ({
        ...prev,
        unions: prev.unions.map((x) => (x.id === unionId ? merged : x)),
      }));
      if (cloudMeta?.treeId && user) void syncUpsertUnion(cloudMeta.treeId, merged, false);
    },
    [cloudMeta?.treeId, profile.name, snapshot, user]
  );

  const handleDeleteUnion = useCallback(
    (unionId: string) => {
      const removedEdgeIds = snapshot.edges
        .filter((e) => e.sourceKind === 'union' && e.sourceId === unionId)
        .map((e) => e.id);
      commitChange({
        ...snapshot,
        unions: snapshot.unions.filter((u) => u.id !== unionId),
        edges: snapshot.edges.filter((e) => !(e.sourceKind === 'union' && e.sourceId === unionId)),
      });
      if (selectedUnionId === unionId) setSelectedUnionId(null);
      if (cloudMeta?.treeId && user) {
        void syncDeleteUnion(cloudMeta.treeId, unionId, removedEdgeIds);
      }
      showToast('Union removed', true);
    },
    [cloudMeta?.treeId, commitChange, selectedUnionId, showToast, snapshot, user]
  );

  const handleConfigChange = useCallback(
    (nextConfig: TreeConfig) => {
      setSnapshot((prev) => ({ ...prev, config: nextConfig }));
      if (cloudMeta?.treeId && user) {
        if (configSyncTimerRef.current) window.clearTimeout(configSyncTimerRef.current);
        configSyncTimerRef.current = window.setTimeout(() => {
          void syncConfig(cloudMeta.treeId, nextConfig, profile.name);
        }, 650);
      }
    },
    [cloudMeta?.treeId, profile.name, user]
  );

  // Auth & Cloud Actions
  const handleSignIn = async () => {
    setSyncBusy(true);
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in to Google');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sign-in was cancelled.');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCloudMeta(null);
    setMembers([]);
    showToast('Signed out — local saves remain active');
  };

  const handleCreateCloudTree = async () => {
    if (!user) return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      const meta = await createCloudTreeFromSnapshot(user.uid, profile, snapshot);
      setCloudMeta(meta);
      showToast('Cloud tree created — share the code with anyone you like!');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Could not create cloud tree.');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleJoinByCode = async (code: string) => {
    if (!user) return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      const meta = await joinCloudTreeByCode(user.uid, profile, code);
      if (!meta) {
        setSyncError('No shared tree found for that code. Double-check and try again.');
        return;
      }
      setCloudMeta(meta);
      showToast(`Joined "${meta.title}"`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Could not join shared tree.');
    } finally {
      setSyncBusy(false);
    }
  };

  // Export / Import helpers
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lineage-bible-tree-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<TreeSnapshot>;
      if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
        throw new Error('Invalid file format');
      }
      const next: TreeSnapshot = {
        title: parsed.title || snapshot.title,
        subtitle: parsed.subtitle || snapshot.subtitle,
        nodes: parsed.nodes,
        unions: Array.isArray(parsed.unions) ? parsed.unions : [],
        edges: parsed.edges,
        config: parsed.config ? { ...DEFAULT_CONFIG, ...parsed.config } : snapshot.config,
        activity: Array.isArray(parsed.activity) ? parsed.activity : snapshot.activity,
      };
      commitChange(next, `imported ${next.nodes.length} people`);
      setShowSyncModal(false);
      showToast(`Imported ${next.nodes.length} people`);
    } catch {
      setSyncError('That file is not a valid Lineage JSON backup.');
    }
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lineage-bible-tree-${new Date().toISOString().slice(0, 10)}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('SVG image exported');
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (e.key === 'Escape') {
        setMenuTarget(null);
        setShowCustomize(false);
        setShowAddModal(null);
        setShowSyncModal(false);
        setShowSearchBar(false);
        setSelectedNodeId(null);
        setSelectedUnionId(null);
        return;
      }

      if (inInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSearchBar(true);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId) {
        e.preventDefault();
        handleDeletePerson(selectedNodeId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleDeletePerson, handleRedo, handleUndo, selectedNodeId]);

  const highlightedIds = useMemo(() => {
    const q = canvasSearch.trim().toLowerCase();
    if (!q) return new Set<string>();
    return new Set(
      snapshot.nodes
        .filter(
          (n) =>
            n.name.toLowerCase().includes(q) ||
            n.altName.toLowerCase().includes(q) ||
            n.title.toLowerCase().includes(q) ||
            n.scriptureRefs.toLowerCase().includes(q)
        )
        .map((n) => n.id)
    );
  }, [canvasSearch, snapshot.nodes]);

  const selectedNode = selectedNodeId
    ? snapshot.nodes.find((n) => n.id === selectedNodeId) ?? null
    : null;
  const selectedUnion = selectedUnionId
    ? snapshot.unions.find((u) => u.id === selectedUnionId) ?? null
    : null;

  const navItems: { id: ViewTabId; label: string; mobileLabel: string; icon: typeof GitBranch }[] = [
    { id: 'canvas', label: 'Canvas', mobileLabel: 'Tree', icon: GitBranch },
    { id: 'directory', label: 'Directory', mobileLabel: 'People', icon: BookOpen },
    { id: 'timeline', label: 'Timeline', mobileLabel: 'Eras', icon: Clock },
    { id: 'activity', label: 'Progress', mobileLabel: 'Progress', icon: History },
  ];

  return (
    <div
      className="flex flex-col h-dvh w-full overflow-hidden"
      style={{ backgroundColor: 'var(--canvas-bg)', color: 'var(--ink)' }}
    >
      {/* Clean 3-zone Top Bar Contract (single-line, compact on mobile) */}
      <header
        className="h-[54px] md:h-[57px] px-4 md:px-6 border-b flex items-center justify-between gap-4 md:gap-8 shrink-0 z-30 pt-safe"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line-subtle)',
        }}
      >
        {/* Zone 1: Brand Wordmark + minimalistic download icon */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('canvas')}
            className="font-display text-2xl font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            style={{ color: 'var(--ink)' }}
          >
            Lineage
          </button>
          <DownloadAppMenu
            snapshot={snapshot}
            onExportJson={handleExportJson}
            onExportSvg={handleExportSvg}
            onNotify={(msg) => showToast(msg)}
          />
        </div>

        {/* Zone 2: Primary navigation links (desktop/tablet) */}
        <nav aria-label="Workspace views" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className="relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                style={{ color: active ? 'var(--ink)' : 'var(--ink-muted)' }}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute left-0 right-0 -bottom-[17px] h-[2px] rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <button
          type="button"
          onClick={() => setShowAddModal('')}
          className="px-3.5 md:px-4 py-2 rounded-xl text-xs md:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <Plus className="w-4 h-4" />
          <span>Add Person</span>
        </button>
      </header>

      {/* Main Content Area */}
      <main className="relative flex-1 min-h-0 overflow-hidden">
        {activeView === 'canvas' && (
          <>
            {/* Secondary Workspace Toolbar (floating unobtrusively inside canvas) */}
            <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
              {/* Quiet metadata / search input */}
              <div className="pointer-events-auto flex items-center gap-1.5">
                {showSearchBar ? (
                  <div
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl border backdrop-blur-md pop-enter"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--surface) 94%, transparent)',
                      borderColor: 'var(--line-strong)',
                    }}
                  >
                    <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-subtle)' }} />
                    <input
                      type="text"
                      autoFocus
                      value={canvasSearch}
                      onChange={(e) => setCanvasSearch(e.target.value)}
                      placeholder="Highlight person or verse..."
                      className="bg-transparent text-xs outline-none w-36 sm:w-48"
                      style={{ color: 'var(--ink)' }}
                    />
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        setCanvasSearch('');
                        setShowSearchBar(false);
                      }}
                      className="cursor-pointer"
                      style={{ color: 'var(--ink-subtle)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSearchBar(true)}
                    aria-label="Search on canvas"
                    className="h-9 px-3 rounded-xl border backdrop-blur-md flex items-center gap-2 text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
                      borderColor: 'var(--line-strong)',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Search</span>
                    <span className="hidden md:inline font-mono-tab opacity-60">
                      {snapshot.nodes.length}
                    </span>
                  </button>
                )}
              </div>

              {/* Action controls: Undo, Redo, Customize, Sync */}
              <div
                className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
                  borderColor: 'var(--line-strong)',
                }}
              >
                <button
                  type="button"
                  disabled={history.length === 0}
                  onClick={handleUndo}
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                  className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg disabled:opacity-35 cursor-pointer"
                  style={{ color: 'var(--ink)' }}
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={future.length === 0}
                  onClick={handleRedo}
                  aria-label="Redo"
                  title="Redo (Ctrl+Shift+Z)"
                  className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg disabled:opacity-35 cursor-pointer"
                  style={{ color: 'var(--ink)' }}
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <div className="hidden sm:block w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--line-subtle)' }} />
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomize((v) => !v);
                    setSelectedNodeId(null);
                    setSelectedUnionId(null);
                  }}
                  aria-label="Customize appearance"
                  className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: showCustomize ? 'var(--accent-soft)' : 'transparent',
                    color: showCustomize ? 'var(--accent)' : 'var(--ink)',
                  }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Style</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSyncModal(true)}
                  aria-label="Sync and share"
                  className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                  style={{ color: cloudMeta ? 'var(--accent)' : 'var(--ink)' }}
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{cloudMeta ? 'Synced' : 'Sync'}</span>
                </button>
              </div>
            </div>

            <FamilyCanvas
              nodes={snapshot.nodes}
              unions={snapshot.unions}
              edges={snapshot.edges}
              config={snapshot.config}
              viewport={viewport}
              selectedNodeId={selectedNodeId}
              selectedUnionId={selectedUnionId}
              editingNodeId={editingNodeId}
              editingIsNew={editingIsNew}
              highlightedIds={highlightedIds}
              svgRef={svgRef}
              onViewportChange={setViewport}
              onSelectNode={(id) => {
                setSelectedNodeId(id);
                if (id) setShowCustomize(false);
              }}
              onSelectUnion={(id) => {
                setSelectedUnionId(id);
                if (id) setShowCustomize(false);
              }}
              onStartEditNode={(id) => {
                setEditingNodeId(id);
                setEditingIsNew(false);
              }}
              onCommitEditNode={handleCommitEditNode}
              onCancelEditNode={() => {
                setEditingNodeId(null);
                setEditingIsNew(false);
              }}
              onMoveNodePreview={handleMoveNodePreview}
              onMoveNodeCommit={handleMoveNodeCommit}
              onOpenMenu={setMenuTarget}
              onQuickAddFromGod={handleQuickAddFromGod}
              onQuickAddFromPerson={handleQuickAddFromPerson}
              onQuickAddUnionChild={handleQuickAddUnionChild}
              onDeletePerson={(id) => {
                if (editingNodeId === id) {
                  setEditingNodeId(null);
                  setEditingIsNew(false);
                }
                handleDeletePerson(id);
              }}
              onCompletePortLink={handleCompletePortLink}
              onFitView={handleFitView}
              onAutoLayout={handleAutoLayout}
            />

            {/* Collapsible Connection Port Color Legend */}
            <div className="hidden sm:block absolute bottom-4 right-4 z-20">
              {showLegend ? (
                <div
                  className="rounded-xl border backdrop-blur-md px-3.5 py-2.5 max-w-[260px]"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
                    borderColor: 'var(--line-strong)',
                  }}
                >
                  <div className="flex items-center justify-between gap-4 mb-1.5">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                      Port colors
                    </span>
                    <button
                      type="button"
                      aria-label="Hide legend"
                      onClick={() => setShowLegend(false)}
                      className="text-[11px] cursor-pointer"
                      style={{ color: 'var(--ink-subtle)' }}
                    >
                      Hide
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {snapshot.config.connectionTypes.slice(0, 6).map((ct) => (
                      <div key={ct.id} className="flex items-center gap-1.5 text-[11px]">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ct.color }}
                        />
                        <span style={{ color: 'var(--ink-muted)' }}>{ct.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label="Show port color legend"
                  onClick={() => setShowLegend(true)}
                  className="w-9 h-9 rounded-xl border backdrop-blur-md flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
                    borderColor: 'var(--line-strong)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  <Info className="w-4 h-4" />
                </button>
              )}
            </div>
          </>
        )}

        {activeView === 'directory' && (
          <DirectoryView
            nodes={snapshot.nodes}
            onFocusNode={focusNodeOnCanvas}
          />
        )}

        {activeView === 'timeline' && (
          <TimelineView
            nodes={snapshot.nodes}
            onFocusNode={focusNodeOnCanvas}
            onAddInEra={(era) => setShowAddModal(era)}
          />
        )}

        {activeView === 'activity' && (
          <ActivityView
            nodes={snapshot.nodes}
            unions={snapshot.unions}
            edges={snapshot.edges}
            activity={snapshot.activity}
            onFocusNode={focusNodeOnCanvas}
          />
        )}
      </main>

      {/* Mobile bottom tab bar (56px — combined with 54px top bar keeps sticky chrome ~13% of 844px iPhone!) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden h-[56px] border-t grid grid-cols-4 items-center shrink-0 z-30 pb-safe"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 94%, transparent)',
          borderColor: 'var(--line-subtle)',
          backdropFilter: 'blur(12px)',
        }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className="flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer"
              style={{ color: active ? 'var(--accent)' : 'var(--ink-muted)' }}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
              <span className="text-[10px] font-medium leading-none">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Contextual Panels & Popovers */}
      {menuTarget && (
        <NodeActionPopover
          target={menuTarget}
          nodes={snapshot.nodes}
          unions={snapshot.unions}
          connectionTypes={snapshot.config.connectionTypes}
          onClose={() => setMenuTarget(null)}
          onAddSpouse={handleAddSpouse}
          onAddRelative={handleAddRelative}
          onQuickAddUnionChild={handleQuickAddUnionChild}
          onLinkExisting={handleLinkExisting}
          onUpdateUnionType={(unionId, connectionTypeId) =>
            handleUpdateUnion(unionId, { connectionTypeId })
          }
          onEditUnion={(unionId) => {
            setSelectedUnionId(unionId);
            setSelectedNodeId(null);
            setShowCustomize(false);
          }}
          onDeleteUnion={handleDeleteUnion}
        />
      )}

      {selectedNode && activeView === 'canvas' && !showCustomize && (
        <PersonInspector
          node={selectedNode}
          nodes={snapshot.nodes}
          unions={snapshot.unions}
          edges={snapshot.edges}
          connectionTypes={snapshot.config.connectionTypes}
          onClose={() => setSelectedNodeId(null)}
          onUpdate={(patch) => handleUpdateNode(selectedNode.id, patch)}
          onDelete={() => handleDeletePerson(selectedNode.id)}
          onFocusNode={focusNodeOnCanvas}
          onDeleteEdge={handleDeleteEdge}
          onDeleteUnion={handleDeleteUnion}
          onOpenAddMenu={(id) => {
            const rect = svgRef.current?.getBoundingClientRect();
            const n = snapshot.nodes.find((x) => x.id === id);
            setMenuTarget({
              kind: 'add-person-rel',
              id,
              screenX: (rect?.left ?? 0) + (n ? n.x * viewport.scale + viewport.x : 300),
              screenY: (rect?.top ?? 0) + (n ? n.y * viewport.scale + viewport.y : 200),
            });
          }}
        />
      )}

      {selectedUnion && activeView === 'canvas' && !showCustomize && !selectedNode && (
        <UnionInspector
          union={selectedUnion}
          nodes={snapshot.nodes}
          connectionTypes={snapshot.config.connectionTypes}
          onClose={() => setSelectedUnionId(null)}
          onUpdate={(patch) => handleUpdateUnion(selectedUnion.id, patch)}
          onAddChild={() => handleQuickAddUnionChild(selectedUnion.id)}
          onDelete={() => handleDeleteUnion(selectedUnion.id)}
        />
      )}

      {showCustomize && (
        <CustomizePanel
          config={snapshot.config}
          onChange={handleConfigChange}
          onClose={() => setShowCustomize(false)}
        />
      )}

      {showSyncModal && (
        <SyncShareModal
          user={user}
          cloudMeta={cloudMeta}
          members={members}
          profile={profile}
          syncError={syncError}
          busy={syncBusy}
          onClose={() => setShowSyncModal(false)}
          onUpdateProfile={setProfile}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onCreateCloudTree={handleCreateCloudTree}
          onJoinByCode={handleJoinByCode}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onExportSvg={handleExportSvg}
        />
      )}

      {showAddModal !== null && (
        <AddPersonModal
          defaultEra={showAddModal || undefined}
          onClose={() => setShowAddModal(null)}
          onSubmit={handleAddStandalonePerson}
        />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-3 pop-enter"
          style={{
            backgroundColor: 'var(--ink)',
            color: 'var(--canvas-bg)',
            borderColor: 'var(--line-strong)',
            boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
          }}
        >
          <span>{toast.message}</span>
          {toast.undoable && history.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              className="underline font-semibold cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-4 left-4 z-50 px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-2"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--accent)',
            color: 'var(--ink)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
          }}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: 'var(--accent)' }}
          />
          Offline mode — changes saved locally
        </div>
      )}
    </div>
  );
}
