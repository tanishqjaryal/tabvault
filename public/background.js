// TabVault Manifest V3 Background Service Worker (public/background.js)
// 1. Bulletproof New Tab omnibox focus fix (create index.html + remove default newtab)
// 2. Right-click Context Menus & Quick Save (Ctrl+Shift+Y) writing directly to TabVaultLocalDB (IndexedDB)
// 3. Injected glassmorphic webpage toast notification with chrome.notifications fallback

const NEWTAB_URL_PATTERN = /^(chrome|brave|edge):\/\/(newtab|new-tab-page)\/?$/i;
const handledTabs = new Set();

function interceptNewTab(tabId, windowId, candidateUrl) {
  if (typeof tabId !== 'number' || !candidateUrl) return;
  if (handledTabs.has(tabId)) return;
  if (!NEWTAB_URL_PATTERN.test(candidateUrl)) return;

  handledTabs.add(tabId);
  const createOptions = {
    url: chrome.runtime.getURL('index.html'),
    active: true
  };
  if (typeof windowId === 'number') {
    createOptions.windowId = windowId;
  }

  chrome.tabs
    .create(createOptions)
    .then(() => chrome.tabs.remove(tabId).catch(() => {}))
    .catch(() => {
      handledTabs.delete(tabId);
    });
}

chrome.tabs.onCreated.addListener((tab) => {
  interceptNewTab(tab.id, tab.windowId, tab.pendingUrl || tab.url);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    interceptNewTab(tabId, tab.windowId, changeInfo.url);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  handledTabs.delete(tabId);
});

// Register right-click Context Menus
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'tabvault-save-page',
      title: 'Save this page to TabVault Inbox',
      contexts: ['page']
    });
    chrome.contextMenus.create({
      id: 'tabvault-save-link',
      title: 'Save link to TabVault Inbox',
      contexts: ['link']
    });
  });
});

