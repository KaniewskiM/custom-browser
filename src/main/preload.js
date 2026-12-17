const { contextBridge, ipcRenderer, webFrame } = require('electron');

// 1. Zabezpieczenie: udostępniamy API tylko wewnętrznym plikom HTML przeglądarki
if (window.location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('browserAPI', {
    // Nawigacja i karty
    createTab: (url) => ipcRenderer.invoke('tabs:create', url),
    closeTab: (tabId) => ipcRenderer.invoke('tabs:close', tabId),
    activateTab: (tabId) => ipcRenderer.invoke('tabs:activate', tabId),
    navigate: (tabId, url) => ipcRenderer.invoke('tabs:navigate', { tabId, url }),
    goBack: (tabId) => ipcRenderer.invoke('tabs:go-back', tabId),
    goForward: (tabId) => ipcRenderer.invoke('tabs:go-forward', tabId),
    reload: (tabId) => ipcRenderer.invoke('tabs:reload', tabId),
    stop: (tabId) => ipcRenderer.invoke('tabs:stop', tabId),
    toggleDevTools: (tabId) => ipcRenderer.invoke('tabs:devtools', tabId),

    // Nasłuchiwanie zdarzeń kart
    onTabCreated: (callback) => ipcRenderer.on('tab:created', (e, tab) => callback(tab)),
    onTabUpdated: (callback) => ipcRenderer.on('tab:updated', (e, tab) => callback(tab)),
    onTabClosed: (callback) => ipcRenderer.on('tab:closed', (e, tabId) => callback(tabId)),
    onTabActivated: (callback) => ipcRenderer.on('tab:activated', (e, tabId) => callback(tabId)),

    // Kontrolki okna (minimalizuj, maksymalizuj, zamknij)
    windowMinimize: () => ipcRenderer.invoke('window:minimize'),
    windowMaximize: () => ipcRenderer.invoke('window:maximize'),
    windowClose: () => ipcRenderer.invoke('window:close'),
    onWindowMaximizeChange: (callback) => ipcRenderer.on('window:maximized', (e, isMax) => callback(isMax)),

    // Ustawienia
    getSettings: () => ipcRenderer.invoke('settings:get'),
    saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
    onSettingsChanged: (callback) => ipcRenderer.on('settings:changed', (e, settings) => callback(settings)),

    // Zakładki
    getBookmarks: () => ipcRenderer.invoke('bookmarks:get'),
    addBookmark: (bookmark) => ipcRenderer.invoke('bookmarks:add', bookmark),
    removeBookmark: (id) => ipcRenderer.invoke('bookmarks:remove', id),
    removeBookmarkAnywhere: (id) => ipcRenderer.invoke('bookmarks:remove-anywhere', id),
    setBookmarks: (list) => ipcRenderer.invoke('bookmarks:set', list),
    addFolder: (title) => ipcRenderer.invoke('bookmarks:add-folder', title),
    moveBookmark: (bookmarkId, targetFolderId) => ipcRenderer.invoke('bookmarks:move', { bookmarkId, targetFolderId }),
    renameBookmark: (id, newTitle) => ipcRenderer.invoke('bookmarks:rename', { id, newTitle }),
    openBookmarkFolderMenu: (folder) => ipcRenderer.invoke('bookmarks:open-folder-menu', folder),

    // Historia
    getHistory: () => ipcRenderer.invoke('history:get'),
    clearHistory: () => ipcRenderer.invoke('history:clear'),

    // Hasła
    getPasswords: () => ipcRenderer.invoke('passwords:get'),
    importPasswordsDialog: () => ipcRenderer.invoke('passwords:import-dialog'),
    removePassword: (id) => ipcRenderer.invoke('passwords:remove', id),

    // Import z Chrome na żądanie
    syncFromChrome: () => ipcRenderer.invoke('chrome:sync-all'),
    restoreChromeTabs: () => ipcRenderer.invoke('chrome:restore-tabs'),

    // AdBlocker
    getAdBlockStats: () => ipcRenderer.invoke('adblock:stats'),
    toggleAdBlock: (enabled) => ipcRenderer.invoke('adblock:toggle', enabled),
    resetAdBlockStats: () => ipcRenderer.invoke('adblock:reset'),
    onAdBlockStatsUpdated: (callback) => ipcRenderer.on('adblock:stats-updated', (e, stats) => callback(stats)),

    // TikTok: Nie zatrzymuj wideo w tle
    getTikTokNoPause: () => ipcRenderer.invoke('tiktok:get-status'),
    toggleTikTokNoPause: (enabled) => ipcRenderer.invoke('tiktok:toggle', enabled),
    onTikTokChanged: (callback) => ipcRenderer.on('tiktok:changed', (e, enabled) => callback(enabled)),

    // Messenger
    toggleMessenger: () => ipcRenderer.invoke('messenger:toggle'),
    onMessengerBadge: (callback) => ipcRenderer.on('messenger:badge', (e, count) => callback(count)),

    // Informowanie procesu głównego o wysokości paska UI
    setTopBarHeight: (height) => ipcRenderer.invoke('ui:set-height', height)
  });
} else if (window.location.protocol.startsWith('http')) {
  // 2. Skrypty wstrzykiwane na żywo na stronach internetowych w momencie document_start
  const hostname = window.location.hostname.toLowerCase();

  // Ochrona TikTok przed pauzowaniem filmu
  if (hostname.includes('tiktok.com')) {
    let isTikTokNoPauseEnabled = true;
    try {
      isTikTokNoPauseEnabled = ipcRenderer.sendSync('tiktok:check-sync');
    } catch (e) {}

    if (isTikTokNoPauseEnabled) {
      const tiktokCode = `
        (function() {
          if (window.__tiktokNoPauseInitialized) return;
          window.__tiktokNoPauseInitialized = true;
          window.__tiktokNoPauseActive = true;

          try {
            Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
            Object.defineProperty(Document.prototype, 'hidden', { get: () => false, configurable: true });
            Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
            Object.defineProperty(Document.prototype, 'visibilityState', { get: () => 'visible', configurable: true });
            Object.defineProperty(document, 'webkitVisibilityState', { get: () => 'visible', configurable: true });
            Object.defineProperty(Document.prototype, 'webkitVisibilityState', { get: () => 'visible', configurable: true });
            document.hasFocus = () => true;
            Document.prototype.hasFocus = () => true;
          } catch(e) {}

          const stopEvents = (e) => {
            if (window.__tiktokNoPauseActive) {
              e.stopImmediatePropagation();
            }
          };

          window.addEventListener('visibilitychange', stopEvents, true);
          document.addEventListener('visibilitychange', stopEvents, true);
          window.addEventListener('blur', stopEvents, true);
          document.addEventListener('blur', stopEvents, true);
          window.addEventListener('focusout', stopEvents, true);
          window.addEventListener('pagehide', stopEvents, true);

          let lastUserInteraction = Date.now();
          ['pointerdown', 'mousedown', 'keydown', 'touchstart'].forEach(type => {
            window.addEventListener(type, () => { lastUserInteraction = Date.now(); }, { capture: true, passive: true });
          });

          const origPause = HTMLMediaElement.prototype.pause;
          HTMLMediaElement.prototype.pause = function(...args) {
            if (!window.__tiktokNoPauseActive) return origPause.apply(this, args);
            if ((Date.now() - lastUserInteraction) < 500) {
              return origPause.apply(this, args);
            }
            return Promise.resolve();
          };

          setInterval(() => {
            if (!window.__tiktokNoPauseActive) return;
            document.querySelectorAll('video').forEach(v => {
              if (v.paused && !v.ended && (Date.now() - lastUserInteraction) > 1200) {
                v.play().catch(() => {});
              }
            });
          }, 750);
        })();
      `;
      try {
        webFrame.executeJavaScript(tiktokCode);
      } catch (err) {}
    }
  }

  // Usprawnione pomijanie reklam na YouTube
  if (hostname.includes('youtube.com')) {
    const ytAdCode = `
      (function() {
        if (window.__ytAdBlockInitialized) return;
        window.__ytAdBlockInitialized = true;
        setInterval(() => {
          const skipBtn = document.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button');
          if (skipBtn) skipBtn.click();
          const closeBtn = document.querySelector('.ytp-ad-overlay-close-button');
          if (closeBtn) closeBtn.click();
          const player = document.querySelector('.html5-video-player');
          if (player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))) {
            const video = document.querySelector('video');
            if (video && !isNaN(video.duration) && video.duration > 0) {
              video.currentTime = video.duration;
            }
          }
        }, 350);
      })();
    `;
    try {
      webFrame.executeJavaScript(ytAdCode);
    } catch (err) {}
  }
}
