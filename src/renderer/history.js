// Logika strony historii browser://history

const historyList = document.getElementById('history-list');
const historyCount = document.getElementById('history-count');
const inputSearch = document.getElementById('input-search-history');
const btnClear = document.getElementById('btn-clear-history');
const btnSync = document.getElementById('btn-sync-chrome');

let allHistory = [];

async function loadHistory() {
  if (window.browserAPI && window.browserAPI.getHistory) {
    allHistory = await window.browserAPI.getHistory();
    renderHistory(allHistory);
  }
}

function renderHistory(items) {
  historyList.innerHTML = '';
  historyCount.textContent = `Liczba wpisów: ${items.length}`;

  if (items.length === 0) {
    historyList.innerHTML = '<div style="text-align: center; color: #94a3b8; padding: 40px;">Brak historii przeglądania.</div>';
    return;
  }

  items.forEach(item => {
    const card = document.createElement('a');
    card.className = 'history-item';
    card.href = item.url;

    card.innerHTML = `
      <div class="item-left">
        <span class="item-title">${item.title || item.url}</span>
        <span class="item-url">${item.url}</span>
      </div>
      <div class="item-arrow">➔</div>
    `;

    card.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.href = item.url;
    });

    historyList.appendChild(card);
  });
}

inputSearch.addEventListener('input', (e) => {
  const query = e.target.value.toLowerCase().trim();
  if (!query) {
    renderHistory(allHistory);
    return;
  }
  const filtered = allHistory.filter(item => 
    (item.title && item.title.toLowerCase().includes(query)) ||
    (item.url && item.url.toLowerCase().includes(query))
  );
  renderHistory(filtered);
});

btnClear.addEventListener('click', async () => {
  if (confirm('Czy na pewno chcesz wyczyścić całą historię?')) {
    if (window.browserAPI && window.browserAPI.clearHistory) {
      await window.browserAPI.clearHistory();
      allHistory = [];
      renderHistory([]);
    }
  }
});

btnSync.addEventListener('click', async () => {
  btnSync.textContent = '⏳ Pobieranie z Chrome...';
  try {
    if (window.browserAPI && window.browserAPI.syncFromChrome) {
      await window.browserAPI.syncFromChrome();
      await loadHistory();
      btnSync.textContent = '✅ Zsynchronizowano!';
      setTimeout(() => { btnSync.textContent = '🔄 Synchronizuj z Chrome'; }, 2000);
    }
  } catch (err) {
    alert('Błąd synchronizacji: ' + err.message);
    btnSync.textContent = '🔄 Synchronizuj z Chrome';
  }
});

loadHistory();
