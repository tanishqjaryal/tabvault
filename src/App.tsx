import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus,
  SearchX,
  Loader2,
  Search,
  ChevronDown,
  CornerDownLeft,
  Globe,
  X,
  EyeOff
} from 'lucide-react';
import {
  db,
  DEFAULT_SETTINGS,
  ensureDatabaseReady,
  exportWorkspaceBackup,
  importChromeBookmarksTree,
  importWorkspaceBackup,
  moveBookmark,
  quickSaveUrlToBoard,
  reorderBoardsOnPage,
  reorderPages,
  restoreTrashItem,
  stashTabsIntoNewBoard,
  trashBoard,
  trashBookmark,
  trashPage,
  uid,
  updateSettings
} from './db/database';
import type { AppSettings, Board, Bookmark, OpenBrowserTab, Page } from './types/models';
import { applyThemeAndWallpaper, BOARD_COLORS } from './utils/wallpapers';
import {
  closeBrowserTabs,
  getChromeBookmarkTree,
  getDomain,
  getFaviconUrl,
  openInIncognito,
  queryCurrentWindowTabs
} from './utils/chromeApi';
import { Header, type SearchScope } from './components/Header';
import { BoardCard } from './components/BoardCard';
import { OpenTabsSidebar } from './components/OpenTabsSidebar';
import { CommandPalette, type PaletteAction } from './components/CommandPalette';
import { VaultLockScreen } from './components/VaultLockScreen';
import { ZenHero } from './components/ZenHero';
import {
  BoardModal,
  BookmarkModal,
  PageModal,
  SettingsModal,
  TrashModal,
  WallpaperModal
} from './components/Modals';
import { Toast, type ToastMessage } from './components/Toast';

type SpotlightOption =
  | { kind: 'bookmark'; id: string; title: string; subtitle: string; url: string }
  | { kind: 'direct'; id: string; title: string; subtitle: string; url: string }
  | { kind: 'google'; id: string; title: string; subtitle: string; url: string };

function buildFallbackOptions(raw: string): SpotlightOption[] {
  const q = raw.trim();
  if (!q) return [];

  const options: SpotlightOption[] = [];
  const hasSpaces = /\s/.test(q);

  if (!hasSpaces) {
    let directUrl = '';
    if (/^https?:\/\//i.test(q)) {
      directUrl = q;
    } else if (/^[a-z0-9-]+(\.[a-z]{2,})(\/.*)?$/i.test(q)) {
      directUrl = `https://${q}`;
    } else if (/^[a-z0-9-]+$/i.test(q)) {
      directUrl = `https://www.${q.toLowerCase()}.com`;
    }

    if (directUrl) {
      options.push({
        kind: 'direct',
        id: 'fallback_direct',
        title: `Open ${directUrl.replace(/^https?:\/\//i, '')}`,
        subtitle: 'Jump directly to website',
        url: directUrl
      });
    }
  }

  options.push({
    kind: 'google',
    id: 'fallback_google',
    title: `Search Google for "${q}"`,
    subtitle: 'google.com',
    url: `https://www.google.com/search?q=${encodeURIComponent(q)}`
  });

  return options;
}

