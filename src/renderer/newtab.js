// Nowa karta - logika zegara, wyszukiwania i skrótów

const clockEl = document.getElementById('clock');
const dateEl = document.getElementById('date');
const greetingEl = document.getElementById('greeting');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const speedDialGrid = document.getElementById('speed-dial-grid');

// Modal dodawania skrótu
const addModal = document.getElementById('add-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnCancelModal = document.getElementById('btn-cancel-modal');
const formAddShortcut = document.getElementById('form-add-shortcut');
const inputShortcutName = document.getElementById('input-shortcut-name');
const inputShortcutUrl = document.getElementById('input-shortcut-url');

// Główne 4 serwisy wybrane przez użytkownika
const defaultMainShortcuts = [
  {
    id: 'core-yt',
    name: 'YouTube',
    url: 'https://www.youtube.com/',
    isCore: true,
    iconSvg: `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="#FF0000">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#ff0000"/>
        <polygon points="9.545,8.432 9.545,15.568 15.818,12" fill="#ffffff"/>
      </svg>
    `
  },
  {
    id: 'core-gmail',
    name: 'Gmail',
    url: 'https://mail.google.com/',
    isCore: true,
    iconSvg: `
      <svg width="24" height="24" viewBox="0 0 24 24">
        <path fill="#EA4335" d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/>
      </svg>
    `
  },
  {
    id: 'core-insta',
    name: 'Instagram',
    url: 'https://www.instagram.com/',
    isCore: true,
    iconSvg: `
      <svg width="24" height="24" viewBox="0 0 24 24">
        <defs>
          <radialGradient id="ig-grad" r="150%" cx="30%" cy="107%">
            <stop stop-color="#fdf497" offset="0%"/>
            <stop stop-color="#fdf497" offset="5%"/>
            <stop stop-color="#fd5949" offset="45%"/>
            <stop stop-color="#d6249f" offset="60%"/>
            <stop stop-color="#285AEB" offset="90%"/>
          </radialGradient>
        </defs>
        <rect width="24" height="24" rx="6" fill="url(#ig-grad)"/>
        <path fill="#ffffff" d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zm5.2-8.4a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0zM18 3H6C4.3 3 3 4.3 3 6v12c0 1.7 1.3 3 3 3h12c1.7 0 3-1.3 3-3V6c0-1.7-1.3-3-3-3zm1.2 15c0 .7-.5 1.2-1.2 1.2H6c-.7 0-1.2-.5-1.2-1.2V6c0-.7.5-1.2 1.2-1.2h12c.7 0 1.2.5 1.2 1.2v12z"/>
      </svg>
    `
  },
  {
    id: 'core-twitter',
    name: 'Twitter (X)',
    url: 'https://x.com/',
    isCore: true,
    iconSvg: `
      <svg width="22" height="22" viewBox="0 0 24 24" fill="#ffffff">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
      </svg>
    `
  }
];

// Pobieranie własnych skrótów z pamięci
function getCustomShortcuts() {
  try {
    const raw = localStorage.getItem('browser_custom_shortcuts');
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveCustomShortcuts(list) {
  try {
    localStorage.setItem('browser_custom_shortcuts', JSON.stringify(list));
  } catch (e) {}
}

// Zegar z sekundami
function updateClock() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  clockEl.textContent = `${hours}:${minutes}:${seconds}`;

  // Data po polsku
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  dateEl.textContent = now.toLocaleDateString('pl-PL', options);

  // Powitanie
  const h = now.getHours();
  if (h >= 5 && h < 12) {
    greetingEl.textContent = 'Dzień dobry! Gotowy na przeglądanie sieci?';
  } else if (h >= 12 && h < 18) {
    greetingEl.textContent = 'Dobrego popołudnia! Co dziś sprawdzamy?';
  } else if (h >= 18 && h < 22) {
    greetingEl.textContent = 'Dobry wieczór! Czas na relaks w sieci.';
  } else {
    greetingEl.textContent = 'Cisza nocna... Ciemny motyw chroni Twoje oczy.';
  }
}

// Renderowanie kart
function renderSpeedDial() {
  speedDialGrid.innerHTML = '';

  const customList = getCustomShortcuts();
  const allCards = [...defaultMainShortcuts, ...customList];

  allCards.forEach(item => {
    const card = document.createElement('div');
    card.className = 'dial-card';

    // Generowanie ikony
    let iconHtml = '';
    if (item.iconSvg) {
      iconHtml = item.iconSvg;
    } else {
      let letter = (item.name ? item.name.charAt(0) : '★').toUpperCase();
      iconHtml = `<span style="font-weight:700; font-size:18px; color:#60a5fa;">${letter}</span>`;
    }

    // Przycisk usuwania dla własnych kart
    let deleteBtnHtml = '';
    if (!item.isCore) {
      deleteBtnHtml = `<button class="dial-delete-btn" title="Usuń ten skrót" data-id="${item.id}">×</button>`;
    }

    card.innerHTML = `
      ${deleteBtnHtml}
      <div class="dial-icon">
        ${iconHtml}
      </div>
      <div class="dial-name">${item.name}</div>
    `;

    // Kliknięcie w kartę
    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('dial-delete-btn')) return;
      window.location.href = item.url;
    });

    // Obsługa usuwania
    if (!item.isCore) {
      const delBtn = card.querySelector('.dial-delete-btn');
      if (delBtn) {
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteCustomShortcut(item.id);
        });
      }
    }

    speedDialGrid.appendChild(card);
  });

  // Dodaj kafelek "+" (Dodaj własny skrót)
  const addCard = document.createElement('div');
  addCard.className = 'dial-card add-card';
  addCard.title = 'Dodaj własny skrót';
  addCard.innerHTML = `
    <div class="dial-icon add-icon">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <line x1="12" y1="5" x2="12" y2="19"></line>
        <line x1="5" y1="12" x2="19" y2="12"></line>
      </svg>
    </div>
    <div class="dial-name">Dodaj skrót</div>
  `;

  addCard.addEventListener('click', () => {
    openAddModal();
  });

  speedDialGrid.appendChild(addCard);
}

function deleteCustomShortcut(id) {
  let list = getCustomShortcuts();
  list = list.filter(item => item.id !== id);
  saveCustomShortcuts(list);
  renderSpeedDial();
}

// Modal dodawania
function openAddModal() {
  inputShortcutName.value = '';
  inputShortcutUrl.value = '';
  addModal.style.display = 'flex';
  inputShortcutName.focus();
}

function closeAddModal() {
  addModal.style.display = 'none';
}

btnCloseModal.addEventListener('click', closeAddModal);
btnCancelModal.addEventListener('click', closeAddModal);

formAddShortcut.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = inputShortcutName.value.trim();
  let url = inputShortcutUrl.value.trim();

  if (!name || !url) return;

  if (!/^https?:\/\//i.test(url)) {
    url = 'https://' + url;
  }

  const newShortcut = {
    id: 'user-' + Date.now(),
    name,
    url,
    isCore: false
  };

  const list = getCustomShortcuts();
  list.push(newShortcut);
  saveCustomShortcuts(list);

  closeAddModal();
  renderSpeedDial();
});

// Wyszukiwarka
searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const query = searchInput.value.trim();
  if (!query) return;

  if (/^https?:\/\//i.test(query) || (!query.includes(' ') && query.includes('.'))) {
    const targetUrl = /^https?:\/\//i.test(query) ? query : 'https://' + query;
    window.location.href = targetUrl;
  } else {
    window.location.href = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  }
});

// Start
updateClock();
setInterval(updateClock, 1000);
renderSpeedDial();
