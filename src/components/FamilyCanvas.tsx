import React, { useMemo, useRef, useState } from 'react';
import {
  LayoutGrid,
  Maximize2,
  Minus,
  Plus,
} from 'lucide-react';
import type {
  ConnectionTypeDef,
  PersonNode,
  PortSide,
  TreeConfig,
  TreeEdge,
  UnionNode,
  ViewportState,
} from '../types/tree';
import { getNodeHeight, NODE_WIDTH } from '../data/connectionTypes';
import {
  buildConnectionPath,
  countDescendants,
  findNearestPortTarget,
  getConnectionColor,
  getHiddenNodeIds,
  getPortPosition,
  getUnionGeometry,
  GOD_ANCHOR,
  GOD_NODE_ID,
  GOD_PORT_BOTTOM,
  GOD_STAR_RADIUS,
  resolveAllPortColors,
  type Point,
  type SnapPortTarget,
} from '../utils/treeLayout';

type EdgeSourceKind = 'person' | 'union' | 'god';

interface PendingPortLink {
  sourceId: string;
  sourceKind: EdgeSourceKind;
  sourcePort: PortSide;
  startPoint: Point;
}

export interface NodeMenuTarget {
  kind: 'add-person-rel' | 'union-menu';
  id: string;
  screenX: number;
  screenY: number;
}

interface FamilyCanvasProps {
  nodes: PersonNode[];
  unions: UnionNode[];
  edges: TreeEdge[];
  config: TreeConfig;
  viewport: ViewportState;
  selectedNodeId: string | null;
  selectedUnionId: string | null;
  editingNodeId: string | null;
  editingIsNew: boolean;
  highlightedIds: Set<string>;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onViewportChange: (next: ViewportState) => void;
  onSelectNode: (nodeId: string | null) => void;
  onSelectUnion: (unionId: string | null) => void;
  onStartEditNode: (nodeId: string) => void;
  onCommitEditNode: (nodeId: string, nextName: string) => void;
  onCancelEditNode: () => void;
  onMoveNodePreview: (nodeId: string, x: number, y: number) => void;
  onMoveNodeCommit: (nodeId: string, x: number, y: number, prevX: number, prevY: number) => void;
  onOpenMenu: (target: NodeMenuTarget | null) => void;
  onQuickAddFromGod: () => void;
  onQuickAddFromPerson: (personId: string) => void;
  onQuickAddUnionChild: (unionId: string) => void;
  onDeletePerson: (personId: string) => void;
  onCompletePortLink: (
    sourceId: string,
    sourceKind: EdgeSourceKind,
    sourcePort: PortSide,
    targetId: string,
    targetPort: PortSide
  ) => void;
  onFitView: () => void;
  onAutoLayout: () => void;
}

