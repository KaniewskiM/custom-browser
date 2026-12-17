const fs = require('fs');
const path = require('path');
const store = require('./store');
const { execSync } = require('child_process');

class ChromeImporter {
  getChromePath() {
    return path.join(process.env.LOCALAPPDATA, 'Google/Chrome/User Data/Default');
  }

  // Import zakładek z zachowaniem folderów i ikon
  importBookmarks() {
    const bmPath = path.join(this.getChromePath(), 'Bookmarks');
    if (!fs.existsSync(bmPath)) {
      throw new Error('Nie znaleziono pliku zakładek Chrome');
    }

    const data = JSON.parse(fs.readFileSync(bmPath, 'utf8'));

    function convertNode(node) {
      if (!node) return null;
      if (node.type === 'url') {
        let hostname = '';
        try { hostname = new URL(node.url).hostname; } catch (e) {}
        const icon = hostname ? `https://www.google.com/s2/favicons?domain=${hostname}&sz=32` : null;
        return {
          id: 'bm-' + (node.id || Math.random().toString(36).substring(2, 9)),
          type: 'url',
          title: node.name || node.url,
          url: node.url,
          icon: icon
        };
      } else if (node.type === 'folder' || node.children) {
        return {
          id: 'folder-' + (node.id || Math.random().toString(36).substring(2, 9)),
          type: 'folder',
          title: node.name,
          children: (node.children || []).map(convertNode).filter(Boolean)
        };
      }
      return null;
    }

    const roots = data.roots || {};
    const barChildren = (roots.bookmark_bar && roots.bookmark_bar.children) ? roots.bookmark_bar.children : [];
    const structured = barChildren.map(convertNode).filter(Boolean);

    store.set('bookmarks', structured);

    return {
      totalItems: structured.length
    };
  }

  // Import historii przeglądania z Chrome przy pomocy Pythona i SQLite
  importHistory(limit = 500) {
    const scriptPath = path.join(__dirname, '../../scripts/extract_history.py');
    try {
      const output = execSync(`python "${scriptPath}" ${limit}`, { encoding: 'utf8' });
      const entries = JSON.parse(output.trim());

      const currentHistory = store.get('history') || [];
      const currentUrls = new Set(currentHistory.map(h => h.url));
      const added = [];

      entries.forEach(e => {
        if (!currentUrls.has(e.url)) {
          added.push({
            id: 'h-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
            title: e.title,
            url: e.url,
            timestamp: Date.now()
          });
        }
      });

      const updatedHistory = [...added, ...currentHistory].slice(0, 1000);
      store.set('history', updatedHistory);

      return {
        importedCount: added.length,
        totalHistory: updatedHistory.length
      };
    } catch (err) {
      console.error('Błąd importu historii z Chrome:', err);
      throw err;
    }
  }

  // Import haseł z pliku CSV wyeksportowanego z Chrome
  importPasswordsFromCSV(csvContent) {
    const lines = csvContent.split(/\r?\n/).filter(l => l.trim().length > 0);
    if (lines.length <= 1) return { count: 0 };

    // Format Chrome CSV: name,url,username,password,note
    const passwords = store.get('passwords') || [];
    let imported = 0;

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',');
      if (parts.length >= 4) {
        const name = parts[0].replace(/^"|"$/g, '');
        const url = parts[1].replace(/^"|"$/g, '');
        const username = parts[2].replace(/^"|"$/g, '');
        const password = parts[3].replace(/^"|"$/g, '');

        if (url && (username || password)) {
          passwords.push({
            id: 'pwd-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
            name,
            url,
            username,
            password
          });
          imported++;
        }
      }
    }

    store.set('passwords', passwords);
    return { count: imported, total: passwords.length };
  }
}

module.exports = new ChromeImporter();
