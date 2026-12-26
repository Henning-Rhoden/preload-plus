/*
 * Preload+ – Content Script (v1.12.0)
 *
 * Verdrahtung auf der YouTube-Seite: Video erkennen, echte Nutzereingaben
 * beobachten, Einstellungen und Tab-Pause laden, Ticker und Nachrichten.
 * Die eigentliche Sprung- und Füll-Logik liegt in preload.js.
 */
(() => {
  'use strict';

  const { DEFAULTS } = globalThis.YTP;
  const {
    shouldSendBadge,
    isWatchLocation,
    isDataSaverActive,
    classifyPlayPause,
    classifySeek,
    isEditableTarget,
    STALL_GRACE_MS
  } = globalThis.YTPL;

  // Von YouTube verwendete Selektoren an einer Stelle, damit Änderungen der
  // Seite nur hier nachgezogen werden müssen.
  const VIDEO_SELECTORS = ['video.html5-main-video', 'video'];
  const AD_SELECTORS = ['.ad-showing', '.ytp-ad-player-overlay'];

  /** Zentraler Laufzeitzustand – von content.js und der Engine geteilt. */
  const state = {
    settings: globalThis.YTP.sanitize(DEFAULTS),
    video: null,
    jumpInProgress: false,
    lastJumpAt: Date.now(),
    lastUserActionAt: 0,
    manualRunning: false,
    freezeCanvas: null,
    freezeTimer: null,
    freezeUpdate: null,
    // Gemessene, sichere Sprungweite; null = noch nicht angepasst.
    effectiveHop: null,
    // Bis zu diesem Zeitpunkt bleibt die Weite nach einem Fehlschlag klein.
    hopLockedUntil: 0,
    tickTimer: null,
    fallbackTimer: null,
    settingsLoaded: false,
    // Letzter gemessener Pufferzuwachs (für adaptives Timing)
    lastGain: 0,
    // Erwarteter eigener Seek: { time, until }. Ein Nutzer-Seek, der nicht zu
    // diesem Ziel passt, wird sofort als Nutzeraktion erkannt.
    expectedSeek: null,
    // Erwartete eigene Play/Pause-Aktion: { paused, until }. Nur das passende
    // Event wird ignoriert, nicht jedes Play/Pause im Zeitfenster.
    expectedPlayPause: null,
    // Programmatisches Stummschalten erzeugt ein volumechange-Event.
    suppressVolumeUntil: 0,
    // Diagnose für das Popup.
    lastReason: 'init',
    lastJumpResult: 'none',
    // Ergebnis des letzten manuellen Füllens (für das Popup).
    // resumed: null = lief vorher nicht, true/false = Fortsetzen versucht.
    // { result: 'full'|'partial', at, gained, durationMs, resumed }
    lastFill: null,
    // Letzte echte Lautstärke-/Stumm-Änderung des Nutzers.
    lastVolumeActionAt: 0,
    // Letzte bestätigte Nutzereingabe (Zeiger, Tastatur, Touch). Nur damit
    // lässt sich ein Nutzer-Seek von einem Player-internen Seek unterscheiden.
    lastUserInputAt: 0,
    // Beginn des laufenden Sprungs; Player-interne Seeks danach sind keine
    // Nutzeraktion.
    jumpStartedAt: 0,
    // Ob das Video gerade im Viewport liegt (für unsichtbares Vorladen).
    videoVisible: true,
    videoObserver: null,
    badgeBusy: null,
    badgeLow: false,
    // Letzter Badge-Versand (für den Heartbeat während eines Sprungs).
    badgeSentAt: 0,
    // Per-Tab-Pause: blockiert nur das automatische Vorladen und bleibt bis
    // zum Aufheben oder Tab-Schließen bestehen (im Hintergrund gespeichert).
    tabPaused: false,
    tabPauseLoaded: false,
    tabPauseGeneration: 0,
    // Kurzzeitiges Stocken wird erst nach STALL_GRACE_MS zur Warnung.
    stalled: false,
    stallTimer: null,
    // Sprünge ohne Pufferzuwachs in Folge. Ab BUFFER_LIMIT_STREAK meldet das
    // Popup einen vorsichtigen Hinweis auf die Browser-Speichergrenze.
    noGainStreak: 0,
    bufferLimit: false,
    // Nach einer Puffer-Verdrängung: Reparaturversuche an der Abspielposition.
    evictionSeen: false,
    evictionAttempts: 0,
    // Startposition eines laufenden Sprungs. Statusanzeigen messen dort, damit
    // der Puffer während des Sprungs nicht auf 0 fällt.
    jumpOrigin: null,
    // Bereits verdrahtete Video-Elemente (verhindert doppelte Listener).
    wiredVideos: new WeakSet()
  };

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ---------------------------------------------------------------- Engine */

  const engine = globalThis.YTPPreload.createPreload({
    state,
    currentVideo,
    onWatchPage,
    adPlaying,
    isUnseen,
    dataSaverActive,
    reportBadge,
    sleep
  });

  /* ---------------------------------------------------------------- Settings */

  function loadSettings() {
    try {
      // Ohne Standardwerte lesen, damit sanitize alte pauseOnly-Speicherstände
      // erkennen und in preloadMode übersetzen kann.
      chrome.storage.sync.get(null, (stored) => {
        state.settings = globalThis.YTP.sanitize(stored);
        state.settingsLoaded = true;
      });
    } catch {
      // Nach einem Extension-Reload lebt das Content-Script ohne chrome.*
      // weiter; mit den Standardwerten bleibt der Player bedienbar.
      state.settingsLoaded = true;
    }
  }

  /**
   * Die Pause gehört zum Tab, nicht zum Video. Sie liegt deshalb im
   * Sitzungsspeicher des Hintergrund-Workers und wird nach Navigation oder
   * Reload hier wieder eingesetzt.
   */
  function loadTabPause() {
    const generation = ++state.tabPauseGeneration;
    try {
      chrome.runtime.sendMessage({ type: 'tabPauseState' }, (response) => {
        // Ein später Antwortwert darf einen inzwischen erfolgten Klick nicht
        // überschreiben.
        if (generation !== state.tabPauseGeneration) return;
        if (chrome.runtime.lastError) {
          state.tabPauseLoaded = true;
          return;
        }
        state.tabPaused = Boolean(response && response.paused);
        state.tabPauseLoaded = true;
      });
    } catch {
      // Ohne Hintergrund bleibt das automatische Vorladen wie bisher aktiv.
      if (generation === state.tabPauseGeneration) state.tabPauseLoaded = true;
    }
  }

  function onSettingsChanged(changes, area) {
    if (area !== 'sync') return;

    const next = { ...state.settings };
    for (const key of Object.keys(changes)) {
      if (key in DEFAULTS) {
        // Wird ein Schlüssel aus dem Sync-Speicher entfernt, gilt wieder der Standard.
        next[key] = changes[key].newValue ?? DEFAULTS[key];
      }
    }
    state.settings = globalThis.YTP.sanitize(next);

    if ('stepSeconds' in changes) {
      state.effectiveHop = null;
      state.hopLockedUntil = 0;
    }
    if ('targetSeconds' in changes) {
      state.noGainStreak = 0;
      state.bufferLimit = false;
      state.evictionSeen = false;
      state.evictionAttempts = 0;
    }
  }

  try {
    chrome.storage.onChanged.addListener(onSettingsChanged);
  } catch {
    // Kein Storage-Zugriff (verwaister Extension-Kontext): Änderungen entfallen.
  }

  /* ------------------------------------------------------------------- Video */

  function currentVideo() {
    const found = VIDEO_SELECTORS.map((selector) => document.querySelector(selector)).find(
      Boolean
    );
    const video = found || null;
    if (video !== state.video) {
      state.video = video;
      state.effectiveHop = null;
      state.hopLockedUntil = 0;
      state.lastGain = 0;
      state.lastJumpResult = 'none';
      // Ein Ergebnis vom vorherigen Video darf nicht in den neuen Zustand lecken.
      state.lastFill = null;
      state.jumpOrigin = null;
      state.expectedSeek = null;
      state.expectedPlayPause = null;
      state.stalled = false;
      state.noGainStreak = 0;
      state.bufferLimit = false;
      state.evictionSeen = false;
      state.evictionAttempts = 0;
      clearTimeout(state.stallTimer);
      state.stallTimer = null;
      engine.removeFreezeFrame();
      observeVideo(state.video);
      if (state.video) attachUserListeners(state.video);
    }
    return state.video;
  }

  function attachUserListeners(v) {
    // YouTube kann dasselbe Element erneut einhängen; Listener dürfen dann
    // nicht doppelt registriert werden.
    if (!v || state.wiredVideos.has(v)) return;
    state.wiredVideos.add(v);

    const markPlayPause = (event) => {
      const kind = classifyPlayPause({
        expectedPlayPause: state.expectedPlayPause,
        paused: event.type === 'pause',
        now: Date.now()
      });
      state.expectedPlayPause = null;
      if (event.type === 'play') {
        // Beim Abspielen wird der Puffer wieder verbraucht; die Speichergrenze
        // kann danach erneut versucht werden.
        state.noGainStreak = 0;
        state.bufferLimit = false;
        state.evictionSeen = false;
        state.evictionAttempts = 0;
      }
      if (kind === 'expected') return;
      state.lastUserActionAt = Date.now();
    };

    /**
     * Ein Seek ist nur dann eine Nutzeraktion, wenn er zu einer bestätigten
     * Eingabe gehört. Während eines eigenen Sprungs löst auch der Player
     * gelegentlich Seeks aus (Qualitätswechsel, Stream-Neustart); diese dürfen
     * weder den Rücksprung verhindern noch als Nutzeraktion zählen.
     */
    const markSeek = () => {
      const kind = classifySeek({
        expectedSeek: state.expectedSeek,
        currentTime: v.currentTime,
        now: Date.now(),
        jumpInProgress: state.jumpInProgress,
        userInput: state.lastUserInputAt > state.jumpStartedAt,
        origin: state.jumpOrigin
      });
      state.expectedSeek = null;
      // Eigener oder Player-interner Seek: keine Nutzeraktion.
      if (kind !== 'user') return;

      state.lastUserActionAt = Date.now();
      // Ein Nutzer-Seek kann eine andere Pufferlage bedeuten; alte Fehlschläge
      // sind dann kein belastbarer Hinweis auf das Browserlimit mehr.
      state.noGainStreak = 0;
      state.bufferLimit = false;
      state.evictionSeen = false;
      state.evictionAttempts = 0;
    };

    const markVolume = () => {
      if (Date.now() < state.suppressVolumeUntil) return;
      state.lastVolumeActionAt = Date.now();
    };

    v.addEventListener('seeking', markSeek);
    v.addEventListener('play', markPlayPause);
    v.addEventListener('pause', markPlayPause);
    v.addEventListener('volumechange', markVolume);

    /**
     * Ein kurzes Stocken beim Nachladen ist normal. Erst wenn es länger
     * anhält, wird daraus eine Warnung. Läuft gerade ein eigener Sprung, wird
     * die Prüfung verschoben statt verworfen – sonst ginge eine echte
     * Stockung nach dem Sprung verloren.
     */
    const checkStall = () => {
      state.stallTimer = null;
      if (!v.isConnected || v.paused || state.tabPaused) return;
      if (state.jumpInProgress) {
        state.stallTimer = setTimeout(checkStall, STALL_GRACE_MS);
        return;
      }
      if (state.stalled) return;
      state.stalled = true;
      reportBadge();
    };
    const scheduleStall = () => {
      if (state.tabPaused || adPlaying()) return;
      clearTimeout(state.stallTimer);
      state.stallTimer = setTimeout(checkStall, STALL_GRACE_MS);
    };
    const clearStall = () => {
      clearTimeout(state.stallTimer);
      state.stallTimer = null;
      if (!state.stalled) return;
      state.stalled = false;
      reportBadge();
    };

    v.addEventListener('waiting', scheduleStall);
    v.addEventListener('stalled', scheduleStall);
    v.addEventListener('playing', clearStall);
    v.addEventListener('canplay', clearStall);
    v.addEventListener('pause', clearStall);
  }

  /**
   * YouTube kann das <video>-Element austauschen. Der DOM-Beobachter erkennt
   * das sofort, damit die Listener nicht erst beim nächsten Tick (bis zu 1 s
   * später) am neuen Element hängen.
   */
  function observeVideoElementChanges() {
    if (typeof MutationObserver !== 'function') return;
    const root = document.documentElement;
    if (!root) return;
    const touchesVideo = (node) => {
      if (!node || node.nodeType !== 1) return false;
      if (node.tagName === 'VIDEO') return true;
      return typeof node.querySelector === 'function' && Boolean(node.querySelector('video'));
    };
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (touchesVideo(node)) {
            currentVideo();
            return;
          }
        }
        for (const node of mutation.removedNodes) {
          if (touchesVideo(node)) {
            currentVideo();
            return;
          }
        }
      }
    });
    observer.observe(root, { childList: true, subtree: true });
  }

  /**
   * Merkt sich, ob das Video im sichtbaren Bereich liegt. Ist es weggescrollt,
   * fällt ein Sprung niemandem auf – das erlaubt Vorladen ohne Ruckler.
   */
  function observeVideo(v) {
    if (typeof IntersectionObserver !== 'function') return;
    if (!state.videoObserver) {
      state.videoObserver = new IntersectionObserver(
        (entries) => {
          state.videoVisible = entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.05 }
      );
    }
    state.videoObserver.disconnect();
    // Bis zum ersten Callback gilt das Video als sichtbar.
    state.videoVisible = true;
    if (v) state.videoObserver.observe(v);
  }

  /** Datensparmodus oder sehr langsame Verbindung? */
  function dataSaverActive() {
    const connection = navigator.connection;
    return isDataSaverActive({
      respectDataSaver: state.settings.respectDataSaver,
      saveData: Boolean(connection && connection.saveData),
      effectiveType: connection && connection.effectiveType
    });
  }

  function onWatchPage() {
    return isWatchLocation(location);
  }

  function adPlaying() {
    // .ad-showing ist der zuverlässige Marker am Player-Container.
    // .ytp-ad-player-overlay existiert nur, während tatsächlich eine Werbung läuft.
    return AD_SELECTORS.some((selector) => document.querySelector(selector));
  }

  /** Ist das Video gerade unsichtbar (Hintergrund oder weggescrollt)? */
  function isUnseen() {
    return document.visibilityState === 'hidden' || !state.videoVisible;
  }

  /* ------------------------------------------------------------------ Nutzer */

  /**
   * Echte Eingaben erfassen, bevor der Player sie verarbeitet. Ohne dieses
   * Signal lässt sich ein Nutzer-Seek nicht von einem internen Player-Seek
   * unterscheiden – der Rücksprung würde dann fälschlich ausbleiben.
   */
  function markUserInput(event) {
    // Tippen in Formularfeldern (Suche, Kommentare, Chat) ist keine
    // Player-Eingabe und darf einen laufenden Sprung nicht beeinflussen.
    const target = event && event.target;
    if (
      target &&
      isEditableTarget({ tagName: target.tagName, isContentEditable: target.isContentEditable })
    ) {
      return;
    }
    state.lastUserInputAt = Date.now();
  }

  for (const type of ['pointerdown', 'keydown', 'touchstart']) {
    document.addEventListener(type, markUserInput, { capture: true, passive: true });
  }

  /* ------------------------------------------------------------------- Badge */

  function reportBadge() {
    const busy = state.jumpInProgress;
    const low = engine.currentBufferWarning() !== 'none';
    const warning = low && !busy;
    const now = Date.now();
    if (
      !shouldSendBadge({
        busy,
        low,
        lastBusy: state.badgeBusy,
        lastLow: state.badgeLow,
        lastSentAt: state.badgeSentAt,
        now
      })
    ) {
      return;
    }
    state.badgeBusy = busy;
    state.badgeLow = warning;
    state.badgeSentAt = now;
    try {
      chrome.runtime.sendMessage(
        { type: 'badge', busy, low: warning },
        () => void chrome.runtime.lastError
      );
    } catch {
      // Kein Hintergrund-Worker erreichbar (z. B. Testkontext).
    }
  }

  /* ----------------------------------------------------------------- Ticker */

  /** Ein verwaistes Content-Script darf nach Reload/Deaktivieren nicht weiterlaufen. */
  function extensionAlive() {
    try {
      return Boolean(chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  }

  function stopFallback() {
    if (state.fallbackTimer) {
      clearInterval(state.fallbackTimer);
      state.fallbackTimer = null;
    }
  }

  function stopTicker() {
    if (state.tickTimer) {
      clearInterval(state.tickTimer);
      state.tickTimer = null;
    }
  }

  function startTicker() {
    if (state.tickTimer) return;
    state.tickTimer = setInterval(tick, 1000);
  }

  function tick() {
    if (!extensionAlive()) {
      stopTicker();
      stopFallback();
      return;
    }
    engine.tick();
  }

  function updateTicker() {
    if (!extensionAlive()) {
      stopTicker();
      stopFallback();
      return;
    }
    if (onWatchPage()) {
      startTicker();
    } else {
      stopTicker();
    }
  }

  /* -------------------------------------------------------------- Messaging */

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'status') {
      sendResponse(engine.status());
      return;
    }

    if (msg.type === 'fillBuffer') {
      // Fehler dürfen nicht als unbehandelte Promise-Rejection enden.
      engine.fillBuffer().catch(() => {});
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'setEnabled') {
      // Popup und Hintergrund-Worker schreiben den Wert bereits in den Storage;
      // hier nur den lokalen Zustand nachziehen, ohne doppelt zu speichern.
      state.settings.enabled = Boolean(msg.value);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'setTabPaused') {
      // Eine noch laufende Startabfrage darf diesen neueren Zustand nicht
      // nachträglich überschreiben.
      state.tabPauseGeneration += 1;
      state.tabPaused = Boolean(msg.value);
      state.tabPauseLoaded = true;
      if (state.tabPaused) {
        clearTimeout(state.stallTimer);
        state.stallTimer = null;
        state.stalled = false;
      }
      state.lastReason = engine.blockReason() || 'running';
      reportBadge();
      // Die Pause gehört zum Tab; der Hintergrund hält sie über Navigation und
      // Reload hinweg im Sitzungsspeicher.
      try {
        chrome.runtime.sendMessage(
          { type: 'tabPause', value: state.tabPaused },
          () => void chrome.runtime.lastError
        );
      } catch {
        // Ohne Hintergrund gilt die Pause zumindest für diese Seite.
      }
      sendResponse({ ok: true, paused: state.tabPaused });
    }
  });

  /* ------------------------------------------------------------------- Start */

  loadSettings();
  loadTabPause();

  document.addEventListener('yt-navigate-finish', () => {
    currentVideo();
    state.stalled = false;
    clearTimeout(state.stallTimer);
    state.stallTimer = null;
    // YouTube kann dasselbe <video>-Element für das nächste Video weiterverwenden;
    // die adaptive Sprungweite darf deshalb nicht vom vorherigen Video übernommen werden.
    state.effectiveHop = null;
    state.hopLockedUntil = 0;
    state.lastGain = 0;
    state.lastJumpResult = 'none';
    state.lastFill = null;
    state.noGainStreak = 0;
    state.bufferLimit = false;
    state.evictionSeen = false;
    state.evictionAttempts = 0;
    state.lastReason = 'init';
    state.lastJumpAt = Date.now();
    state.lastUserActionAt = Date.now();
    state.expectedSeek = null;
    state.expectedPlayPause = null;
    updateTicker();
  });

  // Leichtgewichtiger Fallback; wird bei verwaistem Script gestoppt.
  state.fallbackTimer = setInterval(updateTicker, 8000);

  observeVideoElementChanges();
  updateTicker();
})();
