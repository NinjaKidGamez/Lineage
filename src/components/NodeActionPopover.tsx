import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Heart,
  Link2,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { ConnectionTypeDef, PersonNode, UnionNode } from '../types/tree';
import type { NodeMenuTarget } from './FamilyCanvas';
import { inferConnectionTypeId } from '../utils/treeOps';

interface NodeActionPopoverProps {
  target: NodeMenuTarget;
  nodes: PersonNode[];
  unions: UnionNode[];
  connectionTypes: ConnectionTypeDef[];
  onClose: () => void;
  onAddSpouse: (personId: string, name: string, connectionTypeId: string) => void;
  onAddRelative: (
    personId: string,
    relation: 'parent' | 'child' | 'sibling',
    name: string,
    connectionTypeId: string
  ) => void;
  onQuickAddUnionChild: (unionId: string) => void;
  onLinkExisting: (
    sourceId: string,
    sourceKind: 'person' | 'union' | 'god',
    targetId: string,
    connectionTypeId: string
  ) => void;
  onUpdateUnionType: (unionId: string, connectionTypeId: string) => void;
  onEditUnion: (unionId: string) => void;
  onDeleteUnion: (unionId: string) => void;
}

export function NodeActionPopover({
  target,
  nodes,
  unions,
  connectionTypes,
  onClose,
  onAddSpouse,
  onAddRelative,
  onQuickAddUnionChild,
  onLinkExisting,
  onUpdateUnionType,
  onEditUnion,
  onDeleteUnion,
}: NodeActionPopoverProps) {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<
    'menu' | 'spouse' | 'child' | 'parent' | 'sibling' | 'existing'
  >('menu');
  const [existingId, setExistingId] = useState('');

  const person =
    target.kind === 'add-person-rel' ? nodes.find((n) => n.id === target.id) : undefined;
  const union =
    target.kind === 'union-menu' ? unions.find((u) => u.id === target.id) : undefined;

  const partnerA = union ? nodes.find((n) => n.id === union.partnerAId) : undefined;
  const partnerB = union ? nodes.find((n) => n.id === union.partnerBId) : undefined;

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
  const clampedLeft =
    typeof window !== 'undefined'
      ? Math.max(12, Math.min(window.innerWidth - 292, target.screenX - 12))
      : target.screenX;
  const clampedTop =
    typeof window !== 'undefined'
      ? Math.max(64, Math.min(window.innerHeight - 380, target.screenY + 8))
      : target.screenY;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'existing') {
      if (!existingId) return;
      const autoType = inferConnectionTypeId(
        connectionTypes,
        target.kind === 'union-menu' ? 'parent-child' : 'relation'
      );
      onLinkExisting(
        target.id,
        target.kind === 'union-menu' ? 'union' : 'person',
        existingId,
        autoType
      );
      onClose();
      return;
    }

    const clean = name.trim();
    if (!clean || !person) return;
    if (mode === 'spouse') {
      onAddSpouse(person.id, clean, inferConnectionTypeId(connectionTypes, 'union'));
    } else if (mode === 'sibling') {
      onAddRelative(person.id, 'sibling', clean, inferConnectionTypeId(connectionTypes, 'sibling'));
    } else if (mode === 'parent' || mode === 'child') {
      onAddRelative(
        person.id,
        mode,
        clean,
        inferConnectionTypeId(connectionTypes, 'parent-child')
      );
    }
    onClose();
  };

  const title =
    target.kind === 'union-menu'
      ? `${partnerA?.name ?? 'Partner'} & ${partnerB?.name ?? 'Partner'}`
      : mode === 'menu'
        ? `Connect ${person?.name ?? ''}`
        : mode === 'spouse'
          ? `Add spouse for ${person?.name ?? ''}`
          : mode === 'child'
            ? `Add child for ${person?.name ?? ''}`
            : mode === 'parent'
              ? `Add parent for ${person?.name ?? ''}`
              : mode === 'sibling'
                ? `Add sibling for ${person?.name ?? ''}`
                : `Link ${person?.name ?? ''}`;

  return (
    <>
      <div
        className="fixed inset-0 z-40"
        style={{ backgroundColor: isMobile ? 'rgba(0,0,0,0.28)' : 'transparent' }}
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        role="dialog"
        aria-label={title}
        className={
          isMobile
            ? 'fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl p-5 pb-8 border-t sheet-enter'
            : 'fixed z-50 w-[272px] rounded-2xl p-3 border pop-enter'
        }
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line-strong)',
          boxShadow: '0 18px 44px rgba(0, 0, 0, 0.16)',
          ...(isMobile ? {} : { left: clampedLeft, top: clampedTop }),
        }}
      >
        {isMobile && (
          <div
            className="w-10 h-1 rounded-full mx-auto mb-3"
            style={{ backgroundColor: 'var(--line-strong)' }}
          />
        )}

        <div className="flex items-center justify-between gap-2 px-1 mb-2">
          <h3 className="text-xs font-semibold truncate" style={{ color: 'var(--ink-muted)' }}>
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:opacity-75 cursor-pointer shrink-0"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right-click Conjunction Dropdown Menu */}
        {target.kind === 'union-menu' && union && (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                onQuickAddUnionChild(union.id);
                onClose();
              }}
              className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl flex items-center gap-2.5 text-sm text-left transition-colors cursor-pointer"
              style={{ color: 'var(--ink)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--surface-muted)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <Plus className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>Add child below</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onEditUnion(union.id);
                onClose();
              }}
              className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl flex items-center gap-2.5 text-sm text-left transition-colors cursor-pointer"
              style={{ color: 'var(--ink)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--surface-muted)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <Edit3 className="w-4 h-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span>Edit notes & scripture</span>
            </button>

            <div className="my-1 border-t" style={{ borderColor: 'var(--line-subtle)' }} />

            <div className="px-2.5 py-1 text-[11px] font-medium" style={{ color: 'var(--ink-subtle)' }}>
              Connection type
            </div>
            <div className="flex flex-col gap-0.5 max-h-[180px] overflow-y-auto soft-scroll">
              {connectionTypes.map((ct) => {
                const active = union.connectionTypeId === ct.id;
                return (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => {
                      onUpdateUnionType(union.id, ct.id);
                      onClose();
                    }}
                    className="w-full min-h-[34px] px-2.5 py-1 rounded-lg flex items-center justify-between gap-2 text-xs text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--surface-muted)' : 'transparent',
                      color: 'var(--ink)',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--surface-muted)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = active
                        ? 'var(--surface-muted)'
                        : 'transparent';
                    }}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: ct.color }}
                      />
                      <span className="truncate font-medium">{ct.label}</span>
                    </span>
                    {active && (
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="my-1 border-t" style={{ borderColor: 'var(--line-subtle)' }} />

            <button
              type="button"
              onClick={() => {
                onDeleteUnion(union.id);
                onClose();
              }}
              className="w-full min-h-[36px] px-2.5 py-1.5 rounded-xl flex items-center gap-2.5 text-xs font-medium text-left hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'rgba(220, 38, 38, 0.08)', color: '#DC2626' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove union</span>
            </button>
          </div>
        )}

        {/* Inspector "+ Add connection" menu (auto-infers connection type — no dropdown!) */}
        {target.kind === 'add-person-rel' && mode === 'menu' && (
          <div className="flex flex-col gap-1">
            {[
              { id: 'spouse' as const, label: 'Add spouse / partner', icon: Heart },
              { id: 'child' as const, label: 'Add child below', icon: ArrowDown },
              { id: 'parent' as const, label: 'Add parent above', icon: ArrowUp },
              { id: 'sibling' as const, label: 'Add sibling beside', icon: Users },
              { id: 'existing' as const, label: 'Link to existing person', icon: Link2 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl flex items-center gap-2.5 text-sm text-left transition-colors cursor-pointer"
                  style={{ color: 'var(--ink)' }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--surface-muted)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {target.kind === 'add-person-rel' && mode !== 'menu' && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 px-1">
            {mode === 'existing' ? (
              <select
                value={existingId}
                onChange={(e) => setExistingId(e.target.value)}
                required
                className="w-full rounded-xl border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: 'var(--canvas-bg)',
                  borderColor: 'var(--line-strong)',
                  color: 'var(--ink)',
                }}
              >
                <option value="">Select someone...</option>
                {nodes
                  .filter((n) => n.id !== target.id)
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} {n.era ? `— ${n.era}` : ''}
                    </option>
                  ))}
              </select>
            ) : (
              <input
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Type name..."
                maxLength={80}
                required
                className="w-full rounded-xl border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: 'var(--canvas-bg)',
                  borderColor: 'var(--line-strong)',
                  color: 'var(--ink)',
                }}
              />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="px-3 py-2 rounded-xl text-sm font-medium border cursor-pointer"
                style={{ borderColor: 'var(--line-strong)', color: 'var(--ink-muted)' }}
              >
                Back
              </button>
              <button
                type="submit"
                className="flex-1 py-2 px-4 rounded-xl text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {mode === 'existing' ? 'Connect' : 'Add'}
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
