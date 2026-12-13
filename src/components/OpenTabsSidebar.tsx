import React, { useEffect, useState, useCallback } from 'react';
import {
  Archive,
  X,
  PanelRightClose,
  GripVertical,
  RefreshCw,
  Globe
} from 'lucide-react';
import type { OpenBrowserTab } from '../types/models';
import {
  closeBrowserTabs,
  focusBrowserTab,
  getDomain,
  getFaviconUrl,
  isChromeExtensionEnv,
  queryCurrentWindowTabs
} from '../utils/chromeApi';

interface OpenTabsSidebarProps {
  open: boolean;
  onClose: () => void;
  onStashAllTabs: (tabs: OpenBrowserTab[]) => Promise<void>;
}

export const OpenTabsSidebar: React.FC<OpenTabsSidebarProps> = ({
  open,
  onClose,
  onStashAllTabs
}) => {
  const [tabs, setTabs] = useState<OpenBrowserTab[]>([]);
  const [stashing, setStashing] = useState(false);

  const refreshTabs = useCallback(async () => {
    const list = await queryCurrentWindowTabs();
    setTabs(list);
  }, []);

  useEffect(() => {
    if (!open) return;
    if (!document.hidden) {
      refreshTabs();
    }
    if (!isChromeExtensionEnv() || !chrome.tabs) return;

    const handleChange = () => {
      if (!document.hidden) {
        refreshTabs();
      }
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        refreshTabs();
      }
    };

    chrome.tabs.onCreated.addListener(handleChange);
    chrome.tabs.onRemoved.addListener(handleChange);
    chrome.tabs.onUpdated.addListener(handleChange);
    chrome.tabs.onMoved.addListener(handleChange);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      chrome.tabs.onCreated.removeListener(handleChange);
      chrome.tabs.onRemoved.removeListener(handleChange);
      chrome.tabs.onUpdated.removeListener(handleChange);
      chrome.tabs.onMoved.removeListener(handleChange);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [open, refreshTabs]);

  if (!open) return null;

  const handleStashAll = async () => {
    if (tabs.length === 0 || stashing) return;
    setStashing(true);
    try {
      await onStashAllTabs(tabs);
      await closeBrowserTabs(tabs.map((t) => t.id));
      await refreshTabs();
    } finally {
      setStashing(false);
    }
  };

  const handleDragStartTab = (e: React.DragEvent, tab: OpenBrowserTab) => {
    e.dataTransfer.setData(
      'application/x-tabvault-opentab',
      JSON.stringify({ id: tab.id, title: tab.title, url: tab.url })
    );
    e.dataTransfer.setData('text/plain', tab.url);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  return (
    <aside
      aria-label="Open Browser Tabs"
      className="glass-panel flex w-80 shrink-0 flex-col border-y-0 border-r-0 lg:sticky lg:top-[49px] lg:h-[calc(100vh-49px)]"
    >
      {/* Sidebar Header */}
      <div className="flex items-center justify-between border-b border-subtle px-4 py-3">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-primary">Open Tabs</h2>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-muted">
            {tabs.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={refreshTabs}
            title="Refresh open tabs"
            className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-primary transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Collapse sidebar"
            className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-primary transition-colors"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stash All Action */}
      <div className="border-b border-subtle p-3">
        <button
          type="button"
          disabled={tabs.length === 0 || stashing}
          onClick={handleStashAll}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-45 transition-colors shadow-sm"
        >
          <Archive className="h-3.5 w-3.5" />
          <span>{stashing ? 'Stashing...' : `Stash All Tabs (${tabs.length})`}</span>
        </button>
        <p className="mt-2 text-center text-[11px] text-muted">
          Drag any tab onto a Board, or stash &amp; close all into a new Board.
        </p>
      </div>

      {/* Tab List */}
      <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-2.5">
        {tabs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted">
            <Globe className="mb-2 h-6 w-6 opacity-40" />
            <span>No other open website tabs in this window.</span>
          </div>
        ) : (
          tabs.map((tab) => {
            const favicon = tab.favIconUrl || getFaviconUrl(tab.url, 32);
            return (
              <div
                key={tab.id}
                draggable
                onDragStart={(e) => handleDragStartTab(e, tab)}
                className="group flex items-center gap-2 rounded-xl border border-transparent px-2 py-2 hover:border-subtle hover:bg-white/5 transition-colors cursor-grab active:cursor-grabbing"
              >
                <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted opacity-50 group-hover:opacity-100" />
                <img
                  src={favicon}
                  alt="" decoding="async" loading="lazy"
                  className="privacy-sensitive h-4 w-4 shrink-0 rounded-sm object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                  }}
                />
                <button
                  type="button"
                  onClick={() => focusBrowserTab(tab.id)}
                  className="min-w-0 flex-1 text-left focus:outline-none"
                  title={`Switch to ${tab.title}`}
                >
                  <div className="privacy-sensitive truncate text-xs font-medium text-primary group-hover:text-indigo-400">
                    {tab.title}
                  </div>
                  <div className="privacy-sensitive truncate text-[11px] text-muted">
                    {getDomain(tab.url)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => closeBrowserTabs([tab.id])}
                  title="Close tab"
                  className="shrink-0 rounded-md p-1 text-muted opacity-0 hover:bg-rose-500/20 hover:text-rose-400 group-hover:opacity-100 transition-opacity"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
