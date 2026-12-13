import Dexie, { type Table } from 'dexie';
import type {
  AppSettings,
  Board,
  Bookmark,
  OpenBrowserTab,
  Page,
  TrashItem,
  WorkspaceBackup
} from '../types/models';
import { BOARD_COLORS } from '../utils/wallpapers';

export function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// Web Crypto SHA-256 PIN hashing (never stores plaintext PINs)
export async function hashPin(pin: string): Promise<string> {
  const payload = new TextEncoder().encode(`tabvault_sha256_salt_v1::${pin.trim()}`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export class TabVaultDB extends Dexie {
  pages!: Table<Page, string>;
  boards!: Table<Board, string>;
  bookmarks!: Table<Bookmark, string>;
  trash!: Table<TrashItem, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('TabVaultLocalDB');
    this.version(1).stores({
      pages: 'id, order, isVault, createdAt',
      boards: 'id, pageId, order, isInbox, createdAt',
      bookmarks: 'id, boardId, pageId, order, url, createdAt',
      trash: 'id, entityType, deletedAt',
      settings: 'id'
    });
  }
}

export const db = new TabVaultDB();

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'singleton',
  theme: 'dark',
  wallpaperId: 'dark-aurora',
  customWallpaperDataUrl: '',
  privacyMode: false,
  compactMode: false,
  openTabsSidebarOpen: true,
  activePageId: '',
  quickSavePageId: '',
  quickSaveBoardId: '',
  openInNewTab: false,
  vaultPinHash: '',
  clockFormat: '24h',
  weatherCity: '',
  weatherUnit: 'C'
};

