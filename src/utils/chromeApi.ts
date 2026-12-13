import type { OpenBrowserTab } from '../types/models';

export function isChromeExtensionEnv(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id);
}

export function getFaviconUrl(pageUrl: string, size = 32): string {
  if (isChromeExtensionEnv()) {
    try {
      const url = new URL(chrome.runtime.getURL('/_favicon/'));
      url.searchParams.set('pageUrl', pageUrl);
      url.searchParams.set('size', String(size));
      return url.toString();
    } catch {
      return '';
    }
  }
  try {
    const hostname = new URL(pageUrl).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=${size}`;
  } catch {
    return '';
  }
}

export function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function isSaveableUrl(url?: string): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url);
}

export async function openInIncognito(url: string): Promise<boolean> {
  if (isChromeExtensionEnv() && chrome.windows?.create) {
    try {
      await chrome.windows.create({ url, incognito: true });
      return true;
    } catch {
      return false;
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
  return false;
}

export async function openMultipleTabs(urls: string[], incognito = false): Promise<void> {
  if (urls.length === 0) return;
  if (isChromeExtensionEnv()) {
    if (incognito && chrome.windows?.create) {
      await chrome.windows.create({ url: urls, incognito: true });
      return;
    }
    if (chrome.tabs?.create) {
      for (const url of urls) {
        await chrome.tabs.create({ url, active: false });
      }
      return;
    }
  }
  urls.forEach((url) => window.open(url, '_blank', 'noopener,noreferrer'));
}

// Maps TabVault Board hex colors to Chrome's official Tab Group color palette
export function mapHexToTabGroupColor(hex: string): chrome.tabGroups.ColorEnum {
  const map: Record<string, chrome.tabGroups.ColorEnum> = {
    '#6366f1': 'blue',
    '#0ea5e9': 'cyan',
    '#10b981': 'green',
    '#f59e0b': 'yellow',
    '#ec4899': 'pink',
    '#8b5cf6': 'purple',
    '#ef4444': 'red',
    '#14b8a6': 'cyan',
    '#64748b': 'grey'
  };
  return map[hex.toLowerCase()] || 'blue';
}

// Launch all bookmarks in a Board inside a named, colored Chrome Tab Group
export async function launchBoardAsTabGroup(
  boardName: string,
  boardColorHex: string,
  urls: string[]
): Promise<{ grouped: boolean; count: number }> {
  const validUrls = urls.filter((u) => isSaveableUrl(u));
  if (validUrls.length === 0) return { grouped: false, count: 0 };

  if (isChromeExtensionEnv() && chrome.tabs?.create && chrome.tabs?.group) {
    const createdTabIds: number[] = [];
    for (let i = 0; i < validUrls.length; i++) {
      const tab = await chrome.tabs.create({ url: validUrls[i], active: i === 0 });
      if (typeof tab.id === 'number') {
        createdTabIds.push(tab.id);
      }
    }

    if (createdTabIds.length > 0) {
      const groupId = await chrome.tabs.group({ tabIds: createdTabIds });
      if (chrome.tabGroups?.update) {
        await chrome.tabGroups.update(groupId, {
          title: boardName,
          color: mapHexToTabGroupColor(boardColorHex),
          collapsed: false
        });
      }
      return { grouped: true, count: createdTabIds.length };
    }
  }

  validUrls.forEach((url) => window.open(url, '_blank', 'noopener,noreferrer'));
  return { grouped: false, count: validUrls.length };
}

// Query open tabs in the current browser window (excluding internal chrome:// pages)
export async function queryCurrentWindowTabs(): Promise<OpenBrowserTab[]> {
  if (isChromeExtensionEnv() && chrome.tabs?.query) {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    return tabs
      .filter((t): t is chrome.tabs.Tab & { id: number; url: string } =>
        typeof t.id === 'number' && isSaveableUrl(t.url)
      )
      .map((t) => ({
        id: t.id,
        title: t.title || t.url,
        url: t.url,
        favIconUrl: t.favIconUrl,
        active: t.active,
        pinned: t.pinned
      }));
  }
  return [];
}

export async function closeBrowserTabs(tabIds: number[]): Promise<void> {
  if (isChromeExtensionEnv() && chrome.tabs?.remove && tabIds.length > 0) {
    await chrome.tabs.remove(tabIds);
  }
}

export async function focusBrowserTab(tabId: number): Promise<void> {
  if (isChromeExtensionEnv() && chrome.tabs?.update) {
    await chrome.tabs.update(tabId, { active: true });
  }
}

export async function getActiveTab(): Promise<{ title: string; url: string } | null> {
  if (isChromeExtensionEnv() && chrome.tabs?.query) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.url) {
      return { title: tab.title || tab.url, url: tab.url };
    }
  }
  return null;
}

export async function getChromeBookmarkTree(): Promise<chrome.bookmarks.BookmarkTreeNode[]> {
  if (isChromeExtensionEnv() && chrome.bookmarks?.getTree) {
    return await chrome.bookmarks.getTree();
  }
  throw new Error('Chrome Bookmarks API is only available when loaded as a Chrome extension.');
}
