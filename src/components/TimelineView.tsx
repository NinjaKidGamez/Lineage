import React from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import type { PersonNode } from '../types/tree';
import { BIBLICAL_ERAS } from '../data/connectionTypes';

interface TimelineViewProps {
  nodes: PersonNode[];
  onFocusNode: (nodeId: string) => void;
  onAddInEra: (era: string) => void;
}

export function TimelineView({ nodes, onFocusNode, onAddInEra }: TimelineViewProps) {
  return (
    <div className="h-full overflow-y-auto soft-scroll px-4 md:px-8 py-6 pb-28 md:pb-10">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">
            Timeline
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
            Explore every biblical era from Creation to the Early Church
          </p>
        </div>

        <div className="flex flex-col gap-6">
          {BIBLICAL_ERAS.map((era, idx) => {
            const group = nodes
              .filter((n) => n.era === era)
              .sort((a, b) => a.y - b.y || a.x - b.x);
            const verifiedCount = group.filter((n) => n.verified).length;
            return (
              <section
                key={era}
                className="rounded-2xl border p-5"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--line-strong)',
                }}
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold leading-tight">
                      <span className="font-mono-tab text-sm mr-2" style={{ color: 'var(--ink-subtle)' }}>
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {era}
                    </h2>
                    <p className="text-xs mt-1 tabular-nums" style={{ color: 'var(--ink-subtle)' }}>
                      {group.length} {group.length === 1 ? 'person' : 'people'} · {verifiedCount} verified
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddInEra(era)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0"
                    style={{ borderColor: 'var(--line-strong)', color: 'var(--ink)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {group.length === 0 ? (
                  <p className="text-xs py-2" style={{ color: 'var(--ink-subtle)' }}>
                    Ready for your research — add people from this chapter of Scripture.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {group.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onFocusNode(p.id)}
                        className="px-3 py-1.5 rounded-xl border text-sm font-medium flex items-center gap-1.5 hover:opacity-80 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--canvas-bg)',
                          borderColor: p.accentColor || 'var(--line-subtle)',
                          color: 'var(--ink)',
                        }}
                      >
                        <span className="font-display text-base">{p.name}</span>
                        {p.verified && (
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            style={{ color: 'var(--accent)' }}
                          />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
