import React, { useRef, useEffect } from 'react';
import {
  Search,
  Plus,
  Eye,
  EyeOff,
  Trash2,
  Palette,
  Settings,
  LayoutGrid,
  List,
  Sun,
  Moon,
  X,
  Pencil,
  PanelRightOpen,
  PanelRightClose,
  Command,
  Lock,
  Sparkles,
  HelpCircle
} from 'lucide-react';
import type { AppSettings, Page } from '../types/models';

export type SearchScope = 'current' | 'all';

interface HeaderProps {
  visible: boolean;
  modalOpen: boolean;
  pages: Page[];
  activePageId: string;
  settings: AppSettings;
  trashCount: number;
  vaultUnlocked: boolean;
  searchQuery: string;
  searchScope: SearchScope;
  exactMatch: boolean;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onEditPage: (page: Page) => void;
  onReorderPage: (draggedPageId: string, targetPageId: string) => void;
  onSearchChange: (q: string) => void;
  onScopeChange: (scope: SearchScope) => void;
  onExactMatchToggle: () => void;
  onOpenCommandPalette: () => void;
  onOpenShortcuts: () => void;
  onEnterZenMode: () => void;
  onAddBoard: () => void;
  onTogglePrivacy: () => void;
  onToggleCompact: () => void;
  onToggleTheme: () => void;
  onToggleOpenTabs: () => void;
  onLockVault: () => void;
  onOpenWallpapers: () => void;
  onOpenSettings: () => void;
  onOpenTrash: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  visible,
  modalOpen,
  pages,
  activePageId,
  settings,
  trashCount,
  vaultUnlocked,
  searchQuery,
  searchScope,
  exactMatch,
  onSelectPage,
  onAddPage,
  onEditPage,
  onReorderPage,
  onSearchChange,
  onScopeChange,
  onExactMatchToggle,
  onOpenCommandPalette,
  onOpenShortcuts,
  onEnterZenMode,
  onAddBoard,
  onTogglePrivacy,
  onToggleCompact,
  onToggleTheme,
  onToggleOpenTabs,
  onLockVault,
  onOpenWallpapers,
  onOpenSettings,
  onOpenTrash
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!visible || modalOpen) return;
      if (e.key === '/' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          (active.tagName === 'INPUT' ||
            active.tagName === 'TEXTAREA' ||
            active.tagName === 'SELECT' ||
            active.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, modalOpen]);

  return (
    <header
      aria-hidden={!visible}
      className={`workspace-navbar sticky top-0 z-30 glass-panel border-x-0 border-t-0 border-b border-white/10 ${
        visible ? 'workspace-navbar-visible' : 'workspace-navbar-hidden'
      }`}
    >
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-2.5 px-4 py-2">
        {/* Flush-Left Page Tabs (Zero Logo/Title Clutter) */}
        <nav
          aria-label="Workspace Pages"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-0.5"
        >
          {pages.map((page, index) => {
            const isActive = page.id === activePageId;
            return (
              <div
                key={page.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-tabvault-page', page.id);
                }}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('application/x-tabvault-page')) {
                    e.preventDefault();
                  }
                }}
                onDrop={(e) => {
                  const draggedId = e.dataTransfer.getData('application/x-tabvault-page');
                  if (draggedId && draggedId !== page.id) {
                    onReorderPage(draggedId, page.id);
                  }
                }}
                title={index < 9 ? `${page.name} (Press ${index + 1})` : page.name}
                className={`group flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-secondary hover:bg-white/10 hover:text-primary'
                }`}
                onClick={() => onSelectPage(page.id)}
              >
                <span className="text-xs">{page.icon}</span>
                <span>{page.name}</span>
                {page.isVault && (
                  <Lock className="h-3 w-3 opacity-80" aria-label="PIN-Locked Vault" />
                )}
                {isActive && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditPage(page);
                    }}
                    title="Edit or delete page"
                    className="ml-0.5 rounded p-0.5 opacity-75 hover:bg-white/20 hover:opacity-100"
                  >
                    <Pencil className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={onAddPage}
            title="Create new page"
            className="flex shrink-0 items-center gap-1 rounded-lg border border-dashed border-white/15 px-2 py-1 text-xs font-medium text-muted hover:border-strong hover:text-primary transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Page</span>
          </button>
        </nav>

        {/* Inline Board Filter + Command Palette Trigger */}
        <div className="flex w-full items-center gap-1.5 lg:w-auto lg:min-w-[360px]">
          <div className="relative flex flex-1 items-center rounded-lg border border-white/10 bg-black/20 px-2.5 py-1 focus-within:border-indigo-500/70 transition-colors">
            <Search className="mr-1.5 h-3.5 w-3.5 shrink-0 text-muted" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter boards... ( / )"
              className="w-full bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="ml-1 rounded p-0.5 text-muted hover:text-primary"
                aria-label="Clear filter"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <select
            aria-label="Search scope"
            value={searchScope}
            onChange={(e) => onScopeChange(e.target.value as SearchScope)}
            className="rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-[11px] font-medium text-secondary focus:border-indigo-500 focus:outline-none"
          >
            <option value="current">Page</option>
            <option value="all">All</option>
          </select>

          <button
            type="button"
            onClick={onExactMatchToggle}
            title="Toggle Exact Match filter"
            className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
              exactMatch
                ? 'border-indigo-500 bg-indigo-600/25 text-indigo-300'
                : 'border-white/10 text-muted hover:border-strong hover:text-primary'
            }`}
          >
            Exact
          </button>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            title="Open Command Palette (Ctrl+K)"
            className="hidden shrink-0 items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[11px] font-medium text-secondary hover:bg-white/10 hover:text-primary sm:flex"
          >
            <Command className="h-3 w-3" />
            <span>K</span>
          </button>
        </div>

        {/* Compact Utility Toolbar */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onEnterZenMode}
            title="Zen Mode (Alt+Z or Esc)"
            className="flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-2 py-1 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/25 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Zen</span>
          </button>

          <button
            type="button"
            onClick={onAddBoard}
            title="Create new Board (Alt+B)"
            className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Board</span>
          </button>

          {vaultUnlocked && (
            <button
              type="button"
              onClick={onLockVault}
              title="Lock Vault now"
              className="rounded-lg border border-amber-500/50 bg-amber-500/15 p-1.5 text-amber-300 hover:bg-amber-500/25 transition-colors"
            >
              <Lock className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePrivacy}
            title="Privacy Mode (Alt+P)"
            className={`rounded-lg border p-1.5 transition-colors ${
              settings.privacyMode
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                : 'border-white/10 text-secondary hover:bg-white/10 hover:text-primary'
            }`}
          >
            {settings.privacyMode ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleCompact}
            title={settings.compactMode ? 'Switch to comfortable rows' : 'Switch to compact rows'}
            className="rounded-lg border border-white/10 p-1.5 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            {settings.compactMode ? (
              <LayoutGrid className="h-3.5 w-3.5" />
            ) : (
              <List className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title="Switch Light / Dark mode"
            className="rounded-lg border border-white/10 p-1.5 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            {settings.theme === 'light' ? (
              <Moon className="h-3.5 w-3.5" />
            ) : (
              <Sun className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenWallpapers}
            title="Themes & Wallpapers"
            className="rounded-lg border border-white/10 p-1.5 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            <Palette className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            title="Keyboard Shortcuts (?)"
            className="rounded-lg border border-white/10 p-1.5 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings, Weather City, Link Cleaner & Vault Security"
            className="rounded-lg border border-white/10 p-1.5 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenTrash}
            title="Trash Bin"
            className="relative rounded-lg border border-white/10 p-1.5 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {trashCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                {trashCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleOpenTabs}
            title={
              settings.openTabsSidebarOpen
                ? 'Hide Open Tabs Sidebar (Alt+T)'
                : 'Show Open Tabs Sidebar (Alt+T)'
            }
            className={`rounded-lg border p-1.5 transition-colors ${
              settings.openTabsSidebarOpen
                ? 'border-indigo-500/60 bg-indigo-600/20 text-indigo-300'
                : 'border-white/10 text-secondary hover:bg-white/10 hover:text-primary'
            }`}
          >
            {settings.openTabsSidebarOpen ? (
              <PanelRightClose className="h-3.5 w-3.5" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
