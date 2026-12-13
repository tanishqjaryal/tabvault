import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookmarkPlus, CheckCircle2, ExternalLink, AlertCircle, Loader2 } from 'lucide-react';
import {
  db,
  DEFAULT_SETTINGS,
  ensureDatabaseReady,
  quickSaveUrlToBoard
} from '../db/database';
import { applyThemeAndWallpaper } from '../utils/wallpapers';
import { getActiveTab, isChromeExtensionEnv } from '../utils/chromeApi';

export const PopupApp: React.FC = () => {
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [selectedPageId, setSelectedPageId] = useState('');
  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'warn' | 'error'; text: string } | null>(
    null
  );

  const pages = useLiveQuery(() => db.pages.orderBy('order').toArray(), []) || [];
  const allBoards = useLiveQuery(() => db.boards.orderBy('order').toArray(), []) || [];
  const settings = useLiveQuery(() => db.settings.get('singleton'), []) || DEFAULT_SETTINGS;

  useEffect(() => {
    async function init() {
      const loaded = await ensureDatabaseReady();
      applyThemeAndWallpaper(loaded, true);

      const tab = await getActiveTab();
      if (tab) {
        setTitle(tab.title);
        setUrl(tab.url);
      }
      setSelectedPageId(loaded.quickSavePageId || loaded.activePageId || '');
      setSelectedBoardId(loaded.quickSaveBoardId || '');
      setReady(true);
    }
    init();
  }, []);

  useEffect(() => {
    applyThemeAndWallpaper(settings, true);
  }, [settings]);

  const pageBoards = allBoards.filter((b) => b.pageId === selectedPageId);

  useEffect(() => {
    if (!selectedPageId && pages.length > 0) {
      setSelectedPageId(pages[0].id);
    }
  }, [pages, selectedPageId]);

  useEffect(() => {
    if (pageBoards.length > 0 && !pageBoards.some((b) => b.id === selectedBoardId)) {
      setSelectedBoardId(pageBoards[0].id);
    }
  }, [pageBoards, selectedBoardId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    try {
      const normalizedUrl = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
      const res = await quickSaveUrlToBoard({
        title: title.trim() || normalizedUrl,
        url: normalizedUrl,
        note: note.trim(),
        boardId: selectedBoardId || undefined
      });

      if (res.duplicate) {
        setStatus({
          type: 'warn',
          text: `Already saved in ${res.pageName} › ${res.boardName}`
        });
      } else {
        setStatus({
          type: 'success',
          text: `Saved to ${res.pageName} › ${res.boardName}`
        });
        setTimeout(() => window.close(), 950);
      }
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save bookmark'
      });
    }
  };

  const openDashboard = () => {
    if (isChromeExtensionEnv() && chrome.tabs?.create) {
      chrome.tabs.create({ url: 'chrome://newtab' });
    } else {
      window.open('index.html', '_blank');
    }
  };

  if (!ready) {
    return (
      <div className="flex h-[320px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between border-b border-subtle pb-3">
        <div className="flex items-center gap-2">
          <img src="/icons/icon32.png" alt="TabVault" className="h-6 w-6 rounded-md" />
          <span className="text-sm font-bold text-primary">TabVault Quick Save</span>
        </div>
        <button
          type="button"
          onClick={openDashboard}
          className="flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1 text-[11px] font-medium text-secondary hover:bg-white/10 hover:text-primary"
        >
          <span>Dashboard</span>
          <ExternalLink className="h-3 w-3" />
        </button>
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-3">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-secondary">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Page title"
            className="w-full rounded-xl border border-subtle bg-black/20 px-3 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-secondary">URL</label>
          <input
            type="text"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-xl border border-subtle bg-black/20 px-3 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-secondary">Page</label>
            <select
              value={selectedPageId}
              onChange={(e) => setSelectedPageId(e.target.value)}
              className="w-full rounded-xl border border-subtle bg-black/20 px-2.5 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
            >
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.icon} {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-secondary">Board</label>
            <select
              value={selectedBoardId}
              onChange={(e) => setSelectedBoardId(e.target.value)}
              className="w-full rounded-xl border border-subtle bg-black/20 px-2.5 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
            >
              {pageBoards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-secondary">
            Note (optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a quick note..."
            className="w-full rounded-xl border border-subtle bg-black/20 px-3 py-2 text-xs text-primary focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {status && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
              status.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : status.type === 'warn'
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">{status.text}</span>
          </div>
        )}

        <button
          type="submit"
          className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shadow-sm"
        >
          <BookmarkPlus className="h-4 w-4" />
          <span>Save Bookmark</span>
        </button>

        <p className="text-center text-[11px] text-muted">
          Tip: Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">Ctrl+Shift+Y</kbd>{' '}
          on any webpage for instant Quick Save.
        </p>
      </form>
    </div>
  );
};
