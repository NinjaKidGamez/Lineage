import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ConnectionTypeDef,
  PersonNode,
  TestamentId,
  TreeEdge,
  UnionNode,
} from '../types/tree';
import { BIBLICAL_ERAS } from '../data/connectionTypes';
import { buildBibleGatewayUrl, parseScriptureReferences } from '../utils/validation';

interface PersonInspectorProps {
  node: PersonNode;
  nodes: PersonNode[];
  unions: UnionNode[];
  edges: TreeEdge[];
  connectionTypes: ConnectionTypeDef[];
  onClose: () => void;
  onUpdate: (patch: Partial<PersonNode>) => void;
  onDelete: () => void;
  onFocusNode: (nodeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onDeleteUnion: (unionId: string) => void;
  onOpenAddMenu: (nodeId: string) => void;
}

const ACCENT_OPTIONS = [
  '',
  '#B45309',
  '#9333EA',
  '#2563EB',
  '#0D9488',
  '#9E4B68',
  '#2F6449',
];

export function PersonInspector({
  node,
  nodes,
  unions,
  edges,
  connectionTypes,
  onClose,
  onUpdate,
  onDelete,
  onFocusNode,
  onDeleteEdge,
  onDeleteUnion,
  onOpenAddMenu,
}: PersonInspectorProps) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const typeById = new Map(connectionTypes.map((t) => [t.id, t]));
  const refs = parseScriptureReferences(node.scriptureRefs);

  const nodeUnions = unions.filter(
    (u) => u.partnerAId === node.id || u.partnerBId === node.id
  );
  const directEdges = edges.filter(
    (e) =>
      e.targetId === node.id || (e.sourceKind === 'person' && e.sourceId === node.id)
  );

