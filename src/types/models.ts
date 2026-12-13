export interface Page {
  id: string;
  name: string;
  icon: string;
  order: number;
  isVault?: boolean;
  createdAt: number;
}

export interface Board {
  id: string;
  pageId: string;
  name: string;
  color: string;
  collapsed: boolean;
  order: number;
  isInbox?: boolean;
  createdAt: number;
}

export interface Bookmark {
  id: string;
  boardId: string;
  pageId: string;
  title: string;
  url: string;
  note: string;
  order: number;
  createdAt: number;
}

export type TrashEntityType = 'page' | 'board' | 'bookmark';

export interface TrashItem {
  id: string;
  entityType: TrashEntityType;
  label: string;
  deletedAt: number;
  payload: {
    page?: Page;
    board?: Board;
    boards?: Board[];
    bookmark?: Bookmark;
    bookmarks?: Bookmark[];
  };
}

export type ThemeMode = 'dark' | 'light' | 'system';
export type ClockFormat = '12h' | '24h';
export type WeatherUnit = 'C' | 'F';

export interface AppSettings {
  id: 'singleton';
  theme: ThemeMode;
  wallpaperId: string;
  customWallpaperDataUrl: string;
  privacyMode: boolean;
  compactMode: boolean;
  openTabsSidebarOpen: boolean;
  activePageId: string;
  quickSavePageId: string;
  quickSaveBoardId: string;
  openInNewTab: boolean;
  vaultPinHash: string;
  clockFormat: ClockFormat;
  weatherCity: string;
  weatherUnit: WeatherUnit;
}

export interface WallpaperPreset {
  id: string;
  name: string;
  category: 'dark' | 'light';
  css: string;
  size?: string;
}

export interface WorkspaceBackup {
  version: number;
  exportedAt: number;
  pages: Page[];
  boards: Board[];
  bookmarks: Bookmark[];
  trash?: TrashItem[];
}

export interface OpenBrowserTab {
  id: number;
  title: string;
  url: string;
  favIconUrl?: string;
  active?: boolean;
  pinned?: boolean;
}