function PortCircleGlyph({
  cx,
  cy,
  colors,
  isActive,
  lineWidth,
}: {
  cx: number;
  cy: number;
  colors: string[];
  isActive: boolean;
  lineWidth: number;
}) {
  const r = isActive ? 8 : 6.5;
  const strokeW = Math.max(1.75, Math.min(2.6, lineWidth));

  if (colors.length === 0) {
    return (
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="var(--port-bg)"
        stroke={isActive ? 'var(--accent)' : 'var(--node-stroke)'}
        strokeWidth={strokeW}
        className="transition-transform duration-150"
      />
    );
  }

  if (colors.length === 1) {
    return (
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={colors[0]}
        stroke="var(--port-bg)"
        strokeWidth={2}
        style={{
          filter: isActive ? 'drop-shadow(0 0 0 2px var(--accent))' : undefined,
        }}
      />
    );
  }

  // Multi-type port: split pie slices showing every connected color
  const sliceAngle = (2 * Math.PI) / colors.length;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="var(--port-bg)" />
      {colors.map((color, idx) => {
        const a0 = idx * sliceAngle - Math.PI / 2;
        const a1 = (idx + 1) * sliceAngle - Math.PI / 2;
        const x0 = cx + r * Math.cos(a0);
        const y0 = cy + r * Math.sin(a0);
        const x1 = cx + r * Math.cos(a1);
        const y1 = cy + r * Math.sin(a1);
        const largeArc = sliceAngle > Math.PI ? 1 : 0;
        const d = `M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
        return <path key={color} d={d} fill={color} />;
      })}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--port-bg)" strokeWidth={1.75} />
    </g>
  );
}

function DiamondGlyph({
  x,
  y,
  symbol,
  accent,
}: {
  x: number;
  y: number;
  symbol: '+' | '-';
  accent?: boolean;
}) {
  const half = 8.5;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={-half}
        y={-half}
        width={half * 2}
        height={half * 2}
        rx={2.5}
        transform="rotate(45)"
        fill={accent ? 'var(--accent)' : 'var(--port-bg)'}
        stroke={accent ? 'var(--accent)' : 'var(--node-stroke)'}
        strokeWidth={1.75}
      />
      {symbol === '+' ? (
        <path
          d="M -3.6 0 L 3.6 0 M 0 -3.6 L 0 3.6"
          stroke={accent ? '#FFFFFF' : 'var(--node-stroke)'}
          strokeWidth={1.65}
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M -3.6 0 L 3.6 0"
          stroke="var(--node-stroke)"
          strokeWidth={1.65}
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

function getConnectionDef(
  id: string,
  types: ConnectionTypeDef[]
): ConnectionTypeDef | undefined {
  return types.find((t) => t.id === id);
}

function buildStarPath(cx: number, cy: number, outerR: number, innerR: number, points = 8): string {
  const cmds: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    cmds.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return `${cmds.join(' ')} Z`;
}

export function FamilyCanvas({
  nodes,
  unions,
  edges,
  config,
  viewport,
  selectedNodeId,
  selectedUnionId,
  editingNodeId,
  editingIsNew,
  highlightedIds,
  svgRef,
  onViewportChange,
  onSelectNode,
  onSelectUnion,
  onStartEditNode,
  onCommitEditNode,
  onCancelEditNode,
  onMoveNodePreview,
  onMoveNodeCommit,
  onOpenMenu,
  onQuickAddFromGod,
  onQuickAddFromPerson,
  onQuickAddUnionChild,
  onDeletePerson,
  onCompletePortLink,
  onFitView,
  onAutoLayout,
}: FamilyCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const panStateRef = useRef<{
    startX: number;
    startY: number;
    origVx: number;
    origVy: number;
    moved: boolean;
  } | null>(null);
  const pinchStateRef = useRef<{
    startDist: number;
    startScale: number;
    midWorldX: number;
    midWorldY: number;
  } | null>(null);
  const dragNodeRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);

  const portDragRef = useRef<{
    sourceId: string;
    sourceKind: EdgeSourceKind;
    sourcePort: PortSide;
    startPoint: Point;
    startClientX: number;
    startClientY: number;
    dragging: boolean;
  } | null>(null);

  const [pendingLink, setPendingLink] = useState<PendingPortLink | null>(null);
  const [cursorWorld, setCursorWorld] = useState<Point | null>(null);
  const [snapTarget, setSnapTarget] = useState<SnapPortTarget | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const editingCommittedRef = useRef(false);

  const editingNode = useMemo(
    () => (editingNodeId ? nodes.find((n) => n.id === editingNodeId) ?? null : null),
    [editingNodeId, nodes]
  );

  React.useEffect(() => {
    if (editingNode) {
      editingCommittedRef.current = false;
      setEditingDraft(editingIsNew ? '' : editingNode.name);
    }
  }, [editingNodeId, editingIsNew, editingNode?.id]);

  const nodeHeight = getNodeHeight(config.nodeDensity);
  const nodeStrokeW = Math.max(2, Math.min(3.2, config.lineWidth + 0.5));

  const hiddenIds = useMemo(
    () => getHiddenNodeIds(nodes, unions, edges),
    [nodes, unions, edges]
  );

  const visibleNodes = useMemo(
    () => nodes.filter((n) => !hiddenIds.has(n.id)),
    [nodes, hiddenIds]
  );

  const nodesById = useMemo(
    () => new Map(nodes.map((n) => [n.id, n])),
    [nodes]
  );

  const visibleNodeIdSet = useMemo(
    () => new Set(visibleNodes.map((n) => n.id)),
    [visibleNodes]
  );

  const visibleUnions = useMemo(
    () =>
      unions.filter(
        (u) => visibleNodeIdSet.has(u.partnerAId) && visibleNodeIdSet.has(u.partnerBId)
      ),
    [unions, visibleNodeIdSet]
  );

  const unionGeoms = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getUnionGeometry>>();
    for (const u of visibleUnions) {
      const a = nodesById.get(u.partnerAId);
      const b = nodesById.get(u.partnerBId);
      if (a && b) {
        map.set(u.id, getUnionGeometry(a, b, NODE_WIDTH, nodeHeight));
      }
    }
    return map;
  }, [visibleUnions, nodesById, nodeHeight]);

  const portColors = useMemo(
    () =>
      resolveAllPortColors(
        nodes,
        unions,
        edges,
        config.connectionTypes,
        NODE_WIDTH,
        nodeHeight
      ),
    [nodes, unions, edges, config.connectionTypes, nodeHeight]
  );

  const descendantCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of visibleNodes) {
      if (n.collapsed) {
        map.set(n.id, countDescendants(n.id, unions, edges));
      }
    }
    return map;
  }, [visibleNodes, unions, edges]);

  const visibleEdges = useMemo(() => {
    return edges.filter((e) => {
      if (!visibleNodeIdSet.has(e.targetId)) return false;
      if (e.sourceKind === 'god') return true;
      if (e.sourceKind === 'union') {
        return unionGeoms.has(e.sourceId);
      }
      return visibleNodeIdSet.has(e.sourceId);
    });
  }, [edges, visibleNodeIdSet, unionGeoms]);

  const godChildCount = useMemo(
    () => edges.filter((e) => e.sourceKind === 'god').length,
    [edges]
  );

  const godStarColor = useMemo(
    () => getConnectionColor('creation', config.connectionTypes),
    [config.connectionTypes]
  );

  const godStarPath = useMemo(
    () => buildStarPath(GOD_ANCHOR.x, GOD_ANCHOR.y, GOD_STAR_RADIUS, GOD_STAR_RADIUS * 0.56, 8),
    []
  );

  const clientToWorld = (clientX: number, clientY: number): Point => {
    const rect = containerRef.current?.getBoundingClientRect();
    const lx = clientX - (rect?.left ?? 0);
    const ly = clientY - (rect?.top ?? 0);
    return {
      x: (lx - viewport.x) / viewport.scale,
      y: (ly - viewport.y) / viewport.scale,
    };
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    const mx = e.clientX - (rect?.left ?? 0);
    const my = e.clientY - (rect?.top ?? 0);

    // Trackpad pinch (ctrlKey) or mouse wheel zooms smoothly toward cursor
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) < 1) {
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0014));
      const nextScale = Math.max(0.22, Math.min(2.6, viewport.scale * factor));
      const wx = (mx - viewport.x) / viewport.scale;
      const wy = (my - viewport.y) / viewport.scale;
      onViewportChange({
        scale: nextScale,
        x: mx - wx * nextScale,
        y: my - wy * nextScale,
      });
    } else {
      // Two-finger MacBook trackpad horizontal+vertical pan
      onViewportChange({
        ...viewport,
        x: viewport.x - e.deltaX,
        y: viewport.y - e.deltaY,
      });
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      // Start pinch zoom on phone/iPad
      const pts = [...pointersRef.current.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = containerRef.current?.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0);
      const midY = (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0);
      pinchStateRef.current = {
        startDist: Math.max(10, dist),
        startScale: viewport.scale,
        midWorldX: (midX - viewport.x) / viewport.scale,
        midWorldY: (midY - viewport.y) / viewport.scale,
      };
      panStateRef.current = null;
      return;
    }

    if (pointersRef.current.size === 1) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      panStateRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origVx: viewport.x,
        origVy: viewport.y,
        moved: false,
      };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (portDragRef.current) {
      const pd = portDragRef.current;
      const dist = Math.hypot(e.clientX - pd.startClientX, e.clientY - pd.startClientY);
      if (dist > 6 && !pd.dragging) {
        pd.dragging = true;
        setPendingLink({
          sourceId: pd.sourceId,
          sourceKind: pd.sourceKind,
          sourcePort: pd.sourcePort,
          startPoint: pd.startPoint,
        });
      }
      if (pd.dragging) {
        const world = clientToWorld(e.clientX, e.clientY);
        const excludeId = pd.sourceKind === 'person' ? pd.sourceId : null;
        const nearest = findNearestPortTarget(
          world,
          visibleNodes,
          excludeId,
          NODE_WIDTH,
          nodeHeight,
          48
        );
        setCursorWorld(world);
        setSnapTarget(nearest);
      }
      return;
    }

    if (pendingLink) {
      const world = clientToWorld(e.clientX, e.clientY);
      const excludeId = pendingLink.sourceKind === 'person' ? pendingLink.sourceId : null;
      setCursorWorld(world);
      setSnapTarget(
        findNearestPortTarget(world, visibleNodes, excludeId, NODE_WIDTH, nodeHeight, 44)
      );
    }

    if (dragNodeRef.current) {
      const d = dragNodeRef.current;
      const dx = (e.clientX - d.startClientX) / viewport.scale;
      const dy = (e.clientY - d.startClientY) / viewport.scale;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) d.moved = true;
      if (d.moved) {
        const nextX = Math.round((d.origX + dx) / 4) * 4;
        const nextY = Math.round((d.origY + dy) / 4) * 4;
        d.lastX = nextX;
        d.lastY = nextY;
        onMoveNodePreview(d.id, nextX, nextY);
      }
      return;
    }

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size === 2 && pinchStateRef.current) {
      const pts = [...pointersRef.current.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = containerRef.current?.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0);
      const midY = (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0);
      const nextScale = Math.max(
        0.22,
        Math.min(2.6, pinchStateRef.current.startScale * (dist / pinchStateRef.current.startDist))
      );
      onViewportChange({
        scale: nextScale,
        x: midX - pinchStateRef.current.midWorldX * nextScale,
        y: midY - pinchStateRef.current.midWorldY * nextScale,
      });
      return;
    }

    if (panStateRef.current && pointersRef.current.size === 1) {
      const dx = e.clientX - panStateRef.current.startX;
      const dy = e.clientY - panStateRef.current.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        panStateRef.current.moved = true;
      }
      if (panStateRef.current.moved) {
        onViewportChange({
          ...viewport,
          x: panStateRef.current.origVx + dx,
          y: panStateRef.current.origVy + dy,
        });
      }
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }

    if (portDragRef.current) {
      const pd = portDragRef.current;
      portDragRef.current = null;

      if (pd.dragging) {
        const world = clientToWorld(e.clientX, e.clientY);
        const excludeId = pd.sourceKind === 'person' ? pd.sourceId : null;
        const target =
          snapTarget ??
          findNearestPortTarget(world, visibleNodes, excludeId, NODE_WIDTH, nodeHeight, 48);
        if (target) {
          onCompletePortLink(
            pd.sourceId,
            pd.sourceKind,
            pd.sourcePort,
            target.personId,
            target.port
          );
        }
        setPendingLink(null);
        setCursorWorld(null);
        setSnapTarget(null);
        return;
      }

      // Quick click/tap on a port: toggle or finish click-to-connect mode
      if (!pendingLink) {
        setPendingLink({
          sourceId: pd.sourceId,
          sourceKind: pd.sourceKind,
          sourcePort: pd.sourcePort,
          startPoint: pd.startPoint,
        });
        setCursorWorld(pd.startPoint);
        setSnapTarget(null);
      } else if (pendingLink.sourceId === pd.sourceId) {
        setPendingLink(null);
        setCursorWorld(null);
        setSnapTarget(null);
      } else if (pd.sourceKind === 'person') {
        onCompletePortLink(
          pendingLink.sourceId,
          pendingLink.sourceKind,
          pendingLink.sourcePort,
          pd.sourceId,
          pd.sourcePort
        );
        setPendingLink(null);
        setCursorWorld(null);
        setSnapTarget(null);
      }
      return;
    }

    if (dragNodeRef.current) {
      const d = dragNodeRef.current;
      dragNodeRef.current = null;
      if (d.moved && (d.lastX !== d.origX || d.lastY !== d.origY)) {
        onMoveNodeCommit(d.id, d.lastX, d.lastY, d.origX, d.origY);
      } else {
        onSelectNode(d.id);
        onSelectUnion(null);
      }
      return;
    }

    if (panStateRef.current && !panStateRef.current.moved) {
      if (pendingLink) {
        setPendingLink(null);
        setCursorWorld(null);
        setSnapTarget(null);
      } else {
        onSelectNode(null);
        onSelectUnion(null);
        onOpenMenu(null);
      }
    }
    panStateRef.current = null;
  };

  const startNodeDrag = (e: React.PointerEvent, node: PersonNode) => {
    e.stopPropagation();
    if (pendingLink) {
      if (pendingLink.sourceId !== node.id) {
        const world = clientToWorld(e.clientX, e.clientY);
        const candidates: ('left' | 'top' | 'right')[] = ['left', 'top', 'right'];
        let bestPort: 'left' | 'top' | 'right' = 'top';
        let bestDist = Infinity;
        for (const port of candidates) {
          const pt = getPortPosition(node, port, NODE_WIDTH, nodeHeight);
          const d = Math.hypot(world.x - pt.x, world.y - pt.y);
          if (d < bestDist) {
            bestDist = d;
            bestPort = port;
          }
        }
        onCompletePortLink(
          pendingLink.sourceId,
          pendingLink.sourceKind,
          pendingLink.sourcePort,
          node.id,
          bestPort
        );
      }
      setPendingLink(null);
      setCursorWorld(null);
      setSnapTarget(null);
      return;
    }
    onOpenMenu(null);
    dragNodeRef.current = {
      id: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
      lastX: node.x,
      lastY: node.y,
      moved: false,
    };
  };

  const handlePortPointerDown = (
    e: React.PointerEvent,
    entityId: string,
    kind: EdgeSourceKind,
    port: PortSide,
    point: Point
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    e.preventDefault();
    onOpenMenu(null);
    containerRef.current?.setPointerCapture?.(e.pointerId);
    portDragRef.current = {
      sourceId: entityId,
      sourceKind: kind,
      sourcePort: port,
      startPoint: point,
      startClientX: e.clientX,
      startClientY: e.clientY,
      dragging: false,
    };
  };

  const handlePortKeyDown = (
    e: React.KeyboardEvent,
    entityId: string,
    kind: EdgeSourceKind,
    port: PortSide,
    point: Point
  ) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation();
    if (!pendingLink) {
      setPendingLink({
        sourceId: entityId,
        sourceKind: kind,
        sourcePort: port,
        startPoint: point,
      });
      setCursorWorld(point);
      setSnapTarget(null);
    } else if (pendingLink.sourceId === entityId) {
      setPendingLink(null);
      setCursorWorld(null);
      setSnapTarget(null);
    } else if (kind === 'person') {
      onCompletePortLink(
        pendingLink.sourceId,
        pendingLink.sourceKind,
        pendingLink.sourcePort,
        entityId,
        port
      );
      setPendingLink(null);
      setCursorWorld(null);
      setSnapTarget(null);
    }
  };

  const zoomBy = (factor: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = (rect?.width ?? 800) / 2;
    const cy = (rect?.height ?? 600) / 2;
    const nextScale = Math.max(0.22, Math.min(2.6, viewport.scale * factor));
    const wx = (cx - viewport.x) / viewport.scale;
    const wy = (cy - viewport.y) / viewport.scale;
    onViewportChange({
      scale: nextScale,
      x: cx - wx * nextScale,
      y: cy - wy * nextScale,
    });
  };

  const gridSize = Math.max(18, 28 * viewport.scale);
  const gridBackground =
    config.gridStyle === 'dots'
      ? {
          backgroundImage: 'radial-gradient(var(--canvas-grid) 1.25px, transparent 1.25px)',
          backgroundSize: `${gridSize}px ${gridSize}px`,
          backgroundPosition: `${viewport.x % gridSize}px ${viewport.y % gridSize}px`,
        }
      : config.gridStyle === 'lines'
        ? {
            backgroundImage:
              'linear-gradient(to right, var(--canvas-grid) 1px, transparent 1px), linear-gradient(to bottom, var(--canvas-grid) 1px, transparent 1px)',
            backgroundSize: `${gridSize}px ${gridSize}px`,
            backgroundPosition: `${viewport.x % gridSize}px ${viewport.y % gridSize}px`,
          }
        : {};

  return (
    <div
      ref={containerRef}
      data-testid="family-canvas"
      className="canvas-surface relative w-full h-full overflow-hidden cursor-grab active:cursor-grabbing"
      style={gridBackground}
      onWheel={handleWheel}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      onPointerCancel={handleCanvasPointerUp}
    >
      {pendingLink && (
        <div
          className="fixed md:absolute top-16 md:top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full text-xs font-medium border flex items-center gap-3 pop-enter"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--accent)',
            color: 'var(--ink)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
          }}
        >
          <span>Drag to or tap any circle port to connect</span>
          <button
            type="button"
            onClick={() => {
              setPendingLink(null);
              setCursorWorld(null);
              setSnapTarget(null);
            }}
            className="font-semibold underline cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            Cancel
          </button>
        </div>
      )}

      <svg
        ref={svgRef}
        className="w-full h-full block"
        role="img"
        aria-label="Interactive biblical family tree canvas"
      >
        <g transform={`translate(${viewport.x.toFixed(2)}, ${viewport.y.toFixed(2)}) scale(${viewport.scale.toFixed(4)})`}>
          {/* 1. Connection Edges (union->child, person->person) */}
          <g className="edges-layer">
            {visibleEdges.map((edge) => {
              const target = nodesById.get(edge.targetId);
              if (!target) return null;
              let start: Point | null = null;
              if (edge.sourceKind === 'god') {
                start = GOD_PORT_BOTTOM;
              } else if (edge.sourceKind === 'union') {
                const ug = unionGeoms.get(edge.sourceId);
                if (!ug) return null;
                start = { x: ug.junction.x, y: ug.junction.y + 9.5 };
              } else {
                const src = nodesById.get(edge.sourceId);
                if (!src) return null;
                start = getPortPosition(src, edge.sourcePort, NODE_WIDTH, nodeHeight);
              }
              const end = getPortPosition(target, edge.targetPort, NODE_WIDTH, nodeHeight);
              const def = getConnectionDef(edge.connectionTypeId, config.connectionTypes);
              const color = def?.color ?? '#6B7280';
              const orientation =
                edge.sourcePort === 'left' || edge.sourcePort === 'right'
                  ? 'horizontal'
                  : 'vertical';
              const d = buildConnectionPath(start, end, config.lineStyle, orientation);
              const midX = (start.x + end.x) / 2;
              const midY = (start.y + end.y) / 2;

              return (
                <g key={edge.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={config.lineWidth}
                    strokeLinecap="round"
                    strokeDasharray={def?.dashed ? '6 5' : undefined}
                    opacity={
                      highlightedIds.size > 0 &&
                      !highlightedIds.has(edge.targetId) &&
                      !highlightedIds.has(edge.sourceId)
                        ? 0.25
                        : 0.92
                    }
                  />
                  {edge.label && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x={-edge.label.length * 3.4 - 6}
                        y={-9}
                        width={edge.label.length * 6.8 + 12}
                        height={18}
                        rx={6}
                        fill="var(--canvas-bg)"
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={10.5}
                        fontWeight={500}
                        fill={color}
                        style={{ fontFamily: 'var(--font-body)' }}
                      >
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Live link preview line (snaps magnetically to nearby ports!) */}
            {pendingLink && (snapTarget || cursorWorld) && (
              <g pointerEvents="none">
                <path
                  d={buildConnectionPath(
                    pendingLink.startPoint,
                    snapTarget ? snapTarget.point : cursorWorld!,
                    config.lineStyle,
                    pendingLink.sourcePort === 'left' || pendingLink.sourcePort === 'right'
                      ? snapTarget?.port === 'left' || snapTarget?.port === 'right'
                        ? 'horizontal'
                        : 'auto'
                      : 'auto'
                  )}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={config.lineWidth + 0.6}
                  strokeDasharray={snapTarget ? undefined : '6 4'}
                  strokeLinecap="round"
                />
                {snapTarget && (
                  <g>
                    <circle
                      cx={snapTarget.point.x}
                      cy={snapTarget.point.y}
                      r={14}
                      fill="var(--accent)"
                      opacity={0.18}
                    />
                    <circle
                      cx={snapTarget.point.x}
                      cy={snapTarget.point.y}
                      r={10}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={2}
                    />
                  </g>
                )}
              </g>
            )}
          </g>

          {/* 1b. Permanent GOD Star Origin Button */}
          <g className="god-layer">
            <g
              data-testid="god-star-button"
              role="button"
              tabIndex={0}
              aria-label="GOD — Create a person"
              className="cursor-node"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenMenu(null);
                onQuickAddFromGod();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenMenu(null);
                  onQuickAddFromGod();
                }
              }}
            >
              {/* Soft static aura behind the star */}
              <circle
                cx={GOD_ANCHOR.x}
                cy={GOD_ANCHOR.y}
                r={GOD_STAR_RADIUS + 12}
                fill={godStarColor}
                opacity={0.08}
              />
              {/* Crisp 8-point star silhouette */}
              <path
                d={godStarPath}
                fill="var(--node-bg)"
                stroke={godStarColor}
                strokeWidth={2.4}
                strokeLinejoin="round"
              />
              <text
                x={GOD_ANCHOR.x}
                y={GOD_ANCHOR.y + 1}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={14}
                fontWeight={700}
                fill={godStarColor}
                style={{
                  fontFamily: 'var(--font-display)',
                  letterSpacing: '0.16em',
                }}
              >
                GOD
              </text>
            </g>

            {/* Bottom anchor port on the GOD star (supports drag/click linking too) */}
            <g
              role="button"
              tabIndex={0}
              aria-label="bottom connection port for GOD"
              className="cursor-port"
              onPointerDown={(e) =>
                handlePortPointerDown(e, GOD_NODE_ID, 'god', 'bottom', GOD_PORT_BOTTOM)
              }
              onKeyDown={(e) =>
                handlePortKeyDown(e, GOD_NODE_ID, 'god', 'bottom', GOD_PORT_BOTTOM)
              }
            >
              <circle cx={GOD_PORT_BOTTOM.x} cy={GOD_PORT_BOTTOM.y} r={16} fill="transparent" />
              <PortCircleGlyph
                cx={GOD_PORT_BOTTOM.x}
                cy={GOD_PORT_BOTTOM.y}
                colors={godChildCount > 0 ? [godStarColor] : []}
                isActive={pendingLink?.sourceKind === 'god'}
                lineWidth={config.lineWidth}
              />
            </g>

            {/* Quiet contextual hint guiding the couple through their exact opening flow */}
            {nodes.length === 0 && (
              <text
                x={GOD_ANCHOR.x}
                y={GOD_PORT_BOTTOM.y + 38}
                textAnchor="middle"
                fontSize={14}
                fontWeight={500}
                fill="var(--ink-muted)"
                style={{ fontFamily: 'var(--font-body)' }}
                pointerEvents="none"
              >
                Click GOD to add your first person
              </text>
            )}
            {nodes.length === 1 && godChildCount === 1 && (
              <text
                x={GOD_ANCHOR.x}
                y={GOD_PORT_BOTTOM.y + 32}
                textAnchor="middle"
                fontSize={12.5}
                fontWeight={500}
                fill="var(--ink-muted)"
                style={{ fontFamily: 'var(--font-body)' }}
                pointerEvents="none"
              >
                Click GOD again to add the second person
              </text>
            )}
            {nodes.length === 2 && godChildCount === 2 && unions.length === 0 && (
              <text
                x={GOD_ANCHOR.x}
                y={GOD_PORT_BOTTOM.y + 32}
                textAnchor="middle"
                fontSize={12.5}
                fontWeight={500}
                fill="var(--ink-muted)"
                style={{ fontFamily: 'var(--font-body)' }}
                pointerEvents="none"
              >
                Drag or tap between their side circle ports to connect them
              </text>
            )}
          </g>

          {/* 2. Union Horizontal Connector Lines */}
          <g className="union-lines-layer">
            {visibleUnions.map((u) => {
              const geom = unionGeoms.get(u.id);
              if (!geom) return null;
              const color = getConnectionColor(u.connectionTypeId, config.connectionTypes);
              const def = getConnectionDef(u.connectionTypeId, config.connectionTypes);
              const d = buildConnectionPath(
                geom.leftPort,
                geom.rightPort,
                config.lineStyle === 'straight' ? 'straight' : 'horizontal' === 'horizontal' && Math.abs(geom.leftPort.y - geom.rightPort.y) < 3 ? 'straight' : config.lineStyle,
                'horizontal'
              );
              return (
                <path
                  key={`line-${u.id}`}
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={config.lineWidth + 0.25}
                  strokeLinecap="round"
                  strokeDasharray={def?.dashed ? '6 5' : undefined}
                  opacity={
                    highlightedIds.size > 0 &&
                    !highlightedIds.has(u.partnerAId) &&
                    !highlightedIds.has(u.partnerBId)
                      ? 0.25
                      : 1
                  }
                />
              );
            })}
          </g>

          {/* 3. Person Nodes (Rounded Rectangles matching Image 2 & Image 3) */}
          <g className="nodes-layer">
            {visibleNodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const isDimmed =
                highlightedIds.size > 0 && !highlightedIds.has(node.id);
              const ports = portColors[node.id] ?? { left: [], top: [], right: [] };
              const leftPt = getPortPosition(node, 'left', NODE_WIDTH, nodeHeight);
              const topPt = getPortPosition(node, 'top', NODE_WIDTH, nodeHeight);
              const rightPt = getPortPosition(node, 'right', NODE_WIDTH, nodeHeight);
              const strokeColor = isSelected
                ? 'var(--accent)'
                : node.accentColor || 'var(--node-stroke)';
              const collapsedCount = descendantCounts.get(node.id) ?? 0;

              return (
                <g
                  key={node.id}
                  data-testid={`person-node-${node.id}`}
                  opacity={isDimmed ? 0.28 : 1}
                  className="transition-opacity duration-150"
                >
                  {/* Selection halo */}
                  {isSelected && (
                    <rect
                      x={node.x - 5}
                      y={node.y - 5}
                      width={NODE_WIDTH + 10}
                      height={nodeHeight + 10}
                      rx={config.nodeRadius + 4}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={1.5}
                      opacity={0.45}
                    />
                  )}

                  {/* Rounded Rectangle Body */}
                  <g
                    onPointerDown={(e) => startNodeDrag(e, node)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onStartEditNode(node.id);
                    }}
                    className="cursor-node"
                    role="button"
                    tabIndex={0}
                    aria-label={`${node.name}${node.title ? `, ${node.title}` : ''}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectNode(node.id);
                        onSelectUnion(null);
                      }
                    }}
                  >
                    <rect
                      x={node.x}
                      y={node.y}
                      width={NODE_WIDTH}
                      height={nodeHeight}
                      rx={config.nodeRadius}
                      fill="var(--node-bg)"
                      stroke={strokeColor}
                      strokeWidth={nodeStrokeW}
                    />
                    <text
                      x={node.x + NODE_WIDTH / 2}
                      y={
                        config.nodeDensity === 'minimal'
                          ? node.y + nodeHeight / 2 + 1
                          : config.nodeDensity === 'titled'
                            ? node.y + 30
                            : node.y + 27
                      }
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={config.nodeDensity === 'minimal' ? 20 : 18.5}
                      fontWeight={600}
                      fill="var(--node-text)"
                      style={{
                        fontFamily: 'var(--font-display)',
                        letterSpacing: '-0.005em',
                      }}
                    >
                      {node.name.length > 18 ? `${node.name.slice(0, 17)}…` : node.name}
                    </text>

                    {config.nodeDensity !== 'minimal' && (node.title || node.era) && (
                      <text
                        x={node.x + NODE_WIDTH / 2}
                        y={node.y + 52}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={11.5}
                        fill="var(--ink-muted)"
                        style={{ fontFamily: 'var(--font-body)' }}
                      >
                        {(node.title || node.era).length > 24
                          ? `${(node.title || node.era).slice(0, 23)}…`
                          : node.title || node.era}
                      </text>
                    )}

                    {config.nodeDensity === 'scripture' && node.scriptureRefs && (
                      <text
                        x={node.x + NODE_WIDTH / 2}
                        y={node.y + 72}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={10.5}
                        fill="var(--ink-subtle)"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {node.scriptureRefs.split(',')[0].slice(0, 24)}
                      </text>
                    )}
                  </g>

                  {/* Collapsed descendant count hint */}
                  {node.collapsed && collapsedCount > 0 && (
                    <g
                      transform={`translate(${node.x + NODE_WIDTH / 2}, ${node.y + nodeHeight + 14})`}
                      className="cursor-node"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNode(node.id);
                      }}
                    >
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={10.5}
                        fontWeight={600}
                        fill="var(--accent)"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        +{collapsedCount} hidden
                      </text>
                    </g>
                  )}

                  {/* Top-left outside ◇+ Diamond button — left-click instant adds, right-click opens menu */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label={`Add relative to ${node.name}`}
                    className="cursor-node"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenMenu(null);
                      onQuickAddFromPerson(node.id);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenMenu({
                        kind: 'add-person-rel',
                        id: node.id,
                        screenX: e.clientX,
                        screenY: e.clientY,
                      });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenMenu(null);
                        onQuickAddFromPerson(node.id);
                      }
                    }}
                  >
                    <circle cx={node.x - 2} cy={node.y - 12} r={18} fill="transparent" />
                    <DiamondGlyph x={node.x - 2} y={node.y - 12} symbol="+" />
                  </g>

                  {/* Top-right outside ◇- Diamond button — instant remove, no confirm */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label={`Remove ${node.name}`}
                    className="cursor-node"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenMenu(null);
                      onDeletePerson(node.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenMenu(null);
                        onDeletePerson(node.id);
                      }
                    }}
                  >
                    <circle cx={node.x + NODE_WIDTH + 2} cy={node.y - 12} r={18} fill="transparent" />
                    <DiamondGlyph x={node.x + NODE_WIDTH + 2} y={node.y - 12} symbol="-" />
                  </g>

                  {/* Three Circle Ports: Left, Top, Right (colored by connection type!) */}
                  {(
                    [
                      { port: 'left' as const, pt: leftPt, colors: ports.left },
                      { port: 'top' as const, pt: topPt, colors: ports.top },
                      { port: 'right' as const, pt: rightPt, colors: ports.right },
                    ]
                  ).map(({ port, pt, colors }) => {
                    const isActive =
                      (pendingLink?.sourceId === node.id && pendingLink.sourcePort === port) ||
                      (snapTarget?.personId === node.id && snapTarget.port === port);
                    return (
                      <g
                        key={port}
                        role="button"
                        tabIndex={0}
                        aria-label={`${port} connection port for ${node.name}`}
                        className="cursor-port"
                        onPointerDown={(e) => handlePortPointerDown(e, node.id, 'person', port, pt)}
                        onKeyDown={(e) => handlePortKeyDown(e, node.id, 'person', port, pt)}
                      >
                        <circle cx={pt.x} cy={pt.y} r={17} fill="transparent" />
                        <PortCircleGlyph
                          cx={pt.x}
                          cy={pt.y}
                          colors={colors}
                          isActive={isActive}
                          lineWidth={config.lineWidth}
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>

          {/* 4. Union Junction Nodes with 4-corner frame & ◇+ above (exact match to Image 3!) */}
          <g className="unions-layer">
            {visibleUnions.map((u) => {
              const geom = unionGeoms.get(u.id);
              if (!geom) return null;
              const color = getConnectionColor(u.connectionTypeId, config.connectionTypes);
              const isSelected = selectedUnionId === u.id;
              const { x, y } = geom.junction;
              const isDimmed =
                highlightedIds.size > 0 &&
                !highlightedIds.has(u.partnerAId) &&
                !highlightedIds.has(u.partnerBId);

              return (
                <g key={u.id} data-testid={`union-node-${u.id}`} opacity={isDimmed ? 0.28 : 1}>
                  {/* ◇+ Diamond directly above junction — left-click instant adds child, right-click opens dropdown */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label={`Add child to ${geom.leftNode.name} and ${geom.rightNode.name}`}
                    className="cursor-node"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenMenu(null);
                      onQuickAddUnionChild(u.id);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenMenu({
                        kind: 'union-menu',
                        id: u.id,
                        screenX: e.clientX,
                        screenY: e.clientY,
                      });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenMenu(null);
                        onQuickAddUnionChild(u.id);
                      }
                    }}
                  >
                    <circle cx={x} cy={y - 26} r={17} fill="transparent" />
                    <DiamondGlyph x={x} y={y - 26} symbol="+" accent={isSelected} />
                  </g>

                  {/* Bracketed Junction Circle — right-click opens dropdown menu! */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label={`Union between ${geom.leftNode.name} and ${geom.rightNode.name} (right-click for options)`}
                    className="cursor-node"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectUnion(u.id);
                      onSelectNode(null);
                      onOpenMenu(null);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenMenu({
                        kind: 'union-menu',
                        id: u.id,
                        screenX: e.clientX,
                        screenY: e.clientY,
                      });
                    }}
                  >
                    <circle cx={x} cy={y} r={18} fill="transparent" />
                    {/* 4 crisp corner brackets around circle */}
                    <path
                      d={`M ${x - 9.5} ${y - 5} L ${x - 9.5} ${y - 9.5} L ${x - 5} ${y - 9.5} M ${x + 5} ${y - 9.5} L ${x + 9.5} ${y - 9.5} L ${x + 9.5} ${y - 5} M ${x - 9.5} ${y + 5} L ${x - 9.5} ${y + 9.5} L ${x - 5} ${y + 9.5} M ${x + 5} ${y + 9.5} L ${x + 9.5} ${y + 9.5} L ${x + 9.5} ${y + 5}`}
                      fill="none"
                      stroke={isSelected ? 'var(--accent)' : 'var(--node-stroke)'}
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={6.5}
                      fill={color}
                      stroke="var(--port-bg)"
                      strokeWidth={2}
                    />
                  </g>
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Inline node name editor (zero popup/dropdown when adding or renaming!) */}
      {editingNode && (
        <input
          key={editingNode.id}
          type="text"
          autoFocus
          data-testid="inline-node-input"
          aria-label="Person name"
          value={editingDraft}
          placeholder={
            editingIsNew
              ? godChildCount === 1 && edges.some((e) => e.sourceKind === 'god' && e.targetId === editingNode.id)
                ? 'e.g. Adam'
                : godChildCount === 2 && edges.some((e) => e.sourceKind === 'god' && e.targetId === editingNode.id)
                  ? 'e.g. Eve'
                  : 'Type name...'
              : 'Type name...'
          }
          maxLength={80}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => setEditingDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (!editingCommittedRef.current) {
                editingCommittedRef.current = true;
                onCommitEditNode(editingNode.id, editingDraft);
              }
            } else if (e.key === 'Escape') {
              e.preventDefault();
              if (!editingCommittedRef.current) {
                editingCommittedRef.current = true;
                onCancelEditNode();
              }
            }
          }}
          onBlur={() => {
            if (!editingCommittedRef.current) {
              editingCommittedRef.current = true;
              onCommitEditNode(editingNode.id, editingDraft);
            }
          }}
          className="absolute z-30 text-center font-semibold outline-none border-2"
          style={{
            left: `${viewport.x + editingNode.x * viewport.scale}px`,
            top: `${viewport.y + editingNode.y * viewport.scale}px`,
            width: `${NODE_WIDTH * viewport.scale}px`,
            height: `${nodeHeight * viewport.scale}px`,
            borderRadius: `${config.nodeRadius * viewport.scale}px`,
            fontSize: `${Math.max(13, Math.min(20, 19 * viewport.scale))}px`,
            fontFamily: 'var(--font-display)',
            backgroundColor: 'var(--node-bg)',
            color: 'var(--node-text)',
            borderColor: 'var(--accent)',
            padding: '0 10px',
            boxShadow: '0 0 0 4px var(--accent-soft)',
          }}
        />
      )}

      {/* Bottom-left compact zoom & layout controls (single elevation, mobile thumb-friendly) */}
      <div
        className="absolute left-3 md:left-4 bottom-4 z-20 flex items-center gap-0.5 p-1 rounded-xl border backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
          borderColor: 'var(--line-strong)',
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => zoomBy(0.84)}
          aria-label="Zoom out"
          className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
          style={{ color: 'var(--ink)' }}
        >
          <Minus className="w-4 h-4" />
        </button>
        <span
          className="px-1.5 text-xs font-mono-tab select-none min-w-[42px] text-center"
          style={{ color: 'var(--ink-muted)' }}
        >
          {Math.round(viewport.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.18)}
          aria-label="Zoom in"
          className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
          style={{ color: 'var(--ink)' }}
        >
          <Plus className="w-4 h-4" />
        </button>
        <div className="w-px h-5 mx-1" style={{ backgroundColor: 'var(--line-subtle)' }} />
        <button
          type="button"
          onClick={onFitView}
          aria-label="Fit tree to screen"
          title="Fit tree to screen"
          className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
          style={{ color: 'var(--ink)' }}
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onAutoLayout}
          aria-label="Tidy tree layout"
          title="Tidy tree layout"
          className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
          style={{ color: 'var(--ink)' }}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