export async function ensureDatabaseReady(): Promise<AppSettings> {
  const pageCount = await db.pages.count();
  let settings = await db.settings.get('singleton');

  if (pageCount === 0) {
    const now = Date.now();
    const workPageId = uid('page');
    const personalPageId = uid('page');
    const projectsPageId = uid('page');
    const vaultPageId = uid('page');

    const inboxBoardId = uid('board');
    const dailyBoardId = uid('board');
    const aiBoardId = uid('board');
    const mediaBoardId = uid('board');
    const devBoardId = uid('board');
    const vaultBoardId = uid('board');

    await db.transaction('rw', db.pages, db.boards, db.bookmarks, db.settings, async () => {
      await db.pages.bulkAdd([
        { id: workPageId, name: 'Work', icon: '💼', order: 0, isVault: false, createdAt: now },
        { id: personalPageId, name: 'Personal', icon: '🌿', order: 1, isVault: false, createdAt: now + 1 },
        { id: projectsPageId, name: 'Projects', icon: '🚀', order: 2, isVault: false, createdAt: now + 2 },
        { id: vaultPageId, name: 'Vault', icon: '🔒', order: 3, isVault: true, createdAt: now + 3 }
      ]);

      await db.boards.bulkAdd([
        { id: inboxBoardId, pageId: workPageId, name: 'Unsorted / Inbox', color: '#10b981', collapsed: false, order: 0, isInbox: true, createdAt: now },
        { id: dailyBoardId, pageId: workPageId, name: 'Daily Essentials', color: '#6366f1', collapsed: false, order: 1, createdAt: now + 1 },
        { id: aiBoardId, pageId: workPageId, name: 'AI & Research', color: '#0ea5e9', collapsed: false, order: 2, createdAt: now + 2 },
        { id: mediaBoardId, pageId: personalPageId, name: 'Media & Watchlist', color: '#ec4899', collapsed: false, order: 0, createdAt: now + 3 },
        { id: devBoardId, pageId: projectsPageId, name: 'Engineering Stack', color: '#8b5cf6', collapsed: false, order: 0, createdAt: now + 4 },
        { id: vaultBoardId, pageId: vaultPageId, name: 'Private Links', color: '#f59e0b', collapsed: false, order: 0, createdAt: now + 5 }
      ]);

      await db.bookmarks.bulkAdd([
        { id: uid('bm'), boardId: inboxBoardId, pageId: workPageId, title: 'Hacker News', url: 'https://news.ycombinator.com', note: 'Quick Save inbox item', order: 0, createdAt: now },
        { id: uid('bm'), boardId: dailyBoardId, pageId: workPageId, title: 'Gmail', url: 'https://mail.google.com', note: 'Email & threads', order: 0, createdAt: now },
        { id: uid('bm'), boardId: dailyBoardId, pageId: workPageId, title: 'Google Calendar', url: 'https://calendar.google.com', note: 'Schedule & meetings', order: 1, createdAt: now },
        { id: uid('bm'), boardId: dailyBoardId, pageId: workPageId, title: 'Google Drive', url: 'https://drive.google.com', note: 'Docs & cloud files', order: 2, createdAt: now },
        { id: uid('bm'), boardId: aiBoardId, pageId: workPageId, title: 'Gemini', url: 'https://gemini.google.com', note: 'AI workspace', order: 0, createdAt: now },
        { id: uid('bm'), boardId: aiBoardId, pageId: workPageId, title: 'MDN Web Docs', url: 'https://developer.mozilla.org', note: 'Web API reference', order: 1, createdAt: now },
        { id: uid('bm'), boardId: mediaBoardId, pageId: personalPageId, title: 'YouTube', url: 'https://www.youtube.com', note: 'Tutorials & talks', order: 0, createdAt: now },
        { id: uid('bm'), boardId: mediaBoardId, pageId: personalPageId, title: 'Spotify', url: 'https://open.spotify.com', note: 'Focus playlists', order: 1, createdAt: now },
        { id: uid('bm'), boardId: devBoardId, pageId: projectsPageId, title: 'GitHub', url: 'https://github.com', note: 'Repositories & PRs', order: 0, createdAt: now },
        { id: uid('bm'), boardId: devBoardId, pageId: projectsPageId, title: 'Excalidraw', url: 'https://excalidraw.com', note: 'Architecture diagrams', order: 1, createdAt: now },
        { id: uid('bm'), boardId: vaultBoardId, pageId: vaultPageId, title: 'Bitwarden Vault', url: 'https://vault.bitwarden.com', note: 'Protected by PIN Vault', order: 0, createdAt: now }
      ]);

      settings = {
        ...DEFAULT_SETTINGS,
        activePageId: workPageId,
        quickSavePageId: workPageId,
        quickSaveBoardId: inboxBoardId
      };
      await db.settings.put(settings);
    });
  }

  if (!settings) {
    const firstPage = await db.pages.orderBy('order').first();
    const firstBoard = firstPage
      ? await db.boards.where('pageId').equals(firstPage.id).sortBy('order').then((b) => b[0])
      : undefined;
    settings = {
      ...DEFAULT_SETTINGS,
      activePageId: firstPage?.id || '',
      quickSavePageId: firstPage?.id || '',
      quickSaveBoardId: firstBoard?.id || ''
    };
    await db.settings.put(settings);
  }

  return settings;
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = (await db.settings.get('singleton')) || DEFAULT_SETTINGS;
  const next: AppSettings = { ...current, ...patch, id: 'singleton' };
  await db.settings.put(next);
  return next;
}

