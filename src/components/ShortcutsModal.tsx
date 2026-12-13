import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  onClose: () => void;
}

interface ShortcutRow {
  keys: string[];
  label: string;
}

const SHORTCUT_GROUPS: { title: string; items: ShortcutRow[] }[] = [
  {
    title: 'Navigation & Views',
    items: [
      { keys: ['1', '–', '9'], label: 'Switch directly to Page 1–9' },
      { keys: ['Alt', 'Z'], label: 'Toggle Zen Mode / Normal Mode' },
      { keys: ['Space'], label: 'Reveal Boards from Zen Mode (when search is empty)' },
      { keys: ['Esc'], label: 'Clear search / close modal / return to Zen Mode' }
    ]
  },
  {
    title: 'Workspace Actions',
    items: [
      { keys: ['Alt', 'N'], label: 'Create a new Bookmark' },
      { keys: ['Alt', 'B'], label: 'Create a new Board' },
      { keys: ['Alt', 'P'], label: 'Toggle Privacy Mode blur' },
      { keys: ['Alt', 'T'], label: 'Toggle Open Tabs Sidebar' }
    ]
  },
  {
    title: 'Search & Quick Save',
    items: [
      { keys: ['A–Z'], label: 'Type anywhere to search Boards, Bookmarks, or Web' },
      { keys: ['Ctrl', 'K'], label: 'Open Command Palette (Cmd+K on macOS)' },
      { keys: ['/'], label: 'Focus Normal Mode inline board filter' },
      { keys: ['Shift', '↵'], label: 'Open selected search match in Incognito' },
      { keys: ['Ctrl', 'Shift', 'Y'], label: 'Quick Save active browser tab to Inbox' },
      { keys: ['?'], label: 'Show or hide this keyboard shortcuts cheat-sheet' }
    ]
  }
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts"
        className="glass-modal w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 shadow-glass"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-primary">Keyboard Shortcuts</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts cheat-sheet"
            className="rounded-lg p-1 text-muted hover:bg-white/10 hover:text-primary transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                {group.title}
              </h4>
              <div className="divide-y divide-white/5 rounded-xl border border-white/10 bg-black/15">
                {group.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-4 px-3.5 py-2 text-xs"
                  >
                    <span className="text-secondary">{item.label}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k, idx) =>
                        k === '–' ? (
                          <span key={idx} className="text-muted">
                            –
                          </span>
                        ) : (
                          <kbd
                            key={idx}
                            className="rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary"
                          >
                            {k}
                          </kbd>
                        )
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
