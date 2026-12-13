import React, { useCallback, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  Layers,
  EyeOff,
  GripVertical
} from 'lucide-react';
import type { Board, Bookmark } from '../types/models';
import { BookmarkItem } from './BookmarkItem';
import { launchBoardAsTabGroup, openMultipleTabs } from '../utils/chromeApi';

interface BoardCardProps {
  board: Board;
  bookmarks: Bookmark[];
  pageNameBadge?: string;
  compact: boolean;
  openInNewTab: boolean;
  highlighted?: boolean;
  onAddBookmark: (board: Board) => void;
  onEditBoard: (board: Board) => void;
  onDeleteBoard: (boardId: string) => void;
  onToggleCollapse: (board: Board) => void;
  onEditBookmark: (board: Board, bookmark: Bookmark) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onCopyUrl: (url: string) => void;
  onLaunchTabGroupResult: (boardName: string, count: number, grouped: boolean) => void;
  onDropOpenTab: (board: Board, tab: { id: number; title: string; url: string }) => void;
  onMoveBookmark: (
    bookmarkId: string,
    targetBoardId: string,
    targetBookmarkId: string | null,
    insertBefore: boolean
  ) => void;
  onReorderBoard: (pageId: string, draggedBoardId: string, targetBoardId: string) => void;
}

