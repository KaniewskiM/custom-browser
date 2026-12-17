const { app, BrowserWindow, ipcMain, globalShortcut, Menu } = require('electron');
const path = require('path');
const store = require('./store');
const adBlocker = require('./adBlocker');
const TabManager = require('./tabManager');

let mainWindow = null;
let tabManager = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1300,
    height: 850,
    minWidth: 800,
    minHeight: 550,
    frame: false, // Własny, nowoczesny pasek tytułu i karty
    backgroundColor: '#0f172a',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  // Ukryj domyślne menu aplikacji
  Menu.setApplicationMenu(null);

  // Inicjalizacja AdBlockera
  adBlocker.initialize();
  adBlocker.setEnabled(store.get('adBlockEnabled'));
  adBlocker.setStatsListener(stats => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('adblock:stats-updated', stats);
    }
  });

  // Inicjalizacja menedżera kart
  tabManager = new TabManager(mainWindow);

  // Ładuj UI przeglądarki (górny pasek, karty, kontrolki)
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    // Otwórz pierwszą kartę (domowa / newtab)
    const homepage = store.get('homepage') || 'browser://newtab';
    tabManager.createTab(homepage);
  });

  // Obsługa zmiany rozmiaru okna
  mainWindow.on('resize', () => {
    tabManager.updateActiveTabBounds();
    mainWindow.webContents.send('window:maximized', mainWindow.isMaximized());
  });

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send('window:maximized', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send('window:maximized', false);
  });
}

// IPC Handlers dla Kart
ipcMain.handle('tabs:create', (event, url) => {
  const tab = tabManager.createTab(url);
  return tabManager.getTabSummary(tab);
});

ipcMain.handle('tabs:close', (event, tabId) => {
  tabManager.closeTab(tabId);
});

ipcMain.handle('tabs:activate', (event, tabId) => {
  tabManager.activateTab(tabId);
});

ipcMain.handle('tabs:navigate', (event, { tabId, url }) => {
  tabManager.navigateTab(tabId, url);
});

ipcMain.handle('tabs:go-back', (event, tabId) => {
  tabManager.goBack(tabId);
});

ipcMain.handle('tabs:go-forward', (event, tabId) => {
  tabManager.goForward(tabId);
});

ipcMain.handle('tabs:reload', (event, tabId) => {
  tabManager.reload(tabId);
});

ipcMain.handle('tabs:stop', (event, tabId) => {
  tabManager.stop(tabId);
});

ipcMain.handle('tabs:devtools', (event, tabId) => {
  tabManager.toggleDevTools(tabId);
});

// IPC Handlers dla Kontrolek Okna
ipcMain.handle('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('window:maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
    return mainWindow.isMaximized();
  }
  return false;
});

ipcMain.handle('window:close', () => {
  if (mainWindow) mainWindow.close();
});

// IPC Handlers dla Ustawień
ipcMain.handle('settings:get', () => {
  return store.getAll();
});

ipcMain.handle('settings:save', (event, newSettings) => {
  store.setAll(newSettings);
  if (newSettings.adBlockEnabled !== undefined) {
    adBlocker.setEnabled(newSettings.adBlockEnabled);
  }
  if (newSettings.tiktokNoPause !== undefined && tabManager) {
    tabManager.setTikTokNoPause(newSettings.tiktokNoPause);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('settings:changed', store.getAll());
  }
  return store.getAll();
});

// IPC Handlers dla Zakładek
ipcMain.handle('bookmarks:get', () => {
  return store.get('bookmarks') || [];
});

ipcMain.handle('bookmarks:add', (event, bookmark) => {
  return store.addBookmark(bookmark);
});

ipcMain.handle('bookmarks:remove', (event, id) => {
  // Usuwa zakładkę z root-listy (kompatybilność wsteczna)
  return store.removeBookmark(id);
});

ipcMain.handle('bookmarks:remove-anywhere', (event, id) => {
  // Usuwa zakładkę lub folder gdziekolwiek w drzewie
  return store.removeAnywhere(id);
});

ipcMain.handle('bookmarks:set', (event, newBookmarks) => {
  return store.setBookmarks(newBookmarks);
});

ipcMain.handle('bookmarks:add-folder', (event, title) => {
  return store.addFolder(title);
});

ipcMain.handle('bookmarks:move', (event, { bookmarkId, targetFolderId }) => {
  return store.moveBookmark(bookmarkId, targetFolderId || null);
});

ipcMain.handle('bookmarks:rename', (event, { id, newTitle }) => {
  return store.renameBookmark(id, newTitle);
});