export async function getOrCreateInboxDestination(): Promise<{ page: Page; board: Board }> {
  const settings = await ensureDatabaseReady();

  if (settings.quickSaveBoardId) {
    const savedBoard = await db.boards.get(settings.quickSaveBoardId);
    if (savedBoard) {
      const savedPage = await db.pages.get(savedBoard.pageId);
      if (savedPage) return { page: savedPage, board: savedBoard };
    }
  }

  const allBoards = await db.boards.toArray();
  const inboxBoard = allBoards.find((b) => b.isInbox || b.name.toLowerCase().includes('inbox'));
  if (inboxBoard) {
    const page = await db.pages.get(inboxBoard.pageId);
    if (page) return { page, board: inboxBoard };
  }

  let firstPage = await db.pages.orderBy('order').first();
  if (!firstPage) {
    firstPage = { id: uid('page'), name: 'Work', icon: '💼', order: 0, createdAt: Date.now() };
    await db.pages.add(firstPage);
  }

  const newInbox: Board = {
    id: uid('board'),
    pageId: firstPage.id,
    name: 'Unsorted / Inbox',
    color: '#10b981',
    collapsed: false,
    order: 0,
    isInbox: true,
    createdAt: Date.now()
  };
  await db.boards.add(newInbox);
  await updateSettings({ quickSavePageId: firstPage.id, quickSaveBoardId: newInbox.id });
  return { page: firstPage, board: newInbox };
}

export async function quickSaveUrlToBoard(params: {
  title: string;
  url: string;
  note?: string;
  boardId?: string;
}): Promise<{ saved: boolean; duplicate: boolean; pageName: string; boardName: string }> {
  const dest = params.boardId
    ? await (async () => {
        const b = await db.boards.get(params.boardId!);
        if (!b) return getOrCreateInboxDestination();
        const p = await db.pages.get(b.pageId);
        if (!p) return getOrCreateInboxDestination();
        return { page: p, board: b };
      })()
    : await getOrCreateInboxDestination();

  const existing = await db.bookmarks
    .where('boardId')
    .equals(dest.board.id)
    .filter((bm) => bm.url === params.url)
    .first();

  if (existing) {
    return {
      saved: false,
      duplicate: true,
      pageName: dest.page.name,
      boardName: dest.board.name
    };
  }

  const boardBookmarks = await db.bookmarks.where('boardId').equals(dest.board.id).toArray();
  const minOrder = boardBookmarks.reduce((min, bm) => Math.min(min, bm.order), 0);

  await db.bookmarks.add({
    id: uid('bm'),
    boardId: dest.board.id,
    pageId: dest.page.id,
    title: (params.title || params.url).trim(),
    url: params.url.trim(),
    note: (params.note || '').trim(),
    order: minOrder - 1,
    createdAt: Date.now()
  });

  await updateSettings({
    quickSavePageId: dest.page.id,
    quickSaveBoardId: dest.board.id
  });

  return {
    saved: true,
    duplicate: false,
    pageName: dest.page.name,
    boardName: dest.board.name
  };
}

// Stash all open browser tabs into a brand-new Board on the active Page
export async function stashTabsIntoNewBoard(
  pageId: string,
  tabs: OpenBrowserTab[]
): Promise<{ board: Board; count: number }> {
  const now = Date.now();
  const existingBoards = await db.boards.where('pageId').equals(pageId).toArray();
  const minOrder = existingBoards.reduce((min, b) => Math.min(min, b.order), 0);

  const timeLabel = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const board: Board = {
    id: uid('board'),
    pageId,
    name: `Stashed Tabs (${timeLabel})`,
    color: BOARD_COLORS[existingBoards.length % BOARD_COLORS.length],
    collapsed: false,
    order: minOrder - 1,
    createdAt: now
  };

  const bookmarks: Bookmark[] = tabs.map((tab, idx) => ({
    id: uid('bm'),
    boardId: board.id,
    pageId,
    title: (tab.title || tab.url).trim(),
    url: tab.url.trim(),
    note: 'Stashed from Open Tabs',
    order: idx,
    createdAt: now + idx
  }));

  await db.transaction('rw', db.boards, db.bookmarks, async () => {
    await db.boards.add(board);
    if (bookmarks.length > 0) {
      await db.bookmarks.bulkAdd(bookmarks);
    }
  });

  return { board, count: bookmarks.length };
}

