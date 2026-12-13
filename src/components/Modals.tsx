import React, { useState, useRef } from 'react';
import {
  X,
  RotateCcw,
  Trash2,
  Upload,
  Download,
  Chrome,
  Image as ImageIcon,
  Check,
  Sparkles,
  Link2Off,
  CopyX,
  Lock,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import type { AppSettings, Board, Bookmark, Page, ThemeMode, TrashItem } from '../types/models';
import { BOARD_COLORS, WALLPAPER_PRESETS, compressWallpaperImage } from '../utils/wallpapers';
import { clearWeatherCache } from '../utils/weather';
import {
  checkBookmarkReachability,
  db,
  findDuplicateBookmarks,
  hashPin,
  trashMultipleBookmarks
} from '../db/database';

const PAGE_ICONS = ['💼', '🌿', '🚀', '🔒', '📚', '🎨', '💡', '⚡', '🛠️', '🎯', '🌍', '🎵'];

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  onClose,
  children,
  maxWidth = 'max-w-md'
}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    onClick={onClose}
  >
    <div
      className={`glass-modal w-full ${maxWidth} rounded-2xl shadow-glass overflow-hidden`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-subtle px-5 py-4">
        <h3 className="text-base font-semibold text-primary">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-muted hover:bg-white/10 hover:text-primary transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-[78vh] overflow-y-auto p-5">{children}</div>
    </div>
  </div>
);

