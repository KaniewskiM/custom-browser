const { WebContentsView } = require('electron');
const path = require('path');
const store = require('./store');
const { TIKTOK_INJECTION_SCRIPT, YOUTUBE_ADBLOCK_SCRIPT } = require('./mediaTweaks');

class TabManager {
  constructor(mainWindow) {
    this.mainWindow = mainWindow;
    this.tabs = new Map(); // id -> tab object
    this.activeTabId = null;
    this.topBarHeight = 84; // domyślna wysokość panelu górnego (karty + pasek nawigacji)
    this.tabCounter = 1;
    this.messengerView = null;
    this.isMessengerVisible = false;
  }

  setTopBarHeight(height) {
    if (typeof height === 'number' && height > 0) {
      this.topBarHeight = height;
      this.updateActiveTabBounds();
    }
  }

  getContentBounds() {
    const bounds = this.mainWindow.getContentBounds();
    return {
      x: 0,
      y: this.topBarHeight,
      width: bounds.width,
      height: Math.max(0, bounds.height - this.topBarHeight)
    };
  }

  resolveUrl(inputUrl) {
    if (!inputUrl || inputUrl.trim() === '' || inputUrl === 'about:blank' || inputUrl === 'browser://newtab') {
      return {
        displayUrl: 'browser://newtab',
        loadUrl: `file://${path.join(__dirname, '../renderer/newtab.html')}`
      };
    }

    if (inputUrl === 'browser://settings') {
      return {
        displayUrl: 'browser://settings',
        loadUrl: `file://${path.join(__dirname, '../renderer/settings.html')}`
      };
    }

    if (inputUrl === 'browser://history') {
      return {
        displayUrl: 'browser://history',
        loadUrl: `file://${path.join(__dirname, '../renderer/history.html')}`
      };
    }

    if (inputUrl === 'browser://passwords') {
      return {
        displayUrl: 'browser://passwords',
        loadUrl: `file://${path.join(__dirname, '../renderer/passwords.html')}`
      };
    }

    let url = inputUrl.trim();

    // Jeśli to fraza wyszukiwania lub adres bez protokołu
    const isUrlPattern = /^https?:\/\//i.test(url) || 
      (!url.includes(' ') && /^[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(:\d+)?(\/.*)?$/i.test(url)) ||
      url.startsWith('localhost') ||
      url.startsWith('file://');

    if (isUrlPattern) {
      if (!/^https?:\/\//i.test(url) && !url.startsWith('file://')) {
        url = 'https://' + url;
      }
      return { displayUrl: url, loadUrl: url };
    }

    // Wyszukiwanie w domyślnej wyszukiwarce
    const engine = store.get('defaultSearchEngine') || 'google';
    let searchUrl = `https://www.google.com/search?q=${encodeURIComponent(url)}`;
    if (engine === 'duckduckgo') {
      searchUrl = `https://duckduckgo.com/?q=${encodeURIComponent(url)}`;
    } else if (engine === 'brave') {
      searchUrl = `https://search.brave.com/search?q=${encodeURIComponent(url)}`;
    } else if (engine === 'bing') {
      searchUrl = `https://www.bing.com/search?q=${encodeURIComponent(url)}`;
    }

    return { displayUrl: searchUrl, loadUrl: searchUrl };
  }

  createTab(initialUrl = 'browser://newtab') {
    const id = `tab-${this.tabCounter++}`;
    const { displayUrl, loadUrl } = this.resolveUrl(initialUrl);

    const view = new WebContentsView({
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    });

    // Dynamiczny User Agent (bez Electrona), dopasowany do aktualnej wersji Chromium.
    // Twarde kodowanie starej wersji (np. 120) powoduje pętle zabezpieczeń (Cloudflare) i bloki na logowanie.
    view.webContents.userAgent = view.webContents.session.getUserAgent().replace(/Electron\/[\d\.]+ /g, '').replace(/custom-browser\/[\d\.]+ /g, '');

    const tab = {
      id,
      url: displayUrl,
      title: 'Nowa karta',
      favicon: null,
      isLoading: false,
      canGoBack: false,
      canGoForward: false,
      view
    };

    this.tabs.set(id, tab);
    this.mainWindow.contentView.addChildView(view);
    view.setVisible(false);

    const wc = view.webContents;
    // Zapobiegaj wstrzymywaniu timerów i mediów w kartach działających w tle
    wc.setBackgroundThrottling(false);

    const applyPageTweaks = () => {
      try {
        if (tab.url && tab.url.includes('tiktok.com') && store.get('tiktokNoPause')) {
          wc.executeJavaScript(TIKTOK_INJECTION_SCRIPT).catch(() => {});
        }
        if (tab.url && tab.url.includes('youtube.com') && store.get('adBlockEnabled')) {
          wc.executeJavaScript(YOUTUBE_ADBLOCK_SCRIPT).catch(() => {});
        }
      } catch (e) {}
    };

    // Przechwytywanie nowych okien (np. target="_blank", okna OAuth)
    wc.setWindowOpenHandler((details) => {
      if (store.get('adBlockEnabled')) {
        // Blokujemy podejrzane pop-upy (puste adresy)
        if (details.url.startsWith('about:blank') || details.url.startsWith('data:') || details.url.startsWith('javascript:')) {
          return { action: 'deny' };
        }
      }

      // Ważne: systemy logowania (Google, Facebook itp.) używają popupów z konkretnymi wymiarami.
      // Jeśli zablokujemy je lub otworzymy w nowej karcie bez relacji "window.opener", logowanie się nie uda.
      const hasDimensions = details.features && (details.features.includes('width=') || details.features.includes('height='));
      
      if (hasDimensions) {
        // Pozwalamy na otwarcie popupu logowania/autoryzacji (Electron utworzy nowe małe okno).
        return { action: 'allow' };
      }

      // Standardowe linki target="_blank" otwieramy jako nowe karty w naszej przeglądarce.
      this.createTab(details.url);
      return { action: 'deny' };
    });

    const updateHistoryState = () => {
      tab.canGoBack = wc.navigationHistory ? wc.navigationHistory.canGoBack() : wc.canGoBack();
      tab.canGoForward = wc.navigationHistory ? wc.navigationHistory.canGoForward() : wc.canGoForward();
    };

    // Zdarzenia ładowania strony
    wc.on('did-start-loading', () => {
      tab.isLoading = true;
      this.notifyTabUpdated(tab);
    });

    wc.on('did-stop-loading', () => {
      tab.isLoading = false;
      updateHistoryState();
      applyPageTweaks();
      this.notifyTabUpdated(tab);
    });

    wc.on('did-finish-load', () => {
      tab.isLoading = false;
      updateHistoryState();
      applyPageTweaks();
      this.notifyTabUpdated(tab);
    });

    wc.on('dom-ready', () => {
      if (tab.url.startsWith('browser://') || tab.url.includes('.html')) {
        tab.isLoading = false;
        this.notifyTabUpdated(tab);
      }
      applyPageTweaks();
    });

    wc.on('did-fail-load', () => {
      tab.isLoading = false;
      this.notifyTabUpdated(tab);
    });

    wc.on('did-navigate', (event, url) => {
      const isInternalNewTab = url.includes('newtab.html');
      const isInternalSettings = url.includes('settings.html');
      
      tab.url = isInternalNewTab ? 'browser://newtab' : (isInternalSettings ? 'browser://settings' : url);
      updateHistoryState();

      if (!isInternalNewTab && !isInternalSettings) {
        store.addHistory({ title: tab.title, url: tab.url });
      }

      this.notifyTabUpdated(tab);
    });

    wc.on('did-navigate-in-page', (event, url) => {
      tab.url = url;
      updateHistoryState();
      this.notifyTabUpdated(tab);
    });

    wc.on('page-title-updated', (event, title) => {
      tab.title = title || 'Bez tytułu';
      this.notifyTabUpdated(tab);
    });

    wc.on('page-favicon-updated', (event, favicons) => {
      if (favicons && favicons.length > 0) {
        tab.favicon = favicons[0];
        this.notifyTabUpdated(tab);
      }
    });

    // Ładowanie adresu
    wc.loadURL(loadUrl).catch(err => {
      console.warn(`[Tab ${id}] Błąd ładowania adresu:`, err.message);
    });

    // Powiadom UI o stworzeniu karty
    this.mainWindow.webContents.send('tab:created', this.getTabSummary(tab));

    // Aktywuj nowo utworzoną kartę
    this.activateTab(id);

    return tab;
  }

  activateTab(tabId) {
    const nextTab = this.tabs.get(tabId);
    if (!nextTab) return;

    // Ukryj poprzednią aktywną kartę
    if (this.activeTabId && this.tabs.has(this.activeTabId)) {
      const prevTab = this.tabs.get(this.activeTabId);
      prevTab.view.setVisible(false);
    }

    this.activeTabId = tabId;
    nextTab.view.setVisible(true);
    this.updateActiveTabBounds();

    // Zogniskuj widok zawartości strony
    nextTab.view.webContents.focus();

    // WORKAROUND: na niektórych systemach (Windows) przełączenie karty lub nowa karta (addChildView)
    // sprawia, że panel boczny Messengera może przestać się wyświetlać (błąd renderowania/z-order).
    // Przenosimy go na samą górę drzewa po aktywacji jakiejkolwiek karty.
    if (this.isMessengerVisible && this.messengerView) {
      try {
        this.mainWindow.contentView.removeChildView(this.messengerView);
        this.mainWindow.contentView.addChildView(this.messengerView);
      } catch (e) {}
    }

    this.mainWindow.webContents.send('tab:activated', tabId);
    this.notifyTabUpdated(nextTab);
  }

  closeTab(tabId) {
    const tab = this.tabs.get(tabId);
    if (!tab) return;

    this.mainWindow.contentView.removeChildView(tab.view);
    // niszczenie webContents
    try {
      tab.view.webContents.close();
    } catch (e) {
      // ignoruj
    }
    this.tabs.delete(tabId);

    this.mainWindow.webContents.send('tab:closed', tabId);

    // Jeśli zamknięto aktywną kartę, aktywuj kolejną
    if (this.activeTabId === tabId) {
      if (this.tabs.size > 0) {
        const remainingIds = Array.from(this.tabs.keys());
        const lastId = remainingIds[remainingIds.length - 1];
        this.activateTab(lastId);
      } else {
        // Jeśli nie ma już kart, otwórz nową kartę
        this.createTab('browser://newtab');
      }
    }
  }

  navigateTab(tabId, inputUrl) {
    const tab = this.tabs.get(tabId);
    if (!tab) return;

    const { displayUrl, loadUrl } = this.resolveUrl(inputUrl);
    tab.url = displayUrl;
    tab.view.webContents.loadURL(loadUrl).catch(err => {
      console.warn(`[Tab ${tabId}] Błąd nawigacji:`, err.message);
    });
  }

  goBack(tabId) {
    const tab = this.tabs.get(tabId);
    if (!tab) return;
    const wc = tab.view.webContents;
    if (wc.navigationHistory ? wc.navigationHistory.canGoBack() : wc.canGoBack()) {
      if (wc.navigationHistory) wc.navigationHistory.goBack();
      else wc.goBack();
    }
  }

  goForward(tabId) {
    const tab = this.tabs.get(tabId);
    if (!tab) return;
    const wc = tab.view.webContents;
    if (wc.navigationHistory ? wc.navigationHistory.canGoForward() : wc.canGoForward()) {
      if (wc.navigationHistory) wc.navigationHistory.goForward();
      else wc.goForward();
    }
  }

  reload(tabId) {
    const tab = this.tabs.get(tabId);
    if (tab) {
      tab.view.webContents.reload();
    }
  }

  stop(tabId) {
    const tab = this.tabs.get(tabId);
    if (tab) {
      tab.view.webContents.stop();
    }
  }

  toggleDevTools(tabId) {
    const tab = this.tabs.get(tabId);
    if (tab) {
      if (tab.view.webContents.isDevToolsOpened()) {
        tab.view.webContents.closeDevTools();
      } else {
        tab.view.webContents.openDevTools({ mode: 'detach' });
      }
    }
  }

  updateActiveTabBounds() {
    if (!this.activeTabId) return;
    const tab = this.tabs.get(this.activeTabId);
    
    const bounds = this.getContentBounds();
    const messengerWidth = 400;

    if (this.isMessengerVisible && this.messengerView) {
      this.messengerView.setBounds({
        x: bounds.width - messengerWidth,
        y: bounds.y,
        width: messengerWidth,
        height: bounds.height
      });
      if (tab && tab.view) {
        tab.view.setBounds({
          x: 0,
          y: bounds.y,
          width: bounds.width - messengerWidth,
          height: bounds.height
        });
      }
    } else {
      if (tab && tab.view) {
        tab.view.setBounds(bounds);
      }
    }
  }

  initMessenger() {
    this.messengerView = new WebContentsView({
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    });

    const wc = this.messengerView.webContents;
    wc.userAgent = wc.session.getUserAgent().replace(/Electron\/[\d\.]+ /g, '').replace(/custom-browser\/[\d\.]+ /g, '');
    wc.setBackgroundThrottling(false);

    wc.on('page-title-updated', (event, title) => {
      const match = title.match(/^\((\d+)\)/);
      const count = match ? parseInt(match[1]) : 0;
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send('messenger:badge', count);
      }
    });

    // Przechwytywanie linków z messengera by otwierały się w nowej karcie
    wc.setWindowOpenHandler((details) => {
      this.createTab(details.url);
      return { action: 'deny' };
    });

    wc.loadURL('https://www.messenger.com/');
    this.mainWindow.contentView.addChildView(this.messengerView);
    this.messengerView.setVisible(false);
  }

