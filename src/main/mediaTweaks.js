// mediaTweaks.js - skrypty wstrzykiwane do stron dla ulepszonego odtwarzania mediów i blokowania reklam

const TIKTOK_INJECTION_SCRIPT = `
(function() {
  if (window.__tiktokNoPauseInitialized) {
    window.__tiktokNoPauseActive = true;
    return;
  }
  window.__tiktokNoPauseInitialized = true;
  window.__tiktokNoPauseActive = true;

  console.log('[TikTok Tweaks] Aktywowanie ochrony ciągłego odtwarzania w tle...');

  // 1. Nadpisanie właściwości Page Visibility API (strona zawsze widoczna)
  try {
    Object.defineProperty(document, 'hidden', {
      get: () => false,
      configurable: true
    });
    Object.defineProperty(Document.prototype, 'hidden', {
      get: () => false,
      configurable: true
    });
    Object.defineProperty(document, 'visibilityState', {
      get: () => 'visible',
      configurable: true
    });
    Object.defineProperty(Document.prototype, 'visibilityState', {
      get: () => 'visible',
      configurable: true
    });
    Object.defineProperty(document, 'webkitVisibilityState', {
      get: () => 'visible',
      configurable: true
    });
    Object.defineProperty(Document.prototype, 'webkitVisibilityState', {
      get: () => 'visible',
      configurable: true
    });
  } catch (e) {}

  // 2. Nadpisanie sprawdzania ostrości okna / dokumentu
  try {
    document.hasFocus = () => true;
    Document.prototype.hasFocus = () => true;
  } catch (e) {}

  // 3. Blokowanie propagacji zdarzeń ukrycia i utraty ostrości
  const blockHiddenEvents = (e) => {
    if (window.__tiktokNoPauseActive) {
      e.stopImmediatePropagation();
    }
  };

  window.addEventListener('visibilitychange', blockHiddenEvents, true);
  document.addEventListener('visibilitychange', blockHiddenEvents, true);
  window.addEventListener('blur', blockHiddenEvents, true);
  document.addEventListener('blur', blockHiddenEvents, true);
  window.addEventListener('focusout', blockHiddenEvents, true);
  window.addEventListener('pagehide', blockHiddenEvents, true);

  // 4. Śledzenie intencji użytkownika: czy pauza została wywołana ręcznie
  let lastUserInteractionTime = Date.now();
  const markInteraction = () => {
    lastUserInteractionTime = Date.now();
  };

  ['pointerdown', 'mousedown', 'keydown', 'touchstart'].forEach(evt => {
    window.addEventListener(evt, markInteraction, { capture: true, passive: true });
  });

  // 5. Ochrona metody pause w HTMLMediaElement
  const origPause = HTMLMediaElement.prototype.pause;
  const origPlay = HTMLMediaElement.prototype.play;

  HTMLMediaElement.prototype.pause = function(...args) {
    if (!window.__tiktokNoPauseActive) {
      return origPause.apply(this, args);
    }

    // Jeśli użytkownik sam kliknął lub wcisnął spację w ostatnich 500ms, pozwól na zapauzowanie
    const isManualUserAction = (Date.now() - lastUserInteractionTime) < 500;
    if (isManualUserAction) {
      return origPause.apply(this, args);
    }

    // Jeśli to wywołanie z tła / po przełączeniu karty - blokujemy niechcianą pauzę!
    return Promise.resolve();
  };

  // 6. Strażnik odtwarzania (Watchdog) - jeśli wideo zostało wstrzymane w tle, automatycznie wznów
  setInterval(() => {
    if (!window.__tiktokNoPauseActive) return;

    const videos = document.querySelectorAll('video');
    videos.forEach(v => {
      // Jeśli wideo nie zakończyło się i jest wstrzymane nie z winy użytkownika
      if (v.paused && !v.ended) {
        const timeSinceUser = Date.now() - lastUserInteractionTime;
        if (timeSinceUser > 1200) {
          v.play().catch(() => {});
        }
      }
    });
  }, 750);
})();
`;

const YOUTUBE_ADBLOCK_SCRIPT = `
(function() {
  if (window.__ytAdBlockInitialized) return;
  window.__ytAdBlockInitialized = true;

  // Ukrywanie elementów reklamowych przez CSS
  const style = document.createElement('style');
  style.textContent = \`
    .video-ads, .ytp-ad-module, .ytp-ad-overlay-container,
    ytd-promoted-sparkles-web-renderer, ytd-display-ad-renderer,
    ytd-action-companion-ad-renderer, ytd-banner-promo-renderer,
    #masthead-ad, ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer {
      display: none !important;
    }
  \`;
  (document.head || document.documentElement).appendChild(style);

  // Strażnik przeskakiwania reklam wideo
  setInterval(() => {
    // 1. Kliknij przycisk "Pomiń reklamę" jeśli dostępny
    const skipBtns = document.querySelectorAll('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button');
    skipBtns.forEach(btn => btn.click());

    // 2. Zamknij nakładki
    const closeBtns = document.querySelectorAll('.ytp-ad-overlay-close-button');
    closeBtns.forEach(btn => btn.click());

    // 3. Jeśli odtwarzana jest reklama (ad-showing / ad-interrupting), przewiń wideo do końca reklamy
    const player = document.querySelector('.html5-video-player');
    if (player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))) {
      const video = document.querySelector('video');
      if (video && !isNaN(video.duration) && video.duration > 0) {
        video.currentTime = video.duration;
      }
    }
  }, 350);
})();
`;

module.exports = {
  TIKTOK_INJECTION_SCRIPT,
  YOUTUBE_ADBLOCK_SCRIPT
};