export const BoardCard: React.FC<BoardCardProps> = React.memo(
  ({
    board,
    bookmarks,
    pageNameBadge,
    compact,
    openInNewTab,
    highlighted = false,
    onAddBookmark,
    onEditBoard,
    onDeleteBoard,
    onToggleCollapse,
    onEditBookmark,
    onDeleteBookmark,
    onCopyUrl,
    onLaunchTabGroupResult,
    onDropOpenTab,
    onMoveBookmark,
    onReorderBoard
  }) => {
    const [isDragOver, setIsDragOver] = useState(false);

    const handleBoardDragStart = (e: React.DragEvent) => {
      if ((e.target as HTMLElement).closest('.bookmark-row')) return;
      e.dataTransfer.setData('application/x-tabvault-board', board.id);
      e.dataTransfer.effectAllowed = 'move';
    };

    const handleBookmarkDragStart = useCallback((e: React.DragEvent, bookmark: Bookmark) => {
      e.stopPropagation();
      e.dataTransfer.setData('application/x-tabvault-bookmark', bookmark.id);
      e.dataTransfer.setData('text/plain', bookmark.url);
      e.dataTransfer.effectAllowed = 'move';
    }, []);

    const handleBoardDragOver = (e: React.DragEvent) => {
      if (
        e.dataTransfer.types.includes('application/x-tabvault-bookmark') ||
        e.dataTransfer.types.includes('application/x-tabvault-board') ||
        e.dataTransfer.types.includes('application/x-tabvault-opentab')
      ) {
        e.preventDefault();
        setIsDragOver(true);
      }
    };

    const handleBoardDragLeave = (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
        setIsDragOver(false);
      }
    };

    const handleBoardDragEnd = () => {
      setIsDragOver(false);
    };

    const handleBoardDrop = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);

      // Dropped from Open Tabs Sidebar
      const openTabPayload = e.dataTransfer.getData('application/x-tabvault-opentab');
      if (openTabPayload) {
        try {
          const parsed = JSON.parse(openTabPayload) as { id: number; title: string; url: string };
          if (parsed?.url) {
            onDropOpenTab(board, parsed);
          }
        } catch {
          // ignore invalid drag payload
        }
        return;
      }

      const draggedBookmarkId = e.dataTransfer.getData('application/x-tabvault-bookmark');
      if (draggedBookmarkId) {
        onMoveBookmark(draggedBookmarkId, board.id, null, false);
        return;
      }

      const draggedBoardId = e.dataTransfer.getData('application/x-tabvault-board');
      if (draggedBoardId && draggedBoardId !== board.id) {
        onReorderBoard(board.pageId, draggedBoardId, board.id);
      }
    };

    const handleDropOnBookmark = useCallback(
      (e: React.DragEvent, targetBookmark: Bookmark, insertBefore: boolean) => {
        setIsDragOver(false);
        const draggedBookmarkId = e.dataTransfer.getData('application/x-tabvault-bookmark');
        if (draggedBookmarkId && draggedBookmarkId !== targetBookmark.id) {
          onMoveBookmark(draggedBookmarkId, board.id, targetBookmark.id, insertBefore);
        }
      },
      [board.id, onMoveBookmark]
    );

    const handleEditBookmarkItem = useCallback(
      (bm: Bookmark) => {
        onEditBookmark(board, bm);
      },
      [board, onEditBookmark]
    );

    const handleLaunchGroup = async () => {
      const res = await launchBoardAsTabGroup(
        board.name,
        board.color,
        bookmarks.map((b) => b.url)
      );
      onLaunchTabGroupResult(board.name, res.count, res.grouped);
    };

    return (
      <section
        data-board-id={board.id}
        draggable
        onDragStart={handleBoardDragStart}
        onDragOver={handleBoardDragOver}
        onDragLeave={handleBoardDragLeave}
        onDragEnd={handleBoardDragEnd}
        onDrop={handleBoardDrop}
        className={`glass-card group/board flex flex-col overflow-hidden rounded-xl border border-white/10 shadow-card ${
          isDragOver ? 'drag-over-board' : ''
        } ${highlighted ? 'board-highlight-ring' : ''}`}
      >
        <div className="h-[3px] w-full opacity-90" style={{ backgroundColor: board.color }} />

        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className="cursor-grab text-muted/60 opacity-0 transition-opacity hover:text-primary group-hover/board:opacity-100 active:cursor-grabbing"
              title="Drag to reorder board"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </span>
            <button
              type="button"
              onClick={() => onToggleCollapse(board)}
              className="rounded p-0.5 text-muted hover:text-primary transition-colors"
              title={board.collapsed ? 'Expand board' : 'Collapse board'}
            >
              {board.collapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: board.color }}
            />
            <h2 className="truncate text-[13px] font-semibold tracking-tight text-primary">
              {board.name}
            </h2>
            <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-muted">
              {bookmarks.length}
            </span>
            {pageNameBadge && (
              <span className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] font-medium text-secondary">
                {pageNameBadge}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover/board:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={() => onAddBookmark(board)}
              title="Add bookmark"
              className="rounded-md p-1 text-muted hover:bg-white/10 hover:text-primary transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            {bookmarks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleLaunchGroup}
                  title="Launch as Tab Group"
                  className="rounded-md p-1 text-indigo-400 hover:bg-indigo-500/20 hover:text-indigo-300 transition-colors"
                >
                  <Layers className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openMultipleTabs(bookmarks.map((b) => b.url), true)}
                  title="Open all in Incognito"
                  className="rounded-md p-1 text-muted hover:bg-white/10 hover:text-primary transition-colors"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onEditBoard(board)}
              title="Edit board"
              className="rounded-md p-1 text-muted hover:bg-white/10 hover:text-primary transition-colors"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteBoard(board.id)}
              title="Move board to Trash"
              className="rounded-md p-1 text-muted hover:bg-rose-500/20 hover:text-rose-400 transition-colors"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        {!board.collapsed && (
          <div className="flex flex-1 flex-col gap-0.5 p-1.5">
            {bookmarks.length === 0 ? (
              <button
                type="button"
                onClick={() => onAddBookmark(board)}
                className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-white/10 py-4 text-center text-[11px] text-muted hover:border-strong hover:text-secondary transition-colors"
              >
                <Plus className="h-3.5 w-3.5 opacity-70" />
                <span>Drop links or open tabs here</span>
              </button>
            ) : (
              bookmarks.map((bm) => (
                <BookmarkItem
                  key={bm.id}
                  bookmark={bm}
                  compact={compact}
                  openInNewTab={openInNewTab}
                  onEdit={handleEditBookmarkItem}
                  onDelete={onDeleteBookmark}
                  onCopy={onCopyUrl}
                  onDragStartBookmark={handleBookmarkDragStart}
                  onDropOnBookmark={handleDropOnBookmark}
                />
              ))
            )}
          </div>
        )}
      </section>
    );
  }
);

BoardCard.displayName = 'BoardCard';
