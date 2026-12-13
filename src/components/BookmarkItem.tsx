import React, { useState } from 'react';
import { Copy, EyeOff, Pencil, Trash2, ExternalLink } from 'lucide-react';
import type { Bookmark } from '../types/models';
import { getDomain, getFaviconUrl, openInIncognito } from '../utils/chromeApi';

interface BookmarkItemProps {
  bookmark: Bookmark;
  compact: boolean;
  openInNewTab: boolean;
  onEdit: (bookmark: Bookmark) => void;
  onDelete: (bookmarkId: string) => void;
  onCopy: (url: string) => void;
  onDragStartBookmark: (e: React.DragEvent, bookmark: Bookmark) => void;
  onDropOnBookmark: (e: React.DragEvent, targetBookmark: Bookmark, insertBefore: boolean) => void;
}

export const BookmarkItem: React.FC<BookmarkItemProps> = React.memo(
  ({
    bookmark,
    compact,
    openInNewTab,
    onEdit,
    onDelete,
    onCopy,
    onDragStartBookmark,
    onDropOnBookmark
  }) => {
    const [imgFailed, setImgFailed] = useState(false);
    const [dropPosition, setDropPosition] = useState<'top' | 'bottom' | null>(null);

    const domain = getDomain(bookmark.url);
    const faviconUrl = getFaviconUrl(bookmark.url, 32);
    const initial = (bookmark.title || domain || '?').charAt(0).toUpperCase();

    const handleDragOver = (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes('application/x-tabvault-bookmark')) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      setDropPosition(e.clientY < rect.top + rect.height / 2 ? 'top' : 'bottom');
    };

    const handleDragLeave = () => {
      setDropPosition(null);
    };

    const handleDragEnd = () => {
      setDropPosition(null);
    };

    const handleDrop = (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes('application/x-tabvault-bookmark')) return;
      e.preventDefault();
      e.stopPropagation();
      const insertBefore = dropPosition === 'top';
      setDropPosition(null);
      onDropOnBookmark(e, bookmark, insertBefore);
    };

    const handleIncognito = async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      await openInIncognito(bookmark.url);
    };

    return (
      <div
        draggable
        onDragStart={(e) => onDragStartBookmark(e, bookmark)}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDragEnd={handleDragEnd}
        onDrop={handleDrop}
        className={`bookmark-row group relative flex items-center gap-2.5 rounded-lg border border-transparent px-2.5 transition-colors duration-150 hover:border-white/10 hover:bg-white/[0.06] ${
          compact ? 'py-1.5' : 'py-2'
        } ${dropPosition === 'top' ? 'drag-over-top' : ''} ${
          dropPosition === 'bottom' ? 'drag-over-bottom' : ''
        }`}
      >
        <a
          href={bookmark.url}
          target={openInNewTab ? '_blank' : '_self'}
          rel={openInNewTab ? 'noopener noreferrer' : undefined}
          title={bookmark.note ? `${bookmark.title} — ${bookmark.note}` : bookmark.url}
          className="flex min-w-0 flex-1 items-center gap-2.5 focus:outline-none"
        >
          <div className="privacy-sensitive flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/10 bg-black/20">
            {!imgFailed && faviconUrl ? (
              <img
                src={faviconUrl}
                alt=""
                decoding="async"
                loading="lazy"
                className="h-3.5 w-3.5 object-contain"
                onError={() => setImgFailed(true)}
              />
            ) : (
              <span className="text-[10px] font-semibold text-indigo-400">{initial}</span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="privacy-sensitive truncate text-[13px] font-medium leading-tight text-primary group-hover:text-indigo-300 transition-colors">
              {bookmark.title}
            </div>
            {!compact && (
              <div className="privacy-sensitive mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-muted">
                <span className="truncate">{domain}</span>
                {bookmark.note && (
                  <>
                    <span className="opacity-40">•</span>
                    <span className="truncate text-secondary">{bookmark.note}</span>
                  </>
                )}
              </div>
            )}
          </div>
        </a>

        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            onClick={handleIncognito}
            title="Open in Incognito"
            className="rounded-md p-1 text-muted hover:bg-white/10 hover:text-primary transition-colors"
          >
            <EyeOff className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onCopy(bookmark.url)}
            title="Copy URL"
            className="rounded-md p-1 text-muted hover:bg-white/10 hover:text-primary transition-colors"
          >
            <Copy className="h-3 w-3" />
          </button>
          <a
            href={bookmark.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open in new tab"
            className="rounded-md p-1 text-muted hover:bg-white/10 hover:text-primary transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
          </a>
          <button
            type="button"
            onClick={() => onEdit(bookmark)}
            title="Edit bookmark"
            className="rounded-md p-1 text-muted hover:bg-white/10 hover:text-primary transition-colors"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(bookmark.id)}
            title="Move to Trash"
            className="rounded-md p-1 text-muted hover:bg-rose-500/20 hover:text-rose-400 transition-colors"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    );
  }
);

BookmarkItem.displayName = 'BookmarkItem';
