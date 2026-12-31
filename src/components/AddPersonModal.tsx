import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { TestamentId } from '../types/tree';
import { BIBLICAL_ERAS } from '../data/connectionTypes';

interface AddPersonModalProps {
  defaultEra?: string;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    title: string;
    era: string;
    testament: TestamentId;
    scriptureRefs: string;
  }) => void;
}

export function AddPersonModal({
  defaultEra,
  onClose,
  onSubmit,
}: AddPersonModalProps) {
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [era, setEra] = useState(defaultEra || BIBLICAL_ERAS[2]);
  const [testament, setTestament] = useState<TestamentId>('old');
  const [scriptureRefs, setScriptureRefs] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    onSubmit({ name: clean, title: title.trim(), era, testament, scriptureRefs: scriptureRefs.trim() });
    onClose();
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
        aria-label="Add biblical person"
        className="relative w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border p-6 pb-8 sheet-enter"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line-strong)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl font-semibold">Add Person</h2>
          <button
            type="button"
            aria-label="Close add person dialog"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:opacity-75 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
              Name
            </label>
            <input
              type="text"
              autoFocus
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Moses, Esther, Peter"
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
              style={{
                backgroundColor: 'var(--canvas-bg)',
                borderColor: 'var(--line-strong)',
                color: 'var(--ink)',
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
              Title or role (optional)
            </label>
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Prophet, Queen of Persia"
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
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
                Era
              </label>
              <select
                value={era}
                onChange={(e) => setEra(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: 'var(--canvas-bg)',
                  borderColor: 'var(--line-strong)',
                  color: 'var(--ink)',
                }}
              >
                {BIBLICAL_ERAS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                Testament
              </label>
              <select
                value={testament}
                onChange={(e) => setTestament(e.target.value as TestamentId)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm"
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
              Scripture reference (optional)
            </label>
            <input
              type="text"
              maxLength={300}
              value={scriptureRefs}
              onChange={(e) => setScriptureRefs(e.target.value)}
              placeholder="e.g. Exodus 2:10, Esther 2:17"
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
              style={{
                backgroundColor: 'var(--canvas-bg)',
                borderColor: 'var(--line-strong)',
                color: 'var(--ink)',
              }}
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border text-sm font-medium cursor-pointer"
              style={{ borderColor: 'var(--line-strong)', color: 'var(--ink-muted)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Add to Tree
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
