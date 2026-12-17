// passwords.js - obsługa menedżera haseł

const passwordsList = document.getElementById('passwords-list');
const passwordsCount = document.getElementById('passwords-count');
const inputSearch = document.getElementById('input-search-passwords');
const btnImportCSV = document.getElementById('btn-import-csv');

let allPasswords = [];

async function loadPasswords() {
  if (window.browserAPI && window.browserAPI.getPasswords) {
    allPasswords = await window.browserAPI.getPasswords();
    renderPasswords(allPasswords);
  }
}

function renderPasswords(items) {
  passwordsList.innerHTML = '';
  passwordsCount.textContent = `Zapisane hasła: ${items.length}`;

  if (items.length === 0) {
    passwordsList.innerHTML = `
      <div style="text-align: center; color: #94a3b8; padding: 40px; background: rgba(30,41,59,0.4); border-radius: 12px;">
        Brak zapisanych haseł. Wyeksportuj hasła z Chrome do pliku CSV i kliknij przycisk importu powyżej!
      </div>
    `;
    return;
  }

  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'password-card';

    card.innerHTML = `
      <div class="pwd-info">
        <span class="pwd-name">${item.name || item.url}</span>
        <span class="pwd-login">👤 Login: <strong>${item.username || '(brak)'}</strong></span>
      </div>
      <div class="pwd-actions">
        <div class="pwd-value-box">
          <span class="pwd-masked" id="pwd-val-${item.id}">••••••••••••</span>
          <button class="pwd-btn" id="btn-reveal-${item.id}" title="Pokaż/Ukryj">👁️</button>
        </div>
        <button class="pwd-btn" id="btn-copy-user-${item.id}" title="Kopiuj login">Kopiuj login</button>
        <button class="pwd-btn" id="btn-copy-pwd-${item.id}" title="Kopiuj hasło">Kopiuj hasło</button>
      </div>
    `;

    // Obsługa pokazywania/ukrywania
    let revealed = false;
    const pwdVal = card.querySelector(`#pwd-val-${item.id}`);
    const btnReveal = card.querySelector(`#btn-reveal-${item.id}`);
    btnReveal.addEventListener('click', () => {
      revealed = !revealed;
      pwdVal.textContent = revealed ? item.password : '••••••••••••';
    });

    // Kopiuj login
    const btnCopyUser = card.querySelector(`#btn-copy-user-${item.id}`);
    btnCopyUser.addEventListener('click', () => {
      navigator.clipboard.writeText(item.username);
      btnCopyUser.textContent = 'Skopiowano!';
      setTimeout(() => { btnCopyUser.textContent = 'Kopiuj login'; }, 1500);
    });

    // Kopiuj hasło
    const btnCopyPwd = card.querySelector(`#btn-copy-pwd-${item.id}`);
    btnCopyPwd.addEventListener('click', () => {
      navigator.clipboard.writeText(item.password);
      btnCopyPwd.textContent = 'Skopiowano!';
      setTimeout(() => { btnCopyPwd.textContent = 'Kopiuj hasło'; }, 1500);
    });

    passwordsList.appendChild(card);
  });
}

inputSearch.addEventListener('input', (e) => {
  const query = e.target.value.toLowerCase().trim();
  if (!query) {
    renderPasswords(allPasswords);
    return;
  }
  const filtered = allPasswords.filter(p =>
    (p.name && p.name.toLowerCase().includes(query)) ||
    (p.url && p.url.toLowerCase().includes(query)) ||
    (p.username && p.username.toLowerCase().includes(query))
  );
  renderPasswords(filtered);
});

btnImportCSV.addEventListener('click', async () => {
  if (window.browserAPI && window.browserAPI.importPasswordsDialog) {
    const result = await window.browserAPI.importPasswordsDialog();
    if (result && result.count > 0) {
      alert(`Pomyślnie zaimportowano ${result.count} haseł z pliku CSV! Łącznie w bazie: ${result.total}`);
      await loadPasswords();
    }
  }
});

loadPasswords();
