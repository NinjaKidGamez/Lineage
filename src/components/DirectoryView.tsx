import React, { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, Search } from 'lucide-react';
import type { PersonNode } from '../types/tree';
import { BIBLICAL_ERAS } from '../data/connectionTypes';
import { filterPeople } from '../utils/treeOps';
import { buildBibleGatewayUrl, parseScriptureReferences } from '../utils/validation';

interface DirectoryViewProps {
  nodes: PersonNode[];
  onFocusNode: (nodeId: string) => void;
}

export function DirectoryView({
  nodes,
  onFocusNode,
}: DirectoryViewProps) {
  const [query, setQuery] = useState('');
  const [eraFilter, setEraFilter] = useState('all');
  const [testamentFilter, setTestamentFilter] = useState('all');

  const filtered = useMemo(
    () =>
      filterPeople(nodes, query, eraFilter, testamentFilter).sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
    [nodes, query, eraFilter, testamentFilter]
  );

  return (
    <div className="h-full overflow-y-auto soft-scroll px-4 md:px-8 py-6 pb-28 md:pb-10">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">
            Directory
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
            <span className="tabular-nums">{filtered.length}</span> of{' '}
            <span className="tabular-nums">{nodes.length}</span> biblical figures mapped
          </p>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-6">
          <div className="sm:col-span-2 relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ink-subtle)' }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, scripture, title, or note..."
              className="w-full rounded-xl border pl-10 pr-3 py-2.5 text-sm"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--line-strong)',
                color: 'var(--ink)',
              }}
            />
          </div>
          <select
            aria-label="Filter by biblical era"
            value={eraFilter}
            onChange={(e) => setEraFilter(e.target.value)}
            className="rounded-xl border px-3 py-2.5 text-sm"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line-strong)',
              color: 'var(--ink)',
            }}
          >
            <option value="all">All eras</option>
            {BIBLICAL_ERAS.map((era) => (
              <option key={era} value={era}>
                {era}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by testament"
            value={testamentFilter}
            onChange={(e) => setTestamentFilter(e.target.value)}
            className="rounded-xl border px-3 py-2.5 text-sm"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line-strong)',
              color: 'var(--ink)',
            }}
          >
            <option value="all">All testaments</option>
            <option value="old">Old Testament</option>
            <option value="new">New Testament</option>
            <option value="both">Both</option>
          </select>
        </div>

        {/* Clean single-elevation directory list */}
        {filtered.length === 0 ? (
          <div
            className="rounded-2xl border p-10 text-center"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line-subtle)' }}
          >
            <p className="text-sm mb-3" style={{ color: 'var(--ink-muted)' }}>
              No people match your search or filters yet.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setEraFilter('all');
                setTestamentFilter('all');
              }}
              className="text-sm font-medium underline cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div
            className="rounded-2xl border overflow-hidden divide-y"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line-strong)',
            }}
          >
            {filtered.map((p) => {
              const firstRef = parseScriptureReferences(p.scriptureRefs)[0];
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-4 px-4 md:px-5 py-3.5 hover:opacity-90 transition-colors"
                  style={{ borderColor: 'var(--line-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={() => onFocusNode(p.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-display text-xl font-semibold truncate">
                        {p.name}
                      </span>
                      {p.verified && (
                        <CheckCircle2
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: 'var(--accent)' }}
                          aria-label="Verified"
                        />
                      )}
                    </div>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--ink-subtle)' }}>
                      {[p.title, p.era, p.lifespan].filter(Boolean).join(' · ')}
                    </p>
                  </button>
                  <div className="hidden sm:flex items-center gap-4 shrink-0 text-xs">
                    {firstRef && (
                      <a
                        href={buildBibleGatewayUrl(firstRef)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline underline-offset-2"
                        style={{ color: 'var(--accent)' }}
                      >
                        <span>{firstRef}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onFocusNode(p.id)}
                      className="px-3 py-1.5 rounded-lg border font-medium cursor-pointer"
                      style={{ borderColor: 'var(--line-strong)', color: 'var(--ink)' }}
                    >
                      Locate
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
