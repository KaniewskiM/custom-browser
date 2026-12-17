// Główna logika interfejsu przeglądarki (Renderer)

const tabsContainer = document.getElementById('tabs-container');
const btnNewTab = document.getElementById('btn-new-tab');
const omniboxInput = document.getElementById('omnibox-input');
const btnBack = document.getElementById('btn-back');
const btnForward = document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const btnHome = document.getElementById('btn-home');
const btnStarBookmark = document.getElementById('btn-star-bookmark');
const btnShield = document.getElementById('btn-shield');
const badgeBlockedCount = document.getElementById('badge-blocked-count');
const btnTikTok = document.getElementById('btn-tiktok');
const btnMessenger = document.getElementById('btn-messenger');
const badgeMessenger = document.getElementById('badge-messenger');
const btnDevTools = document.getElementById('btn-devtools');
const btnHistory = document.getElementById('btn-history');
const btnPasswords = document.getElementById('btn-passwords');
const btnSettings = document.getElementById('btn-settings');
const bookmarksBar = document.getElementById('bookmarks-bar');
const browserChrome = document.getElementById('browser-chrome');

// Elementy popupu AdBlock i toastów
const adblockPopup = document.getElementById('adblock-popup');
const popupAdblockToggle = document.getElementById('popup-adblock-toggle');
const popupBlockedCount = document.getElementById('popup-blocked-count');
const btnPopupResetStats = document.getElementById('btn-popup-reset-stats');
const btnPopupOpenSettings = document.getElementById('btn-popup-open-settings');
const toastContainer = document.getElementById('toast-container');

// Przyciski okna
const btnWinMin = document.getElementById('btn-win-min');
const btnWinMax = document.getElementById('btn-win-max');
const btnWinClose = document.getElementById('btn-win-close');

// Stan lokalny
let tabs = new Map(); // id -> tabData
let activeTabId = null;
let currentSettings = {};
let bookmarks = [];

// Zgłaszanie wysokości panelu do procesu głównego (dla dopasowania widoku WebContentsView)
function syncTopBarHeight() {
  if (window.browserAPI && window.browserAPI.setTopBarHeight) {
    const height = browserChrome.offsetHeight;
    window.browserAPI.setTopBarHeight(height);
  }
}

// Pomocnicza funkcja do wyświetlania powiadomień toast
function showToast(message, duration = 3000) {
  if (!toastContainer) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-out');
    setTimeout(() => {
      toast.remove();
    }, 250);
  }, duration);
}

function updateTikTokButtonUI(enabled) {
  if (!btnTikTok) return;
  btnTikTok.classList.toggle('active', !!enabled);
  btnTikTok.title = enabled 
    ? 'TikTok: Zapobieganie pauzowaniu filmów w tle (WŁĄCZONE - kliknij aby wyłączyć)' 
    : 'TikTok: Ciągłe odtwarzanie filmów (WYŁĄCZONE - kliknij aby włączyć)';
}

// Inicjalizacja
async function init() {
  // Nasłuchiwanie zdarzeń IPC z procesu głównego (musi być przed await!)
  window.browserAPI.onTabCreated(handleTabCreated);
  window.browserAPI.onTabUpdated(handleTabUpdated);
  window.browserAPI.onTabClosed(handleTabClosed);
  window.browserAPI.onTabActivated(handleTabActivated);
  window.browserAPI.onSettingsChanged(newSettings => {
    currentSettings = newSettings;
    renderBookmarks();
  });

  // Pobierz ustawienia i zakładki
  currentSettings = await window.browserAPI.getSettings();
  bookmarks = await window.browserAPI.getBookmarks();
  renderBookmarks();
  updateAdBlockStats();

  // Inicjalizacja stanu TikTok
  if (window.browserAPI && window.browserAPI.getTikTokNoPause) {
    const isTikTokNoPause = await window.browserAPI.getTikTokNoPause();
    updateTikTokButtonUI(isTikTokNoPause);

    window.browserAPI.onTikTokChanged((enabled) => {
      updateTikTokButtonUI(enabled);
    });
  }

  // Nasłuchiwanie statystyk AdBlock na żywo
  if (window.browserAPI && window.browserAPI.onAdBlockStatsUpdated) {
    window.browserAPI.onAdBlockStatsUpdated(stats => {
      renderAdBlockStats(stats);
    });
  }

  syncTopBarHeight();
  window.addEventListener('resize', syncTopBarHeight);

  // Skróty klawiszowe
  setupShortcuts();
}

