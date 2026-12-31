import React from 'react';
import type { ActivityEntry, PersonNode, TreeEdge, UnionNode } from '../types/tree';

interface ActivityViewProps {
  nodes: PersonNode[];
  unions: UnionNode[];
  edges: TreeEdge[];
  activity: ActivityEntry[];
  onFocusNode: (nodeId: string) => void;
}

function formatTimeAgo(ms: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

export function ActivityView({
  nodes,
  unions,
  edges,
  activity,
  onFocusNode,
}: ActivityViewProps) {
  const verifiedCount = nodes.filter((n) => n.verified).length;
  const pct = nodes.length > 0 ? Math.round((verifiedCount / nodes.length) * 100) : 0;

  // Contributor breakdown
  const contribMap = new Map<string, { name: string; color: string; count: number }>();
  for (const n of nodes) {
    const key = n.createdBy || 'You';
    const existing = contribMap.get(key) ?? {
      name: key,
      color: n.createdByColor || '#7C5C38',
      count: 0,
    };
    existing.count += 1;
    contribMap.set(key, existing);
  }
  const contributors = [...contribMap.values()].sort((a, b) => b.count - a.count);

  return (
    <div className="h-full overflow-y-auto soft-scroll px-4 md:px-8 py-6 pb-28 md:pb-10">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">
            Progress
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
            Shared milestones and edits across both of your devices
          </p>
        </div>

        {/* Summary row */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8 rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line-strong)' }}
        >
          <div>
            <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>People mapped</p>
            <p className="font-display text-3xl font-semibold tabular-nums mt-0.5">{nodes.length}</p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>Verified</p>
            <p className="font-display text-3xl font-semibold tabular-nums mt-0.5">
              {verifiedCount} <span className="text-sm font-body" style={{ color: 'var(--ink-subtle)' }}>({pct}%)</span>
            </p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>Unions</p>
            <p className="font-display text-3xl font-semibold tabular-nums mt-0.5">{unions.length}</p>
          </div>
          <div>
            <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>Connections</p>
            <p className="font-display text-3xl font-semibold tabular-nums mt-0.5">{edges.length}</p>
          </div>
        </div>

        {/* Contributors */}
        <section className="mb-8">
          <h2 className="text-xs font-semibold mb-3" style={{ color: 'var(--ink-muted)' }}>
            Contributions by researcher
          </h2>
          <div
            className="rounded-2xl border divide-y"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line-strong)' }}
          >
            {contributors.map((c) => (
              <div
                key={c.name}
                className="flex items-center justify-between px-5 py-3.5 text-sm"
                style={{ borderColor: 'var(--line-subtle)' }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="font-medium">{c.name}</span>
                </div>
                <span className="font-mono-tab text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {c.count} {c.count === 1 ? 'person' : 'people'}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Recent history */}
        <section>
          <h2 className="text-xs font-semibold mb-3" style={{ color: 'var(--ink-muted)' }}>
            Recent activity
          </h2>
          {activity.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--ink-subtle)' }}>
              Changes made by you and anyone collaborating on this tree will appear here.
            </p>
          ) : (
            <div
              className="rounded-2xl border divide-y"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line-strong)' }}
            >
              {activity.slice(0, 30).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm"
                  style={{ borderColor: 'var(--line-subtle)' }}
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => entry.nodeId && onFocusNode(entry.nodeId)}
                      className="text-left hover:underline cursor-pointer"
                    >
                      <span className="font-semibold" style={{ color: entry.actorColor || 'var(--accent)' }}>
                        {entry.actorName}
                      </span>{' '}
                      <span>{entry.summary}</span>
                    </button>
                  </div>
                  <span className="text-xs font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
                    {formatTimeAgo(entry.createdAtMs)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
