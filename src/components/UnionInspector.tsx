import React from 'react';
import { ExternalLink, Plus, Trash2, X } from 'lucide-react';
import type { ConnectionTypeDef, PersonNode, UnionNode } from '../types/tree';
import { buildBibleGatewayUrl, parseScriptureReferences } from '../utils/validation';

interface UnionInspectorProps {
  union: UnionNode;
  nodes: PersonNode[];
  connectionTypes: ConnectionTypeDef[];
  onClose: () => void;
  onUpdate: (patch: Partial<UnionNode>) => void;
  onAddChild: () => void;
  onDelete: () => void;
}

export function UnionInspector({
  union,
  nodes,
  connectionTypes,
  onClose,
  onUpdate,
  onAddChild,
  onDelete,
}: UnionInspectorProps) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const partnerA = byId.get(union.partnerAId);
  const partnerB = byId.get(union.partnerBId);
  const refs = parseScriptureReferences(union.scriptureRef);

  return (
    <aside
      aria-label={`Union between ${partnerA?.name ?? ''} and ${partnerB?.name ?? ''}`}
      className="fixed bottom-0 left-0 right-0 md:top-[57px] md:left-auto md:bottom-0 md:w-[360px] max-h-[80dvh] md:max-h-none z-40 border-t md:border-t-0 md:border-l rounded-t-3xl md:rounded-none flex flex-col sheet-enter"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--line-strong)',
        boxShadow: '0 -12px 36px rgba(0,0,0,0.1)',
      }}
    >
      <div className="md:hidden pt-2.5 flex justify-center">
        <div className="w-10 h-1 rounded-full" style={{ backgroundColor: 'var(--line-strong)' }} />
      </div>

      <div
        className="flex items-center justify-between gap-3 px-5 py-4 border-b"
        style={{ borderColor: 'var(--line-subtle)' }}
      >
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold truncate">
            {partnerA?.name ?? '?'} & {partnerB?.name ?? '?'}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-subtle)' }}>
            Couple union junction
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close union inspector"
          className="w-9 h-9 flex items-center justify-center rounded-xl hover:opacity-75 cursor-pointer"
          style={{ color: 'var(--ink-muted)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto soft-scroll px-5 py-4 flex flex-col gap-4 pb-safe">
        <button
          type="button"
          onClick={onAddChild}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <Plus className="w-4 h-4" />
          <span>Add Child to Couple</span>
        </button>

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
            Connection type & junction color
          </label>
          <select
            value={union.connectionTypeId}
            onChange={(e) => onUpdate({ connectionTypeId: e.target.value })}
            className="w-full rounded-xl border px-3 py-2.5 text-sm"
            style={{
              backgroundColor: 'var(--canvas-bg)',
              borderColor: 'var(--line-strong)',
              color: 'var(--ink)',
            }}
          >
            {connectionTypes.map((ct) => (
              <option key={ct.id} value={ct.id}>
                {ct.label} ({ct.color})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
            Scripture reference
          </label>
          <input
            type="text"
            value={union.scriptureRef}
            maxLength={200}
            placeholder="e.g. Genesis 2:24, Ruth 4:13"
            onChange={(e) => onUpdate({ scriptureRef: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 text-sm"
            style={{
              backgroundColor: 'var(--canvas-bg)',
              borderColor: 'var(--line-strong)',
              color: 'var(--ink)',
            }}
          />
          {refs.length > 0 && (
            <div className="flex flex-wrap gap-3 mt-2">
              {refs.map((r) => (
                <a
                  key={r}
                  href={buildBibleGatewayUrl(r)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs underline underline-offset-2"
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
            Notes
          </label>
          <textarea
            rows={4}
            value={union.notes}
            maxLength={1000}
            placeholder="Historical or biblical notes about this union..."
            onChange={(e) => onUpdate({ notes: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 text-sm resize-none"
            style={{
              backgroundColor: 'var(--canvas-bg)',
              borderColor: 'var(--line-strong)',
              color: 'var(--ink)',
            }}
          />
        </div>

        <button
          type="button"
          onClick={onDelete}
          className="w-full min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium flex items-center justify-center gap-2 cursor-pointer mt-2"
          style={{ backgroundColor: 'rgba(220, 38, 38, 0.1)', color: '#DC2626' }}
        >
          <Trash2 className="w-4 h-4" />
          <span>Remove Union</span>
        </button>
      </div>
    </aside>
  );
}