// =========================================
// ZARZĄDZANIE KARTAMI (TABS)
// =========================================
function renderTabs() {
  tabsContainer.innerHTML = '';

  tabs.forEach(tab => {
    const tabEl = document.createElement('div');
    tabEl.className = `tab ${tab.id === activeTabId ? 'active' : ''}`;
    tabEl.id = `tab-el-${tab.id}`;

    // Favicon lub kółko ładowania
    const faviconContainer = document.createElement('div');
    faviconContainer.className = 'tab-favicon';

    if (tab.isLoading) {
      const spinner = document.createElement('div');
      spinner.className = 'tab-spinner';
      faviconContainer.appendChild(spinner);
    } else if (tab.favicon) {
      const img = document.createElement('img');
      img.src = tab.favicon;
      img.onerror = () => { img.style.display = 'none'; };
      faviconContainer.appendChild(img);
    } else {
      // Domyślna ikona (globus)
      faviconContainer.innerHTML = `
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="2" y1="12" x2="22" y2="12"></line>
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
        </svg>
      `;
    }

    // Tytuł
    const titleEl = document.createElement('div');
    titleEl.className = 'tab-title';
    titleEl.textContent = tab.title || 'Nowa karta';
    titleEl.title = tab.title || '';

    // Przycisk zamknięcia (x)
    const closeBtn = document.createElement('div');
    closeBtn.className = 'tab-close-btn';
    closeBtn.innerHTML = `
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    `;
    closeBtn.title = 'Zamknij kartę (Ctrl+W)';

    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.browserAPI.closeTab(tab.id);
    });

    tabEl.appendChild(faviconContainer);
    tabEl.appendChild(titleEl);
    tabEl.appendChild(closeBtn);

    tabEl.addEventListener('click', (e) => {
      if (e.button === 0) {
        window.browserAPI.activateTab(tab.id);
      }
    });

    tabEl.addEventListener('auxclick', (e) => {
      if (e.button === 1) { // Środkowy przycisk myszy
        window.browserAPI.closeTab(tab.id);
      }
    });

    tabsContainer.appendChild(tabEl);
  });
}

function handleTabCreated(tab) {
  tabs.set(tab.id, tab);
  renderTabs();
}

function handleTabUpdated(tab) {
  tabs.set(tab.id, tab);
  
  if (tab.id === activeTabId) {
    updateNavbar(tab);
  }

  // Odśwież widok kart
  const tabEl = document.getElementById(`tab-el-${tab.id}`);
  if (tabEl) {
    const titleEl = tabEl.querySelector('.tab-title');
    if (titleEl) titleEl.textContent = tab.title || 'Nowa karta';

    const faviconContainer = tabEl.querySelector('.tab-favicon');
    if (faviconContainer) {
      if (tab.isLoading) {
        faviconContainer.innerHTML = '<div class="tab-spinner"></div>';
      } else if (tab.favicon) {
        faviconContainer.innerHTML = `<img src="${tab.favicon}" onerror="this.style.display='none'">`;
      } else {
        faviconContainer.innerHTML = `
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          </svg>
        `;
      }
    }
  }
}

function handleTabClosed(tabId) {
  tabs.delete(tabId);
  renderTabs();
}

function handleTabActivated(tabId) {
  activeTabId = tabId;
  renderTabs();
  const activeTab = tabs.get(tabId);
  if (activeTab) {
    updateNavbar(activeTab);
  }
}

// =========================================
// PASEK NAWIGACJI I OMNIBOX
// =========================================
function updateNavbar(tab) {
  btnBack.disabled = !tab.canGoBack;
  btnForward.disabled = !tab.canGoForward;

  // Ikona odśwież / stop
  if (tab.isLoading) {
    btnReload.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    `;
    btnReload.title = 'Zatrzymaj ładowanie (Esc)';
  } else {
    btnReload.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M23 4v6h-6"></path>
        <path d="M1 20v-6h6"></path>
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
      </svg>
    `;
    btnReload.title = 'Odśwież (Ctrl+R)';
  }

  // Omnibox url
  if (document.activeElement !== omniboxInput) {
    if (tab.url === 'browser://newtab') {
      omniboxInput.value = '';
      omniboxInput.placeholder = 'Wpisz adres URL lub szukaj w Google...';
    } else {
      omniboxInput.value = tab.url;
    }
  }

  // Gwiazdka zakładki — szuka w całym drzewie (uwzględnia zakładki w folderach)
  const isBookmarked = !!findBookmarkByUrl(bookmarks, tab.url);
  btnStarBookmark.classList.toggle('bookmarked', isBookmarked);

  // Podświetlenie przycisku TikTok jeśli jesteśmy na stronie tiktok.com
  const isTikTokSite = !!(tab.url && tab.url.includes('tiktok.com'));
  if (btnTikTok) {
    btnTikTok.classList.toggle('on-tiktok', isTikTokSite);
  }

  updateAdBlockStats();
}

