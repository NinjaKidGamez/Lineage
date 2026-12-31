export type ThemeId = 'alabaster' | 'moonlit' | 'sage' | 'rose' | 'custom';
export type FontPairingId = 'editorial' | 'sans' | 'classic';
export type GridStyleId = 'dots' | 'lines' | 'plain';
export type LineStyleId = 'flowy' | 'orthogonal' | 'straight';
export type NodeDensityId = 'minimal' | 'titled' | 'scripture';
export type PortSide = 'left' | 'top' | 'right' | 'bottom';
export type TestamentId = 'old' | 'new' | 'both';
export type ViewTabId = 'canvas' | 'directory' | 'timeline' | 'activity';

export interface CustomThemeColors {
  bg: string;
  surface: string;
  accent: string;
  ink: string;
}

export interface ConnectionTypeDef {
  id: string;
  label: string;
  color: string;
  kind: 'union' | 'lineage' | 'relation';
  dashed?: boolean;
}

export interface TreeConfig {
  theme: ThemeId;
  fontPairing: FontPairingId;
  gridStyle: GridStyleId;
  lineStyle: LineStyleId;
  lineWidth: number;
  nodeRadius: number;
  nodeDensity: NodeDensityId;
  connectionTypes: ConnectionTypeDef[];
  cursorColor?: string;
  customTheme?: CustomThemeColors;
  updatedBy: string;
}

export interface PersonNode {
  id: string;
  name: string;
  altName: string;
  title: string;
  era: string;
  testament: TestamentId;
  lifespan: string;
  scriptureRefs: string;
  notes: string;
  accentColor: string;
  x: number;
  y: number;
  verified: boolean;
  collapsed: boolean;
  createdBy: string;
  createdByColor: string;
  updatedBy: string;
  updatedByColor: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UnionNode {
  id: string;
  partnerAId: string;
  partnerBId: string;
  connectionTypeId: string;
  scriptureRef: string;
  notes: string;
  createdBy: string;
  updatedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TreeEdge {
  id: string;
  sourceId: string;
  sourceKind: 'person' | 'union' | 'god';
  sourcePort: PortSide;
  targetId: string;
  targetPort: PortSide;
  connectionTypeId: string;
  label: string;
  scriptureRef: string;
  createdBy: string;
  createdAtMs: number;
}

export interface ActivityEntry {
  id: string;
  actorUid: string;
  actorName: string;
  actorColor: string;
  summary: string;
  nodeId: string;
  createdAtMs: number;
}

export interface CollaboratorProfile {
  name: string;
  color: string;
}

export interface TreeSnapshot {
  title: string;
  subtitle: string;
  nodes: PersonNode[];
  unions: UnionNode[];
  edges: TreeEdge[];
  config: TreeConfig;
  activity: ActivityEntry[];
}

export interface ViewportState {
  x: number;
  y: number;
  scale: number;
}
