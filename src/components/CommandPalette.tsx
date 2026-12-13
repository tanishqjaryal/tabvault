import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Bookmark as BookmarkIcon,
  FolderKanban,
  Zap,
  CornerDownLeft,
  EyeOff
} from 'lucide-react';
import type { Board, Bookmark, Page } from '../types/models';
import { getDomain, openInIncognito } from '../utils/chromeApi';

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  pages: Page[];
  boards: Board[];
  bookmarks: Bookmark[];
  vaultUnlocked: boolean;
  actions: PaletteAction[];
  onSelectPage: (pageId: string) => void;
  openInNewTab: boolean;
}

type PaletteEntry =
  | { kind: 'bookmark'; id: string; title: string; subtitle: string; url: string }
  | { kind: 'page'; id: string; title: string; subtitle: string; pageId: string }
  | { kind: 'action'; id: string; title: string; subtitle: string; run: () => void };

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  pages,
  boards,
  bookmarks,
  vaultUnlocked,
  actions,
  onSelectPage,
  openInNewTab
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const lockedVaultPageIds = new Set(
      pages.filter((p) => p.isVault && !vaultUnlocked).map((p) => p.id)
    );
    const boardMap = new Map(boards.map((b) => [b.id, b.name]));
    const pageMap = new Map(pages.map((p) => [p.id, `${p.icon} ${p.name}`]));

    const actionItems: PaletteEntry[] = actions
      .filter((a) => !q || a.label.toLowerCase().includes(q) || (a.hint || '').toLowerCase().includes(q))
      .map((a) => ({
        kind: 'action',
        id: `act_${a.id}`,
        title: a.label,
        subtitle: a.hint || 'Action',
        run: a.run
      }));

    const pageItems: PaletteEntry[] = pages
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .map((p) => ({
        kind: 'page',
        id: `page_${p.id}`,
        title: `${p.icon} ${p.name}`,
        subtitle: p.isVault ? 'Switch to PIN-Locked Vault Page' : 'Switch to Page',
        pageId: p.id
      }));

    const bookmarkItems: PaletteEntry[] = bookmarks
      .filter((bm) => !lockedVaultPageIds.has(bm.pageId))
      .filter(
        (bm) =>
          !q ||
          bm.title.toLowerCase().includes(q) ||
          bm.url.toLowerCase().includes(q) ||
          bm.note.toLowerCase().includes(q)
      )
      .slice(0, 18)
      .map((bm) => ({
        kind: 'bookmark',
        id: `bm_${bm.id}`,
        title: bm.title,
        subtitle: `${getDomain(bm.url)} · ${pageMap.get(bm.pageId) || ''} › ${boardMap.get(bm.boardId) || ''}`,
        url: bm.url
      }));

    if (!q) {
      return [...actionItems.slice(0, 6), ...pageItems, ...bookmarkItems.slice(0, 6)];
    }
    return [...bookmarkItems, ...pageItems, ...actionItems];
  }, [query, pages, boards, bookmarks, vaultUnlocked, actions]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, entries.length]);

  const executeEntry = async (entry: PaletteEntry, shiftKey = false) => {
    onClose();
    if (entry.kind === 'action') {
      entry.run();
    } else if (entry.kind === 'page') {
      onSelectPage(entry.pageId);
    } else if (entry.kind === 'bookmark') {
      if (shiftKey) {
        await openInIncognito(entry.url);
      } else if (openInNewTab) {
        window.open(entry.url, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = entry.url;
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => (entries.length ? (i + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
    } else if (e.key === 'Enter' && entries[selectedIndex]) {
      e.preventDefault();
      executeEntry(entries[selectedIndex], e.shiftKey);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-modal w-full max-w-xl overflow-hidden rounded-2xl shadow-glass"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-subtle px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-indigo-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bookmarks, switch pages, or run a command..."
            className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
          />
          <kbd className="rounded-md border border-subtle px-1.5 py-0.5 font-mono text-[10px] text-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-[54vh] overflow-y-auto p-2">
          {entries.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted">
              No matching bookmarks, pages, or commands.
            </div>
          ) : (
            entries.map((entry, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={(e) => executeEntry(entry, e.shiftKey)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    active ? 'bg-indigo-600/25 text-primary' : 'text-secondary hover:bg-white/5'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-subtle bg-black/20 text-indigo-400">
                      {entry.kind === 'bookmark' ? (
                        <BookmarkIcon className="h-3.5 w-3.5" />
                      ) : entry.kind === 'page' ? (
                        <FolderKanban className="h-3.5 w-3.5" />
                      ) : (
                        <Zap className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="privacy-sensitive truncate text-sm font-medium text-primary">
                        {entry.title}
                      </div>
                      <div className="privacy-sensitive truncate text-[11px] text-muted">
                        {entry.subtitle}
                      </div>
                    </div>
                  </div>
                  {active && (
                    <span className="flex shrink-0 items-center gap-1 text-[10px] text-indigo-300">
                      {entry.kind === 'bookmark' && (
                        <span className="hidden items-center gap-0.5 sm:inline-flex">
                          <EyeOff className="h-3 w-3" /> Shift+↵
                        </span>
                      )}
                      <CornerDownLeft className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-subtle px-4 py-2 text-[11px] text-muted">
          <span>↑↓ Navigate · ↵ Select · Shift+↵ Incognito</span>
          <span>TabVault Command Palette</span>
        </div>
      </div>
    </div>
  );
};