export const App: React.FC = () => {
  const [ready, setReady] = useState(false);
  const [isZenMode, setIsZenMode] = useState(true);
  const [revealCycle, setRevealCycle] = useState(0);

  // Universal Type-Anywhere Spotlight Launcher state
  const [launcherQuery, setLauncherQuery] = useState('');
  const [launcherIndex, setLauncherIndex] = useState(0);
  const launcherInputRef = useRef<HTMLInputElement>(null);

  // Inline Workspace Smart Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('current');
  const [exactMatch, setExactMatch] = useState(false);
  const [vaultUnlocked, setVaultUnlocked] = useState(false);

  // Modals & Overlays
  const [showPalette, setShowPalette] = useState(false);
  const [bookmarkModal, setBookmarkModal] = useState<{
    board: Board;
    editing?: Bookmark | null;
  } | null>(null);
  const [boardModal, setBoardModal] = useState<{ editing?: Board | null } | null>(null);
  const [pageModal, setPageModal] = useState<{ editing?: Page | null } | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [showWallpapers, setShowWallpapers] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const hasAnyModalOpen = Boolean(
    showPalette ||
      bookmarkModal ||
      boardModal ||
      pageModal ||
      showTrash ||
      showWallpapers ||
      showSettings
  );

  const exitZenMode = () => {
    setIsZenMode((prev) => {
      if (prev) setRevealCycle((c) => c + 1);
      return false;
    });
  };

  const enterZenMode = () => {
    setIsZenMode(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    ensureDatabaseReady().then(() => setReady(true));
  }, []);

  const pages = useLiveQuery(() => db.pages.orderBy('order').toArray(), []) || [];
  const allBoards = useLiveQuery(() => db.boards.orderBy('order').toArray(), []) || [];
  const allBookmarks = useLiveQuery(() => db.bookmarks.orderBy('order').toArray(), []) || [];
  const trashItems = useLiveQuery(() => db.trash.orderBy('deletedAt').reverse().toArray(), []) || [];
  const settings = useLiveQuery(() => db.settings.get('singleton'), []) || DEFAULT_SETTINGS;

  const activePage = useMemo(() => {
    return pages.find((p) => p.id === settings.activePageId) || pages[0] || null;
  }, [pages, settings.activePageId]);

  const activePageId = activePage?.id || '';
  const isActivePageLocked = Boolean(activePage?.isVault && !vaultUnlocked);

  useEffect(() => {
    applyThemeAndWallpaper(settings, false);
  }, [settings]);

  // Focus window + spotlight input on mount with 50ms and 150ms fallback timeouts
  useEffect(() => {
    if (!ready) return;
    const focusLauncher = () => {
      window.focus();
      launcherInputRef.current?.focus();
    };
    focusLauncher();
    const t50 = window.setTimeout(focusLauncher, 50);
    const t150 = window.setTimeout(focusLauncher, 150);
    return () => {
      window.clearTimeout(t50);
      window.clearTimeout(t150);
    };
  }, [ready, isZenMode]);

  // Live filtered results for the Universal Type-Anywhere Spotlight Launcher
  const launcherOptions = useMemo<SpotlightOption[]>(() => {
    const q = launcherQuery.trim();
    if (!q) return [];
    const qLower = q.toLowerCase();

    const lockedVaultIds = new Set(
      pages.filter((p) => p.isVault && !vaultUnlocked).map((p) => p.id)
    );
    const pageMap = new Map(pages.map((p) => [p.id, `${p.icon} ${p.name}`]));
    const boardMap = new Map(allBoards.map((b) => [b.id, b.name]));

    const matchedBookmarks: SpotlightOption[] = allBookmarks
      .filter((bm) => !lockedVaultIds.has(bm.pageId))
      .filter(
        (bm) =>
          bm.title.toLowerCase().includes(qLower) ||
          bm.url.toLowerCase().includes(qLower) ||
          bm.note.toLowerCase().includes(qLower)
      )
      .slice(0, 6)
      .map((bm) => ({
        kind: 'bookmark',
        id: bm.id,
        title: bm.title,
        subtitle: `${getDomain(bm.url)} · ${pageMap.get(bm.pageId) || ''} › ${boardMap.get(bm.boardId) || ''}`,
        url: bm.url
      }));

    return [...matchedBookmarks, ...buildFallbackOptions(q)];
  }, [launcherQuery, pages, allBoards, allBookmarks, vaultUnlocked]);

  useEffect(() => {
    setLauncherIndex(0);
  }, [launcherQuery]);

  const launchSpotlightOption = async (opt: SpotlightOption, incognito = false) => {
    if (incognito) {
      await openInIncognito(opt.url);
      setLauncherQuery('');
      return;
    }
    if (settings.openInNewTab) {
      window.open(opt.url, '_blank', 'noopener,noreferrer');
      setLauncherQuery('');
    } else {
      window.location.href = opt.url;
    }
  };

  // Single universal window keydown listener (works in BOTH Zen Mode and Normal Mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K / Cmd+K Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((prev) => !prev);
        return;
      }

      if (hasAnyModalOpen) return;

      const activeEl = document.activeElement as HTMLElement | null;
      const isLauncherFocused = activeEl === launcherInputRef.current;
      const isOtherEditableFocused =
        !isLauncherFocused &&
        Boolean(
          activeEl &&
            (activeEl.tagName === 'INPUT' ||
              activeEl.tagName === 'TEXTAREA' ||
              activeEl.tagName === 'SELECT' ||
              activeEl.isContentEditable)
        );

      if (isOtherEditableFocused) return;

      // Space in Zen Mode when search is empty -> reveal Boards
      if (isZenMode && e.code === 'Space' && launcherQuery.length === 0) {
        e.preventDefault();
        exitZenMode();
        return;
      }

      // Esc clears the floating search bar first before returning to Zen Mode
      if (e.key === 'Escape') {
        if (launcherQuery.length > 0) {
          e.preventDefault();
          setLauncherQuery('');
          if (!isZenMode) launcherInputRef.current?.blur();
          return;
        }
        if (!isZenMode) {
          if (searchQuery.trim()) {
            e.preventDefault();
            setSearchQuery('');
          } else {
            e.preventDefault();
            enterZenMode();
          }
        }
        return;
      }

      // Spotlight keyboard navigation & Enter-to-open
      if (launcherQuery.length > 0 && launcherOptions.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setLauncherIndex((i) => (i + 1) % launcherOptions.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setLauncherIndex((i) => (i - 1 + launcherOptions.length) % launcherOptions.length);
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          const chosen = launcherOptions[launcherIndex] || launcherOptions[0];
          launchSpotlightOption(chosen, e.shiftKey);
          return;
        }
      }

      // Type-anywhere capture with NO isZenMode restriction
      if (
        !isLauncherFocused &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.length === 1 &&
        e.key !== ' '
      ) {
        e.preventDefault();
        window.focus();
        setLauncherQuery((prev) => prev + e.key);
        requestAnimationFrame(() => {
          launcherInputRef.current?.focus();
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isZenMode,
    hasAnyModalOpen,
    launcherQuery,
    launcherOptions,
    launcherIndex,
    searchQuery,
    settings.openInNewTab
  ]);

  // Scrolling down in Zen Mode smoothly reveals the Workspace
  useEffect(() => {
    if (!isZenMode || hasAnyModalOpen) return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY > 18) {
        exitZenMode();
      }
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [isZenMode, hasAnyModalOpen]);

  const showToast = (text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2800);
  };

  const patchSettings = async (patch: Partial<AppSettings>) => {
    await updateSettings(patch);
  };

  // Smart Search filtering for Workspace Boards
  const visibleBoardsWithBookmarks = useMemo(() => {
    const q = searchQuery.trim();
    const qLower = q.toLowerCase();
    const lockedVaultIds = new Set(
      pages.filter((p) => p.isVault && !vaultUnlocked).map((p) => p.id)
    );

    const candidateBoards =
      q && searchScope === 'all'
        ? allBoards.filter((b) => !lockedVaultIds.has(b.pageId))
        : allBoards.filter((b) => b.pageId === activePageId);

    const pageNameMap = new Map(pages.map((p) => [p.id, `${p.icon} ${p.name}`]));

    return candidateBoards
      .map((board) => {
        const boardBookmarks = allBookmarks.filter((bm) => bm.boardId === board.id);
        if (!q) {
          return { board, bookmarks: boardBookmarks, pageNameBadge: undefined };
        }

        const matched = boardBookmarks.filter((bm) => {
          const fields = [bm.title, bm.url, bm.note];
          if (exactMatch) {
            return fields.some((f) => f.includes(q));
          }
          return fields.some((f) => f.toLowerCase().includes(qLower));
        });

        const boardNameMatch = exactMatch
          ? board.name.includes(q)
          : board.name.toLowerCase().includes(qLower);

        return {
          board,
          bookmarks: boardNameMatch && matched.length === 0 ? boardBookmarks : matched,
          pageNameBadge: searchScope === 'all' ? pageNameMap.get(board.pageId) : undefined
        };
      })
      .filter((entry) => !q || entry.bookmarks.length > 0);
  }, [
    allBoards,
    allBookmarks,
    activePageId,
    pages,
    vaultUnlocked,
    searchQuery,
    searchScope,
    exactMatch
  ]);

  const handleSaveBookmark = async (data: { title: string; url: string; note: string }) => {
    if (!bookmarkModal) return;
    if (bookmarkModal.editing) {
      await db.bookmarks.update(bookmarkModal.editing.id, data);
      showToast('Bookmark updated');
    } else {
      const count = await db.bookmarks.where('boardId').equals(bookmarkModal.board.id).count();
      await db.bookmarks.add({
        id: uid('bm'),
        boardId: bookmarkModal.board.id,
        pageId: bookmarkModal.board.pageId,
        title: data.title,
        url: data.url,
        note: data.note,
        order: count,
        createdAt: Date.now()
      });
      showToast(`Added to ${bookmarkModal.board.name}`);
    }
    setBookmarkModal(null);
  };

  const handleSaveBoard = async (data: { name: string; color: string }) => {
    if (boardModal?.editing) {
      await db.boards.update(boardModal.editing.id, data);
      showToast('Board updated');
    } else if (activePageId) {
      const count = await db.boards.where('pageId').equals(activePageId).count();
      await db.boards.add({
        id: uid('board'),
        pageId: activePageId,
        name: data.name,
        color: data.color || BOARD_COLORS[count % BOARD_COLORS.length],
        collapsed: false,
        order: count,
        createdAt: Date.now()
      });
      showToast(`Created board "${data.name}"`);
    }
    setBoardModal(null);
  };

  const handleSavePage = async (data: { name: string; icon: string; isVault: boolean }) => {
    if (pageModal?.editing) {
      await db.pages.update(pageModal.editing.id, data);
      showToast('Page updated');
    } else {
      const newPageId = uid('page');
      await db.pages.add({
        id: newPageId,
        name: data.name,
        icon: data.icon,
        isVault: data.isVault,
        order: pages.length,
        createdAt: Date.now()
      });
      await patchSettings({ activePageId: newPageId });
      showToast(`Created page "${data.name}"`);
    }
    setPageModal(null);
  };

  const handleDeletePage = async (pageId: string) => {
    const ok = await trashPage(pageId);
    if (!ok) {
      showToast('At least one page is required', 'error');
      return;
    }
    setPageModal(null);
    showToast('Page moved to Trash', 'info');
  };

  const handleStashAllTabs = async (tabs: OpenBrowserTab[]) => {
    if (!activePageId || tabs.length === 0) return;
    if (isActivePageLocked) {
      showToast('Unlock the Vault or switch to another page to stash tabs', 'error');
      return;
    }
    const { board, count } = await stashTabsIntoNewBoard(activePageId, tabs);
    showToast(`Stashed ${count} tab(s) into "${board.name}"`);
  };

  const handleDropOpenTab = async (
    board: Board,
    tab: { id: number; title: string; url: string }
  ) => {
    const res = await quickSaveUrlToBoard({
      title: tab.title,
      url: tab.url,
      boardId: board.id
    });
    if (res.duplicate) {
      showToast(`Already saved in ${board.name}`, 'info');
    } else {
      showToast(`Saved tab to "${board.name}"`);
    }
  };

  const handleImportChrome = async () => {
    try {
      const tree = await getChromeBookmarkTree();
      const res = await importChromeBookmarksTree(tree);
      setShowSettings(false);
      exitZenMode();
      showToast(`Imported ${res.bookmarksCount} bookmarks into ${res.boardsCount} boards`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Import failed', 'error');
    }
  };

  const handleExportJson = async () => {
    const backup = await exportWorkspaceBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tabvault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Workspace exported as JSON');
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const res = await importWorkspaceBackup(text);
      setShowSettings(false);
      exitZenMode();
      showToast(`Restored ${res.bookmarks} bookmarks across ${res.pages} pages`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid backup file', 'error');
    }
  };

  const paletteActions = useMemo<PaletteAction[]>(
    () => [
      {
        id: 'toggle-zen',
        label: isZenMode ? 'Open Boards Workspace' : 'Enter Zen Mode',
        hint: isZenMode ? 'Show navbar and bookmark boards' : 'Hide boards and show Clock & Weather',
        run: () => (isZenMode ? exitZenMode() : enterZenMode())
      },
      {
        id: 'new-board',
        label: 'Create New Board',
        hint: 'Add a color-coded board to the current page',
        run: () => {
          exitZenMode();
          setBoardModal({ editing: null });
        }
      },
      {
        id: 'new-page',
        label: 'Create New Page',
        hint: 'Add a regular or PIN-Locked Vault page',
        run: () => {
          exitZenMode();
          setPageModal({ editing: null });
        }
      },
      {
        id: 'toggle-sidebar',
        label: settings.openTabsSidebarOpen ? 'Hide Open Tabs Sidebar' : 'Show Open Tabs Sidebar',
        hint: 'Toggle live browser tabs drawer',
        run: () => {
          exitZenMode();
          patchSettings({ openTabsSidebarOpen: !settings.openTabsSidebarOpen });
        }
      },
      {
        id: 'stash-tabs',
        label: 'Stash All Open Tabs',
        hint: 'Save & close current window tabs into a new Board',
        run: async () => {
          exitZenMode();
          const openTabs = await queryCurrentWindowTabs();
          if (openTabs.length === 0) {
            showToast('No open website tabs to stash', 'info');
            return;
          }
          await handleStashAllTabs(openTabs);
          await closeBrowserTabs(openTabs.map((t) => t.id));
        }
      },
      {
        id: 'toggle-privacy',
        label: settings.privacyMode ? 'Disable Privacy Mode' : 'Enable Privacy Mode',
        hint: 'Blur bookmark titles & favicons',
        run: () => patchSettings({ privacyMode: !settings.privacyMode })
      },
      {
        id: 'toggle-theme',
        label: settings.theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode',
        hint: 'Toggle glassmorphic appearance',
        run: () => patchSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })
      },
      {
        id: 'open-settings',
        label: 'Open Settings, Weather City & Link Cleaner',
        hint: 'Configure weather city, clean duplicates/dead links, Vault PIN',
        run: () => setShowSettings(true)
      },
      {
        id: 'open-wallpapers',
        label: 'Customize Themes & Wallpapers',
        hint: 'Choose presets or upload a local image',
        run: () => setShowWallpapers(true)
      },
      {
        id: 'open-trash',
        label: `Open Trash Bin (${trashItems.length})`,
        hint: 'Restore deleted pages, boards, or bookmarks',
        run: () => setShowTrash(true)
      },
      ...(vaultUnlocked
        ? [
            {
              id: 'lock-vault',
              label: 'Lock Vault Pages',
              hint: 'Require SHA-256 PIN again',
              run: () => {
                setVaultUnlocked(false);
                showToast('Vault locked', 'info');
              }
            }
          ]
        : [])
    ],
    [isZenMode, settings, trashItems.length, vaultUnlocked, activePageId, isActivePageLocked]
  );

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
      </div>
    );
  }

  const showSpotlightBar = isZenMode || launcherQuery.length > 0;

  return (
    <div
      className={`relative min-h-screen flex flex-col overflow-x-hidden ${
        settings.privacyMode ? 'privacy-blur' : ''
      }`}
    >
      {/* Minimalist Zen Mode Hero Overlay */}
      <ZenHero
        visible={isZenMode}
        clockFormat={settings.clockFormat || '24h'}
        weatherCity={settings.weatherCity || ''}
        weatherUnit={settings.weatherUnit || 'C'}
        onToggleClockFormat={() =>
          patchSettings({ clockFormat: settings.clockFormat === '12h' ? '24h' : '12h' })
        }
        onOpenWeatherSettings={() => setShowSettings(true)}
      />

      {/* Universal Type-Anywhere Spotlight Launcher (Always Mounted at Root in Zen & Normal Mode) */}
      <div
        className={
          showSpotlightBar
            ? isZenMode
              ? 'fixed inset-x-0 top-[calc(50%+104px)] z-40 flex justify-center px-6'
              : 'fixed inset-x-0 top-20 z-40 flex justify-center px-6'
            : 'pointer-events-none fixed left-0 top-0 -z-50 h-0 w-0 overflow-hidden opacity-0'
        }
      >
        {!isZenMode && launcherQuery.length > 0 && (
          <div
            className="fixed inset-0 -z-10 bg-black/45 backdrop-blur-sm"
            onClick={() => setLauncherQuery('')}
          />
        )}

        <div className="relative w-full max-w-lg">
          <div className="glass-panel flex items-center gap-2.5 rounded-full px-4 py-2.5 shadow-glass transition-all duration-200 focus-within:border-indigo-400/70 focus-within:ring-2 focus-within:ring-indigo-500/30">
            <Search className="h-4 w-4 shrink-0 text-muted" />
            <input
              ref={launcherInputRef}
              type="text"
              value={launcherQuery}
              onChange={(e) => setLauncherQuery(e.target.value)}
              placeholder={
                isZenMode
                  ? 'Search or press Space to open Boards...'
                  : 'Type to jump to bookmarks, websites, or Google...'
              }
              aria-label="Universal type-anywhere search launcher"
              className="w-full bg-transparent text-sm text-primary placeholder:text-secondary/80 focus:outline-none"
            />

            {launcherQuery ? (
              <button
                type="button"
                onClick={() => {
                  setLauncherQuery('');
                  if (isZenMode) launcherInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="rounded-full p-1 text-muted hover:bg-white/10 hover:text-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              isZenMode && (
                <button
                  type="button"
                  onClick={exitZenMode}
                  title="Open Boards Workspace (Space)"
                  className="flex shrink-0 items-center gap-1 rounded-full border border-subtle bg-black/20 px-2.5 py-1 text-[11px] font-medium text-secondary hover:border-strong hover:text-primary transition-colors"
                >
                  <span>Boards</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              )
            )}
          </div>

          {launcherOptions.length > 0 && (
            <div className="glass-modal absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl p-1.5 text-left shadow-glass">
              {launcherOptions.map((opt, idx) => {
                const active = idx === launcherIndex;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onMouseEnter={() => setLauncherIndex(idx)}
                    onClick={(e) => launchSpotlightOption(opt, e.shiftKey)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                      active ? 'bg-indigo-600/25 text-primary' : 'text-secondary hover:bg-white/5'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-subtle bg-black/20">
                        {opt.kind === 'bookmark' ? (
                          <img
                            src={getFaviconUrl(opt.url, 32)}
                            alt=""
                            className="privacy-sensitive h-4 w-4 object-contain"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                            }}
                          />
                        ) : opt.kind === 'direct' ? (
                          <Globe className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Search className="h-3.5 w-3.5 text-indigo-400" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="privacy-sensitive truncate text-sm font-medium text-primary">
                          {opt.title}
                        </div>
                        <div className="privacy-sensitive truncate text-[11px] text-muted">
                          {opt.subtitle}
                        </div>
                      </div>
                    </div>
                    {active && (
                      <span className="flex shrink-0 items-center gap-1 text-[10px] text-indigo-300">
                        <span className="hidden items-center gap-0.5 sm:inline-flex">
                          <EyeOff className="h-3 w-3" /> Shift+↵
                        </span>
                        <CornerDownLeft className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top Navigation Bar */}
      <Header
        visible={!isZenMode}
        pages={pages}
        activePageId={activePageId}
        settings={settings}
        trashCount={trashItems.length}
        vaultUnlocked={vaultUnlocked}
        searchQuery={searchQuery}
        searchScope={searchScope}
        exactMatch={exactMatch}
        onSelectPage={(id) => patchSettings({ activePageId: id })}
        onAddPage={() => setPageModal({ editing: null })}
        onEditPage={(page) => setPageModal({ editing: page })}
        onReorderPage={(dragId, targetId) => reorderPages(dragId, targetId)}
        onSearchChange={setSearchQuery}
        onScopeChange={setSearchScope}
        onExactMatchToggle={() => setExactMatch((v) => !v)}
        onOpenCommandPalette={() => setShowPalette(true)}
        onEnterZenMode={enterZenMode}
        onAddBoard={() => setBoardModal({ editing: null })}
        onTogglePrivacy={() => {
          const next = !settings.privacyMode;
          patchSettings({ privacyMode: next });
          showToast(next ? 'Privacy Mode enabled (hover to peek)' : 'Privacy Mode off', 'info');
        }}
        onToggleCompact={() => patchSettings({ compactMode: !settings.compactMode })}
        onToggleTheme={() =>
          patchSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })
        }
        onToggleOpenTabs={() =>
          patchSettings({ openTabsSidebarOpen: !settings.openTabsSidebarOpen })
        }
        onLockVault={() => {
          setVaultUnlocked(false);
          showToast('Vault locked', 'info');
        }}
        onOpenWallpapers={() => setShowWallpapers(true)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenTrash={() => setShowTrash(true)}
      />

      {/* Main Workspace & Open Tabs Sidebar */}
      <div
        aria-hidden={isZenMode}
        className={`workspace-content flex flex-1 min-w-0 ${
          isZenMode ? 'workspace-content-hidden' : 'workspace-content-visible'
        }`}
      >
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-6 py-6 min-w-0">
          {isActivePageLocked && activePage ? (
            <VaultLockScreen
              pageName={activePage.name}
              hasPinConfigured={Boolean(settings.vaultPinHash)}
              storedPinHash={settings.vaultPinHash}
              onSetPinHash={async (hash) => {
                await patchSettings({ vaultPinHash: hash });
                showToast('Vault PIN saved (SHA-256)');
              }}
              onUnlocked={() => {
                setVaultUnlocked(true);
                showToast('Vault unlocked');
              }}
            />
          ) : visibleBoardsWithBookmarks.length === 0 ? (
            <div className="glass-card mx-auto mt-16 flex max-w-md flex-col items-center rounded-2xl p-8 text-center">
              {searchQuery ? (
                <>
                  <SearchX className="mb-3 h-9 w-9 text-muted" />
                  <h2 className="text-base font-semibold text-primary">No matching bookmarks</h2>
                  <p className="mt-1 text-xs text-muted">
                    Try switching scope to “All Pages” or turning off Exact Match.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-base font-semibold text-primary">This page has no boards yet</h2>
                  <p className="mt-1 text-xs text-muted">
                    Create your first board or stash open tabs from the sidebar.
                  </p>
                  <button
                    type="button"
                    onClick={() => setBoardModal({ editing: null })}
                    className="mt-4 flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Create Board</span>
                  </button>
                </>
              )}
            </div>
          ) : (
            <div
              key={revealCycle}
              className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-3"
            >
              {visibleBoardsWithBookmarks.map(({ board, bookmarks, pageNameBadge }, index) => (
                <div
                  key={board.id}
                  className={!isZenMode ? 'board-stagger-enter' : ''}
                  style={{ '--stagger-index': index } as React.CSSProperties}
                >
                  <BoardCard
                    board={board}
                    bookmarks={bookmarks}
                    pageNameBadge={pageNameBadge}
                    compact={settings.compactMode}
                    openInNewTab={settings.openInNewTab}
                    onAddBookmark={(b) => setBookmarkModal({ board: b, editing: null })}
                    onEditBoard={(b) => setBoardModal({ editing: b })}
                    onDeleteBoard={async (boardId) => {
                      await trashBoard(boardId);
                      showToast('Board moved to Trash', 'info');
                    }}
                    onToggleCollapse={(b) => db.boards.update(b.id, { collapsed: !b.collapsed })}
                    onEditBookmark={(bm) => setBookmarkModal({ board, editing: bm })}
                    onDeleteBookmark={async (bmId) => {
                      await trashBookmark(bmId);
                      showToast('Bookmark moved to Trash', 'info');
                    }}
                    onCopyUrl={async (url) => {
                      await navigator.clipboard.writeText(url);
                      showToast('URL copied to clipboard');
                    }}
                    onLaunchTabGroupResult={(name, count, grouped) =>
                      showToast(
                        grouped
                          ? `Launched "${name}" Tab Group (${count} tabs)`
                          : `Opened ${count} tab(s) from "${name}"`
                      )
                    }
                    onDropOpenTab={handleDropOpenTab}
                    onMoveBookmark={(bmId, toBoardId, targetBmId, insertBefore) =>
                      moveBookmark(bmId, toBoardId, targetBmId, insertBefore)
                    }
                    onReorderBoard={(dragId, targetId) =>
                      reorderBoardsOnPage(board.pageId, dragId, targetId)
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </main>

        {/* Collapsible Open Tabs Sidebar */}
        <OpenTabsSidebar
          open={!isZenMode && settings.openTabsSidebarOpen}
          onClose={() => patchSettings({ openTabsSidebarOpen: false })}
          onStashAllTabs={handleStashAllTabs}
        />
      </div>

      {/* Ctrl+K Command Palette */}
      <CommandPalette
        open={showPalette}
        onClose={() => setShowPalette(false)}
        pages={pages}
        boards={allBoards}
        bookmarks={allBookmarks}
        vaultUnlocked={vaultUnlocked}
        actions={paletteActions}
        onSelectPage={(pageId) => {
          exitZenMode();
          patchSettings({ activePageId: pageId });
        }}
        openInNewTab={settings.openInNewTab}
      />

      {/* Modals */}
      {bookmarkModal && (
        <BookmarkModal
          initial={bookmarkModal.editing}
          boardName={bookmarkModal.board.name}
          onSave={handleSaveBookmark}
          onClose={() => setBookmarkModal(null)}
        />
      )}

      {boardModal && (
        <BoardModal
          initial={boardModal.editing}
          onSave={handleSaveBoard}
          onClose={() => setBoardModal(null)}
        />
      )}

      {pageModal && (
        <PageModal
          initial={pageModal.editing}
          canDelete={pages.length > 1}
          onSave={handleSavePage}
          onDelete={handleDeletePage}
          onClose={() => setPageModal(null)}
        />
      )}

      {showTrash && (
        <TrashModal
          items={trashItems}
          onRestore={async (id) => {
            await restoreTrashItem(id);
            showToast('Restored from Trash');
          }}
          onPermanentDelete={async (id) => {
            await db.trash.delete(id);
            showToast('Permanently deleted', 'info');
          }}
          onEmptyTrash={async () => {
            await db.trash.clear();
            showToast('Trash emptied', 'info');
          }}
          onClose={() => setShowTrash(false)}
        />
      )}

      {showWallpapers && (
        <WallpaperModal
          settings={settings}
          onUpdate={patchSettings}
          onClose={() => setShowWallpapers(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onImportChrome={handleImportChrome}
          onExportJson={handleExportJson}
          onImportJsonFile={handleImportJsonFile}
          onUpdateSettings={patchSettings}
          onNotify={showToast}
          onClose={() => setShowSettings(false)}
        />
      )}

      <Toast toast={toast} />
    </div>
  );
};