// Drag-and-Drop Reordering Transactions
export async function moveBookmark(
  bookmarkId: string,
  targetBoardId: string,
  targetBookmarkId: string | null,
  insertBefore: boolean
): Promise<void> {
  const moving = await db.bookmarks.get(bookmarkId);
  const targetBoard = await db.boards.get(targetBoardId);
  if (!moving || !targetBoard) return;

  await db.transaction('rw', db.bookmarks, async () => {
    const destList = (await db.bookmarks.where('boardId').equals(targetBoardId).sortBy('order')).filter(
      (b) => b.id !== bookmarkId
    );

    let insertIndex = destList.length;
    if (targetBookmarkId) {
      const idx = destList.findIndex((b) => b.id === targetBookmarkId);
      if (idx !== -1) {
        insertIndex = insertBefore ? idx : idx + 1;
      }
    }

    const updatedMoving: Bookmark = {
      ...moving,
      boardId: targetBoardId,
      pageId: targetBoard.pageId
    };
    destList.splice(insertIndex, 0, updatedMoving);

    await Promise.all(destList.map((bm, i) => db.bookmarks.put({ ...bm, order: i })));
  });
}

export async function reorderBoardsOnPage(
  pageId: string,
  draggedBoardId: string,
  targetBoardId: string
): Promise<void> {
  if (draggedBoardId === targetBoardId) return;
  await db.transaction('rw', db.boards, async () => {
    const list = await db.boards.where('pageId').equals(pageId).sortBy('order');
    const fromIdx = list.findIndex((b) => b.id === draggedBoardId);
    const toIdx = list.findIndex((b) => b.id === targetBoardId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);

    await Promise.all(list.map((b, i) => db.boards.update(b.id, { order: i })));
  });
}

export async function reorderPages(draggedPageId: string, targetPageId: string): Promise<void> {
  if (draggedPageId === targetPageId) return;
  await db.transaction('rw', db.pages, async () => {
    const list = await db.pages.orderBy('order').toArray();
    const fromIdx = list.findIndex((p) => p.id === draggedPageId);
    const toIdx = list.findIndex((p) => p.id === targetPageId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);

    await Promise.all(list.map((p, i) => db.pages.update(p.id, { order: i })));
  });
}

// Soft Delete to Trash & Restore
export async function trashBookmark(bookmarkId: string): Promise<void> {
  const bm = await db.bookmarks.get(bookmarkId);
  if (!bm) return;
  await db.transaction('rw', db.bookmarks, db.trash, async () => {
    await db.bookmarks.delete(bookmarkId);
    await db.trash.add({
      id: uid('trash'),
      entityType: 'bookmark',
      label: bm.title,
      deletedAt: Date.now(),
      payload: { bookmark: bm }
    });
  });
}

export async function trashMultipleBookmarks(bookmarkIds: string[]): Promise<number> {
  if (bookmarkIds.length === 0) return 0;
  let removed = 0;
  await db.transaction('rw', db.bookmarks, db.trash, async () => {
    const now = Date.now();
    for (const id of bookmarkIds) {
      const bm = await db.bookmarks.get(id);
      if (!bm) continue;
      await db.bookmarks.delete(id);
      await db.trash.add({
        id: uid('trash'),
        entityType: 'bookmark',
        label: bm.title,
        deletedAt: now,
        payload: { bookmark: bm }
      });
      removed++;
    }
  });
  return removed;
}

export async function trashBoard(boardId: string): Promise<void> {
  const board = await db.boards.get(boardId);
  if (!board) return;
  const bookmarks = await db.bookmarks.where('boardId').equals(boardId).toArray();
  await db.transaction('rw', db.boards, db.bookmarks, db.trash, async () => {
    await db.boards.delete(boardId);
    await db.bookmarks.where('boardId').equals(boardId).delete();
    await db.trash.add({
      id: uid('trash'),
      entityType: 'board',
      label: `${board.name} (${bookmarks.length} links)`,
      deletedAt: Date.now(),
      payload: { board, bookmarks }
    });
  });
}

