import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  Image as ImageIcon,
  LogOut,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CollaboratorProfile } from '../types/tree';
import { PARTNER_COLORS } from '../data/connectionTypes';
import type { CloudTreeMeta, TreeMemberInfo } from '../firebase/treeSync';
import { normalizeShareCode } from '../utils/validation';

interface SyncShareModalProps {
  user: User | null;
  cloudMeta: CloudTreeMeta | null;
  members: TreeMemberInfo[];
  profile: CollaboratorProfile;
  syncError: string | null;
  busy: boolean;
  onClose: () => void;
  onUpdateProfile: (next: CollaboratorProfile) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onCreateCloudTree: () => void;
  onJoinByCode: (code: string) => Promise<void>;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onExportSvg: () => void;
}

export function SyncShareModal({
  user,
  cloudMeta,
  members,
  profile,
  syncError,
  busy,
  onClose,
  onUpdateProfile,
  onSignIn,
  onSignOut,
  onCreateCloudTree,
  onJoinByCode,
  onExportJson,
  onImportJson,
  onExportSvg,
}: SyncShareModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    if (!cloudMeta?.shareCode) return;
    try {
      await navigator.clipboard.writeText(cloudMeta.shareCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some contexts
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeShareCode(joinCode);
    if (cleaned.length < 6) return;
    await onJoinByCode(cleaned);
    setJoinCode('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="absolute inset-0"
        style={{ backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)' }}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-label="Sync, share, and backups"
        className="relative w-full sm:max-w-md max-h-[90dvh] overflow-y-auto soft-scroll rounded-t-3xl sm:rounded-2xl border p-6 pb-8 sheet-enter"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line-strong)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
        }}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-display text-2xl font-semibold">Sync & Share</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-subtle)' }}>
              Keep your progress saved across every phone, tablet, and computer
            </p>
          </div>
          <button
            type="button"
            aria-label="Close sync panel"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:opacity-75 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Partner identity */}
        <section className="pb-5 mb-5 border-b" style={{ borderColor: 'var(--line-subtle)' }}>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--ink-muted)' }}>
            Your display name on edits
          </label>
          <input
            type="text"
            value={profile.name}
            maxLength={60}
            onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
            placeholder="e.g. Karson or Grace"
            className="w-full rounded-xl border px-3 py-2 text-sm mb-3"
            style={{
              backgroundColor: 'var(--canvas-bg)',
              borderColor: 'var(--line-strong)',
              color: 'var(--ink)',
            }}
          />
          <div className="flex items-center gap-2">
            <span className="text-xs mr-1" style={{ color: 'var(--ink-subtle)' }}>
              Signature color
            </span>
            {PARTNER_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Choose profile color ${color}`}
                onClick={() => onUpdateProfile({ ...profile, color })}
                className="w-6 h-6 rounded-full border-2 cursor-pointer"
                style={{
                  backgroundColor: color,
                  borderColor: profile.color === color ? 'var(--ink)' : 'transparent',
                }}
              />
            ))}
          </div>
        </section>

        {/* Cloud sync */}
        <section className="pb-5 mb-5 border-b" style={{ borderColor: 'var(--line-subtle)' }}>
          <div className="flex items-center gap-2 mb-2">
            <Cloud className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h3 className="text-sm font-semibold">Live cloud sync</h3>
          </div>

          {syncError && (
            <p
              className="text-xs p-3 rounded-xl mb-3"
              style={{ backgroundColor: 'rgba(220, 38, 38, 0.1)', color: '#DC2626' }}
            >
              {syncError}
            </p>
          )}

          {!user ? (
            <div className="flex flex-col gap-3">
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                Your edits automatically save on this device. Sign in with Google to sync live between Desktop, MacBook, iPad, iPhone, and Android — and share one tree with a private code.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={onSignIn}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {busy ? 'Connecting...' : 'Sign in with Google'}
              </button>
            </div>
          ) : !cloudMeta ? (
            <div className="flex flex-col gap-3">
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Signed in as <strong style={{ color: 'var(--ink)' }}>{user.email}</strong>. Create a shared cloud tree from your current canvas or join your partner’s tree with their code.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={onCreateCloudTree}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {busy ? 'Saving to cloud...' : 'Start Shared Cloud Tree'}
              </button>
              <form onSubmit={handleJoin} className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeShareCode(e.target.value))}
                  placeholder="Enter share code"
                  maxLength={12}
                  className="flex-1 rounded-xl border px-3 py-2 text-sm font-mono-tab uppercase"
                  style={{
                    backgroundColor: 'var(--canvas-bg)',
                    borderColor: 'var(--line-strong)',
                    color: 'var(--ink)',
                  }}
                />
                <button
                  type="submit"
                  disabled={busy || joinCode.length < 6}
                  className="px-4 py-2 rounded-xl border text-sm font-medium cursor-pointer disabled:opacity-50"
                  style={{ borderColor: 'var(--line-strong)', color: 'var(--ink)' }}
                >
                  Join
                </button>
              </form>
              <button
                type="button"
                onClick={onSignOut}
                className="self-start inline-flex items-center gap-1.5 text-xs mt-1 hover:underline cursor-pointer"
                style={{ color: 'var(--ink-subtle)' }}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div
                className="p-3.5 rounded-xl border flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--canvas-bg)',
                  borderColor: 'var(--line-strong)',
                }}
              >
                <div>
                  <span className="block text-[11px]" style={{ color: 'var(--ink-subtle)' }}>
                    Partner share code
                  </span>
                  <span className="font-mono-tab text-lg font-semibold tracking-wider">
                    {cloudMeta.shareCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--line-strong)', color: 'var(--ink)' }}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {members.length > 0 && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Collaborators:{' '}
                    {members.map((m) => m.displayName).join(', ')}
                  </span>
                </div>
              )}

              <form onSubmit={handleJoin} className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeShareCode(e.target.value))}
                  placeholder="Switch to another code"
                  maxLength={12}
                  className="flex-1 rounded-xl border px-3 py-2 text-xs font-mono-tab uppercase"
                  style={{
                    backgroundColor: 'var(--canvas-bg)',
                    borderColor: 'var(--line-strong)',
                    color: 'var(--ink)',
                  }}
                />
                <button
                  type="submit"
                  disabled={busy || joinCode.length < 6}
                  className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer disabled:opacity-50"
                  style={{ borderColor: 'var(--line-strong)', color: 'var(--ink)' }}
                >
                  Switch
                </button>
              </form>

              <button
                type="button"
                onClick={onSignOut}
                className="self-start inline-flex items-center gap-1.5 text-xs hover:underline cursor-pointer"
                style={{ color: 'var(--ink-subtle)' }}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out ({user.email})</span>
              </button>
            </div>
          )}
        </section>

        {/* Offline Backups & Exports */}
        <section>
          <h3 className="text-xs font-semibold mb-2.5" style={{ color: 'var(--ink-muted)' }}>
            Backup & print export
          </h3>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="min-h-[44px] px-2 py-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--line-strong)', color: 'var(--ink)' }}
            >
              <Download className="w-4 h-4" />
              <span>JSON</span>
            </button>
            <label
              className="min-h-[44px] px-2 py-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--line-strong)', color: 'var(--ink)' }}
            >
              <Upload className="w-4 h-4" />
              <span>Import</span>
              <input
                type="file"
                accept="application/json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportJson(f);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={onExportSvg}
              className="min-h-[44px] px-2 py-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--line-strong)', color: 'var(--ink)' }}
            >
              <ImageIcon className="w-4 h-4" />
              <span>SVG</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