  toggleMessenger() {
    if (!this.messengerView) {
      this.initMessenger();
    }
    this.isMessengerVisible = !this.isMessengerVisible;
    this.messengerView.setVisible(this.isMessengerVisible);
    this.updateActiveTabBounds();

    if (this.isMessengerVisible) {
      try {
        this.mainWindow.contentView.removeChildView(this.messengerView);
        this.mainWindow.contentView.addChildView(this.messengerView);
      } catch (e) {}
      this.messengerView.webContents.focus();
    } else if (this.activeTabId && this.tabs.has(this.activeTabId)) {
      this.tabs.get(this.activeTabId).view.webContents.focus();
    }
    return this.isMessengerVisible;
  }

  notifyTabUpdated(tab) {
    this.mainWindow.webContents.send('tab:updated', this.getTabSummary(tab));
  }

  getTabSummary(tab) {
    return {
      id: tab.id,
      url: tab.url,
      title: tab.title,
      favicon: tab.favicon,
      isLoading: tab.isLoading,
      canGoBack: tab.canGoBack,
      canGoForward: tab.canGoForward,
      isTikTok: !!(tab.url && tab.url.includes('tiktok.com'))
    };
  }

  setTikTokNoPause(enabled) {
    this.tabs.forEach(tab => {
      if (tab.url && tab.url.includes('tiktok.com')) {
        if (enabled) {
          tab.view.webContents.executeJavaScript(TIKTOK_INJECTION_SCRIPT).catch(() => {});
        } else {
          tab.view.webContents.executeJavaScript('window.__tiktokNoPauseActive = false;').catch(() => {});
        }
      }
    });
  }

  getActiveTab() {
    return this.tabs.get(this.activeTabId);
  }
}

module.exports = TabManager;