// Obsługa wpisywania adresu URL
omniboxInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const val = omniboxInput.value.trim();
    if (val && activeTabId) {
      window.browserAPI.navigate(activeTabId, val);
      omniboxInput.blur();
    }
  } else if (e.key === 'Escape') {
    const activeTab = tabs.get(activeTabId);
    if (activeTab) {
      omniboxInput.value = activeTab.url === 'browser://newtab' ? '' : activeTab.url;
    }
    omniboxInput.blur();
  }
});

omniboxInput.addEventListener('focus', () => {
  omniboxInput.select();
});

// Przyciski nawigacyjne
btnBack.addEventListener('click', () => {
  if (activeTabId) window.browserAPI.goBack(activeTabId);
});

btnForward.addEventListener('click', () => {
  if (activeTabId) window.browserAPI.goForward(activeTabId);
});

btnReload.addEventListener('click', () => {
  if (activeTabId) {
    const activeTab = tabs.get(activeTabId);
    if (activeTab && activeTab.isLoading) {
      window.browserAPI.stop(activeTabId);
    } else {
      window.browserAPI.reload(activeTabId);
    }
  }
});

btnHome.addEventListener('click', () => {
  if (activeTabId) {
    window.browserAPI.navigate(activeTabId, currentSettings.homepage || 'browser://newtab');
  }
});

btnNewTab.addEventListener('click', () => {
  window.browserAPI.createTab('browser://newtab');
});



btnDevTools.addEventListener('click', () => {
  if (activeTabId) window.browserAPI.toggleDevTools(activeTabId);
});

btnHistory.addEventListener('click', () => {
  let histTabId = null;
  tabs.forEach(t => {
    if (t.url === 'browser://history') histTabId = t.id;
  });
  if (histTabId) {
    window.browserAPI.activateTab(histTabId);
  } else {
    window.browserAPI.createTab('browser://history');
  }
});

btnPasswords.addEventListener('click', () => {
  let pwdTabId = null;
  tabs.forEach(t => {
    if (t.url === 'browser://passwords') pwdTabId = t.id;
  });
  if (pwdTabId) {
    window.browserAPI.activateTab(pwdTabId);
  } else {
    window.browserAPI.createTab('browser://passwords');
  }
});

btnSettings.addEventListener('click', () => {
  // Sprawdź czy już jest otwarta karta z ustawieniami
  let settingsTabId = null;
  tabs.forEach(t => {
    if (t.url === 'browser://settings') settingsTabId = t.id;
  });

  if (settingsTabId) {
    window.browserAPI.activateTab(settingsTabId);
  } else {
    window.browserAPI.createTab('browser://settings');
  }
});

// Zakładka / Gwiazdka
btnStarBookmark.addEventListener('click', async () => {
  const activeTab = tabs.get(activeTabId);
  if (!activeTab || activeTab.url === 'browser://newtab') return;

  // Szukamy gdziekolwiek w drzewie (nie tylko w root)
  const existing = findBookmarkByUrl(bookmarks, activeTab.url);
  if (existing) {
    bookmarks = await window.browserAPI.removeBookmarkAnywhere(existing.id);
  } else {
    bookmarks = await window.browserAPI.addBookmark({
      title: activeTab.title || activeTab.url,
      url: activeTab.url
    });
  }
  renderBookmarks();
  const isNowBookmarked = !!findBookmarkByUrl(bookmarks, activeTab.url);
  btnStarBookmark.classList.toggle('bookmarked', isNowBookmarked);
});

// =============================================
// POMOCNICZE FUNKCJE NA DRZEWIE ZAKŁADEK
// =============================================
function findBookmarkByUrl(list, url) {
  for (const b of list) {
    if (b.url === url) return b;
    if (b.children) {
      const found = findBookmarkByUrl(b.children, url);
      if (found) return found;
    }
  }
  return null;
}

function collectFolders(list, result = []) {
  for (const b of list) {
    if (b.type === 'folder' || b.children) {
      result.push(b);
      if (b.children) collectFolders(b.children, result);
    }
  }
  return result;
}

