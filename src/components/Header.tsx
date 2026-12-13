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
  Sparkles
} from 'lucide-react';
import type { AppSettings, Page } from '../types/models';

export type SearchScope = 'current' | 'all';

interface HeaderProps {
  visible: boolean;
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
      if (
        visible &&
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  return (
    <header
      aria-hidden={!visible}
      className={`workspace-navbar sticky top-0 z-30 glass-panel border-x-0 border-t-0 ${
        visible ? 'workspace-navbar-visible' : 'workspace-navbar-hidden'
      }`}
    >
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-3 px-5 py-3">
        {/* Brand + Page Tabs */}
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <div className="flex shrink-0 items-center gap-2.5">
            <img src="/icons/icon48.png" alt="TabVault" className="h-8 w-8 rounded-lg shadow-sm" />
            <span className="hidden text-base font-bold tracking-tight text-primary sm:inline">
              TabVault
            </span>
          </div>

          <nav
            aria-label="Workspace Pages"
            className="flex min-w-0 items-center gap-1.5 overflow-x-auto py-0.5"
          >
            {pages.map((page) => {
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
                  className={`group flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-secondary hover:bg-white/10 hover:text-primary'
                  }`}
                  onClick={() => onSelectPage(page.id)}
                >
                  <span>{page.icon}</span>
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
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={onAddPage}
              title="Create new page"
              className="flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-subtle px-2.5 py-1.5 text-xs font-medium text-muted hover:border-strong hover:text-primary transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Page</span>
            </button>
          </nav>
        </div>

        {/* Smart Search Bar + Command Palette trigger */}
        <div className="flex w-full items-center gap-2 lg:w-auto lg:min-w-[420px]">
          <div className="relative flex flex-1 items-center rounded-xl border border-subtle bg-black/20 px-3 py-1.5 focus-within:border-indigo-500/70 transition-colors">
            <Search className="mr-2 h-4 w-4 shrink-0 text-muted" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search bookmarks, URLs, notes... ( / )"
              className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="ml-1 rounded p-0.5 text-muted hover:text-primary"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Search scope"
            value={searchScope}
            onChange={(e) => onScopeChange(e.target.value as SearchScope)}
            className="rounded-xl border border-subtle bg-black/20 px-2.5 py-1.5 text-xs font-medium text-secondary focus:border-indigo-500 focus:outline-none"
          >
            <option value="current">Current Page</option>
            <option value="all">All Pages</option>
          </select>

          <button
            type="button"
            onClick={onExactMatchToggle}
            title="Toggle Exact Match search"
            className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              exactMatch
                ? 'border-indigo-500 bg-indigo-600/25 text-indigo-300'
                : 'border-subtle text-muted hover:border-strong hover:text-primary'
            }`}
          >
            Exact
          </button>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            title="Open Command Palette (Ctrl+K)"
            className="hidden shrink-0 items-center gap-1 rounded-xl border border-subtle px-2.5 py-1.5 text-xs font-medium text-secondary hover:bg-white/10 hover:text-primary sm:flex"
          >
            <Command className="h-3.5 w-3.5" />
            <span>K</span>
          </button>
        </div>

        {/* Utility Toolbar */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onEnterZenMode}
            title="Return to Zen Mode (Esc when idle)"
            className="flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1.5 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/25 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Zen</span>
          </button>

          <button
            type="button"
            onClick={onAddBoard}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Board</span>
          </button>

          {vaultUnlocked && (
            <button
              type="button"
              onClick={onLockVault}
              title="Lock Vault now"
              className="rounded-xl border border-amber-500/50 bg-amber-500/15 p-2 text-amber-300 hover:bg-amber-500/25 transition-colors"
            >
              <Lock className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePrivacy}
            title="Privacy Mode (blur titles & favicons)"
            className={`rounded-xl border p-2 transition-colors ${
              settings.privacyMode
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                : 'border-subtle text-secondary hover:bg-white/10 hover:text-primary'
            }`}
          >
            {settings.privacyMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleCompact}
            title={settings.compactMode ? 'Switch to comfortable cards' : 'Switch to compact mode'}
            className="rounded-xl border border-subtle p-2 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            {settings.compactMode ? (
              <LayoutGrid className="h-4 w-4" />
            ) : (
              <List className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title="Switch Light / Dark mode"
            className="rounded-xl border border-subtle p-2 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            {settings.theme === 'light' ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenWallpapers}
            title="Themes & Wallpapers"
            className="rounded-xl border border-subtle p-2 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            <Palette className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings, Weather City, Link Cleaner & Vault Security"
            className="rounded-xl border border-subtle p-2 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenTrash}
            title="Trash Bin"
            className="relative rounded-xl border border-subtle p-2 text-secondary hover:bg-white/10 hover:text-primary transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            {trashCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                {trashCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleOpenTabs}
            title={settings.openTabsSidebarOpen ? 'Hide Open Tabs Sidebar' : 'Show Open Tabs Sidebar'}
            className={`rounded-xl border p-2 transition-colors ${
              settings.openTabsSidebarOpen
                ? 'border-indigo-500/60 bg-indigo-600/20 text-indigo-300'
                : 'border-subtle text-secondary hover:bg-white/10 hover:text-primary'
            }`}
          >
            {settings.openTabsSidebarOpen ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