  return (
    <aside
      aria-label={`Details for ${node.name}`}
      className="fixed bottom-0 left-0 right-0 md:top-[57px] md:left-auto md:bottom-0 md:w-[360px] max-h-[82dvh] md:max-h-none z-40 border-t md:border-t-0 md:border-l rounded-t-3xl md:rounded-none flex flex-col sheet-enter"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--line-strong)',
        boxShadow: '0 -12px 36px rgba(0,0,0,0.1)',
      }}
    >
      {/* Mobile grab handle */}
      <div className="md:hidden pt-2.5 flex justify-center">
        <div className="w-10 h-1 rounded-full" style={{ backgroundColor: 'var(--line-strong)' }} />
      </div>

      {/* Header */}
      <div
        className="flex items-center justify-between gap-3 px-5 py-4 border-b shrink-0"
        style={{ borderColor: 'var(--line-subtle)' }}
      >
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold leading-tight truncate">
            {node.name || 'Unnamed'}
          </h2>
          <p className="text-xs truncate mt-0.5" style={{ color: 'var(--ink-subtle)' }}>
            {node.era || 'Scripture'} · Added by {node.createdBy || 'You'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="w-9 h-9 flex items-center justify-center rounded-xl hover:opacity-75 cursor-pointer shrink-0"
          style={{ color: 'var(--ink-muted)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable form body */}
      <div className="flex-1 overflow-y-auto soft-scroll px-5 py-4 flex flex-col gap-4 pb-safe">
        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
              Name
            </label>
            <input
              type="text"
              value={node.name}
              maxLength={80}
              onChange={(e) => onUpdate({ name: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--canvas-bg)',
                borderColor: 'var(--line-strong)',
                color: 'var(--ink)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                Hebrew / Alt name
              </label>
              <input
                type="text"
                value={node.altName}
                maxLength={120}
                placeholder="e.g. Abram"
                onChange={(e) => onUpdate({ altName: e.target.value })}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--canvas-bg)',
                  borderColor: 'var(--line-strong)',
                  color: 'var(--ink)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                Lifespan / Dates
              </label>
              <input
                type="text"
                value={node.lifespan}
                maxLength={80}
                placeholder="e.g. 930 years"
                onChange={(e) => onUpdate({ lifespan: e.target.value })}
                className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums"
                style={{
                  backgroundColor: 'var(--canvas-bg)',
                  borderColor: 'var(--line-strong)',
                  color: 'var(--ink)',
                }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
              Role / Title
            </label>
            <input
              type="text"
              value={node.title}
              maxLength={120}
              placeholder="e.g. King of Israel, Prophet"
              onChange={(e) => onUpdate({ title: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--canvas-bg)',
                borderColor: 'var(--line-strong)',
                color: 'var(--ink)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                Biblical Era
              </label>
              <select
                value={node.era}
                onChange={(e) => onUpdate({ era: e.target.value })}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--canvas-bg)',
                  borderColor: 'var(--line-strong)',
                  color: 'var(--ink)',
                }}
              >
                {BIBLICAL_ERAS.map((era) => (
                  <option key={era} value={era}>
                    {era}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                Testament
              </label>
              <select
                value={node.testament}
                onChange={(e) => onUpdate({ testament: e.target.value as TestamentId })}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--canvas-bg)',
                  borderColor: 'var(--line-strong)',
                  color: 'var(--ink)',
                }}
              >
                <option value="old">Old Testament</option>
                <option value="new">New Testament</option>
                <option value="both">Both</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
              Scripture references
            </label>
            <input
              type="text"
              value={node.scriptureRefs}
              maxLength={300}
              placeholder="Genesis 12:1-3, Matthew 1:1"
              onChange={(e) => onUpdate({ scriptureRefs: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--canvas-bg)',
                borderColor: 'var(--line-strong)',
                color: 'var(--ink)',
              }}
            />
            {refs.length > 0 && (
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 mt-2">
                {refs.map((r) => (
                  <a
                    key={r}
                    href={buildBibleGatewayUrl(r)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs underline underline-offset-2 hover:opacity-80"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>{r}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
              Research notes
            </label>
            <textarea
              rows={4}
              value={node.notes}
              maxLength={2000}
              placeholder="Record discoveries, verses, cross-references, and questions..."
              onChange={(e) => onUpdate({ notes: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-sm resize-none"
              style={{
                backgroundColor: 'var(--canvas-bg)',
                borderColor: 'var(--line-strong)',
                color: 'var(--ink)',
              }}
            />
          </div>
        </div>

        {/* Border Accent & Verification */}
        <div
          className="pt-3 border-t flex flex-col gap-3"
          style={{ borderColor: 'var(--line-subtle)' }}
        >
          <div>
            <span className="block text-xs font-medium mb-2" style={{ color: 'var(--ink-muted)' }}>
              Node border color
            </span>
            <div className="flex items-center gap-2">
              {ACCENT_OPTIONS.map((c) => {
                const active = node.accentColor === c;
                return (
                  <button
                    key={c || 'default'}
                    type="button"
                    aria-label={c ? `Set node color ${c}` : 'Default border color'}
                    onClick={() => onUpdate({ accentColor: c })}
                    className="w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                    style={{
                      backgroundColor: c || 'var(--node-bg)',
                      borderColor: active ? 'var(--ink)' : 'var(--line-strong)',
                    }}
                  >
                    {!c && (
                      <span className="w-3 h-0.5 rotate-45 block" style={{ backgroundColor: 'var(--ink-subtle)' }} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onUpdate({ verified: !node.verified })}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border flex items-center justify-between text-sm cursor-pointer"
            style={{
              backgroundColor: node.verified ? 'var(--accent-soft)' : 'transparent',
              borderColor: node.verified ? 'var(--accent)' : 'var(--line-strong)',
              color: 'var(--ink)',
            }}
          >
            <span className="flex items-center gap-2">
              <CheckCircle2
                className="w-4 h-4"
                style={{ color: node.verified ? 'var(--accent)' : 'var(--ink-subtle)' }}
              />
              <span>{node.verified ? 'Verified in Scripture' : 'Mark as verified'}</span>
            </span>
          </button>
        </div>

        {/* Connections list */}
        <div className="pt-3 border-t" style={{ borderColor: 'var(--line-subtle)' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              Connections ({nodeUnions.length + directEdges.length})
            </span>
            <button
              type="button"
              onClick={() => onOpenAddMenu(node.id)}
              className="text-xs font-semibold cursor-pointer hover:opacity-80"
              style={{ color: 'var(--accent)' }}
            >
              + Add connection
            </button>
          </div>

          {nodeUnions.length === 0 && directEdges.length === 0 ? (
            <p className="text-xs py-2" style={{ color: 'var(--ink-subtle)' }}>
              No connections yet. Use the top-left ◇+ button or drag a circle port to link this person.
            </p>
          ) : (
            <div className="flex flex-col divide-y" style={{ borderColor: 'var(--line-subtle)' }}>
              {nodeUnions.map((u) => {
                const otherId = u.partnerAId === node.id ? u.partnerBId : u.partnerAId;
                const other = byId.get(otherId);
                const ct = typeById.get(u.connectionTypeId);
                return (
                  <div
                    key={u.id}
                    className="flex items-center justify-between py-2 gap-2 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() => other && onFocusNode(other.id)}
                      className="flex items-center gap-2 min-w-0 text-left hover:underline cursor-pointer"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: ct?.color ?? '#B45309' }}
                      />
                      <span className="truncate font-medium">{other?.name ?? 'Partner'}</span>
                      <span className="text-xs shrink-0" style={{ color: 'var(--ink-subtle)' }}>
                        · {ct?.label ?? 'Union'}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove union with ${other?.name ?? 'partner'}`}
                      onClick={() => onDeleteUnion(u.id)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer shrink-0"
                      style={{ color: 'var(--ink-subtle)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}

              {directEdges.map((edge) => {
                const ct = typeById.get(edge.connectionTypeId);
                let labelName = 'Union';
                let targetJump: string | null = null;
                if (edge.targetId === node.id) {
                  if (edge.sourceKind === 'god') {
                    labelName = 'GOD';
                    targetJump = null;
                  } else if (edge.sourceKind === 'union') {
                    const u = unions.find((x) => x.id === edge.sourceId);
                    const pa = u ? byId.get(u.partnerAId) : undefined;
                    const pb = u ? byId.get(u.partnerBId) : undefined;
                    labelName = `${pa?.name ?? ''} & ${pb?.name ?? ''}`;
                    targetJump = pa?.id ?? pb?.id ?? null;
                  } else {
                    const s = byId.get(edge.sourceId);
                    labelName = s?.name ?? 'Person';
                    targetJump = s?.id ?? null;
                  }
                } else {
                  const t = byId.get(edge.targetId);
                  labelName = t?.name ?? 'Person';
                  targetJump = t?.id ?? null;
                }
                return (
                  <div
                    key={edge.id}
                    className="flex items-center justify-between py-2 gap-2 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() => targetJump && onFocusNode(targetJump)}
                      className="flex items-center gap-2 min-w-0 text-left hover:underline cursor-pointer"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: ct?.color ?? '#2563EB' }}
                      />
                      <span className="truncate font-medium">{labelName}</span>
                      <span className="text-xs shrink-0" style={{ color: 'var(--ink-subtle)' }}>
                        · {edge.label || ct?.label || 'Link'}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete link to ${labelName}`}
                      onClick={() => onDeleteEdge(edge.id)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer shrink-0"
                      style={{ color: 'var(--ink-subtle)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom actions */}
        <div
          className="pt-3 border-t flex items-center gap-2 pb-4"
          style={{ borderColor: 'var(--line-subtle)' }}
        >
          <button
            type="button"
            onClick={() => onUpdate({ collapsed: !node.collapsed })}
            className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
            style={{ borderColor: 'var(--line-strong)', color: 'var(--ink)' }}
          >
            {node.collapsed ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{node.collapsed ? 'Expand' : 'Collapse'}</span>
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'rgba(220, 38, 38, 0.1)', color: '#DC2626' }}
          >
            <Trash2 className="w-4 h-4" />
            <span>Remove</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
