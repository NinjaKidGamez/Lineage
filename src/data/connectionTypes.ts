import type { ConnectionTypeDef, TreeConfig } from '../types/tree';

export const BIBLICAL_ERAS = [
  'Creation & Antediluvian',
  'The Flood & Nations',
  'Patriarchs',
  'Exodus & Wilderness',
  'Judges & Ruth',
  'United Kingdom',
  'Divided Kingdom',
  'Exile & Return',
  'Gospels',
  'Early Church',
] as const;

export const DEFAULT_CONNECTION_TYPES: ConnectionTypeDef[] = [
  {
    id: 'creation',
    label: 'Created by GOD',
    color: '#C2821C',
    kind: 'lineage',
  },
  {
    id: 'spouse',
    label: 'Marriage / Union',
    color: '#B45309',
    kind: 'union',
  },
  {
    id: 'parent-child',
    label: 'Parent to Child',
    color: '#2563EB',
    kind: 'lineage',
  },
  {
    id: 'messianic',
    label: 'Line of Promise',
    color: '#9333EA',
    kind: 'lineage',
  },
  {
    id: 'sibling',
    label: 'Sibling / Kin',
    color: '#0D9488',
    kind: 'relation',
    dashed: true,
  },
  {
    id: 'adoptive',
    label: 'Adoptive / Guardian',
    color: '#DB2777',
    kind: 'lineage',
    dashed: true,
  },
  {
    id: 'covenant',
    label: 'Mentor / Disciple',
    color: '#4F46E5',
    kind: 'relation',
    dashed: true,
  },
];

export const DEFAULT_CONFIG: TreeConfig = {
  theme: 'alabaster',
  fontPairing: 'editorial',
  gridStyle: 'dots',
  lineStyle: 'flowy',
  lineWidth: 2,
  nodeRadius: 16,
  nodeDensity: 'minimal',
  connectionTypes: DEFAULT_CONNECTION_TYPES,
  cursorColor: '',
  updatedBy: 'Seed',
};

export const CURSOR_COLOR_PRESETS = [
  { label: 'Default', color: '' },
  { label: 'Bronze', color: '#7C5C38' },
  { label: 'Gold', color: '#D4A96A' },
  { label: 'Rose', color: '#BE185D' },
  { label: 'Emerald', color: '#059669' },
  { label: 'Blue', color: '#2563EB' },
  { label: 'Violet', color: '#7C3AED' },
  { label: 'Obsidian', color: '#111827' },
] as const;

export const THEME_PRESETS = [
  {
    id: 'alabaster' as const,
    name: 'Alabaster',
    description: 'Warm gallery paper & bronze ink',
    bg: '#FAF9F6',
    node: '#FFFFFF',
    accent: '#7C5C38',
    ink: '#1C1917',
  },
  {
    id: 'moonlit' as const,
    name: 'Moonlit',
    description: 'Deep slate night & candle gold',
    bg: '#131317',
    node: '#1E1E26',
    accent: '#D4A96A',
    ink: '#F4F1EA',
  },
  {
    id: 'sage' as const,
    name: 'Olive & Sage',
    description: 'Quiet garden mist & cedar green',
    bg: '#F2F5F1',
    node: '#FFFFFF',
    accent: '#2F6449',
    ink: '#1B2A22',
  },
  {
    id: 'rose' as const,
    name: 'Rose Linen',
    description: 'Soft blush parchment & plum ink',
    bg: '#FBF6F7',
    node: '#FFFFFF',
    accent: '#9E4B68',
    ink: '#2D2228',
  },
];

export const PARTNER_COLORS = [
  '#7C5C38',
  '#9E4B68',
  '#2F6449',
  '#2563EB',
  '#7E22CE',
  '#C2410C',
];

export const NODE_WIDTH = 176;
export const NODE_HEIGHT_MINIMAL = 58;
export const NODE_HEIGHT_TITLED = 76;
export const NODE_HEIGHT_SCRIPTURE = 92;

export function getNodeHeight(density: TreeConfig['nodeDensity']): number {
  if (density === 'titled') return NODE_HEIGHT_TITLED;
  if (density === 'scripture') return NODE_HEIGHT_SCRIPTURE;
  return NODE_HEIGHT_MINIMAL;
}