/* ---------------- Bookmark Modal ---------------- */
export const BookmarkModal: React.FC<{
  initial?: Bookmark | null;
  boardName: string;
  onSave: (data: { title: string; url: string; note: string }) => void;
  onClose: () => void;
}> = ({ initial, boardName, onSave, onClose }) => {
  const [title, setTitle] = useState(initial?.title || '');
  const [url, setUrl] = useState(initial?.url || '');
  const [note, setNote] = useState(initial?.note || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    const normalizedUrl = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    onSave({
      title: title.trim() || normalizedUrl,
      url: normalizedUrl,
      note: note.trim()
    });
  };

  return (
    <ModalShell
      title={initial ? 'Edit Bookmark' : `Add Bookmark to ${boardName}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-secondary">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. GitHub Dashboard"
            autoFocus
            className="w-full rounded-xl border border-subtle bg-black/20 px-3 py-2 text-sm text-primary focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-secondary">URL</label>
          <input
            type="text"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="w-full rounded-xl border border-subtle bg-black/20 px-3 py-2 text-sm text-primary focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-secondary">
            Note (optional)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Short context or reminder..."
            className="w-full resize-none rounded-xl border border-subtle bg-black/20 px-3 py-2 text-sm text-primary focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-subtle px-4 py-2 text-xs font-medium text-secondary hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            {initial ? 'Save Changes' : 'Add Bookmark'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------------- Board Modal ---------------- */
export const BoardModal: React.FC<{
  initial?: Board | null;
  onSave: (data: { name: string; color: string }) => void;
  onClose: () => void;
}> = ({ initial, onSave, onClose }) => {
  const [name, setName] = useState(initial?.name || '');
  const [color, setColor] = useState(initial?.color || BOARD_COLORS[0]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name: name.trim(), color });
  };

  return (
    <ModalShell title={initial ? 'Edit Board' : 'Create New Board'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-secondary">Board Name</label>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Design Inspiration"
            className="w-full rounded-xl border border-subtle bg-black/20 px-3 py-2 text-sm text-primary focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-secondary">
            Accent &amp; Tab Group Color
          </label>
          <div className="flex flex-wrap gap-2">
            {BOARD_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform ${
                  color === hex ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-900' : ''
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Select color ${hex}`}
              >
                {color === hex && <Check className="h-4 w-4 text-white" />}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-subtle px-4 py-2 text-xs font-medium text-secondary hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            {initial ? 'Save Board' : 'Create Board'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------------- Page Modal (with PIN-Locked Vault toggle) ---------------- */
export const PageModal: React.FC<{
  initial?: Page | null;
  canDelete: boolean;
  onSave: (data: { name: string; icon: string; isVault: boolean }) => void;
  onDelete?: (pageId: string) => void;
  onClose: () => void;
}> = ({ initial, canDelete, onSave, onDelete, onClose }) => {
  const [name, setName] = useState(initial?.name || '');
  const [icon, setIcon] = useState(initial?.icon || PAGE_ICONS[0]);
  const [isVault, setIsVault] = useState(Boolean(initial?.isVault));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name: name.trim(), icon, isVault });
  };

  return (
    <ModalShell title={initial ? 'Edit Page' : 'Create New Page'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-secondary">Page Name</label>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Study, Vault, Side Projects"
            className="w-full rounded-xl border border-subtle bg-black/20 px-3 py-2 text-sm text-primary focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-secondary">Icon</label>
          <div className="grid grid-cols-6 gap-2">
            {PAGE_ICONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => setIcon(emoji)}
                className={`rounded-xl border py-2 text-lg transition-colors ${
                  icon === emoji
                    ? 'border-indigo-500 bg-indigo-600/25'
                    : 'border-subtle hover:bg-white/10'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-subtle bg-black/15 px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-amber-400" />
            <div>
              <div className="text-xs font-semibold text-primary">PIN-Locked Vault Page</div>
              <div className="text-[11px] text-muted">
                Requires SHA-256 PIN unlock &amp; hides links from search while locked.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={isVault}
            onChange={(e) => setIsVault(e.target.checked)}
            className="h-4 w-4 accent-indigo-500"
          />
        </label>

        <div className="flex items-center justify-between pt-2">
          {initial && canDelete && onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(initial.id)}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/15"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Move to Trash</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-subtle px-4 py-2 text-xs font-medium text-secondary hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              {initial ? 'Save Page' : 'Create Page'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------------- Trash Bin Modal ---------------- */
export const TrashModal: React.FC<{
  items: TrashItem[];
  onRestore: (id: string) => void;
  onPermanentDelete: (id: string) => void;
  onEmptyTrash: () => void;
  onClose: () => void;
}> = ({ items, onRestore, onPermanentDelete, onEmptyTrash, onClose }) => (
  <ModalShell title={`Trash Bin (${items.length})`} onClose={onClose} maxWidth="max-w-lg">
    {items.length === 0 ? (
      <div className="py-10 text-center text-sm text-muted">
        Trash is empty. Deleted pages, boards, and bookmarks appear here for one-click restore.
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onEmptyTrash}
            className="rounded-xl border border-rose-500/40 px-3 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/15"
          >
            Empty Trash
          </button>
        </div>
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-subtle bg-black/15 px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-secondary">
                    {item.entityType}
                  </span>
                  <span className="truncate text-sm font-medium text-primary">{item.label}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted">
                  Deleted {new Date(item.deletedAt).toLocaleString()}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onRestore(item.id)}
                  className="flex items-center gap-1 rounded-lg bg-emerald-600/20 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-600/35"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restore</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPermanentDelete(item.id)}
                  title="Delete permanently"
                  className="rounded-lg p-1.5 text-muted hover:bg-rose-500/20 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </ModalShell>
);

/* ---------------- Themes & Wallpapers Modal ---------------- */
export const WallpaperModal: React.FC<{
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}> = ({ settings, onUpdate, onClose }) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedDataUrl = await compressWallpaperImage(file, 1920, 0.82);
      onUpdate({ customWallpaperDataUrl: compressedDataUrl });
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onUpdate({ customWallpaperDataUrl: reader.result });
        }
      };
      reader.readAsDataURL(file);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <ModalShell title="Themes & Wallpapers" onClose={onClose} maxWidth="max-w-2xl">
      <div className="flex flex-col gap-6">
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted">
            Appearance Mode
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdate({ theme: mode })}
                className={`rounded-xl border py-2 text-xs font-semibold capitalize transition-colors ${
                  settings.theme === mode
                    ? 'border-indigo-500 bg-indigo-600/25 text-indigo-300'
                    : 'border-subtle text-secondary hover:bg-white/10'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-subtle bg-black/15 p-3.5">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="h-5 w-5 text-indigo-400" />
            <div>
              <div className="text-sm font-medium text-primary">Custom Local Wallpaper</div>
              <div className="text-xs text-muted">
                Auto-compressed (max 1920px WebP/JPEG) & cached for 0ms instant load.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUpload}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Upload Image
            </button>
            {settings.customWallpaperDataUrl && (
              <button
                type="button"
                onClick={() => onUpdate({ customWallpaperDataUrl: '' })}
                className="rounded-xl border border-subtle px-3 py-1.5 text-xs font-medium text-secondary hover:bg-white/10"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-muted">
            Curated Dark &amp; Light Collections
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {WALLPAPER_PRESETS.map((wp) => {
              const selected = !settings.customWallpaperDataUrl && settings.wallpaperId === wp.id;
              return (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() =>
                    onUpdate({
                      wallpaperId: wp.id,
                      customWallpaperDataUrl: '',
                      theme: wp.category
                    })
                  }
                  className={`group relative h-24 overflow-hidden rounded-xl border text-left transition-all ${
                    selected
                      ? 'border-indigo-500 ring-2 ring-indigo-500/40'
                      : 'border-subtle hover:border-strong'
                  }`}
                  style={{ background: wp.css, backgroundSize: wp.size || 'cover' }}
                >
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/40 to-transparent px-2.5 py-2">
                    <div className="text-xs font-semibold text-white">{wp.name}</div>
                    <div className="text-[10px] capitalize text-slate-300">{wp.category}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------------- Settings, Duplicate/Dead-Link Cleaner & Vault PIN Modal ---------------- */
export const SettingsModal: React.FC<{
  settings: AppSettings;
  onImportChrome: () => Promise<void>;
  onExportJson: () => Promise<void>;
  onImportJsonFile: (file: File) => Promise<void>;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}> = ({
  settings,
  onImportChrome,
  onExportJson,
  onImportJsonFile,
  onUpdateSettings,
  onNotify,
  onClose
}) => {
  const [tab, setTab] = useState<'general' | 'cleaner' | 'vault'>('general');
  const [busyImport, setBusyImport] = useState(false);

  // Cleaner states
  const [dupResult, setDupResult] = useState<{
    duplicateIds: string[];
    groups: { normalizedUrl: string; kept: Bookmark; duplicates: Bookmark[] }[];
  } | null>(null);
  const [deadScanning, setDeadScanning] = useState(false);
  const [deadProgress, setDeadProgress] = useState({ checked: 0, total: 0 });
  const [deadLinks, setDeadLinks] = useState<{ bookmark: Bookmark; reason: string }[]>([]);

  // Zen Clock & Weather states
  const [cityInput, setCityInput] = useState(settings.weatherCity || '');

  // Vault PIN states
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);

  const handleScanDuplicates = async () => {
    const res = await findDuplicateBookmarks();
    setDupResult(res);
    if (res.duplicateIds.length === 0) {
      onNotify('No duplicate bookmarks found!', 'success');
    }
  };

  const handleCleanDuplicates = async () => {
    if (!dupResult || dupResult.duplicateIds.length === 0) return;
    const count = await trashMultipleBookmarks(dupResult.duplicateIds);
    setDupResult({ duplicateIds: [], groups: [] });
    onNotify(`Moved ${count} duplicate bookmarks to Trash`, 'info');
  };

  const handleScanDeadLinks = async () => {
    setDeadScanning(true);
    setDeadLinks([]);
    try {
      const all = await db.bookmarks.toArray();
      setDeadProgress({ checked: 0, total: all.length });
      const flagged: { bookmark: Bookmark; reason: string }[] = [];

      // Check in batches of 6 for responsive scanning
      const batchSize = 6;
      for (let i = 0; i < all.length; i += batchSize) {
        const batch = all.slice(i, i + batchSize);
        const results = await Promise.all(
          batch.map(async (bm) => ({
            bookmark: bm,
            res: await checkBookmarkReachability(bm)
          }))
        );
        results.forEach(({ bookmark, res }) => {
          if (!res.ok) {
            flagged.push({ bookmark, reason: res.reason || 'Unreachable' });
          }
        });
        setDeadLinks([...flagged]);
        setDeadProgress({ checked: Math.min(all.length, i + batchSize), total: all.length });
      }

      if (flagged.length === 0) {
        onNotify(`Checked ${all.length} links — all reachable!`, 'success');
      } else {
        onNotify(`Found ${flagged.length} potentially dead/unreachable links`, 'info');
      }
    } finally {
      setDeadScanning(false);
    }
  };

  const handleRemoveDeadLinks = async (ids: string[]) => {
    const count = await trashMultipleBookmarks(ids);
    const idSet = new Set(ids);
    setDeadLinks((prev) => prev.filter((item) => !idSet.has(item.bookmark.id)));
    onNotify(`Moved ${count} dead link(s) to Trash`, 'info');
  };

  const handleSaveVaultPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      onNotify('PIN must be at least 4 characters', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      onNotify('PINs do not match', 'error');
      return;
    }
    const digest = await hashPin(newPin);
    await onUpdateSettings({ vaultPinHash: digest });
    setNewPin('');
    setConfirmPin('');
    onNotify('Vault SHA-256 PIN updated');
  };

  return (
    <ModalShell title="TabVault Settings & Tools" onClose={onClose} maxWidth="max-w-xl">
      {/* Tabs */}
      <div className="mb-5 grid grid-cols-3 gap-1.5 rounded-xl border border-subtle bg-black/20 p-1">
        <button
          type="button"
          onClick={() => setTab('general')}
          className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            tab === 'general' ? 'bg-indigo-600 text-white' : 'text-secondary hover:text-primary'
          }`}
        >
          Import &amp; General
        </button>
        <button
          type="button"
          onClick={() => setTab('cleaner')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            tab === 'cleaner' ? 'bg-indigo-600 text-white' : 'text-secondary hover:text-primary'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Link Cleaner</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('vault')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            tab === 'vault' ? 'bg-indigo-600 text-white' : 'text-secondary hover:text-primary'
          }`}
        >
          <Lock className="h-3.5 w-3.5" />
          <span>Vault Security</span>
        </button>
      </div>

      {/* General & Import/Export Tab */}
      {tab === 'general' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-subtle bg-black/15 p-4">
            <div className="text-sm font-semibold text-primary">Zen Clock &amp; Weather (Open-Meteo)</div>
            <div className="mt-0.5 text-xs text-muted">
              Cached for 30 minutes locally. Leave city blank to auto-detect via geolocation.
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="Manual city fallback (e.g. Delhi, London, Tokyo)"
                className="min-w-[180px] flex-1 rounded-xl border border-subtle bg-black/20 px-3 py-1.5 text-xs text-primary focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  clearWeatherCache();
                  await onUpdateSettings({ weatherCity: cityInput.trim() });
                  onNotify(
                    cityInput.trim()
                      ? `Weather city set to "${cityInput.trim()}"`
                      : 'Weather reset to auto-detect'
                  );
                }}
                className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Save City
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-subtle pt-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-secondary">Clock:</span>
                {(['12h', '24h'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onUpdateSettings({ clockFormat: fmt })}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      (settings.clockFormat || '24h') === fmt
                        ? 'border-indigo-500 bg-indigo-600/25 text-indigo-300'
                        : 'border-subtle text-muted hover:text-primary'
                    }`}
                  >
                    {fmt.toUpperCase()}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-secondary">Temp:</span>
                {(['C', 'F'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => onUpdateSettings({ weatherUnit: unit })}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      (settings.weatherUnit || 'C') === unit
                        ? 'border-indigo-500 bg-indigo-600/25 text-indigo-300'
                        : 'border-subtle text-muted hover:text-primary'
                    }`}
                  >
                    °{unit}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-subtle bg-black/15 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-primary">Import Chrome Bookmarks</div>
                <div className="mt-0.5 text-xs text-muted">
                  Imports folders from Chrome into organized Boards on a new Page.
                </div>
              </div>
              <button
                type="button"
                disabled={busyImport}
                onClick={async () => {
                  setBusyImport(true);
                  try {
                    await onImportChrome();
                  } finally {
                    setBusyImport(false);
                  }
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Chrome className="h-4 w-4" />
                <span>{busyImport ? 'Importing...' : 'Import'}</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-subtle bg-black/15 p-4">
            <div className="text-sm font-semibold text-primary">Local JSON Backup</div>
            <div className="mt-0.5 text-xs text-muted">
              Export all Pages, Boards, Bookmarks, and Trash to a portable JSON file, or restore a backup.
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="flex items-center gap-1.5 rounded-xl border border-subtle px-3.5 py-2 text-xs font-medium text-primary hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export JSON</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportJsonFile(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl border border-subtle px-3.5 py-2 text-xs font-medium text-primary hover:bg-white/10"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Restore JSON</span>
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-subtle bg-black/15 px-4 py-3">
            <div>
              <div className="text-sm font-medium text-primary">Open bookmarks in a new tab</div>
              <div className="text-xs text-muted">Keep TabVault open when clicking links.</div>
            </div>
            <input
              type="checkbox"
              checked={settings.openInNewTab}
              onChange={(e) => onUpdateSettings({ openInNewTab: e.target.checked })}
              className="h-4 w-4 accent-indigo-500"
            />
          </label>
        </div>
      )}

      {/* Duplicate & Dead-Link Cleaner Tab */}
      {tab === 'cleaner' && (
        <div className="flex flex-col gap-4">
          {/* Duplicate Finder */}
          <div className="rounded-xl border border-subtle bg-black/15 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CopyX className="h-5 w-5 text-amber-400" />
                <div>
                  <div className="text-sm font-semibold text-primary">Duplicate Bookmark Cleaner</div>
                  <div className="text-xs text-muted">
                    Detects repeated URLs across boards and safely moves extras to Trash.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleScanDuplicates}
                className="shrink-0 rounded-xl border border-subtle px-3 py-1.5 text-xs font-semibold text-primary hover:bg-white/10"
              >
                Scan
              </button>
            </div>

            {dupResult && (
              <div className="mt-3 border-t border-subtle pt-3">
                {dupResult.duplicateIds.length === 0 ? (
                  <p className="text-xs text-emerald-400">Workspace is clean — 0 duplicates found.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-amber-300">
                        Found {dupResult.duplicateIds.length} duplicate(s) across{' '}
                        {dupResult.groups.length} URL(s)
                      </span>
                      <button
                        type="button"
                        onClick={handleCleanDuplicates}
                        className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500"
                      >
                        Move Duplicates to Trash
                      </button>
                    </div>
                    <div className="max-h-32 overflow-y-auto flex flex-col gap-1">
                      {dupResult.groups.map((g) => (
                        <div
                          key={g.normalizedUrl}
                          className="truncate rounded-lg bg-black/20 px-2.5 py-1.5 text-[11px] text-secondary"
                        >
                          <span className="font-semibold text-primary">{g.kept.title}</span> —{' '}
                          {g.duplicates.length} extra copy
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Dead-Link Scanner */}
          <div className="rounded-xl border border-subtle bg-black/15 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Link2Off className="h-5 w-5 text-rose-400" />
                <div>
                  <div className="text-sm font-semibold text-primary">Dead-Link Reachability Scanner</div>
                  <div className="text-xs text-muted">
                    Checks bookmarks for malformed URLs, DNS failures, or unreachable hosts.
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={deadScanning}
                onClick={handleScanDeadLinks}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {deadScanning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{deadScanning ? 'Scanning...' : 'Check Links'}</span>
              </button>
            </div>

            {deadProgress.total > 0 && (
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[11px] text-muted">
                  <span>
                    Checked {deadProgress.checked} / {deadProgress.total}
                  </span>
                  <span>{deadLinks.length} flagged</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-indigo-500 transition-all"
                    style={{
                      width: `${Math.round((deadProgress.checked / deadProgress.total) * 100)}%`
                    }}
                  />
                </div>
              </div>
            )}

            {deadLinks.length > 0 && (
              <div className="mt-3 flex flex-col gap-2 border-t border-subtle pt-3">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRemoveDeadLinks(deadLinks.map((d) => d.bookmark.id))}
                    className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    Move All Flagged to Trash ({deadLinks.length})
                  </button>
                </div>
                <div className="max-h-40 overflow-y-auto flex flex-col gap-1.5">
                  {deadLinks.map(({ bookmark, reason }) => (
                    <div
                      key={bookmark.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-black/20 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-primary">{bookmark.title}</div>
                        <div className="truncate text-[11px] text-rose-300">
                          {reason} · {bookmark.url}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDeadLinks([bookmark.id])}
                        title="Move to Trash"
                        className="shrink-0 rounded p-1 text-muted hover:bg-rose-500/20 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Vault PIN Security Tab */}
      {tab === 'vault' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3 rounded-xl border border-subtle bg-black/15 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <div className="text-sm font-semibold text-primary">
                Web Crypto SHA-256 Vault Protection
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Status:{' '}
                <strong className="text-primary">
                  {settings.vaultPinHash ? 'PIN Configured' : 'Not yet configured'}
                </strong>
                . Any Page marked as a Vault requires this PIN on each new tab session.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveVaultPin} className="flex flex-col gap-3 rounded-xl border border-subtle bg-black/15 p-4">
            <div className="text-xs font-semibold text-primary">
              {settings.vaultPinHash ? 'Change Vault PIN' : 'Set Vault PIN'}
            </div>
            <input
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="New PIN (min 4 characters)"
              className="w-full rounded-xl border border-subtle bg-black/20 px-3 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="password"
              inputMode="numeric"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="Confirm PIN"
              className="w-full rounded-xl border border-subtle bg-black/20 px-3 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
            />
            <div className="flex items-center justify-between pt-1">
              {settings.vaultPinHash ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateSettings({ vaultPinHash: '' });
                    onNotify('Vault PIN cleared', 'info');
                  }}
                  className="rounded-xl border border-rose-500/40 px-3 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/15"
                >
                  Clear PIN
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Save SHA-256 PIN
              </button>
            </div>
          </form>
        </div>
      )}
    </ModalShell>
  );
};