// Direct IndexedDB helper targeting Dexie's TabVaultLocalDB (zero bundler dependency)
function openTabVaultDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('TabVaultLocalDB');
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('pages')) {
        const s = db.createObjectStore('pages', { keyPath: 'id' });
        s.createIndex('order', 'order');
        s.createIndex('isVault', 'isVault');
        s.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('boards')) {
        const s = db.createObjectStore('boards', { keyPath: 'id' });
        s.createIndex('pageId', 'pageId');
        s.createIndex('order', 'order');
        s.createIndex('isInbox', 'isInbox');
        s.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('bookmarks')) {
        const s = db.createObjectStore('bookmarks', { keyPath: 'id' });
        s.createIndex('boardId', 'boardId');
        s.createIndex('pageId', 'pageId');
        s.createIndex('order', 'order');
        s.createIndex('url', 'url');
        s.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('trash')) {
        const s = db.createObjectStore('trash', { keyPath: 'id' });
        s.createIndex('entityType', 'entityType');
        s.createIndex('deletedAt', 'deletedAt');
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbReq(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

async function quickSaveToTabVaultDB(title, url) {
  const db = await openTabVaultDB();
  try {
    const tx = db.transaction(['pages', 'boards', 'bookmarks', 'settings'], 'readwrite');
    const pagesStore = tx.objectStore('pages');
    const boardsStore = tx.objectStore('boards');
    const bookmarksStore = tx.objectStore('bookmarks');
    const settingsStore = tx.objectStore('settings');

    const [pages, boards, settings] = await Promise.all([
      idbReq(pagesStore.getAll()),
      idbReq(boardsStore.getAll()),
      idbReq(settingsStore.get('singleton'))
    ]);

    pages.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    boards.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    let targetBoard =
      (settings?.quickSaveBoardId && boards.find((b) => b.id === settings.quickSaveBoardId)) ||
      boards.find((b) => b.isInbox || (b.name || '').toLowerCase().includes('inbox')) ||
      boards[0];

    let targetPage =
      (targetBoard && pages.find((p) => p.id === targetBoard.pageId)) || pages[0];

    if (!targetPage) {
      targetPage = {
        id: uid('page'),
        name: 'Work',
        icon: '💼',
        order: 0,
        isVault: false,
        createdAt: Date.now()
      };
      await idbReq(pagesStore.add(targetPage));
    }

    if (!targetBoard) {
      targetBoard = {
        id: uid('board'),
        pageId: targetPage.id,
        name: 'Unsorted / Inbox',
        color: '#10b981',
        collapsed: false,
        order: 0,
        isInbox: true,
        createdAt: Date.now()
      };
      await idbReq(boardsStore.add(targetBoard));
    }

    const boardBookmarks = await idbReq(
      bookmarksStore.index('boardId').getAll(targetBoard.id)
    );
    const duplicate = boardBookmarks.some((bm) => bm.url === url);

    if (duplicate) {
      return {
        saved: false,
        duplicate: true,
        pageName: targetPage.name,
        boardName: targetBoard.name
      };
    }

    const minOrder = boardBookmarks.reduce((min, bm) => Math.min(min, bm.order ?? 0), 0);
    await idbReq(
      bookmarksStore.add({
        id: uid('bm'),
        boardId: targetBoard.id,
        pageId: targetPage.id,
        title: (title || url).trim(),
        url: url.trim(),
        note: '',
        order: minOrder - 1,
        createdAt: Date.now()
      })
    );

    if (settings) {
      await idbReq(
        settingsStore.put({
          ...settings,
          quickSavePageId: targetPage.id,
          quickSaveBoardId: targetBoard.id
        })
      );
    }

    return {
      saved: true,
      duplicate: false,
      pageName: targetPage.name,
      boardName: targetBoard.name
    };
  } finally {
    db.close();
  }
}

async function showWebpageToast(tabId, title, subtitle, isDuplicate = false) {
  let injected = false;

  if (typeof tabId === 'number') {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        func: (toastTitle, toastSubtitle, duplicate) => {
          const existing = document.getElementById('tabvault-quick-save-toast');
          if (existing) existing.remove();

          const toast = document.createElement('div');
          toast.id = 'tabvault-quick-save-toast';
          Object.assign(toast.style, {
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: '2147483647',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '12px 16px',
            borderRadius: '14px',
            background: 'rgba(15, 23, 42, 0.94)',
            backdropFilter: 'blur(12px)',
            color: '#f8fafc',
            border: duplicate
              ? '1px solid rgba(245, 158, 11, 0.55)'
              : '1px solid rgba(99, 102, 241, 0.55)',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.35)',
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            fontSize: '13px',
            lineHeight: '1.35',
            maxWidth: '340px',
            opacity: '0',
            transform: 'translateY(10px)',
            transition: 'opacity 180ms ease, transform 180ms ease'
          });

          const dot = document.createElement('span');
          Object.assign(dot.style, {
            width: '10px',
            height: '10px',
            borderRadius: '9999px',
            flexShrink: '0',
            background: duplicate ? '#f59e0b' : '#10b981'
          });

          const textWrap = document.createElement('div');
          const strong = document.createElement('div');
          strong.textContent = toastTitle;
          Object.assign(strong.style, { fontWeight: '600', color: '#ffffff' });

          const sub = document.createElement('div');
          sub.textContent = toastSubtitle;
          Object.assign(sub.style, { fontSize: '12px', color: '#cbd5e1', marginTop: '2px' });

          textWrap.appendChild(strong);
          textWrap.appendChild(sub);
          toast.appendChild(dot);
          toast.appendChild(textWrap);
          document.documentElement.appendChild(toast);

          requestAnimationFrame(() => {
            toast.style.opacity = '1';
            toast.style.transform = 'translateY(0)';
          });

          setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            setTimeout(() => toast.remove(), 220);
          }, 2800);
        },
        args: [title, subtitle, isDuplicate]
      });
      injected = true;
    } catch {
      injected = false;
    }
  }

  if (!injected) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title,
      message: subtitle
    });
  }
}

async function handleQuickSave(title, url, tabId) {
  if (!url || !/^https?:\/\//i.test(url)) {
    await showWebpageToast(
      tabId,
      'Cannot save browser page',
      'Open a website to save it to TabVault.',
      true
    );
    return;
  }

  try {
    const result = await quickSaveToTabVaultDB(title, url);
    if (result.duplicate) {
      await showWebpageToast(
        tabId,
        'Already in TabVault',
        `Saved in ${result.pageName} › ${result.boardName}`,
        true
      );
    } else {
      await showWebpageToast(
        tabId,
        'Saved to TabVault',
        `Added to ${result.pageName} › ${result.boardName}`,
        false
      );
    }
  } catch (err) {
    const message = err && err.message ? err.message : 'Unable to save link.';
    await showWebpageToast(tabId, 'Quick Save failed', message, true);
  }
}

// Keyboard shortcut: Quick Save (Ctrl+Shift+Y / Command+Shift+Y)
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'quick-save') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.url) {
    await handleQuickSave(tab.title || tab.url, tab.url, tab.id);
  }
});

// Right-click Context Menu handler
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'tabvault-save-page') {
    const targetUrl = info.pageUrl || (tab && tab.url) || '';
    const targetTitle = (tab && tab.title) || targetUrl;
    await handleQuickSave(targetTitle, targetUrl, tab && tab.id);
  } else if (info.menuItemId === 'tabvault-save-link' && info.linkUrl) {
    const targetTitle = info.selectionText || info.linkUrl;
    await handleQuickSave(targetTitle, info.linkUrl, tab && tab.id);
  }
});
