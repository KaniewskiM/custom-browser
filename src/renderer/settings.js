// settings.js - obsługa formularza ustawień

const selectEngine = document.getElementById('select-engine');
const inputHomepage = document.getElementById('input-homepage');
const toggleAdblock = document.getElementById('toggle-adblock');
const toggleTiktok = document.getElementById('toggle-tiktok');
const btnSave = document.getElementById('btn-save');
const saveFeedback = document.getElementById('save-feedback');

async function loadSettings() {
  if (window.browserAPI && window.browserAPI.getSettings) {
    try {
      const config = await window.browserAPI.getSettings();
      if (config.defaultSearchEngine) selectEngine.value = config.defaultSearchEngine;
      if (config.homepage) inputHomepage.value = config.homepage;
      if (config.adBlockEnabled !== undefined) toggleAdblock.checked = config.adBlockEnabled;
      if (config.tiktokNoPause !== undefined && toggleTiktok) toggleTiktok.checked = config.tiktokNoPause;
    } catch (e) {
      console.error('Błąd ładowania ustawień:', e);
    }
  }
}

async function saveSettings() {
  if (window.browserAPI && window.browserAPI.saveSettings) {
    const newConfig = {
      defaultSearchEngine: selectEngine.value,
      homepage: inputHomepage.value.trim() || 'browser://newtab',
      adBlockEnabled: toggleAdblock.checked,
      tiktokNoPause: toggleTiktok ? toggleTiktok.checked : true
    };

    try {
      await window.browserAPI.saveSettings(newConfig);
      saveFeedback.classList.add('show');
      setTimeout(() => {
        saveFeedback.classList.remove('show');
      }, 2500);
    } catch (e) {
      console.error('Błąd zapisu ustawień:', e);
    }
  }
}

btnSave.addEventListener('click', saveSettings);

// Załaduj ustawienia przy starcie
loadSettings();