function getBookmarkFaviconHtml(bm, size = 14) {
  let iconSrc = bm.icon;
  if (!iconSrc && bm.url) {
    try {
      const u = new URL(bm.url);
      if (u.protocol.startsWith('http')) {
        iconSrc = `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=32`;
      }
    } catch (e) {}
  }
  if (iconSrc) {
    return `<img src="${iconSrc}" class="bookmark-favicon" width="${size}" height="${size}" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-block';">
            <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:none; flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/></svg>`;
}

// =============================================
// RENDEROWANIE PASKA ZAKŁADEK (Z DRAG & DROP)
// =============================================
let draggedBm = null;

function renderBookmarks() {
  bookmarksBar.innerHTML = '';

  // Przycisk "Nowy folder" na końcu paska
  const addFolderBtn = document.createElement('button');
  addFolderBtn.className = 'bm-add-folder-btn';
  addFolderBtn.title = 'Utwórz nowy folder zakładek';
  addFolderBtn.innerHTML = `
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
    <svg width="13" height="13" viewBox="0 0 24 24" fill="#fbbf24" stroke="#d97706" stroke-width="1.2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
  `;
  addFolderBtn.addEventListener('click', () => openNewFolderModal());

  bookmarks.forEach(bm => {
    const item = createBookmarkBarItem(bm);
    bookmarksBar.appendChild(item);
  });

  // Drop zone na pasku (upuść tutaj by przenieść do root)
  bookmarksBar.addEventListener('dragover', (e) => {
    if (!draggedBm) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  });
  bookmarksBar.addEventListener('drop', async (e) => {
    e.preventDefault();
    if (draggedBm && draggedBm.folderId) {
      // Przenosimy z folderu na root
      bookmarks = await window.browserAPI.moveBookmark(draggedBm.id, null);
      renderBookmarks();
      draggedBm = null;
    }
  });

  bookmarksBar.appendChild(addFolderBtn);
}

function createBookmarkBarItem(bm) {
  const item = document.createElement('div');
  item.className = 'bookmark-item';
  item.dataset.bmId = bm.id;

  if (bm.type === 'folder' || bm.children) {
    // ---- FOLDER ----
    item.classList.add('bookmark-folder');
    item.title = `📁 ${bm.title}`;
    item.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="#fbbf24" stroke="#d97706" stroke-width="1.2" style="flex-shrink:0;">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
      </svg>
      <span class="bookmark-text">${bm.title}</span>
      <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="opacity:0.55; margin-left:1px; flex-shrink:0;">
        <polyline points="6 9 12 15 18 9"></polyline>
      </svg>
    `;

    // Klik LPM — otwórz folder (modal z listą)
    item.addEventListener('click', (e) => {
      if (e.button === 0) openFolderView(bm);
    });

    // Klik PPM — menu kontekstowe folderu
    item.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showFolderContextMenu(e, bm);
    });

    // Drop na folder — przenieś zakładkę do folderu
    item.addEventListener('dragover', (e) => {
      if (!draggedBm || draggedBm.id === bm.id) return;
      e.preventDefault();
      item.classList.add('bm-drag-over');
    });
    item.addEventListener('dragleave', () => {
      item.classList.remove('bm-drag-over');
    });
    item.addEventListener('drop', async (e) => {
      e.preventDefault();
      item.classList.remove('bm-drag-over');
      if (draggedBm && draggedBm.id !== bm.id) {
        bookmarks = await window.browserAPI.moveBookmark(draggedBm.id, bm.id);
        renderBookmarks();
        draggedBm = null;
      }
    });

  } else {
    // ---- ZAKŁADKA ----
    item.title = bm.title || bm.url || '';
    item.draggable = true;
    item.innerHTML = `
      ${getBookmarkFaviconHtml(bm)}
      <span class="bookmark-text">${bm.title || bm.url}</span>
    `;

    item.addEventListener('click', (e) => {
      if (e.button === 0 && activeTabId && bm.url) {
        window.browserAPI.navigate(activeTabId, bm.url);
      }
    });

    item.addEventListener('auxclick', (e) => {
      if (e.button === 1 && bm.url) { // Środkowy przycisk myszy
        window.browserAPI.createTab(bm.url);
      }
    });

    item.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showBookmarkContextMenu(e, bm);
    });

    // Drag start
    item.addEventListener('dragstart', (e) => {
      draggedBm = { ...bm, folderId: null };
      item.classList.add('bm-dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    item.addEventListener('dragend', () => {
      item.classList.remove('bm-dragging');
      draggedBm = null;
    });
  }

  return item;
}

// =============================================
// MENU KONTEKSTOWE
// =============================================
let ctxBm = null;
const ctxMenu = document.getElementById('bm-context-menu');
const folderCtxMenu = document.getElementById('bm-folder-context-menu');

function hideAllContextMenus() {
  ctxMenu && ctxMenu.classList.add('hidden');
  folderCtxMenu && folderCtxMenu.classList.add('hidden');
  
  // Jeśli żaden modal nie jest otwarty, przywróć normalną wysokość paska
  const anyOpen = document.querySelector('.bm-modal-overlay:not(.hidden)');
  if (!anyOpen && window.browserAPI && window.browserAPI.setTopBarHeight) {
    window.browserAPI.setTopBarHeight(browserChrome.offsetHeight);
  }
}

document.addEventListener('click', () => hideAllContextMenus());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideAllContextMenus(); });

function showBookmarkContextMenu(e, bm) {
  hideAllContextMenus();
  ctxBm = bm;
  ctxMenu.style.left = Math.min(e.clientX, window.innerWidth - 200) + 'px';
  ctxMenu.style.top = Math.min(e.clientY, window.innerHeight - 160) + 'px';
  ctxMenu.classList.remove('hidden');
  
  if (window.browserAPI && window.browserAPI.setTopBarHeight) {
    window.browserAPI.setTopBarHeight(window.innerHeight);
  }
}

function showFolderContextMenu(e, folder) {
  hideAllContextMenus();
  ctxBm = folder;
  folderCtxMenu.style.left = Math.min(e.clientX, window.innerWidth - 200) + 'px';
  folderCtxMenu.style.top = Math.min(e.clientY, window.innerHeight - 130) + 'px';
  folderCtxMenu.classList.remove('hidden');
  
  if (window.browserAPI && window.browserAPI.setTopBarHeight) {
    window.browserAPI.setTopBarHeight(window.innerHeight);
  }
}

// Akcje menu kontekstowego zakładki
document.getElementById('ctx-open').addEventListener('click', () => {
  if (ctxBm && ctxBm.url && activeTabId) window.browserAPI.navigate(activeTabId, ctxBm.url);
});
document.getElementById('ctx-open-new-tab').addEventListener('click', () => {
  if (ctxBm && ctxBm.url) window.browserAPI.createTab(ctxBm.url);
});
document.getElementById('ctx-edit').addEventListener('click', () => {
  if (ctxBm) openEditModal(ctxBm);
});
document.getElementById('ctx-delete').addEventListener('click', async () => {
  if (ctxBm) {
    bookmarks = await window.browserAPI.removeBookmarkAnywhere(ctxBm.id);
    renderBookmarks();
    showToast('🗑️ Zakładka usunięta');
  }
});

// Akcje menu kontekstowego folderu
document.getElementById('ctx-folder-open').addEventListener('click', () => {
  if (ctxBm) openFolderView(ctxBm);
});
document.getElementById('ctx-folder-rename').addEventListener('click', () => {
  if (ctxBm) openEditModal(ctxBm);
});
document.getElementById('ctx-folder-delete').addEventListener('click', async () => {
  if (!ctxBm) return;
  const childCount = ctxBm.children ? ctxBm.children.length : 0;
  const msg = childCount > 0
    ? `Usunąć folder "${ctxBm.title}" i wszystkie ${childCount} zakładki w nim?`
    : `Usunąć folder "${ctxBm.title}"?`;
  if (confirm(msg)) {
    bookmarks = await window.browserAPI.removeBookmarkAnywhere(ctxBm.id);
    renderBookmarks();
    showToast(`🗑️ Folder "${ctxBm.title}" usunięty`);
  }
});

// =============================================
// MODAL: Nowy folder
// =============================================
function openNewFolderModal() {
  const input = document.getElementById('input-folder-name');
  if (input) input.value = '';
  openModal('modal-new-folder');
  setTimeout(() => input && input.focus(), 100);
}

document.getElementById('btn-confirm-new-folder').addEventListener('click', async () => {
  const name = (document.getElementById('input-folder-name').value || '').trim();
  if (!name) {
    document.getElementById('input-folder-name').focus();
    return;
  }
  bookmarks = await window.browserAPI.addFolder(name);
  renderBookmarks();
  closeModal('modal-new-folder');
  showToast(`📁 Folder "${name}" utworzony`);
});

document.getElementById('input-folder-name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('btn-confirm-new-folder').click();
});

// =============================================
// MODAL: Edytuj zakładkę / folder
// =============================================
function openEditModal(bm) {
  const isFolder = bm.type === 'folder' || (bm.children !== undefined);

  document.getElementById('edit-bm-id').value = bm.id;
  document.getElementById('edit-bm-name').value = bm.title || '';
  document.getElementById('edit-bm-url').value = bm.url || '';
  document.getElementById('modal-edit-bm-title').textContent = isFolder ? 'Edytuj folder' : 'Edytuj zakładkę';

  const urlLabel = document.getElementById('edit-bm-url-label');
  const urlInput = document.getElementById('edit-bm-url');
  const folderSelect = document.getElementById('edit-bm-folder');

  if (isFolder) {
    urlLabel.style.display = 'none';
    urlInput.style.display = 'none';
    folderSelect.parentElement.style.display = 'none';
  } else {
    urlLabel.style.display = '';
    urlInput.style.display = '';
    folderSelect.parentElement.style.display = '';

    // Wypełnij select dostępnymi folderami
    const folders = collectFolders(bookmarks);
    folderSelect.innerHTML = '<option value="">— Pasek zakładek (root) —</option>';
    folders.forEach(f => {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = '📁 ' + f.title;
      folderSelect.appendChild(opt);
    });
    // Ustaw aktualny folder (jeśli zakładka jest w jakimś folderze)
    folderSelect.value = '';
  }

  openModal('modal-edit-bm');
  setTimeout(() => document.getElementById('edit-bm-name').focus(), 100);
}

document.getElementById('btn-confirm-edit-bm').addEventListener('click', async () => {
  const id = document.getElementById('edit-bm-id').value;
  const newTitle = (document.getElementById('edit-bm-name').value || '').trim();
  const newUrl = (document.getElementById('edit-bm-url').value || '').trim();
  const targetFolderId = document.getElementById('edit-bm-folder').value || null;

  if (!newTitle) {
    document.getElementById('edit-bm-name').focus();
    return;
  }

  // Zmień URL jeśli to zakładka (nie folder)
  if (newUrl) {
    const existing = findBookmarkByUrl(bookmarks, newUrl);
    if (existing && existing.id !== id) {
      alert('Ten link znajduje się już w Twoich zakładkach!');
      return;
    }

    // Zaktualizuj URL lokalnie i zapisz
    const updateUrl = (list) => {
      for (const b of list) {
        if (b.id === id) { b.url = newUrl; return true; }
        if (b.children && updateUrl(b.children)) return true;
      }
      return false;
    };
    updateUrl(bookmarks);
    await window.browserAPI.setBookmarks(bookmarks);
  }

  // Zmień tytuł
  bookmarks = await window.browserAPI.renameBookmark(id, newTitle);

  // Przenieś do innego folderu jeśli wybrano
  if (targetFolderId !== null) {
    bookmarks = await window.browserAPI.moveBookmark(id, targetFolderId || null);
  }

  renderBookmarks();
  closeModal('modal-edit-bm');
  showToast('✅ Zapisano zmiany');
});

// Zdarzenie dla paska zakładek (Prawy Klik - Dodaj folder)
bookmarksBar.addEventListener('contextmenu', (e) => {
  // Ignorujemy jeśli kliknięto w konkretny element (folder/zakładkę), to ma swoje menu
  if (e.target !== bookmarksBar) return;
  e.preventDefault();
  openNewFolderModal();
});

document.getElementById('btn-delete-bm').addEventListener('click', async () => {
  const id = document.getElementById('edit-bm-id').value;
  if (!id) return;
  bookmarks = await window.browserAPI.removeBookmarkAnywhere(id);
  renderBookmarks();
  closeModal('modal-edit-bm');
  showToast('🗑️ Usunięto');
});

// =============================================
// MODAL: Podgląd zawartości folderu
// =============================================
function openFolderView(folder) {
  document.getElementById('folder-view-title').textContent = '📁 ' + folder.title;
  document.getElementById('folder-view-id').value = folder.id;

  const list = document.getElementById('folder-view-list');
  const empty = document.getElementById('folder-view-empty');
  list.innerHTML = '';

  const children = folder.children || [];
  if (children.length === 0) {
    list.classList.add('hidden');
    empty.classList.remove('hidden');
  } else {
    list.classList.remove('hidden');
    empty.classList.add('hidden');

    children.forEach(bm => {
      const row = document.createElement('div');
      row.className = 'bm-folder-row';

      if (bm.type === 'folder' || bm.children) {
        row.innerHTML = `
          <div class="bm-folder-row-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="#fbbf24" stroke="#d97706" stroke-width="1.2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          </div>
          <div class="bm-folder-row-info">
            <div class="bm-folder-row-title">${bm.title}</div>
            <div class="bm-folder-row-url">${(bm.children || []).length} elementów</div>
          </div>
          <div class="bm-folder-row-actions">
            <button class="bm-row-btn" title="Otwórz podfolder" data-action="open-sub" data-id="${bm.id}">📂</button>
            <button class="bm-row-btn" title="Przenieś na pasek (root)" data-action="move-root" data-id="${bm.id}">⬆️</button>
            <button class="bm-row-btn bm-row-btn--del" title="Usuń folder" data-action="delete" data-id="${bm.id}">✕</button>
          </div>
        `;
      } else {
        row.innerHTML = `
          <div class="bm-folder-row-icon">${getBookmarkFaviconHtml(bm, 16)}</div>
          <div class="bm-folder-row-info">
            <div class="bm-folder-row-title">${bm.title || bm.url}</div>
            <div class="bm-folder-row-url">${bm.url || ''}</div>
          </div>
          <div class="bm-folder-row-actions">
            <button class="bm-row-btn" title="Otwórz" data-action="open" data-id="${bm.id}" data-url="${bm.url}">🌐</button>
            <button class="bm-row-btn" title="Edytuj / przenieś" data-action="edit" data-id="${bm.id}">✏️</button>
            <button class="bm-row-btn" title="Przenieś na pasek (root)" data-action="move-root" data-id="${bm.id}">⬆️</button>
            <button class="bm-row-btn bm-row-btn--del" title="Usuń zakładkę" data-action="delete" data-id="${bm.id}">✕</button>
          </div>
        `;
      }

      row.querySelectorAll('[data-action]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const action = btn.dataset.action;
          const id = btn.dataset.id;

          if (action === 'open') {
            const url = btn.dataset.url;
            if (url && activeTabId) {
              window.browserAPI.navigate(activeTabId, url);
              closeModal('modal-folder-view');
            }
          } else if (action === 'open-sub') {
            const found = (folder.children || []).find(c => c.id === id);
            if (found) openFolderView(found);
          } else if (action === 'edit') {
            const found = (folder.children || []).find(c => c.id === id);
            if (found) {
              closeModal('modal-folder-view');
              openEditModal(found);
            }
          } else if (action === 'move-root') {
            bookmarks = await window.browserAPI.moveBookmark(id, null);
            renderBookmarks();
            // Odśwież widok folderu
            const updatedFolder = bookmarks.find(b => b.id === folder.id);
            if (updatedFolder) openFolderView(updatedFolder);
            else closeModal('modal-folder-view');
            showToast('⬆️ Przeniesiono na pasek zakładek');
          } else if (action === 'delete') {
            bookmarks = await window.browserAPI.removeBookmarkAnywhere(id);
            renderBookmarks();
            const updatedFolder = bookmarks.find(b => b.id === folder.id)
              || bookmarks.flatMap(b => b.children || []).find(b => b.id === folder.id);
            if (updatedFolder) openFolderView(updatedFolder);
            else closeModal('modal-folder-view');
            showToast('🗑️ Usunięto');
          }
        });
      });

      list.appendChild(row);
    });
  }

  openModal('modal-folder-view');
}

// Zmień nazwę folderu z widoku folderu
document.getElementById('btn-rename-folder').addEventListener('click', async () => {
  const folderId = document.getElementById('folder-view-id').value;
  const currentName = document.getElementById('folder-view-title').textContent.replace('📁 ', '');
  const newName = prompt('Nowa nazwa folderu:', currentName);
  if (newName && newName.trim()) {
    bookmarks = await window.browserAPI.renameBookmark(folderId, newName.trim());
    renderBookmarks();
    document.getElementById('folder-view-title').textContent = '📁 ' + newName.trim();
    showToast(`📁 Zmieniono nazwę na "${newName.trim()}"`);
  }
});

// Usuń folder z widoku folderu
document.getElementById('btn-delete-folder').addEventListener('click', async () => {
  const folderId = document.getElementById('folder-view-id').value;
  const folderName = document.getElementById('folder-view-title').textContent.replace('📁 ', '');
  const listEl = document.getElementById('folder-view-list');
  const childCount = listEl.querySelectorAll('.bm-folder-row').length;
  const msg = childCount > 0
    ? `Usunąć folder "${folderName}" wraz z ${childCount} elementami?`
    : `Usunąć folder "${folderName}"?`;
  if (confirm(msg)) {
    bookmarks = await window.browserAPI.removeBookmarkAnywhere(folderId);
    renderBookmarks();
    closeModal('modal-folder-view');
    showToast(`🗑️ Folder "${folderName}" usunięty`);
  }
});

// =============================================
// POMOCNICZE: Modale
// =============================================
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
  
  // Zwiększ wysokość "paska" na cały ekran, by ukryć stronę i pokazać modal w całości
  if (window.browserAPI && window.browserAPI.setTopBarHeight) {
    window.browserAPI.setTopBarHeight(window.innerHeight);
  }
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
  
  // Jeśli żaden modal nie jest już otwarty, przywróć normalną wysokość paska
  const anyOpen = document.querySelector('.bm-modal-overlay:not(.hidden)');
  if (!anyOpen && window.browserAPI && window.browserAPI.setTopBarHeight) {
    window.browserAPI.setTopBarHeight(browserChrome.offsetHeight);
  }
}

// Przycisk zamknięcia modali
document.querySelectorAll('.bm-modal-close, .bm-btn-cancel').forEach(btn => {
  btn.addEventListener('click', () => {
    const modalId = btn.dataset.modal;
    if (modalId) closeModal(modalId);
  });
});

// Kliknięcie w overlay (poza modalem) zamknij
document.querySelectorAll('.bm-modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      overlay.classList.add('hidden');
    }
  });
});

// Poziome przewijanie paska zakładek kółkiem myszy
bookmarksBar.addEventListener('wheel', (e) => {
  if (e.deltaY !== 0) {
    bookmarksBar.scrollLeft += e.deltaY;
    e.preventDefault();
  }
}, { passive: false });

// Obsługa przycisku TikTok
if (btnTikTok) {
  btnTikTok.addEventListener('click', async () => {
    if (window.browserAPI && window.browserAPI.getTikTokNoPause) {
      const current = await window.browserAPI.getTikTokNoPause();
      const next = !current;
      const updated = await window.browserAPI.toggleTikTokNoPause(next);
      updateTikTokButtonUI(updated);
      if (updated) {
        showToast('🎵 TikTok: Zapobieganie pauzowaniu filmów WŁĄCZONE (działa w tle)');
      } else {
        showToast('⏸️ TikTok: Ciągłe odtwarzanie w tle WYŁĄCZONE');
      }
    }
  });
}

// Obsługa Messengera
if (btnMessenger) {
  btnMessenger.addEventListener('click', async () => {
    if (window.browserAPI && window.browserAPI.toggleMessenger) {
      const isVisible = await window.browserAPI.toggleMessenger();
      btnMessenger.classList.toggle('active', isVisible);
    }
  });
}

if (window.browserAPI && window.browserAPI.onMessengerBadge) {
  window.browserAPI.onMessengerBadge(count => {
    if (badgeMessenger) {
      if (count > 0) {
        badgeMessenger.textContent = count > 9 ? '9+' : count;
        badgeMessenger.classList.remove('hidden');
      } else {
        badgeMessenger.classList.add('hidden');
      }
    }
  });
}

// AdBlock renderowanie i popup
function renderAdBlockStats(stats) {
  if (!stats) return;
  badgeBlockedCount.textContent = stats.blockedCount;
  btnShield.classList.toggle('protected', stats.enabled);
  if (popupBlockedCount) popupBlockedCount.textContent = stats.blockedCount;
  if (popupAdblockToggle) popupAdblockToggle.checked = stats.enabled;
}

async function updateAdBlockStats() {
  const stats = await window.browserAPI.getAdBlockStats();
  renderAdBlockStats(stats);
}

btnShield.addEventListener('click', (e) => {
  e.stopPropagation();
  updateAdBlockStats();
  if (adblockPopup) {
    adblockPopup.classList.toggle('hidden');
  }
});

// Zamknięcie popupu po kliknięciu poza niego
document.addEventListener('click', (e) => {
  if (adblockPopup && !adblockPopup.classList.contains('hidden')) {
    if (!adblockPopup.contains(e.target) && e.target !== btnShield && !btnShield.contains(e.target)) {
      adblockPopup.classList.add('hidden');
    }
  }
});

if (popupAdblockToggle) {
  popupAdblockToggle.addEventListener('change', async () => {
    const enabled = popupAdblockToggle.checked;
    const updated = await window.browserAPI.toggleAdBlock(enabled);
    renderAdBlockStats(updated);
    showToast(enabled ? '🛡️ Ochrona AdBlock: WŁĄCZONA' : '⚠️ Ochrona AdBlock: WYŁĄCZONA');
  });
}

if (btnPopupResetStats) {
  btnPopupResetStats.addEventListener('click', async () => {
    const updated = await window.browserAPI.resetAdBlockStats();
    renderAdBlockStats(updated);
    showToast('🔄 Zresetowano licznik zablokowanych reklam');
  });
}

if (btnPopupOpenSettings) {
  btnPopupOpenSettings.addEventListener('click', () => {
    if (adblockPopup) adblockPopup.classList.add('hidden');
    btnSettings.click();
  });
}

// Kontrolki okna Windows
btnWinMin.addEventListener('click', () => window.browserAPI.windowMinimize());
btnWinMax.addEventListener('click', () => window.browserAPI.windowMaximize());
btnWinClose.addEventListener('click', () => window.browserAPI.windowClose());

// Skróty klawiszowe
function setupShortcuts() {
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key.toLowerCase() === 't') {
      e.preventDefault();
      window.browserAPI.createTab('browser://newtab');
    } else if (e.ctrlKey && e.key.toLowerCase() === 'w') {
      e.preventDefault();
      if (activeTabId) window.browserAPI.closeTab(activeTabId);
    } else if (e.ctrlKey && e.key.toLowerCase() === 'r') {
      e.preventDefault();
      if (activeTabId) window.browserAPI.reload(activeTabId);
    } else if (e.key === 'F5') {
      e.preventDefault();
      if (activeTabId) window.browserAPI.reload(activeTabId);
    } else if (e.key === 'F12') {
      e.preventDefault();
      if (activeTabId) window.browserAPI.toggleDevTools(activeTabId);
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      omniboxInput.focus();
      omniboxInput.select();
    } else if (e.ctrlKey && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      btnHistory.click();
    } else if (e.ctrlKey && e.key === ',') {
      e.preventDefault();
      btnSettings.click();
    }
  });
}

// Uruchomienie
init();
