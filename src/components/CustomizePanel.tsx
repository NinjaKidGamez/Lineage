import React, { useState } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type {
  ConnectionTypeDef,
  CustomThemeColors,
  FontPairingId,
  GridStyleId,
  LineStyleId,
  NodeDensityId,
  ThemeId,
  TreeConfig,
} from '../types/tree';
import { CURSOR_COLOR_PRESETS, DEFAULT_CONFIG, THEME_PRESETS } from '../data/connectionTypes';
import { DEFAULT_CUSTOM_THEME } from '../utils/themeColors';

interface CustomizePanelProps {
  config: TreeConfig;
  onChange: (next: TreeConfig) => void;
  onClose: () => void;
}

export function CustomizePanel({ config, onChange, onClose }: CustomizePanelProps) {
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState('#0284C7');
  const [newKind, setNewKind] = useState<ConnectionTypeDef['kind']>('relation');

  const updateField = <K extends keyof TreeConfig>(key: K, value: TreeConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const activePreset = THEME_PRESETS.find((p) => p.id === config.theme);
  const customColors: CustomThemeColors = config.customTheme ?? (
    activePreset
      ? {
          bg: activePreset.bg,
          surface: activePreset.node,
          accent: activePreset.accent,
          ink: activePreset.ink,
        }
      : DEFAULT_CUSTOM_THEME
  );

  const updateCustomThemeColor = (key: keyof CustomThemeColors, value: string) => {
    onChange({
      ...config,
      theme: 'custom',
      customTheme: {
        ...customColors,
        [key]: value,
      },
    });
  };

  const activateCustomTheme = () => {
    onChange({
      ...config,
      theme: 'custom',
      customTheme: config.customTheme ?? customColors,
    });
  };

  const resetCustomTheme = () => {
    const next = { ...config, theme: 'alabaster' as ThemeId };
    delete next.customTheme;
    onChange(next);
  };

  const updateConnType = (id: string, patch: Partial<ConnectionTypeDef>) => {
    onChange({
      ...config,
      connectionTypes: config.connectionTypes.map((ct) =>
        ct.id === id ? { ...ct, ...patch } : ct
      ),
    });
  };

  const addConnType = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label || config.connectionTypes.length >= 20) return;
    const id = `custom-${Date.now().toString(36)}`;
    onChange({
      ...config,
      connectionTypes: [
        ...config.connectionTypes,
        { id, label: label.slice(0, 40), color: newColor, kind: newKind },
      ],
    });
    setNewLabel('');
  };

  const removeConnType = (id: string) => {
    if (config.connectionTypes.length <= 2) return;
    onChange({
      ...config,
      connectionTypes: config.connectionTypes.filter((ct) => ct.id !== id),
    });
  };

  return (
    <aside
      aria-label="Customize canvas appearance"
      className="fixed bottom-0 left-0 right-0 md:top-[57px] md:left-auto md:bottom-0 md:w-[360px] max-h-[85dvh] md:max-h-none z-40 border-t md:border-t-0 md:border-l rounded-t-3xl md:rounded-none flex flex-col sheet-enter"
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
        className="flex items-center justify-between px-5 py-4 border-b shrink-0"
        style={{ borderColor: 'var(--line-subtle)' }}
      >
        <div>
          <h2 className="font-display text-2xl font-semibold leading-tight">Customize</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-subtle)' }}>
            Tailor themes, lines, nodes, and port colors
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Reset to default style"
            aria-label="Reset appearance to defaults"
            onClick={() => onChange({ ...DEFAULT_CONFIG, connectionTypes: DEFAULT_CONFIG.connectionTypes })}
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:opacity-75 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Close customize panel"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:opacity-75 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto soft-scroll px-5 py-4 flex flex-col gap-6 pb-8">
        {/* Theme palette */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
              Theme palette
            </h3>
            {(config.theme === 'custom' || config.customTheme) && (
              <button
                type="button"
                onClick={resetCustomTheme}
                className="text-[11px] font-medium hover:underline cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                Reset
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {THEME_PRESETS.map((preset) => {
              const active = config.theme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => updateField('theme', preset.id as ThemeId)}
                  className="p-3 rounded-xl border text-left transition-all cursor-pointer"
                  style={{
                    backgroundColor: preset.bg,
                    borderColor: active ? preset.accent : 'var(--line-strong)',
                    boxShadow: active ? `0 0 0 1px ${preset.accent}` : undefined,
                  }}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className="text-sm font-semibold"
                      style={{ color: preset.ink }}
                    >
                      {preset.name}
                    </span>
                    <span
                      className="w-3.5 h-3.5 rounded-full border"
                      style={{ backgroundColor: preset.accent, borderColor: preset.node }}
                    />
                  </div>
                  <p className="text-[11px] leading-snug" style={{ color: preset.ink, opacity: 0.72 }}>
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Custom main theme colors */}
          <div className="mt-3 pt-3 border-t" style={{ borderColor: 'var(--line-subtle)' }}>
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={activateCustomTheme}
                className="text-xs font-semibold flex items-center gap-2 cursor-pointer"
                style={{ color: config.theme === 'custom' ? 'var(--accent)' : 'var(--ink-muted)' }}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border shrink-0"
                  style={{
                    borderColor: 'var(--line-strong)',
                    background:
                      'conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
                  }}
                />
                <span>Custom theme colors</span>
              </button>
              {config.theme === 'custom' && (
                <span className="text-[10.5px] font-medium" style={{ color: 'var(--ink-subtle)' }}>
                  Active
                </span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { key: 'bg', label: 'Canvas' },
                  { key: 'surface', label: 'Cards' },
                  { key: 'accent', label: 'Accent' },
                  { key: 'ink', label: 'Ink' },
                ] as { key: keyof CustomThemeColors; label: string }[]
              ).map(({ key, label }) => (
                <label
                  key={key}
                  className="flex flex-col items-center gap-1.5 cursor-pointer group"
                >
                  <span
                    className="w-full h-8 rounded-lg border overflow-hidden block transition-transform group-active:scale-95"
                    style={{
                      backgroundColor: customColors[key],
                      borderColor: config.theme === 'custom' ? 'var(--accent)' : 'var(--line-strong)',
                    }}
                  >
                    <input
                      type="color"
                      aria-label={`Custom theme ${label.toLowerCase()} color`}
                      value={customColors[key]}
                      onChange={(e) => updateCustomThemeColor(key, e.target.value)}
                      className="w-full h-full opacity-0 cursor-pointer"
                    />
                  </span>
                  <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* Typography */}
        <section>
          <h3 className="text-xs font-semibold mb-2" style={{ color: 'var(--ink-muted)' }}>
            Typography
          </h3>
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl"
            style={{ backgroundColor: 'var(--surface-muted)' }}
          >
            {(
              [
                { id: 'editorial', label: 'Serif' },
                { id: 'sans', label: 'Modern' },
                { id: 'classic', label: 'Book' },
              ] as { id: FontPairingId; label: string }[]
            ).map((item) => {
              const active = config.fontPairing === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updateField('fontPairing', item.id)}
                  className="py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--surface)' : 'transparent',
                    color: active ? 'var(--ink)' : 'var(--ink-muted)',
                    boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : undefined,
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Line style & grid */}
        <section className="flex flex-col gap-4">
          <div>
            <h3 className="text-xs font-semibold mb-2" style={{ color: 'var(--ink-muted)' }}>
              Connection line flow
            </h3>
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl"
              style={{ backgroundColor: 'var(--surface-muted)' }}
            >
              {(
                [
                  { id: 'flowy', label: 'Flowy' },
                  { id: 'orthogonal', label: 'Elbow' },
                  { id: 'straight', label: 'Direct' },
                ] as { id: LineStyleId; label: string }[]
              ).map((item) => {
                const active = config.lineStyle === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateField('lineStyle', item.id)}
                    className="py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--surface)' : 'transparent',
                      color: active ? 'var(--ink)' : 'var(--ink-muted)',
                      boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : undefined,
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold mb-2" style={{ color: 'var(--ink-muted)' }}>
              Node detail
            </h3>
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl"
              style={{ backgroundColor: 'var(--surface-muted)' }}
            >
              {(
                [
                  { id: 'minimal', label: 'Name only' },
                  { id: 'titled', label: '+ Title' },
                  { id: 'scripture', label: '+ Verse' },
                ] as { id: NodeDensityId; label: string }[]
              ).map((item) => {
                const active = config.nodeDensity === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateField('nodeDensity', item.id)}
                    className="py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--surface)' : 'transparent',
                      color: active ? 'var(--ink)' : 'var(--ink-muted)',
                      boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : undefined,
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold mb-2" style={{ color: 'var(--ink-muted)' }}>
              Canvas background
            </h3>
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl"
              style={{ backgroundColor: 'var(--surface-muted)' }}
            >
              {(
                [
                  { id: 'dots', label: 'Dots' },
                  { id: 'lines', label: 'Grid' },
                  { id: 'plain', label: 'Plain' },
                ] as { id: GridStyleId; label: string }[]
              ).map((item) => {
                const active = config.gridStyle === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateField('gridStyle', item.id)}
                    className="py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--surface)' : 'transparent',
                      color: active ? 'var(--ink)' : 'var(--ink-muted)',
                      boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : undefined,
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <div className="flex items-center justify-between text-xs mb-1.5" style={{ color: 'var(--ink-muted)' }}>
                <span>Line thickness</span>
                <span className="font-mono-tab">{config.lineWidth.toFixed(1)}px</span>
              </div>
              <input
                type="range"
                min={1.2}
                max={4}
                step={0.2}
                value={config.lineWidth}
                onChange={(e) => updateField('lineWidth', Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
            <label className="block">
              <div className="flex items-center justify-between text-xs mb-1.5" style={{ color: 'var(--ink-muted)' }}>
                <span>Corner curve</span>
                <span className="font-mono-tab">{config.nodeRadius}px</span>
              </div>
              <input
                type="range"
                min={4}
                max={26}
                step={1}
                value={config.nodeRadius}
                onChange={(e) => updateField('nodeRadius', Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          </div>

          {/* Cursor color */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                Cursor color
              </h3>
              {config.cursorColor && (
                <button
                  type="button"
                  onClick={() => updateField('cursorColor', '')}
                  className="text-[11px] font-medium hover:underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Reset
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {CURSOR_COLOR_PRESETS.map((preset) => {
                const active = (config.cursorColor ?? '').toLowerCase() === preset.color.toLowerCase();
                return (
                  <button
                    key={preset.label}
                    type="button"
                    title={preset.label}
                    aria-label={`Set cursor color to ${preset.label}`}
                    onClick={() => updateField('cursorColor', preset.color)}
                    className="w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                    style={{
                      backgroundColor: preset.color || 'var(--canvas-bg)',
                      borderColor: active ? 'var(--ink)' : 'var(--line-strong)',
                    }}
                  >
                    {!preset.color && (
                      <span
                        className="w-3 h-0.5 rotate-45 block"
                        style={{ backgroundColor: 'var(--ink-subtle)' }}
                      />
                    )}
                  </button>
                );
              })}
              <label
                title="Pick any custom cursor color"
                className="w-7 h-7 rounded-full border-2 overflow-hidden flex items-center justify-center cursor-pointer shrink-0"
                style={{
                  borderColor: 'var(--line-strong)',
                  background:
                    'conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
                }}
              >
                <input
                  type="color"
                  aria-label="Custom cursor color"
                  value={config.cursorColor || '#7C5C38'}
                  onChange={(e) => updateField('cursorColor', e.target.value)}
                  className="w-10 h-10 opacity-0 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Connection Types & Circle Port Colors */}
        <section className="pt-4 border-t" style={{ borderColor: 'var(--line-subtle)' }}>
          <h3 className="text-xs font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
            Connection types & circle port colors
          </h3>
          <p className="text-xs mb-3" style={{ color: 'var(--ink-subtle)' }}>
            Every circle port on a node automatically takes the color of the connections attached to it.
          </p>

          <div className="flex flex-col gap-2">
            {config.connectionTypes.map((ct) => (
              <div
                key={ct.id}
                className="flex items-center gap-2 p-2 rounded-xl border"
                style={{
                  backgroundColor: 'var(--canvas-bg)',
                  borderColor: 'var(--line-subtle)',
                }}
              >
                <input
                  type="color"
                  aria-label={`Color for ${ct.label}`}
                  value={ct.color}
                  onChange={(e) => updateConnType(ct.id, { color: e.target.value })}
                  className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent shrink-0"
                />
                <input
                  type="text"
                  aria-label={`Label for ${ct.label}`}
                  value={ct.label}
                  maxLength={40}
                  onChange={(e) => updateConnType(ct.id, { label: e.target.value })}
                  className="flex-1 min-w-0 bg-transparent text-xs font-medium outline-none"
                  style={{ color: 'var(--ink)' }}
                />
                <button
                  type="button"
                  onClick={() => updateConnType(ct.id, { dashed: !ct.dashed })}
                  title="Toggle dashed line"
                  className="text-[11px] px-2 py-1 rounded-md cursor-pointer shrink-0"
                  style={{
                    backgroundColor: ct.dashed ? 'var(--accent-soft)' : 'transparent',
                    color: ct.dashed ? 'var(--accent)' : 'var(--ink-subtle)',
                  }}
                >
                  {ct.dashed ? 'Dashed' : 'Solid'}
                </button>
                {config.connectionTypes.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Delete ${ct.label}`}
                    onClick={() => removeConnType(ct.id)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer shrink-0"
                    style={{ color: 'var(--ink-subtle)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={addConnType} className="mt-3 flex items-center gap-2">
            <input
              type="color"
              aria-label="New connection type color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="w-9 h-9 rounded-lg cursor-pointer border-0 bg-transparent shrink-0"
            />
            <input
              type="text"
              value={newLabel}
              maxLength={40}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="New type (e.g. Twin)"
              className="flex-1 min-w-0 rounded-xl border px-3 py-2 text-xs"
              style={{
                backgroundColor: 'var(--canvas-bg)',
                borderColor: 'var(--line-strong)',
                color: 'var(--ink)',
              }}
            />
            <select
              aria-label="Connection kind"
              value={newKind}
              onChange={(e) => setNewKind(e.target.value as ConnectionTypeDef['kind'])}
              className="rounded-xl border px-2 py-2 text-xs shrink-0"
              style={{
                backgroundColor: 'var(--canvas-bg)',
                borderColor: 'var(--line-strong)',
                color: 'var(--ink)',
              }}
            >
              <option value="relation">Link</option>
              <option value="lineage">Child</option>
              <option value="union">Union</option>
            </select>
            <button
              type="submit"
              aria-label="Add connection type"
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        </section>
      </div>
    </aside>
  );
}