export async function trashPage(pageId: string): Promise<boolean> {
  const totalPages = await db.pages.count();
  if (totalPages <= 1) return false;

  const page = await db.pages.get(pageId);
  if (!page) return false;

  const boards = await db.boards.where('pageId').equals(pageId).toArray();
  const bookmarks = await db.bookmarks.where('pageId').equals(pageId).toArray();

  await db.transaction('rw', db.pages, db.boards, db.bookmarks, db.trash, async () => {
    await db.pages.delete(pageId);
    await db.boards.where('pageId').equals(pageId).delete();
    await db.bookmarks.where('pageId').equals(pageId).delete();
    await db.trash.add({
      id: uid('trash'),
      entityType: 'page',
      label: `${page.icon} ${page.name} (${boards.length} boards)`,
      deletedAt: Date.now(),
      payload: { page, boards, bookmarks }
    });
  });
  return true;
}

export async function restoreTrashItem(trashId: string): Promise<void> {
  const item = await db.trash.get(trashId);
  if (!item) return;

  await db.transaction('rw', db.pages, db.boards, db.bookmarks, db.trash, async () => {
    if (item.entityType === 'page' && item.payload.page) {
      await db.pages.put(item.payload.page);
      if (item.payload.boards?.length) await db.boards.bulkPut(item.payload.boards);
      if (item.payload.bookmarks?.length) await db.bookmarks.bulkPut(item.payload.bookmarks);
    } else if (item.entityType === 'board' && item.payload.board) {
      const targetPage =
        (await db.pages.get(item.payload.board.pageId)) || (await db.pages.orderBy('order').first());
      if (targetPage) {
        await db.boards.put({ ...item.payload.board, pageId: targetPage.id });
        if (item.payload.bookmarks?.length) {
          await db.bookmarks.bulkPut(
            item.payload.bookmarks.map((bm) => ({ ...bm, pageId: targetPage.id }))
          );
        }
      }
    } else if (item.entityType === 'bookmark' && item.payload.bookmark) {
      const bm = item.payload.bookmark;
      let targetBoard = await db.boards.get(bm.boardId);
      if (!targetBoard) {
        const fallback = await getOrCreateInboxDestination();
        targetBoard = fallback.board;
      }
      await db.bookmarks.put({
        ...bm,
        boardId: targetBoard.id,
        pageId: targetBoard.pageId
      });
    }
    await db.trash.delete(trashId);
  });
}

// Duplicate & Dead-Link Cleaner Utilities
export function normalizeBookmarkUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${parsed.port ? ':' + parsed.port : ''}${pathname}${parsed.search}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export async function findDuplicateBookmarks(): Promise<{
  duplicateIds: string[];
  groups: { normalizedUrl: string; kept: Bookmark; duplicates: Bookmark[] }[];
}> {
  const all = await db.bookmarks.orderBy('createdAt').toArray();
  const seen = new Map<string, Bookmark>();
  const groupMap = new Map<string, { normalizedUrl: string; kept: Bookmark; duplicates: Bookmark[] }>();
  const duplicateIds: string[] = [];

  for (const bm of all) {
    const key = normalizeBookmarkUrl(bm.url);
    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, bm);
    } else {
      duplicateIds.push(bm.id);
      if (!groupMap.has(key)) {
        groupMap.set(key, { normalizedUrl: key, kept: existing, duplicates: [] });
      }
      groupMap.get(key)!.duplicates.push(bm);
    }
  }

  return {
    duplicateIds,
    groups: Array.from(groupMap.values())
  };
}

