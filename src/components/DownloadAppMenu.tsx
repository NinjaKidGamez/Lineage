import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileCode2,
  FileJson,
  FileText,
  Globe,
  Laptop,
  Monitor,
  Smartphone,
  Terminal,
  GitBranch,
  Image as ImageIcon,
} from 'lucide-react';
import type { TreeSnapshot } from '../types/tree';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  buildGitHubPagesScriptSh,
  buildGitHubPagesWorkflowYaml,
  buildLinuxDesktopEntry,
  buildMacCommandLauncher,
  buildStandaloneHtmlApp,
  buildWebAppManifestJson,
  buildWindowsUrlShortcut,
  triggerFileDownload,
} from '../utils/appDownloads';

interface DownloadAppMenuProps {
  snapshot: TreeSnapshot;
  onExportJson: () => void;
  onExportSvg: () => void;
  onNotify: (message: string) => void;
}

export function DownloadAppMenu({
  snapshot,
  onExportJson,
  onExportSvg,
  onNotify,
}: DownloadAppMenuProps) {
  const [open, setOpen] = useState(false);
  const [showIosSteps, setShowIosSteps] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const liveUrl = typeof window !== 'undefined' ? window.location.href : '';

  const runDownload = (
    filename: string,
    content: string,
    mimeType: string,
    toastLabel: string
  ) => {
    triggerFileDownload(filename, content, mimeType);
    onNotify(`Downloaded ${toastLabel}`);
    setOpen(false);
  };

  const handleNativeInstall = async () => {
    const ok = await install();
    if (ok) {
      onNotify('Lineage installed on this device');
      setOpen(false);
    }
  };

  const rowClass =
    'w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2.5 text-left transition-colors hover:bg-[var(--surface-muted)] cursor-pointer';

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setShowIosSteps(false);
        }}
        aria-label="Download app files"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Download & install on any device"
        className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--surface-muted)] cursor-pointer"
        style={{ color: open ? 'var(--ink)' : 'var(--ink-subtle)' }}
      >
        <Download className="w-[15px] h-[15px]" strokeWidth={1.9} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Download app and deployment files"
          className="fixed left-3 top-[58px] md:absolute md:left-0 md:top-[calc(100%+10px)] w-[280px] max-w-[calc(100vw-24px)] max-h-[calc(100dvh-84px)] overflow-y-auto soft-scroll rounded-2xl border p-2 z-50 pop-enter"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line-strong)',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.12)',
          }}
        >
          {/* Native PWA install or iOS guidance */}
          {isInstallable && (
            <button
              type="button"
              role="menuitem"
              onClick={handleNativeInstall}
              className="w-full mb-1.5 px-3 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold cursor-pointer hover:opacity-95"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              <span className="flex items-center gap-2">
                <Smartphone className="w-3.5 h-3.5" />
                Install App on This Device
              </span>
              <Download className="w-3.5 h-3.5" />
            </button>
          )}

          {isInstalled && (
            <div
              className="mb-1.5 px-2.5 py-2 rounded-lg flex items-center gap-2 text-xs font-medium"
              style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)' }}
            >
              <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>Installed as an app</span>
            </div>
          )}

          {isIOS && !isInstalled && (
            <div className="mb-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => setShowIosSteps((v) => !v)}
                className={rowClass}
              >
                <span className="flex items-center gap-2.5 text-xs font-medium" style={{ color: 'var(--ink)' }}>
                  <Smartphone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  iPhone / iPad App
                </span>
                <span className="text-[10.5px] font-mono-tab" style={{ color: 'var(--ink-subtle)' }}>
                  guide
                </span>
              </button>
              {showIosSteps && (
                <p
                  className="mx-2.5 mb-1.5 px-2.5 py-2 rounded-lg text-[11px] leading-relaxed"
                  style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)' }}
                >
                  Tap <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong>.
                </p>
              )}
            </div>
          )}

          <div className="px-2.5 pt-1.5 pb-1 text-[10.5px] font-semibold" style={{ color: 'var(--ink-subtle)' }}>
            Run as an app
          </div>

          <button
            type="button"
            role="menuitem"
            className={rowClass}
            onClick={() =>
              runDownload(
                'lineage-offline-app.html',
                buildStandaloneHtmlApp(snapshot, liveUrl),
                'text/html;charset=utf-8',
                'Offline HTML App'
              )
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span className="text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
                Offline App
              </span>
            </span>
            <span className="text-[10.5px] font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
              .html
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={rowClass}
            onClick={() =>
              runDownload(
                'Lineage.url',
                buildWindowsUrlShortcut(liveUrl),
                'application/internet-shortcut;charset=utf-8',
                'Windows Shortcut'
              )
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Monitor className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span className="text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
                Windows Launcher
              </span>
            </span>
            <span className="text-[10.5px] font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
              .url
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={rowClass}
            onClick={() =>
              runDownload(
                'Open-Lineage.command',
                buildMacCommandLauncher(liveUrl),
                'text/plain;charset=utf-8',
                'Mac Launcher'
              )
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Laptop className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span className="text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
                Mac Launcher
              </span>
            </span>
            <span className="text-[10.5px] font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
              .command
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={rowClass}
            onClick={() =>
              runDownload(
                'lineage.desktop',
                buildLinuxDesktopEntry(liveUrl),
                'application/x-desktop;charset=utf-8',
                'Linux Shortcut'
              )
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Terminal className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span className="text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
                Linux / ChromeOS
              </span>
            </span>
            <span className="text-[10.5px] font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
              .desktop
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={rowClass}
            onClick={() =>
              runDownload(
                'manifest.webmanifest',
                buildWebAppManifestJson(liveUrl),
                'application/manifest+json;charset=utf-8',
                'Web App Manifest'
              )
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <FileCode2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span className="text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
                Android / PWA Manifest
              </span>
            </span>
            <span className="text-[10.5px] font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
              .webmanifest
            </span>
          </button>

          <div
            className="my-1.5 border-t"
            style={{ borderColor: 'var(--line-subtle)' }}
          />

          <div className="px-2.5 pt-1 pb-1 text-[10.5px] font-semibold" style={{ color: 'var(--ink-subtle)' }}>
            GitHub Pages &amp; backups
          </div>

          <button
            type="button"
            role="menuitem"
            className={rowClass}
            onClick={() =>
              runDownload(
                'deploy-pages.yml',
                buildGitHubPagesWorkflowYaml(),
                'text/yaml;charset=utf-8',
                'GitHub Pages Workflow'
              )
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <GitBranch className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span className="text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
                Auto GitHub Pages
              </span>
            </span>
            <span className="text-[10.5px] font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
              .yml
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={rowClass}
            onClick={() =>
              runDownload(
                'deploy-gh-pages.sh',
                buildGitHubPagesScriptSh(),
                'text/x-shellscript;charset=utf-8',
                'Deploy Shell Script'
              )
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span className="text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
                CLI Deploy Script
              </span>
            </span>
            <span className="text-[10.5px] font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
              .sh
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={rowClass}
            onClick={() => {
              onExportJson();
              setOpen(false);
            }}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <FileJson className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span className="text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
                Tree Backup
              </span>
            </span>
            <span className="text-[10.5px] font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
              .json
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={rowClass}
            onClick={() => {
              onExportSvg();
              setOpen(false);
            }}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <ImageIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span className="text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
                Vector Map
              </span>
            </span>
            <span className="text-[10.5px] font-mono-tab shrink-0" style={{ color: 'var(--ink-subtle)' }}>
              .svg
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
