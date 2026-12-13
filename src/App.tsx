import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  EyeOff,
  FolderKanban,
  Layers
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
  launchBoardAsTabGroup,
  openInIncognito,
  queryCurrentWindowTabs
} from './utils/chromeApi';
import { Header, type SearchScope } from './components/Header';
import { BoardCard } from './components/BoardCard';
import { OpenTabsSidebar } from './components/OpenTabsSidebar';
import { CommandPalette, type PaletteAction } from './components/CommandPalette';
import { VaultLockScreen } from './components/VaultLockScreen';
import { ZenHero } from './components/ZenHero';
import { ShortcutsModal } from './components/ShortcutsModal';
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
  | {
      kind: 'board';
      id: string;
      boardId: string;
      pageId: string;
      title: string;
      subtitle: string;
      color: string;
      linkCount: number;
      urls: string[];
    }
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
  const [highlightedBoardId, setHighlightedBoardId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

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
  const [showShortcuts, setShowShortcuts] = useState(false);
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
      showShortcuts ||
      bookmarkModal ||
      boardModal ||
      pageModal ||
      showTrash ||
      showWallpapers ||
      showSettings
  );

  const closeAllModals = useCallback(() => {
    setShowPalette(false);
    setShowShortcuts(false);
    setBookmarkModal(null);
    setBoardModal(null);
    setPageModal(null);
    setShowTrash(false);
    setShowWallpapers(false);
    setShowSettings(false);
  }, []);

  const exitZenMode = useCallback(() => {
    setIsZenMode((prev) => {
      if (prev) setRevealCycle((c) => c + 1);
      return false;
    });
    if (document.activeElement === launcherInputRef.current) {
      launcherInputRef.current?.blur();
    }
  }, []);

  const enterZenMode = useCallback(() => {
    setIsZenMode(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2800);
  }, []);

  const patchSettings = useCallback(async (patch: Partial<AppSettings>) => {
    await updateSettings(patch);
  }, []);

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

  // Focus window + spotlight input on mount / Zen return with 50ms and 150ms fallbacks
  useEffect(() => {
    if (!ready || !isZenMode || hasAnyModalOpen) return;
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
  }, [ready, isZenMode, hasAnyModalOpen]);

  // Clear highlight timer on unmount
  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  // Pre-group bookmarks by boardId for O(1) lookup in Spotlight & Workspace
  const bookmarksByBoardId = useMemo(() => {
    const map = new Map<string, Bookmark[]>();
    for (const bm of allBookmarks) {
      const list = map.get(bm.boardId);
      if (list) {
        list.push(bm);
      } else {
        map.set(bm.boardId, [bm]);
      }
    }
    return map;
  }, [allBookmarks]);

  // Unified Board + Bookmark live search for Universal Type-Anywhere Spotlight Launcher
  const launcherOptions = useMemo<SpotlightOption[]>(() => {
    const q = launcherQuery.trim();
    if (!q) return [];
    const qLower = q.toLowerCase();

    const lockedVaultIds = new Set(
      pages.filter((p) => p.isVault && !vaultUnlocked).map((p) => p.id)
    );
    const pageMap = new Map(pages.map((p) => [p.id, `${p.icon} ${p.name}`]));
    const boardMap = new Map(allBoards.map((b) => [b.id, b.name]));

    // Matching Boards displayed first at the top
    const matchedBoards: SpotlightOption[] = allBoards
      .filter((b) => !lockedVaultIds.has(b.pageId))
      .filter((b) => b.name.toLowerCase().includes(qLower))
      .slice(0, 4)
      .map((b) => {
        const bms = bookmarksByBoardId.get(b.id) || [];
        return {
          kind: 'board',
          id: `board_${b.id}`,
          boardId: b.id,
          pageId: b.pageId,
          title: b.name,
          subtitle: pageMap.get(b.pageId) || 'Workspace',
          color: b.color,
          linkCount: bms.length,
          urls: bms.map((bm) => bm.url)
        };
      });

    // Matching Bookmarks right below Boards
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

    return [...matchedBoards, ...matchedBookmarks, ...buildFallbackOptions(q)];
  }, [launcherQuery, pages, allBoards, allBookmarks, bookmarksByBoardId, vaultUnlocked]);

  useEffect(() => {
    setLauncherIndex(0);
  }, [launcherQuery]);

  const jumpToBoard = useCallback(
    async (boardId: string, pageId: string) => {
      setLauncherQuery('');
      setSearchQuery('');
      await patchSettings({ activePageId: pageId });
      await db.boards.update(boardId, { collapsed: false });
      exitZenMode();

      setHighlightedBoardId(boardId);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedBoardId(null);
      }, 2400);

      window.setTimeout(() => {
        const el = document.querySelector(`[data-board-id="${boardId}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 140);
    },
    [patchSettings, exitZenMode]
  );

  const handleQuickLaunchBoardGroup = useCallback(
    async (opt: Extract<SpotlightOption, { kind: 'board' }>, e?: React.MouseEvent) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (opt.urls.length === 0) {
        showToast(`"${opt.title}" has no bookmarks yet`, 'info');
        return;
      }
      const res = await launchBoardAsTabGroup(opt.title, opt.color, opt.urls);
      setLauncherQuery('');
      showToast(
        res.grouped
          ? `Launched "${opt.title}" Tab Group (${res.count} tabs)`
          : `Opened ${res.count} tab(s) from "${opt.title}"`
      );
    },
    [showToast]
  );

  const launchSpotlightOption = useCallback(
    async (opt: SpotlightOption, incognito = false) => {
      if (opt.kind === 'board') {
        await jumpToBoard(opt.boardId, opt.pageId);
        return;
      }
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
    },
    [jumpToBoard, settings.openInNewTab]
  );

  const openQuickNewBookmark = useCallback(() => {
    if (isActivePageLocked) {
      showToast('Unlock the Vault first to add a bookmark', 'error');
      return;
    }
    const pageBoards = allBoards.filter((b) => b.pageId === activePageId);
    exitZenMode();
    if (pageBoards.length > 0) {
      setBookmarkModal({ board: pageBoards[0], editing: null });
    } else {
      setBoardModal({ editing: null });
      showToast('Create a board first to add bookmarks', 'info');
    }
  }, [isActivePageLocked, allBoards, activePageId, exitZenMode, showToast]);

  // Single universal window keydown listener (Zen Mode + Normal Mode + Global Shortcuts)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K / Cmd+K Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowShortcuts(false);
        setShowPalette((prev) => !prev);
        return;
      }

      // Esc closes any open modal cleanly
      if (e.key === 'Escape' && hasAnyModalOpen) {
        e.preventDefault();
        closeAllModals();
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

      // Global Alt + Key shortcuts (work in both Zen and Normal Mode, even if launcher is focused)
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        switch (e.code) {
          case 'KeyN':
            e.preventDefault();
            setLauncherQuery('');
            openQuickNewBookmark();
            return;
          case 'KeyB':
            e.preventDefault();
            setLauncherQuery('');
            exitZenMode();
            setBoardModal({ editing: null });
            return;
          case 'KeyP': {
            e.preventDefault();
            const nextPrivacy = !settings.privacyMode;
            patchSettings({ privacyMode: nextPrivacy });
            showToast(
              nextPrivacy ? 'Privacy Mode enabled (hover to peek)' : 'Privacy Mode off',
              'info'
            );
            return;
          }
          case 'KeyT': {
            e.preventDefault();
            const nextSidebar = !settings.openTabsSidebarOpen;
            if (nextSidebar && isZenMode) exitZenMode();
            patchSettings({ openTabsSidebarOpen: nextSidebar });
            return;
          }
          case 'KeyZ':
            e.preventDefault();
            setLauncherQuery('');
            if (isZenMode) {
              exitZenMode();
            } else {
              enterZenMode();
            }
            return;
          default:
            break;
        }
      }

      // Shortcuts active when search query is empty (so typing numbers or '?' in a query still works)
      if (launcherQuery.length === 0 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // '?' (Shift + /) opens Keyboard Shortcuts Cheat-Sheet Modal
        if (e.key === '?') {
          e.preventDefault();
          setShowShortcuts(true);
          return;
        }

        // '1'–'9' switches directly to Page 1–9
        if (/^[1-9]$/.test(e.key)) {
          const targetIdx = Number(e.key) - 1;
          const targetPage = pages[targetIdx];
          if (targetPage) {
            e.preventDefault();
            patchSettings({ activePageId: targetPage.id });
            if (isZenMode) exitZenMode();
            showToast(`Switched to ${targetPage.icon} ${targetPage.name}`, 'info');
          }
          return;
        }

        // Space in Zen Mode when search is empty -> reveal Boards
        if (isZenMode && e.code === 'Space') {
          e.preventDefault();
          exitZenMode();
          return;
        }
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

      // Type-anywhere capture across BOTH Zen Mode and Normal Mode
      if (
        !isLauncherFocused &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.length === 1 &&
        e.key !== ' ' &&
        e.key !== '/'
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
    closeAllModals,
    launcherQuery,
    launcherOptions,
    launcherIndex,
    searchQuery,
    pages,
    settings.privacyMode,
    settings.openTabsSidebarOpen,
    openQuickNewBookmark,
    exitZenMode,
    enterZenMode,
    patchSettings,
    showToast,
    launchSpotlightOption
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
  }, [isZenMode, hasAnyModalOpen, exitZenMode]);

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
        const boardBookmarks = bookmarksByBoardId.get(board.id) || [];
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
    bookmarksByBoardId,
    activePageId,
    pages,
    vaultUnlocked,
    searchQuery,
    searchScope,
    exactMatch
  ]);

  // Memoized BoardCard callbacks to prevent unnecessary re-renders
  const handleAddBookmarkModal = useCallback((b: Board) => {
    setBookmarkModal({ board: b, editing: null });
  }, []);

  const handleEditBoardModal = useCallback((b: Board) => {
    setBoardModal({ editing: b });
  }, []);

  const handleDeleteBoard = useCallback(
    async (boardId: string) => {
      await trashBoard(boardId);
      showToast('Board moved to Trash', 'info');
    },
    [showToast]
  );

  const handleToggleCollapseBoard = useCallback((b: Board) => {
    db.boards.update(b.id, { collapsed: !b.collapsed });
  }, []);

  const handleEditBookmarkModal = useCallback((board: Board, bm: Bookmark) => {
    setBookmarkModal({ board, editing: bm });
  }, []);

  const handleDeleteBookmark = useCallback(
    async (bmId: string) => {
      await trashBookmark(bmId);
      showToast('Bookmark moved to Trash', 'info');
    },
    [showToast]
  );

  const handleCopyUrl = useCallback(
    async (url: string) => {
      await navigator.clipboard.writeText(url);
      showToast('URL copied to clipboard');
    },
    [showToast]
  );

  const handleLaunchTabGroupResult = useCallback(
    (name: string, count: number, grouped: boolean) => {
      showToast(
        grouped
          ? `Launched "${name}" Tab Group (${count} tabs)`
          : `Opened ${count} tab(s) from "${name}"`
      );
    },
    [showToast]
  );

  const handleDropOpenTab = useCallback(
    async (board: Board, tab: { id: number; title: string; url: string }) => {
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
    },
    [showToast]
  );

  const handleMoveBookmark = useCallback(
    (bmId: string, toBoardId: string, targetBmId: string | null, insertBefore: boolean) => {
      moveBookmark(bmId, toBoardId, targetBmId, insertBefore);
    },
    []
  );

  const handleReorderBoard = useCallback(
    (pageId: string, dragId: string, targetId: string) => {
      reorderBoardsOnPage(pageId, dragId, targetId);
    },
    []
  );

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

  const handleStashAllTabs = useCallback(
    async (tabs: OpenBrowserTab[]) => {
      if (!activePageId || tabs.length === 0) return;
      if (isActivePageLocked) {
        showToast('Unlock the Vault or switch to another page to stash tabs', 'error');
        return;
      }
      const { board, count } = await stashTabsIntoNewBoard(activePageId, tabs);
      showToast(`Stashed ${count} tab(s) into "${board.name}"`);
    },
    [activePageId, isActivePageLocked, showToast]
  );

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
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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

  const handleToggleClockFormat = useCallback(() => {
    patchSettings({ clockFormat: settings.clockFormat === '12h' ? '24h' : '12h' });
  }, [patchSettings, settings.clockFormat]);

  const handleOpenSettings = useCallback(() => {
    setShowSettings(true);
  }, []);

  const paletteActions = useMemo<PaletteAction[]>(
    () => [
      {
        id: 'toggle-zen',
        label: isZenMode ? 'Open Boards Workspace (Alt+Z)' : 'Enter Zen Mode (Alt+Z)',
        hint: isZenMode ? 'Show navbar and bookmark boards' : 'Hide boards and show Clock & Weather',
        run: () => (isZenMode ? exitZenMode() : enterZenMode())
      },
      {
        id: 'new-bookmark',
        label: 'Create New Bookmark (Alt+N)',
        hint: 'Add a link to the active page',
        run: openQuickNewBookmark
      },
      {
        id: 'new-board',
        label: 'Create New Board (Alt+B)',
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
        label: settings.openTabsSidebarOpen
          ? 'Hide Open Tabs Sidebar (Alt+T)'
          : 'Show Open Tabs Sidebar (Alt+T)',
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
        label: settings.privacyMode
          ? 'Disable Privacy Mode (Alt+P)'
          : 'Enable Privacy Mode (Alt+P)',
        hint: 'Blur bookmark titles & favicons',
        run: () => patchSettings({ privacyMode: !settings.privacyMode })
      },
      {
        id: 'shortcuts-sheet',
        label: 'Keyboard Shortcuts Cheat-Sheet (?)',
        hint: 'View all TabVault keyboard shortcuts',
        run: () => setShowShortcuts(true)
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
    [
      isZenMode,
      settings,
      trashItems.length,
      vaultUnlocked,
      exitZenMode,
      enterZenMode,
      openQuickNewBookmark,
      patchSettings,
      handleStashAllTabs,
      showToast
    ]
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
      className={`relative flex min-h-screen flex-col overflow-x-hidden ${
        settings.privacyMode ? 'privacy-blur' : ''
      }`}
    >
      {/* Hardware-Accelerated Custom Wallpaper Layer (decoding="async", zero repaint on scroll) */}
      {settings.customWallpaperDataUrl && (
        <div className="wallpaper-layer overflow-hidden" aria-hidden="true">
          <img
            src={settings.customWallpaperDataUrl}
            alt=""
            decoding="async"
            fetchPriority="high"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 to-black/45" />
        </div>
      )}

      {/* Minimalist Zen Mode Hero Overlay */}
      <ZenHero
        visible={isZenMode}
        clockFormat={settings.clockFormat || '24h'}
        weatherCity={settings.weatherCity || ''}
        weatherUnit={settings.weatherUnit || 'C'}
        onToggleClockFormat={handleToggleClockFormat}
        onOpenWeatherSettings={handleOpenSettings}
      />

      {/* Universal Type-Anywhere Spotlight Launcher (Boards + Bookmarks + Web, Always Mounted) */}
      <div
        className={
          showSpotlightBar
            ? isZenMode
              ? 'fixed inset-x-0 top-[calc(50%+104px)] z-40 flex justify-center px-6'
              : 'fixed inset-x-0 top-16 z-40 flex justify-center px-6'
            : 'pointer-events-none fixed left-0 top-0 -z-50 h-0 w-0 overflow-hidden opacity-0'
        }
      >
        {!isZenMode && launcherQuery.length > 0 && (
          <div
            className="fixed inset-0 -z-10 bg-black/45"
            onClick={() => setLauncherQuery('')}
          />
        )}

        <div className="relative w-full max-w-lg">
          <div className="glass-panel flex items-center gap-2.5 rounded-full border-white/15 px-4 py-2.5 shadow-glass transition-colors duration-200 focus-within:border-indigo-400/70 focus-within:ring-2 focus-within:ring-indigo-500/30">
            <Search className="h-4 w-4 shrink-0 text-muted" />
            <input
              ref={launcherInputRef}
              type="text"
              value={launcherQuery}
              onChange={(e) => setLauncherQuery(e.target.value)}
              placeholder={
                isZenMode
                  ? 'Search boards, bookmarks, or press Space...'
                  : 'Type anywhere to jump to boards, bookmarks, or Google...'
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
                  className="flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] font-medium text-secondary hover:border-strong hover:text-primary transition-colors"
                >
                  <span>Boards</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              )
            )}
          </div>

          {launcherOptions.length > 0 && (
            <div className="glass-modal absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-white/10 p-1.5 text-left shadow-glass">
              {launcherOptions.map((opt, idx) => {
                const active = idx === launcherIndex;

                if (opt.kind === 'board') {
                  return (
                    <div
                      key={opt.id}
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setLauncherIndex(idx)}
                      onClick={() => launchSpotlightOption(opt, false)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
                        active
                          ? 'bg-indigo-600/25 text-primary'
                          : 'text-secondary hover:bg-white/5'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/25"
                          style={{ color: opt.color }}
                        >
                          <FolderKanban className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: opt.color }}
                            />
                            <span className="truncate text-sm font-semibold text-primary">
                              {opt.title}
                            </span>
                            <span className="shrink-0 rounded-full border border-white/10 bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-secondary">
                              {opt.linkCount} {opt.linkCount === 1 ? 'link' : 'links'}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-muted">
                            Board · {opt.subtitle}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {opt.linkCount > 0 && (
                          <button
                            type="button"
                            onClick={(e) => handleQuickLaunchBoardGroup(opt, e)}
                            title="Launch as Tab Group"
                            className="flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-2 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/30 transition-colors"
                          >
                            <Layers className="h-3 w-3" />
                            <span className="hidden sm:inline">Group</span>
                          </button>
                        )}
                        {active && <CornerDownLeft className="h-3.5 w-3.5 text-indigo-300" />}
                      </div>
                    </div>
                  );
                }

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
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-black/20">
                        {opt.kind === 'bookmark' ? (
                          <img
                            src={getFaviconUrl(opt.url, 32)}
                            alt=""
                            decoding="async"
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

      {/* Top Navigation Bar (Minimal Flush-Left Page Tabs, Zero Logo Clutter) */}
      <Header
        visible={!isZenMode}
        modalOpen={hasAnyModalOpen}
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
        onOpenShortcuts={() => setShowShortcuts(true)}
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
        onOpenSettings={handleOpenSettings}
        onOpenTrash={() => setShowTrash(true)}
      />

      {/* Main Workspace & Open Tabs Sidebar */}
      <div
        aria-hidden={isZenMode}
        className={`workspace-content flex min-w-0 flex-1 ${
          isZenMode ? 'workspace-content-hidden' : 'workspace-content-visible'
        }`}
      >
        <main className="mx-auto w-full max-w-[1680px] min-w-0 flex-1 px-4 py-4">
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
            <div className="glass-card mx-auto mt-14 flex max-w-md flex-col items-center rounded-xl border-white/10 p-7 text-center">
              {searchQuery ? (
                <>
                  <SearchX className="mb-2.5 h-8 w-8 text-muted" />
                  <h2 className="text-sm font-semibold text-primary">No matching bookmarks</h2>
                  <p className="mt-1 text-xs text-muted">
                    Try switching scope to “All” or turning off Exact Match.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-sm font-semibold text-primary">This page has no boards yet</h2>
                  <p className="mt-1 text-xs text-muted">
                    Press Alt+B to create a board or stash open tabs from the sidebar.
                  </p>
                  <button
                    type="button"
                    onClick={() => setBoardModal({ editing: null })}
                    className="mt-4 flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create Board</span>
                  </button>
                </>
              )}
            </div>
          ) : (
            <div
              key={revealCycle}
              className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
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
                    highlighted={highlightedBoardId === board.id}
                    onAddBookmark={handleAddBookmarkModal}
                    onEditBoard={handleEditBoardModal}
                    onDeleteBoard={handleDeleteBoard}
                    onToggleCollapse={handleToggleCollapseBoard}
                    onEditBookmark={handleEditBookmarkModal}
                    onDeleteBookmark={handleDeleteBookmark}
                    onCopyUrl={handleCopyUrl}
                    onLaunchTabGroupResult={handleLaunchTabGroupResult}
                    onDropOpenTab={handleDropOpenTab}
                    onMoveBookmark={handleMoveBookmark}
                    onReorderBoard={handleReorderBoard}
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

      {/* Keyboard Shortcuts Cheat-Sheet Modal (?) */}
      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}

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