ipcMain.handle('bookmarks:open-folder-menu', (event, folder) => {
  if (!folder || !folder.children || !mainWindow) return;

  function buildMenuItems(children) {
    return children.map(child => {
      if (child.type === 'folder' || child.children) {
        return {
          label: child.title,
          submenu: buildMenuItems(child.children || [])
        };
      } else {
        return {
          label: child.title,
          click: () => {
            const activeTab = tabManager.getActiveTab();
            if (activeTab && child.url) {
              tabManager.navigateTab(activeTab.id, child.url);
            }
          }
        };
      }
    });
  }

  const menu = Menu.buildFromTemplate(buildMenuItems(folder.children));
  menu.popup({ window: mainWindow });
});

// IPC Handlers dla AdBlockera
ipcMain.handle('adblock:stats', () => {
  return adBlocker.getStats();
});

ipcMain.handle('adblock:toggle', (event, enabled) => {
  adBlocker.setEnabled(enabled);
  store.set('adBlockEnabled', enabled);
  return adBlocker.getStats();
});

ipcMain.handle('adblock:reset', () => {
  return adBlocker.resetCount();
});

// IPC Handlers dla TikToka (Brak pauzowania w tle)
ipcMain.handle('tiktok:get-status', () => {
  return store.get('tiktokNoPause');
});

ipcMain.handle('tiktok:toggle', (event, enabled) => {
  const current = store.get('tiktokNoPause');
  const newState = enabled !== undefined ? !!enabled : !current;
  store.set('tiktokNoPause', newState);
  if (tabManager) {
    tabManager.setTikTokNoPause(newState);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('tiktok:changed', newState);
  }
  return newState;
});

ipcMain.on('tiktok:check-sync', (event) => {
  event.returnValue = store.get('tiktokNoPause');
});

// IPC Handler dla Messengera
ipcMain.handle('messenger:toggle', () => {
  if (tabManager) return tabManager.toggleMessenger();
  return false;
});

// IPC Handlers dla Historii
ipcMain.handle('history:get', () => {
  return store.get('history') || [];
});

ipcMain.handle('history:clear', () => {
  store.clearHistory();
  return [];
});

// IPC Handlers dla Haseł
ipcMain.handle('passwords:get', () => {
  return store.get('passwords') || [];
});

ipcMain.handle('passwords:import-dialog', async () => {
  const { dialog } = require('electron');
  const fs = require('fs');
  const importer = require('./importer');

  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Wybierz plik haseł wyeksportowany z Google Chrome (CSV)',
    filters: [{ name: 'Pliki CSV', extensions: ['csv'] }],
    properties: ['openFile']
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const csvContent = fs.readFileSync(result.filePaths[0], 'utf8');
    const importRes = importer.importPasswordsFromCSV(csvContent);
    return importRes;
  }
  return { count: 0, total: (store.get('passwords') || []).length };
});

ipcMain.handle('passwords:remove', (event, id) => {
  const list = (store.get('passwords') || []).filter(p => p.id !== id);
  store.set('passwords', list);
  return list;
});

// IPC Handler synchronizacji z Chrome
ipcMain.handle('chrome:sync-all', () => {
  const importer = require('./importer');
  const bm = importer.importBookmarks();
  const hist = importer.importHistory(500);
  if (mainWindow) {
    mainWindow.webContents.send('settings:changed', store.getAll());
  }
  return { bookmarks: bm, history: hist };
});

ipcMain.handle('chrome:restore-tabs', () => {
  const { execSync } = require('child_process');
  const scriptPath = path.join(__dirname, '../../scripts/parse_session.py');
  try {
    const output = execSync(`python "${scriptPath}"`, { encoding: 'utf8' });
    const lines = output.split(/\r?\n/).filter(l => l.startsWith(' - ')).map(l => l.replace(' - ', '').trim());
    const opened = [];
    for (const url of lines.slice(0, 8)) {
      tabManager.createTab(url);
      opened.push(url);
    }
    return opened;
  } catch (e) {
    console.error('Błąd przywracania kart Chrome:', e);
    return [];
  }
});

// IPC Handler dla dopasowania wysokości paska UI
ipcMain.handle('ui:set-height', (event, height) => {
  tabManager.setTopBarHeight(height);
});

// Cykl życia aplikacji
app.whenReady().then(() => {
  const { session } = require('electron');
  // Usunięcie znaczników Electrona z User Agenta, aby naprawić problemy z ładowaniem stron i Cloudflare
  const cleanUA = session.defaultSession.getUserAgent().replace(/Electron\/[\d\.]+ /g, '').replace(/custom-browser\/[\d\.]+ /g, '');
  session.defaultSession.setUserAgent(cleanUA);
  app.userAgentFallback = cleanUA;

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