export async function checkBookmarkReachability(
  bookmark: Bookmark,
  timeoutMs = 6000
): Promise<{ ok: boolean; reason?: string }> {
  try {
    const parsed = new URL(bookmark.url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { ok: false, reason: 'Unsupported URL protocol' };
    }
  } catch {
    return { ok: false, reason: 'Malformed URL' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    await fetch(bookmark.url, {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, reason: 'Timed out (unreachable)' };
    }
    return { ok: false, reason: 'Host unreachable or DNS error' };
  } finally {
    clearTimeout(timer);
  }
}

// JSON Backup Export & Import
export async function exportWorkspaceBackup(): Promise<WorkspaceBackup> {
  const [pages, boards, bookmarks, trash] = await Promise.all([
    db.pages.orderBy('order').toArray(),
    db.boards.orderBy('order').toArray(),
    db.bookmarks.orderBy('order').toArray(),
    db.trash.toArray()
  ]);

  return {
    version: 2,
    exportedAt: Date.now(),
    pages,
    boards,
    bookmarks,
    trash
  };
}

export async function importWorkspaceBackup(rawJson: string): Promise<{ pages: number; bookmarks: number }> {
  const parsed = JSON.parse(rawJson) as WorkspaceBackup;
  if (!parsed || !Array.isArray(parsed.pages) || !Array.isArray(parsed.boards) || !Array.isArray(parsed.bookmarks)) {
    throw new Error('Invalid TabVault JSON backup file.');
  }

  await db.transaction('rw', db.pages, db.boards, db.bookmarks, db.trash, async () => {
    await db.pages.clear();
    await db.boards.clear();
    await db.bookmarks.clear();
    await db.pages.bulkPut(parsed.pages);
    await db.boards.bulkPut(parsed.boards);
    await db.bookmarks.bulkPut(parsed.bookmarks);
    if (Array.isArray(parsed.trash)) {
      await db.trash.clear();
      await db.trash.bulkPut(parsed.trash);
    }
  });

  if (parsed.pages[0]) {
    await updateSettings({ activePageId: parsed.pages[0].id });
  }

  return { pages: parsed.pages.length, bookmarks: parsed.bookmarks.length };
}

// Chrome Bookmarks Tree Importer
export async function importChromeBookmarksTree(
  tree: chrome.bookmarks.BookmarkTreeNode[]
): Promise<{ pageId: string; boardsCount: number; bookmarksCount: number }> {
  const existingPages = await db.pages.count();
  const pageId = uid('page');
  const now = Date.now();
  const importedBoards: Board[] = [];
  const importedBookmarks: Bookmark[] = [];

  function walk(node: chrome.bookmarks.BookmarkTreeNode, path: string[]) {
    if (!node.children) return;

    const links = node.children.filter((c) => Boolean(c.url));
    if (links.length > 0) {
      const boardId = uid('board');
      const boardOrder = importedBoards.length;
      importedBoards.push({
        id: boardId,
        pageId,
        name: path.length > 0 ? path.join(' / ') : node.title || 'Chrome Bookmarks',
        color: BOARD_COLORS[boardOrder % BOARD_COLORS.length],
        collapsed: false,
        order: boardOrder,
        createdAt: now + boardOrder
      });

      links.forEach((child, idx) => {
        importedBookmarks.push({
          id: uid('bm'),
          boardId,
          pageId,
          title: child.title || child.url || 'Untitled',
          url: child.url!,
          note: '',
          order: idx,
          createdAt: child.dateAdded || now
        });
      });
    }

    for (const child of node.children) {
      if (child.children) {
        const nextPath = child.title ? [...path, child.title] : path;
        walk(child, nextPath);
      }
    }
  }

  tree.forEach((root) => walk(root, []));

  if (importedBookmarks.length === 0) {
    throw new Error('No Chrome bookmarks found to import.');
  }

  const importedPage: Page = {
    id: pageId,
    name: `Chrome Import (${new Date().toLocaleDateString()})`,
    icon: '📥',
    order: existingPages,
    isVault: false,
    createdAt: now
  };

  await db.transaction('rw', db.pages, db.boards, db.bookmarks, async () => {
    await db.pages.add(importedPage);
    await db.boards.bulkAdd(importedBoards);
    await db.bookmarks.bulkAdd(importedBookmarks);
  });

  await updateSettings({ activePageId: pageId });

  return {
    pageId,
    boardsCount: importedBoards.length,
    bookmarksCount: importedBookmarks.length
  };
}
