const { session, app } = require('electron');
const path = require('path');
const fs = require('fs');

let ElectronBlocker = null;
try {
  const ghostery = require('@ghostery/adblocker-electron');
  ElectronBlocker = ghostery.ElectronBlocker;
} catch (e) {
  console.warn('[AdBlocker] Nie można załadować @ghostery/adblocker-electron:', e.message);
}

class AdBlocker {
  constructor() {
    this.enabled = true;
    this.blockedCount = 0;
    this.session = null;
    this.engine = null;
    this.onStatsChangeCallback = null;

    // Dodatkowa lista znanych sieci reklamowych i domen śledzących (używana jako fallback oraz pre-filter)
    this.blockedKeywords = [
      'doubleclick.net',
      'google-analytics.com',
      'googlesyndication.com',
      'googleadservices.com',
      'adservice.google.',
      'pagead2.googlesyndication.com',
      'adnxs.com',
      'adroll.com',
      'criteo.com',
      'criteo.net',
      'quantserve.com',
      'scorecardresearch.com',
      'zedo.com',
      'outbrain.com',
      'taboola.com',
      'gemini.yahoo.com',
      'adtechus.com',
      'facebook.com/tr/',
      'analytics.twitter.com',
      'hotjar.com',
      'smartadserver.com',
      'pubmatic.com',
      'rubiconproject.com',
      'openx.net',
      'casalemedia.com',
      'serving-sys.com',
      'adcolony.com',
      'applovin.com',
      'unityads.unity3d.com',
      'moatads.com',
      'adform.net',
      'bidswitch.net',
      'adsystem.com',
      'yieldmo.com',
      'amazon-adsystem.com',
      'popads.net',
      'popcash.net',
      'propellerads.com',
      'mgid.com',
      '/ads.',
      '/pagead/',
      '/advert/',
      '/ads/ga-audiences',
      'googlevideo.com/videoplayback?*&oad='
    ];
  }

  isBlocked(url) {
    if (!url) return false;
    const lower = url.toLowerCase();
    return this.blockedKeywords.some(keyword => lower.includes(keyword));
  }

  setStatsListener(callback) {
    this.onStatsChangeCallback = callback;
  }

  notifyStats() {
    if (!this._notifyTimeout) {
      this._notifyTimeout = setTimeout(() => {
        this._notifyTimeout = null;
        if (typeof this.onStatsChangeCallback === 'function') {
          try {
            this.onStatsChangeCallback(this.getStats());
          } catch (e) {}
        }
      }, 500); // Aktualizuj statystyki max 2 razy na sekundę, by nie obciążać UI
    }
  }

  async initialize(ses = session.defaultSession) {
    this.session = ses;

    if (ElectronBlocker) {
      try {
        const cacheDir = app && app.getPath ? app.getPath('userData') : path.join(__dirname, '../../');
        if (!fs.existsSync(cacheDir)) {
          fs.mkdirSync(cacheDir, { recursive: true });
        }
        const cachePath = path.join(cacheDir, 'adblock-cache.bin');

        this.engine = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, {
          path: cachePath,
          read: fs.promises.readFile,
          write: fs.promises.writeFile
        });

        this.engine.on('request-blocked', () => {
          this.blockedCount++;
          this.notifyStats();
        });

        if (this.enabled) {
          this.engine.enableBlockingInSession(ses);
        }
        console.log('[AdBlocker] Zaawansowany silnik blokowania reklam EasyList/Ghostery aktywny!');
        return;
      } catch (err) {
        console.warn('[AdBlocker] Błąd inicjalizacji Ghostery, używam silnika zapasowego:', err.message);
      }
    }

    // Fallback: Własny filtr sieciowy jeśli Ghostery jest niedostępny
    this.setupFallbackFilter(ses);
  }

  setupFallbackFilter(ses) {
    try {
      ses.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, callback) => {
        if (this.enabled && this.isBlocked(details.url)) {
          this.blockedCount++;
          this.notifyStats();
          callback({ cancel: true });
        } else {
          callback({ cancel: false });
        }
      });
      console.log('[AdBlocker] Włączono awaryjny filtr blokowania reklam.');
    } catch (e) {
      console.error('[AdBlocker] Błąd rejestracji filtra awaryjnego:', e);
    }
  }

  setEnabled(val) {
    const newState = !!val;
    if (this.enabled === newState) return;
    this.enabled = newState;

    if (this.engine && this.session) {
      if (this.enabled) {
        this.engine.enableBlockingInSession(this.session);
      } else {
        this.engine.disableBlockingInSession(this.session);
      }
    }
    this.notifyStats();
  }

  isEnabled() {
    return this.enabled;
  }

  getStats() {
    return {
      enabled: this.enabled,
      blockedCount: this.blockedCount
    };
  }

  resetCount() {
    this.blockedCount = 0;
    this.notifyStats();
    return this.getStats();
  }
}

module.exports = new AdBlocker();
