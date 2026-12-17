const fs = require('fs');
const path = require('path');
const { app } = require('electron');

class Store {
  constructor() {
    this.userDataPath = app && app.getPath ? app.getPath('userData') : path.join(process.env.APPDATA || path.join(__dirname, '../../'), 'custom-browser');
    if (!fs.existsSync(this.userDataPath)) {
      try { fs.mkdirSync(this.userDataPath, { recursive: true }); } catch (e) {}
    }
    this.configPath = path.join(this.userDataPath, 'browser_config.json');
    this.defaults = {
      defaultSearchEngine: 'google', // 'google', 'duckduckgo', 'brave', 'bing'
      adBlockEnabled: true,
      tiktokNoPause: true,
      homepage: 'browser://newtab',
      theme: 'dark', // 'dark', 'light', 'midnight', 'cyber'
      accentColor: '#3b82f6',
      showBookmarksBar: true,
      bookmarks: [
        { id: 'bm-1', title: 'Google', url: 'https://www.google.com' },
        { id: 'bm-2', title: 'YouTube', url: 'https://www.youtube.com' },
        { id: 'bm-3', title: 'GitHub', url: 'https://www.github.com' },
        { id: 'bm-4', title: 'Reddit', url: 'https://www.reddit.com' },
        { id: 'bm-5', title: 'Wykop', url: 'https://wykop.pl' }
      ],
      history: []
    };
    this.data = this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.configPath)) {
        const raw = fs.readFileSync(this.configPath, 'utf-8');
        return Object.assign({}, this.defaults, JSON.parse(raw));
      }
    } catch (err) {
      console.warn('Błąd odczytu konfiguracji, używam domyślnych:', err);
    }
    return Object.assign({}, this.defaults);
  }

  save() {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Błąd zapisu konfiguracji:', err);
    }
  }

  get(key) {
    return this.data[key] !== undefined ? this.data[key] : this.defaults[key];
  }

  set(key, value) {
    this.data[key] = value;
    this.save();
  }

  getAll() {
    return Object.assign({}, this.data);
  }

  setAll(newConfig) {
    this.data = Object.assign({}, this.data, newConfig);
    this.save();
  }

  _findByUrl(list, url) {
    for (const item of list) {
      if (item.url === url) return item;
      if (item.children) {
        const found = this._findByUrl(item.children, url);
        if (found) return found;
      }
    }
    return null;
  }

  addBookmark(bookmark) {
    this.data.bookmarks = this.data.bookmarks || [];
    if (bookmark.url) {
      const existing = this._findByUrl(this.data.bookmarks, bookmark.url);
      if (existing) {
        // Zwracamy listę bez zmian jeśli zakładka już istnieje
        return this.data.bookmarks;
      }
    }
    if (!bookmark.id) bookmark.id = 'bm-' + Date.now();
    this.data.bookmarks.push(bookmark);
    this.save();
    return this.data.bookmarks;
  }

  removeBookmark(id) {
    this.data.bookmarks = (this.data.bookmarks || []).filter(b => b.id !== id);
    this.save();
    return this.data.bookmarks;
  }

  // Ustaw całą listę zakładek (np. po drag&drop)
  setBookmarks(newBookmarks) {
    this.data.bookmarks = newBookmarks;
    this.save();
    return this.data.bookmarks;
  }

  // Dodaj nowy folder zakładek
  addFolder(title) {
    const folder = {
      id: 'folder-' + Date.now(),
      title: title || 'Nowy folder',
      type: 'folder',
      children: []
    };
    this.data.bookmarks = this.data.bookmarks || [];
    this.data.bookmarks.push(folder);
    this.save();
    return this.data.bookmarks;
  }

  // Znajdź element (zakładkę lub folder) gdziekolwiek w drzewie
  _findById(list, id) {
    for (const item of list) {
      if (item.id === id) return { item, list };
      if (item.children) {
        const found = this._findById(item.children, id);
        if (found) return found;
      }
    }
    return null;
  }

  // Usuń element ze swojej listy (bez usuwania dzieci)
  _removeFromList(list, id) {
    const idx = list.findIndex(b => b.id === id);
    if (idx !== -1) {
      const [removed] = list.splice(idx, 1);
      return removed;
    }
    for (const item of list) {
      if (item.children) {
        const removed = this._removeFromList(item.children, id);
        if (removed) return removed;
      }
    }
    return null;
  }

  // Przenieś zakładkę/folder do innego folderu (lub na root jeśli folderId === null)
  moveBookmark(bookmarkId, targetFolderId) {
    const list = this.data.bookmarks || [];
    const item = this._removeFromList(list, bookmarkId);
    if (!item) return list;

    if (!targetFolderId) {
      // przenieś na root
      list.push(item);
    } else {
      const found = this._findById(list, targetFolderId);
      if (found && (found.item.type === 'folder' || found.item.children)) {
        found.item.children = found.item.children || [];
        found.item.children.push(item);
      } else {
        // folder nie znaleziony — wróć na root
        list.push(item);
      }
    }
    this.data.bookmarks = list;
    this.save();
    return this.data.bookmarks;
  }

  // Zmień nazwę dowolnego elementu (zakładki lub folderu)
  renameBookmark(id, newTitle) {
    const found = this._findById(this.data.bookmarks || [], id);
    if (found) {
      found.item.title = newTitle;
      this.save();
    }
    return this.data.bookmarks;
  }

  // Usuń element skądkolwiek w drzewie (folder usuwa też dzieci)
  removeAnywhere(id) {
    this._removeFromList(this.data.bookmarks || [], id);
    this.save();
    return this.data.bookmarks;
  }

  addHistory(entry) {
    this.data.history = this.data.history || [];
    this.data.history.unshift({
      id: 'h-' + Date.now(),
      title: entry.title || entry.url,
      url: entry.url,
      timestamp: Date.now()
    });
    // Ogranicz historię do ostatnich 500 wpisów
    if (this.data.history.length > 500) {
      this.data.history = this.data.history.slice(0, 500);
    }
    this.save();
  }

  clearHistory() {
    this.data.history = [];
    this.save();
  }
}

module.exports = new Store();
