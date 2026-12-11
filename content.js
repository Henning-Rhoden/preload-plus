/*
 * Preload+ – Content Script (v1.11.0)
 *
 * Idee: Der YouTube-Player lädt über DASH nur einen kleinen Puffer vor. Ein
 * Content Script kann diese Zielgröße nicht direkt ändern, aber es kann den
 * Player dazu bringen, weiter vorauszuladen: kurz an eine spätere Position
 * springen (der Player puffert dort nach), zurück zur alten Position springen.
 * Der bereits geladene Bereich bleibt im SourceBuffer liegen, bis Chromium
 * seine Speichergrenzen erreicht.
 *
 * Das Standbild bleibt nach dem Rücksprung stehen, bis das neue Bild
 * angezeigt wird – kein kurzes Aufblitzen der fernen Pufferposition mehr.
 */
(() => {
  'use strict';

  const { DEFAULTS } = globalThis.YTP;
  const {
    bufferedAhead,
    bufferedAheadAt,
    bufferedTotal,
    isBuffered,
    hopSeconds,
    intervalMs,
    shouldResume,
    fillAction,
    canStartFill,
    jumpResult,
    isExpectedSeek,
    shouldSendBadge,
    bufferWarning,
    STALL_GRACE_MS,
    BUFFER_LIMIT_STREAK,
    effectiveTargetSeconds,
    isTargetReached,
    nextNoGainStreak
  } = globalThis.YTPL;

  const MIN_VIDEO_SECONDS = 120;
  // Nach einer echten Nutzer-Interaktion (Seek/Play/Pause) kurz nichts machen
  const USER_COOLDOWN_MS = 4000;
  // Kurzes Zeitfenster für die Zuordnung eines erwarteten eigenen Events.
  const SELF_ACTION_WINDOW_MS = 600;
  // Während der Wiedergabe ist der Sprung sichtbar. Das Standbild darf deshalb
  // nur kurz stehen bleiben, auch wenn der Puffer am fernen Punkt noch fehlt.
  const PLAYING_HOLD_MAX_MS = 1200;
  // Nach dem Rücksprung bleibt das Standbild, bis das neue Bild wirklich da ist.
  // 700 ms geben auch langsamen Decodern eine Chance; danach wird freigegeben.
  const FIRST_FRAME_TIMEOUT_MS = 700;
  const HOP_GROWTH_STEP = 0.5;
  // Nach einem Fehlschlag bleibt die Weite kurz klein und wächst danach wieder.
  const HOP_RECOVERY_MS = 90000;
  // Obergrenze für einen Füll-Lauf über den Popup-Button.
  const FILL_TIMEOUT_MS = 60000;
  // Begrenzt den Canvas-Speicher auch auf 4K-Displays mit DPR 2.
  const MAX_FREEZE_PIXELS = 4_000_000;

  /** Zentraler Laufzeitzustand – erleichtert Wartung und Erweiterung. */
  const state = {
    settings: globalThis.YTP.sanitize(DEFAULTS),
    video: null,
    jumpInProgress: false,
    lastJumpAt: Date.now(),
    lastUserActionAt: 0,
    manualRunning: false,
    freezeCanvas: null,
    freezeTimer: null,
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
    // Letzter echter Nutzer-Seek (damit ein Nutzer-Seek während eines Sprungs
    // nicht überschrieben wird).
    lastSeekAt: 0,
    // Letzte echte Lautstärke-/Stumm-Änderung des Nutzers.
    lastVolumeActionAt: 0,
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
    // Startposition eines laufenden Sprungs. Statusanzeigen messen dort, damit
    // der Puffer während des Sprungs nicht auf 0 fällt.
    jumpOrigin: null,
    // Bereits verdrahtete Video-Elemente (verhindert doppelte Listener).
    wiredVideos: new WeakSet()
  };

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
    }
  }

  try {
    chrome.storage.onChanged.addListener(onSettingsChanged);
  } catch {
    // Kein Storage-Zugriff (verwaister Extension-Kontext): Änderungen entfallen.
  }

  /* ------------------------------------------------------------------- Video */

  /** Ob sich ein manuelles Füllen für dieses Video lohnt. */
  function isFillable(v) {
    return Boolean(v) && Number.isFinite(v.duration) && v.duration >= MIN_VIDEO_SECONDS && !adPlaying();
  }

  function currentVideo() {
    const found =
      document.querySelector('video.html5-main-video') || document.querySelector('video');
    if (found !== state.video) {
      state.video = found;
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
      clearTimeout(state.stallTimer);
      state.stallTimer = null;
      removeFreezeFrame();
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
    // Merken, wann der Nutzer selbst seekt / play / pause drückt. Eigene
    // Aktionen werden nur erkannt, wenn sie exakt zur erwarteten Aktion passen.
    const markPlayPause = (event) => {
      const expected = state.expectedPlayPause;
      const paused = event.type === 'pause';
      if (expected && expected.paused === paused && Date.now() <= expected.until) {
        state.expectedPlayPause = null;
        return;
      }
      state.expectedPlayPause = null;
      state.lastUserActionAt = Date.now();
    };
    const markSeek = () => {
      const expected = state.expectedSeek;
      if (
        expected &&
        isExpectedSeek({
          expectedTime: expected.time,
          expectedUntil: expected.until,
          currentTime: v.currentTime,
          now: Date.now()
        })
      ) {
        state.expectedSeek = null;
        return;
      }
      state.expectedSeek = null;
      state.lastUserActionAt = Date.now();
      state.lastSeekAt = Date.now();
      // Ein Nutzer-Seek kann eine andere Pufferlage bedeuten; alte Fehlschläge
      // sind dann kein belastbarer Hinweis auf das Browserlimit mehr.
      state.noGainStreak = 0;
      state.bufferLimit = false;
    };
    const markVolume = () => {
      if (Date.now() < state.suppressVolumeUntil) return;
      state.lastVolumeActionAt = Date.now();
    };
    v.addEventListener('seeking', markSeek);
    v.addEventListener('play', markPlayPause);
    v.addEventListener('pause', markPlayPause);
    v.addEventListener('volumechange', markVolume);

    // Ein kurzes Stocken beim Nachladen ist normal. Erst wenn es länger
    // anhält, wird daraus eine Warnung. Eigene Sprünge, Werbung und eine
    // pausierte Wiedergabe lösen bewusst keine Warnung aus.
    const scheduleStall = () => {
      if (state.jumpInProgress || state.tabPaused || adPlaying()) return;
      clearTimeout(state.stallTimer);
      state.stallTimer = setTimeout(() => {
        state.stallTimer = null;
        if (!v.isConnected || v.paused || state.tabPaused || state.jumpInProgress) return;
        if (state.stalled) return;
        state.stalled = true;
        reportBadge();
      }, STALL_GRACE_MS);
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
    if (!state.settings.respectDataSaver) return false;
    const connection = navigator.connection;
    if (!connection) return false;
    if (connection.saveData) return true;
    return connection.effectiveType === 'slow-2g' || connection.effectiveType === '2g';
  }

  const YOUTUBE_HOSTS = new Set(['www.youtube.com', 'youtube.com']);

  function onWatchPage() {
    return (
      YOUTUBE_HOSTS.has(location.hostname) &&
      location.pathname === '/watch' &&
      new URLSearchParams(location.search).has('v')
    );
  }

  function adPlaying() {
    // .ad-showing ist der zuverlässige Marker am Player-Container.
    // .ytp-ad-player-overlay existiert nur, während tatsächlich eine Werbung läuft.
    return Boolean(
      document.querySelector('.ad-showing') || document.querySelector('.ytp-ad-player-overlay')
    );
  }

  async function waitForBuffer(v, time, timeoutMs, stopWhenPlaying) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (!v.isConnected) return false;
      if (isBuffered(v, time)) return true;
      // Wenn der Nutzer mitten im Pausen-Sprung weiterspielt, nicht weiter warten.
      if (stopWhenPlaying && stopWhenPlaying()) return false;
      await sleep(150);
    }
    return false;
  }

  async function waitForPosition(v, time, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (!v.isConnected) return;
      if (Math.abs(v.currentTime - time) < 0.35) return;
      await sleep(30);
    }
  }

  /**
   * Wartet, bis an der Rücksprungposition ein neues Bild angezeigt wird.
   * currentTime allein reicht nicht: kurz danach kann noch das Bild der fernen
   * Position stehen. Ohne Overlay, im Hintergrund-Tab und ohne Frame-Callbacks
   * wird nicht gewartet.
   */
  function waitForFrameAt(v, time, timeoutMs) {
    if (!state.freezeCanvas) return Promise.resolve();
    if (document.visibilityState !== 'visible') return Promise.resolve();
    if (typeof v.requestVideoFrameCallback !== 'function') return Promise.resolve();

    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finish, timeoutMs);
      const check = (_now, meta) => {
        if (done) return;
        // Nur ein Frame nahe der Rücksprungposition zählt; ein noch anstehendes
        // Frame der fernen Position darf das Overlay nicht öffnen.
        if (Math.abs(meta.mediaTime - time) <= 1) finish();
        else v.requestVideoFrameCallback(check);
      };
      v.requestVideoFrameCallback(check);
    });
  }

  /* ---------------------------------------------------------------- Preload */

  /** Ist das Video gerade unsichtbar (Hintergrund oder weggescrollt)? */
  function isUnseen() {
    return document.visibilityState === 'hidden' || !state.videoVisible;
  }

  /**
   * Berechnet die aktuelle sichere Sprungweite.
   * Bei laufender Wiedergabe wird sie bewusst verkleinert, damit der Seek
   * weniger auffällt. Im Hintergrund noch etwas vorsichtiger.
   */
  function currentHopSize(v) {
    return hopSeconds({
      stepSeconds: state.settings.stepSeconds,
      effectiveHop: state.effectiveHop,
      paused: !v || v.paused,
      unseen: isUnseen(),
      preloadUnseen: state.settings.preloadUnseen
    });
  }

  /**
   * Adaptives Intervall:
   * - Bei laufender Wiedergabe länger warten
   * - Wenn der letzte Sprung wenig gebracht hat → etwas länger warten
   * - Wenn der Puffer schon gut gefüllt ist → langsamer nachladen
   * - Im Hintergrund deutlich entspannter
   */
  function currentIntervalMs(v) {
    return intervalMs({
      intervalSeconds: state.settings.intervalSeconds,
      paused: !v || v.paused,
      lastGain: state.lastGain,
      ahead: v ? bufferedAhead(v) : 0,
      targetSeconds: state.settings.targetSeconds,
      unseen: isUnseen(),
      preloadUnseen: state.settings.preloadUnseen
    });
  }

  /* ------------------------------------------------------- Freeze-Frame */

  /**
   * Legt für die Dauer des Sprungs eine Canvas-Kopie des aktuellen Bildes über
   * das Video. Sonst wäre der Seek an das Puffer-Ende als Bildsprung sichtbar.
   */
  function showFreezeFrame(v) {
    removeFreezeFrame();
    if (!document.body) return;

    const fullscreen = document.fullscreenElement;
    const host = fullscreen && fullscreen !== v && fullscreen.contains(v) ? fullscreen : document.body;

    try {
      const rect = v.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;

      let scale = Math.min(window.devicePixelRatio || 1, 2);
      if (rect.width * rect.height * scale * scale > MAX_FREEZE_PIXELS) {
        scale = Math.sqrt(MAX_FREEZE_PIXELS / (rect.width * rect.height));
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(rect.width * scale));
      canvas.height = Math.max(1, Math.round(rect.height * scale));

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);

      Object.assign(canvas.style, {
        position: 'fixed',
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        zIndex: '2147483647',
        pointerEvents: 'none',
        background: '#000'
      });
      canvas.setAttribute('aria-hidden', 'true');
      host.appendChild(canvas);
      state.freezeCanvas = canvas;

      // Ein hängender Timeout darf das Bild nicht minutenlang einfrieren,
      // muss aber den regulären Puffer-Timeout überdauern.
      state.freezeTimer = setTimeout(
        removeFreezeFrame,
        Math.max(2000, state.settings.stepTimeoutMs + 1000)
      );
    } catch {
      removeFreezeFrame();
    }
  }

  function removeFreezeFrame() {
    clearTimeout(state.freezeTimer);
    state.freezeTimer = null;
    if (state.freezeCanvas) {
      state.freezeCanvas.remove();
      state.freezeCanvas = null;
    }
  }

  /**
   * Ein einzelner Sprung: knapp über das Ende des geladenen Bereichs springen,
   * dort puffern lassen, zurück an die Ausgangsposition.
   * Gibt 'ok', 'timeout', 'capped' oder 'skipped' zurück; 'timeout' bedeutet,
   * dass die Sprungweite bereits halbiert wurde.
   */
  async function jumpOnce({ maxHoldMs = Infinity } = {}) {
    const v = currentVideo();
    if (!v || state.jumpInProgress) return 'skipped';
    if (!Number.isFinite(v.duration) || v.duration < MIN_VIDEO_SECONDS) return 'skipped';
    if (maxHoldMs <= 0) return 'skipped';
    if (adPlaying()) return 'skipped';

    const origin = v.currentTime;
    const aheadBefore = bufferedAhead(v);
    const bufferEnd = origin + aheadBefore;
    const limit = v.duration - 1.5;

    const safeHop = currentHopSize(v);
    const appliedHop = Math.min(safeHop, limit - bufferEnd);
    if (appliedHop < 1) return 'skipped';
    const target = Math.min(bufferEnd + appliedHop, limit);

    state.jumpOrigin = origin;
    state.jumpInProgress = true;
    reportBadge();
    const jumpStartedAt = Date.now();
    const wasMuted = v.muted;
    const wasPaused = v.paused;
    let holdMs = state.settings.stepTimeoutMs;
    let buffered = false;
    let abortedByPlay = false;
    let mutedByUs = false;
    try {
      if (state.settings.freezeFrame) showFreezeFrame(v);
      if (state.settings.quiet && !v.muted) {
        mutedByUs = true;
        state.suppressVolumeUntil = Date.now() + 300;
        v.muted = true;
      }
      state.expectedSeek = { time: target, until: Date.now() + 1500 };
      v.currentTime = target;
      const holdLimit = Number.isFinite(maxHoldMs)
        ? Math.max(0, maxHoldMs)
        : state.settings.stepTimeoutMs;
      holdMs = wasPaused
        ? Math.min(state.settings.stepTimeoutMs, holdLimit)
        : Math.min(state.settings.stepTimeoutMs, PLAYING_HOLD_MAX_MS, holdLimit);
      buffered = await waitForBuffer(v, target, holdMs, wasPaused ? () => !v.paused : null);
      abortedByPlay = wasPaused && !buffered && !v.paused;
      if (buffered && wasPaused) await sleep(200);
    } finally {
      const userSeeked = state.lastSeekAt > jumpStartedAt;
      const userActed = state.lastUserActionAt > jumpStartedAt;
      if (v.isConnected) {
        // Hat der Nutzer während des Sprungs selbst gesprungen, seine Position nicht überschreiben.
        if (!userSeeked && Math.abs(v.currentTime - origin) > 0.35) {
          state.expectedSeek = { time: origin, until: Date.now() + 1500 };
          v.currentTime = origin;
          // Erst das eingefrorene Bild entfernen, wenn die Rückspulung steht
          // und das neue Bild an der Ausgangsposition tatsächlich angezeigt wird.
          await waitForPosition(v, origin, 500);
          await waitForFrameAt(v, origin, FIRST_FRAME_TIMEOUT_MS);
        }
        // Ein Nutzer-Play während des Sprungs darf nicht wieder pausiert werden.
        if (wasPaused && !userActed && !v.paused) {
          state.expectedPlayPause = { paused: true, until: Date.now() + SELF_ACTION_WINDOW_MS };
          v.pause();
        }
      }
      // Nur zurücksetzen, wenn der Nutzer während des Sprungs nicht selbst stummgeschaltet hat.
      if (mutedByUs && state.lastVolumeActionAt <= jumpStartedAt) {
        state.suppressVolumeUntil = Date.now() + 300;
        v.muted = wasMuted;
      }
      removeFreezeFrame();

      const aheadAfter = v.isConnected ? bufferedAhead(v) : aheadBefore;
      state.lastGain = buffered && !userSeeked ? aheadAfter - aheadBefore : 0;

      const base = state.effectiveHop === null ? state.settings.stepSeconds : state.effectiveHop;
      // Nur ein Nutzer-Play ist ein sichtbarkeitsbedingter Abbruch. Ein echter
      // Timeout während der Wiedergabe halbiert die Weite wie jeder andere.
      const cappedByPlayback = abortedByPlay;

      state.lastJumpResult = jumpResult({ buffered, abortedByPlay: cappedByPlayback });
      state.noGainStreak = nextNoGainStreak({
        buffered,
        aborted: cappedByPlayback || userSeeked,
        streak: state.noGainStreak
      });
      state.bufferLimit = state.noGainStreak >= BUFFER_LIMIT_STREAK;
      if (buffered && !userSeeked && state.lastGain > 1) {
        // Nur wachsen, wenn der Sprung tatsächlich in voller Länge ankam.
        if (Date.now() >= state.hopLockedUntil && appliedHop >= safeHop - 0.2) {
          state.effectiveHop = Math.min(state.settings.stepSeconds, base + HOP_GROWTH_STEP);
          state.hopLockedUntil = 0;
        }
      } else if (!cappedByPlayback) {
        // Kein Zugewinn oder Timeout → halbieren, aber nach einer Weile erholen.
        state.effectiveHop = Math.max(1, Math.round((base / 2) * 10) / 10);
        state.hopLockedUntil = Date.now() + HOP_RECOVERY_MS;
      }

      state.lastJumpAt = Date.now();
      state.jumpInProgress = false;
      state.jumpOrigin = null;
      reportBadge();
    }
    return state.lastJumpResult;
  }

  /**
   * Liefert null, wenn ein Sprung erlaubt ist, sonst den Grund (fürs Popup).
   */
  function blockReason() {
    if (!state.settingsLoaded || !state.tabPauseLoaded) return 'loading';
    if (state.jumpInProgress || state.manualRunning) return 'busy';
    if (!state.settings.enabled) return 'off';
    // Die Tab-Pause betrifft nur das automatische Vorladen; ein manueller
    // Fülllauf bleibt ausdrücklich möglich.
    if (state.tabPaused) return 'tab-paused';
    if (!onWatchPage()) return 'not-watch';

    const v = currentVideo();
    if (!v || !Number.isFinite(v.duration) || v.duration < MIN_VIDEO_SECONDS) return 'no-video';
    if (adPlaying()) return 'ad';

    // Im Hintergrund-Tab oder bei weggescrolltem Video sieht niemand hin.
    const unseen = isUnseen();
    if (unseen && !state.settings.preloadUnseen) return 'hidden';
    if (v.readyState < 2) return 'not-ready';
    if (
      isTargetReached({
        targetSeconds: state.settings.targetSeconds,
        duration: v.duration,
        currentTime: v.currentTime,
        bufferedAhead: bufferedAhead(v)
      })
    ) {
      return 'target-reached';
    }
    if (dataSaverActive()) return 'data-saver';
    // Kurz nach echter Nutzer-Aktion nichts machen (weniger störend)
    if (Date.now() - state.lastUserActionAt < USER_COOLDOWN_MS) return 'cooldown';
    // "paused": nicht in die laufende Wiedergabe springen (sichtbarer Ruckler).
    // "always" hebt das auf; bei pausiertem Video wird immer vorgeladen, damit
    // kein Zustand mehr existiert, in dem automatisch gar nichts passiert.
    if (!v.paused && state.settings.preloadMode === 'paused' && !unseen) return 'paused-only';
    if (Date.now() - state.lastJumpAt < currentIntervalMs(v)) return 'interval';
    return null;
  }

  /** Aktuelle Warnung für Popup und Badge; während eines Sprungs keine. */
  function currentBufferWarning() {
    const v = state.video;
    // Livestreams, Kurzvideos, Werbung und Startseiten-Vorschauen sind kein
    // Watch-Kontext; eine Aufforderung zum Füllen wäre dort irreführend.
    if (!v || !onWatchPage() || !isFillable(v)) return 'none';
    return bufferWarning({
      enabled: state.settings.enabled,
      bufferedAhead: bufferedAhead(v),
      playing: !v.paused,
      tabPaused: state.tabPaused,
      jumpInProgress: state.jumpInProgress,
      stalled: state.stalled
    });
  }

  function reportBadge() {
    const busy = state.jumpInProgress;
    const low = currentBufferWarning() !== 'none';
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

  function tick() {
    if (!extensionAlive()) {
      stopTicker();
      stopFallback();
      return;
    }
    const reason = blockReason();
    state.lastReason = reason || 'running';
    reportBadge();
    if (reason) return;
    // Rejections dürfen nicht als unbehandelte Promise-Fehler enden.
    jumpOnce().catch(() => {
      state.jumpInProgress = false;
      state.lastJumpAt = Date.now();
      state.lastJumpResult = 'error';
    });
  }

  /**
   * Versucht die Wiedergabe nach dem Füllen fortzusetzen. Zwei Versuche, weil
   * der Player ein programmatisches play() gelegentlich verwirft. false
   * bedeutet: Die Wiedergabe bleibt pausiert und das Popup sagt es.
   */
  async function resumePlayback(v) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      state.expectedPlayPause = { paused: false, until: Date.now() + SELF_ACTION_WINDOW_MS };
      try {
        const started = v.play();
        if (started && typeof started.then === 'function') {
          await Promise.race([started, sleep(600)]).catch(() => {});
        }
      } catch {
        // Der Zustand wird unten geprüft; der zweite Versuch folgt.
      }
      await sleep(250);
      if (!v.paused) return true;
    }
    return false;
  }

  /**
   * Füllt den Puffer auf Knopfdruck: pausiert bei laufender Wiedergabe, lädt
   * im unsichtbaren Pausenzustand nach und spielt danach automatisch weiter.
   * Speichert gewonnenen Puffer und Dauer für das Popup-Feedback.
   */
  async function fillBuffer() {
    // Nicht mit einem laufenden Sprung oder einem anderen Fülllauf kollidieren.
    if (
      !canStartFill({
        manualRunning: state.manualRunning,
        jumpInProgress: state.jumpInProgress,
        onWatchPage: onWatchPage()
      })
    ) {
      return;
    }
    const v = currentVideo();
    if (!v || adPlaying()) return;
    // Livestreams (duration = Infinity) und Kurzvideos lohnen sich nicht.
    if (!Number.isFinite(v.duration) || v.duration < MIN_VIDEO_SECONDS) return;
    // Ein bereits voller Puffer darf durch das Tastenkürzel nicht kurz pausieren.
    if (
      isTargetReached({
        targetSeconds: state.settings.targetSeconds,
        duration: v.duration,
        currentTime: v.currentTime,
        bufferedAhead: bufferedAhead(v)
      })
    ) {
      state.lastReason = 'target-reached';
      return;
    }

    state.manualRunning = true;
    // Ein altes Teilfüll-Ergebnis darf während des neuen Laufs nicht angezeigt werden.
    state.lastFill = null;
    const startedAt = Date.now();
    let wasPlaying = false;
    let aheadBefore = 0;
    try {
      wasPlaying = !v.paused;
      aheadBefore = bufferedAhead(v);
      if (wasPlaying) {
        // Unser eigenes Pause-Event soll nicht als Nutzeraktion gelten.
        state.expectedPlayPause = { paused: true, until: Date.now() + SELF_ACTION_WINDOW_MS };
        v.pause();
      }

      const deadline = startedAt + FILL_TIMEOUT_MS;
      // Nach einem Timeout hat jumpOnce die Sprungweite bereits halbiert.
      // Statt den Lauf abzubrechen, wird es mit der kleineren Weite erneut
      // versucht – aber nur, solange die Weite wirklich schrumpft oder Puffer
      // dazukommt. Sonst endet der Lauf wie bisher.
      let timeouts = 0;
      for (let i = 0; i < 120; i++) {
        // Zwischen zwei Sprüngen kann der Nutzer bereits eingegriffen haben.
        if (state.lastUserActionAt > startedAt) break;
        if (
          isTargetReached({
            targetSeconds: state.settings.targetSeconds,
            duration: v.duration,
            currentTime: v.currentTime,
            bufferedAhead: bufferedAhead(v)
          })
        ) {
          break;
        }
        if (!v.isConnected || Date.now() > deadline) break;

        // Der letzte Sprung bekommt nur noch die Restzeit, damit das Budget
        // nicht um eine volle Wartezeit überschritten wird.
        const remaining = deadline - Date.now();
        if (remaining < 1000) break;

        const hopBefore = state.effectiveHop;
        const aheadBeforeJump = bufferedAhead(v);
        const result = await jumpOnce({ maxHoldMs: remaining });

        const shrank =
          state.effectiveHop !== null &&
          (hopBefore === null || state.effectiveHop < hopBefore);
        const grew = bufferedAhead(v) > aheadBeforeJump + 0.5;
        const nextTimeouts = timeouts + 1;
        // Jede echte Nutzeraktion beendet den Fülllauf. Sonst könnte ein
        // Nutzer-Seek oder ein Play während eines erfolgreichen Sprungs vom
        // nächsten Sprung wieder überschrieben werden.
        const action = fillAction({
          result,
          shrank,
          grew,
          timeouts: nextTimeouts,
          userActed: state.lastUserActionAt > startedAt
        });
        if (action === 'continue') {
          timeouts = 0;
          await sleep(250);
          continue;
        }
        if (action === 'retry') {
          timeouts = nextTimeouts;
          await sleep(250);
          continue;
        }
        break;
      }
    } finally {
      try {
        const aheadAfter = v.isConnected ? bufferedAhead(v) : aheadBefore;
        const gained = Math.max(0, Math.round(aheadAfter - aheadBefore));
        const full =
          v.isConnected &&
          isTargetReached({
            targetSeconds: state.settings.targetSeconds,
            duration: v.duration,
            currentTime: v.currentTime,
            bufferedAhead: bufferedAhead(v)
          });
        const touchedByUser = state.lastUserActionAt > startedAt;

        // Nur fortsetzen, wenn der Nutzer nicht selbst eingegriffen hat und das
        // Video vorher wirklich lief. Das Ergebnis wird gespeichert, damit das
        // Popup eine pausierte Wiedergabe nicht stillschweigend hinnimmt.
        let resumed = null;
        if (
          v.isConnected &&
          shouldResume({ wasPlaying, paused: v.paused, ended: v.ended, touchedByUser })
        ) {
          resumed = await resumePlayback(v);
        }

        // Erst den Lauf beenden, dann den Grund bestimmen: blockReason() kann
        // currentVideo() aufrufen und dabei lastFill für ein neues Video leeren.
        state.manualRunning = false;
        const reason = blockReason() || 'running';
        state.lastFill = {
          result: full ? 'full' : 'partial',
          at: Date.now(),
          gained,
          durationMs: Date.now() - startedAt,
          resumed
        };
        state.lastReason = reason;
      } finally {
        // Auch wenn resumePlayback oder blockReason wirft, darf kein Lauf hängen.
        state.manualRunning = false;
      }
    }
  }

  /* ------------------------------------------------------------------ Status */

  function status() {
    const v = currentVideo();
    // Während eines Sprungs steht currentTime am fernen Ziel. Die Anzeige soll
    // aber den Puffer an der Abspielposition zeigen, sonst fällt sie im Popup
    // bei jedem Sprung auf 0.
    const probeTime =
      state.jumpInProgress && state.jumpOrigin !== null ? state.jumpOrigin : null;
    const ahead = v
      ? probeTime === null
        ? bufferedAhead(v)
        : bufferedAheadAt(v, probeTime)
      : 0;
    // Beim Abspielen wird bewusst kleiner gesprungen; die Debug-Anzeige
    // soll die tatsächlich verwendete Weite zeigen.
    const hop = v
      ? currentHopSize(v)
      : state.effectiveHop === null
        ? state.settings.stepSeconds
        : state.effectiveHop;
    const warning = currentBufferWarning();
    // Am Videoende ist die Restlaufzeit das wirksame Ziel. Das Popup zeigt
    // diesen Wert und kann so erkennen, warum kein weiterer Puffer entsteht.
    // Während eines Sprungs wird wie bei der Pufferanzeige die Ausgangsposition
    // verwendet, damit die Anzeige nicht zwischen zwei Positionen springt.
    const statusTime = probeTime === null ? v && v.currentTime : probeTime;
    const targetSeconds = v
      ? effectiveTargetSeconds({
          targetSeconds: state.settings.targetSeconds,
          duration: v.duration,
          currentTime: statusTime
        })
      : state.settings.targetSeconds;
    const targetCapped = Boolean(v) && targetSeconds < state.settings.targetSeconds;
    const full =
      Boolean(v) &&
      isTargetReached({
        targetSeconds: state.settings.targetSeconds,
        duration: v.duration,
        currentTime: statusTime,
        bufferedAhead: ahead
      });
    const base = {
      onWatchPage: onWatchPage(),
      enabled: state.settings.enabled,
      targetSeconds,
      jumpInProgress: state.jumpInProgress,
      manualPreload: state.manualRunning,
      tabPaused: state.tabPaused,
      stalled: warning === 'stalled',
      lowBuffer: warning === 'low',
      effectiveHop: Math.round(hop * 10) / 10,
      hopLocked: Date.now() < state.hopLockedUntil,
      reason: state.lastReason,
      lastJump: state.lastJumpResult,
      videoVisible: state.videoVisible,
      dataSaver: dataSaverActive(),
      fillable: isFillable(v),
      full,
      targetCapped,
      // Nur ein Hinweis, keine Messung: Nach mehreren Sprüngen ohne Zuwachs
      // liegt vermutlich die Speichergrenze des Browsers vor.
      bufferLimit: Boolean(v && state.bufferLimit && !targetCapped && !full),
      lastFill: state.lastFill
    };
    if (!v) return { ...base, hasVideo: false };

    return {
      ...base,
      hasVideo: true,
      paused: v.paused,
      currentTime: Math.round(probeTime === null ? v.currentTime : probeTime),
      duration: Number.isFinite(v.duration) ? Math.round(v.duration) : 0,
      bufferedAhead: Math.round(ahead),
      bufferedTotal: Math.round(bufferedTotal(v))
    };
  }

  /* -------------------------------------------------------------- Messaging */

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'status') {
      sendResponse(status());
      return;
    }

    if (msg.type === 'fillBuffer') {
      // Fehler dürfen nicht als unbehandelte Promise-Rejection enden.
      fillBuffer().catch(() => {});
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
      state.lastReason = blockReason() || 'running';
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

  function startTicker() {
    if (state.tickTimer) return;
    state.tickTimer = setInterval(tick, 1000);
  }

  function stopTicker() {
    if (state.tickTimer) {
      clearInterval(state.tickTimer);
      state.tickTimer = null;
    }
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
    state.lastReason = 'init';
    state.lastJumpAt = Date.now();
    state.lastUserActionAt = Date.now();
    state.expectedSeek = null;
    state.expectedPlayPause = null;
    updateTicker();
  });

  // Leichtgewichtiger Fallback; wird bei verwaistem Script gestoppt.
  state.fallbackTimer = setInterval(updateTicker, 8000);

  updateTicker();
})();
