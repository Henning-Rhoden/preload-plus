/*
 * Preload+ – Content Script (v1.8.0)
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

  const MIN_VIDEO_SECONDS = 120;
  // Nach einer echten Nutzer-Interaktion (Seek/Play/Pause) kurz nichts machen
  const USER_COOLDOWN_MS = 4000;
  // Zeitfenster, in dem eigene Seek-/Pause-Events als programmatisch gelten
  const SELF_ACTION_WINDOW_MS = 600;
  // Bei laufender Wiedergabe kleinere Sprünge und längere Pausen
  const PLAYING_HOP_FACTOR = 0.7;
  const PLAYING_INTERVAL_FACTOR = 1.6;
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

  let settings = globalThis.YTP.sanitize(DEFAULTS);
  let video = null;
  let jumpInProgress = false;
  let lastJumpAt = Date.now();
  let lastUserActionAt = 0;
  let manualRunning = false;
  let freezeCanvas = null;
  let freezeTimer = null;
  // Gemessene, sichere Sprungweite; null = noch nicht angepasst.
  let effectiveHop = null;
  // Bis zu diesem Zeitpunkt bleibt die Weite nach einem Fehlschlag klein.
  let hopLockedUntil = 0;
  let tickTimer = null;
  let settingsLoaded = false;
  // Letzter gemessener Pufferzuwachs (für adaptives Timing)
  let lastGain = 0;
  // Bis zu diesem Zeitpunkt gelten Seek-/Play-/Pause-Events als selbst erzeugt.
  let suppressUserMarksUntil = 0;
  // Diagnose für das Popup.
  let lastReason = 'init';
  let lastJumpResult = 'none';
  // Ergebnis des letzten manuellen Füllens (für das Popup).
  let lastFill = null;
  // Letzter echter Nutzer-Seek und das Zeitfenster, in dem ein Seek von uns
  // stammt (damit ein Nutzer-Seek während eines Sprungs nicht überschrieben wird).
  let lastSeekAt = 0;
  let expectSeekUntil = 0;
  // Letzte echte Lautstärke-/Stumm-Änderung des Nutzers.
  let lastVolumeActionAt = 0;
  // Ob das Video gerade im Viewport liegt (für unsichtbares Vorladen).
  let videoVisible = true;
  let videoObserver = null;
  let badgeBusy = null;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ---------------------------------------------------------------- Settings */

  function loadSettings() {
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = globalThis.YTP.sanitize(stored);
      settingsLoaded = true;
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;

    const next = { ...settings };
    for (const key of Object.keys(changes)) {
      if (key in DEFAULTS) {
        // Wird ein Schlüssel aus dem Sync-Speicher entfernt, gilt wieder der Standard.
        next[key] = changes[key].newValue ?? DEFAULTS[key];
      }
    }
    settings = globalThis.YTP.sanitize(next);

    if ('stepSeconds' in changes) {
      effectiveHop = null;
      hopLockedUntil = 0;
    }
  });

  /* ------------------------------------------------------------------- Video */

  /** Ob sich ein manuelles Füllen für dieses Video lohnt. */
  function isFillable(v) {
    return Boolean(v) && Number.isFinite(v.duration) && v.duration >= MIN_VIDEO_SECONDS && !adPlaying();
  }

  function currentVideo() {
    const found =
      document.querySelector('video.html5-main-video') || document.querySelector('video');
    if (found !== video) {
      video = found;
      effectiveHop = null;
      hopLockedUntil = 0;
      lastGain = 0;
      lastJumpResult = 'none';
      // Ein Ergebnis vom vorherigen Video darf nicht in den neuen Zustand lecken.
      lastFill = null;
      removeFreezeFrame();
      observeVideo(video);
      if (video) attachUserListeners(video);
    }
    return video;
  }

  function attachUserListeners(v) {
    // Merken, wann der Nutzer selbst seekt / play / pause drückt.
    // Eigene programmatische Aktionen werden über das Zeitfenster ausgeblendet.
    const mark = () => {
      if (Date.now() < suppressUserMarksUntil) return;
      lastUserActionAt = Date.now();
    };
    const markSeek = () => {
      // Eigene Seeks liegen im Unterdrückungs- bzw. Erwartungsfenster.
      if (Date.now() < suppressUserMarksUntil || Date.now() < expectSeekUntil) return;
      lastUserActionAt = Date.now();
      lastSeekAt = Date.now();
    };
    const markVolume = () => {
      if (Date.now() < suppressUserMarksUntil) return;
      lastVolumeActionAt = Date.now();
    };
    v.addEventListener('seeking', markSeek);
    v.addEventListener('play', mark);
    v.addEventListener('pause', mark);
    v.addEventListener('volumechange', markVolume);
  }

  /**
   * Merkt sich, ob das Video im sichtbaren Bereich liegt. Ist es weggescrollt,
   * fällt ein Sprung niemandem auf – das erlaubt Vorladen ohne Ruckler.
   */
  function observeVideo(v) {
    if (typeof IntersectionObserver !== 'function') return;
    if (!videoObserver) {
      videoObserver = new IntersectionObserver(
        (entries) => {
          videoVisible = entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.05 }
      );
    }
    videoObserver.disconnect();
    // Bis zum ersten Callback gilt das Video als sichtbar.
    videoVisible = true;
    if (v) videoObserver.observe(v);
  }

  /** Datensparmodus oder sehr langsame Verbindung? */
  function dataSaverActive() {
    if (!settings.respectDataSaver) return false;
    const connection = navigator.connection;
    if (!connection) return false;
    if (connection.saveData) return true;
    return connection.effectiveType === 'slow-2g' || connection.effectiveType === '2g';
  }

  function onWatchPage() {
    return location.pathname === '/watch' && new URLSearchParams(location.search).has('v');
  }

  function adPlaying() {
    // .ad-showing ist der zuverlässige Marker am Player-Container.
    // .ytp-ad-player-overlay existiert nur, während tatsächlich eine Werbung läuft.
    return Boolean(
      document.querySelector('.ad-showing') || document.querySelector('.ytp-ad-player-overlay')
    );
  }

  function bufferedAhead(v) {
    const t = v.currentTime;
    const ranges = v.buffered;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) - 0.25 <= t && ranges.end(i) > t) {
        return Math.max(0, ranges.end(i) - t);
      }
    }
    return 0;
  }

  function bufferedTotal(v) {
    let total = 0;
    for (let i = 0; i < v.buffered.length; i++) {
      total += v.buffered.end(i) - v.buffered.start(i);
    }
    return total;
  }

  function isBuffered(v, time) {
    const ranges = v.buffered;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= time && ranges.end(i) >= time) return true;
    }
    return false;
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
    if (!freezeCanvas) return Promise.resolve();
    if (document.visibilityState !== 'visible') return Promise.resolve();
    if (typeof v.requestVideoFrameCallback !== 'function') return Promise.resolve();

    // Das eigene seeked kann erst während dieser Wartezeit eintreffen. Ohne
    // verlängertes Fenster würde es als Nutzereingabe gelten und den
    // automatischen Wiedergabestart nach dem Füllen verhindern.
    suppressUserMarksUntil = Date.now() + timeoutMs + SELF_ACTION_WINDOW_MS;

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

  /**
   * Berechnet die aktuelle sichere Sprungweite.
   * Bei laufender Wiedergabe wird sie bewusst verkleinert, damit der Seek
   * weniger auffällt.
   */
  function currentHopSize(v) {
    const base = effectiveHop === null ? settings.stepSeconds : effectiveHop;
    if (v && !v.paused) {
      return Math.max(1, Math.round(base * PLAYING_HOP_FACTOR * 10) / 10);
    }
    return base;
  }

  /**
   * Adaptives Intervall:
   * - Bei laufender Wiedergabe länger warten
   * - Wenn der letzte Sprung wenig gebracht hat → etwas länger warten
   * - Wenn der Puffer schon gut gefüllt ist → langsamer nachladen
   */
  function currentIntervalMs(v) {
    let interval = settings.intervalSeconds * 1000;

    if (v && !v.paused) {
      interval *= PLAYING_INTERVAL_FACTOR;
    }

    // Wenn der letzte Sprung kaum etwas gebracht hat, nicht sofort wieder springen
    if (lastGain < 5) {
      interval *= 1.3;
    }

    // Je näher am Ziel, desto entspannter
    const ahead = v ? bufferedAhead(v) : 0;
    const ratio = ahead / Math.max(1, settings.targetSeconds);
    if (ratio > 0.7) interval *= 1.4;
    else if (ratio > 0.4) interval *= 1.15;

    return Math.round(interval);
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
      freezeCanvas = canvas;

      // Ein hängender Timeout darf das Bild nicht minutenlang einfrieren,
      // muss aber den regulären Puffer-Timeout überdauern.
      freezeTimer = setTimeout(removeFreezeFrame, Math.max(2000, settings.stepTimeoutMs + 1000));
    } catch {
      removeFreezeFrame();
    }
  }

  function removeFreezeFrame() {
    clearTimeout(freezeTimer);
    freezeTimer = null;
    if (freezeCanvas) {
      freezeCanvas.remove();
      freezeCanvas = null;
    }
  }

  /**
   * Ein einzelner Sprung: knapp über das Ende des geladenen Bereichs springen,
   * dort puffern lassen, zurück an die Ausgangsposition.
   */
  async function jumpOnce() {
    const v = currentVideo();
    if (!v || jumpInProgress) return false;
    if (!Number.isFinite(v.duration) || v.duration < MIN_VIDEO_SECONDS) return false;
    if (adPlaying()) return false;

    const origin = v.currentTime;
    const aheadBefore = bufferedAhead(v);
    const bufferEnd = origin + aheadBefore;
    const limit = v.duration - 1.5;

    const safeHop = currentHopSize(v);
    const appliedHop = Math.min(safeHop, limit - bufferEnd);
    if (appliedHop < 1) return false;
    const target = Math.min(bufferEnd + appliedHop, limit);

    jumpInProgress = true;
    reportBadge();
    const jumpStartedAt = Date.now();
    const wasMuted = v.muted;
    const wasPaused = v.paused;
    let holdMs = settings.stepTimeoutMs;
    let buffered = false;
    let abortedByPlay = false;
    let mutedByUs = false;
    try {
      if (settings.freezeFrame) showFreezeFrame(v);
      if (settings.quiet && !v.muted) {
        mutedByUs = true;
        v.muted = true;
      }
      suppressUserMarksUntil = Date.now() + SELF_ACTION_WINDOW_MS;
      expectSeekUntil = Date.now() + 1500;
      v.currentTime = target;
      holdMs = wasPaused ? settings.stepTimeoutMs : Math.min(settings.stepTimeoutMs, PLAYING_HOLD_MAX_MS);
      buffered = await waitForBuffer(v, target, holdMs, wasPaused ? () => !v.paused : null);
      abortedByPlay = wasPaused && !buffered && !v.paused;
      if (buffered && wasPaused) await sleep(200);
    } finally {
      // Alles, was jetzt an Events folgt, ist von uns erzeugt.
      suppressUserMarksUntil = Date.now() + SELF_ACTION_WINDOW_MS;

      const userSeeked = lastSeekAt > jumpStartedAt;
      if (v.isConnected) {
        // Hat der Nutzer während des Sprungs selbst gesprungen, seine Position nicht überschreiben.
        if (!userSeeked && Math.abs(v.currentTime - origin) > 0.35) {
          expectSeekUntil = Date.now() + 1500;
          v.currentTime = origin;
          // Erst das eingefrorene Bild entfernen, wenn die Rückspulung steht
          // und das neue Bild an der Ausgangsposition tatsächlich angezeigt wird.
          await waitForPosition(v, origin, 500);
          await waitForFrameAt(v, origin, FIRST_FRAME_TIMEOUT_MS);
        }
        if (wasPaused && !userSeeked && !v.paused) v.pause();
      }
      // Nur zurücksetzen, wenn der Nutzer während des Sprungs nicht selbst stummgeschaltet hat.
      if (mutedByUs && lastVolumeActionAt <= jumpStartedAt) v.muted = wasMuted;
      removeFreezeFrame();

      const aheadAfter = v.isConnected ? bufferedAhead(v) : aheadBefore;
      lastGain = buffered && !userSeeked ? aheadAfter - aheadBefore : 0;

      const base = effectiveHop === null ? settings.stepSeconds : effectiveHop;
      // Wurde nur wegen des sichtbaren Deckels oder eines Plays abgebrochen, ist
      // das kein Fehlschlag: die Weite bleibt erhalten statt halbiert zu werden.
      const cappedByVisibility =
        abortedByPlay || (!wasPaused && !buffered && holdMs < settings.stepTimeoutMs);
      lastJumpResult = buffered ? 'ok' : cappedByVisibility ? 'capped' : 'timeout';
      if (buffered && !userSeeked && lastGain > 1) {
        // Nur wachsen, wenn der Sprung tatsächlich in voller Länge ankam.
        if (Date.now() >= hopLockedUntil && appliedHop >= safeHop - 0.2) {
          effectiveHop = Math.min(settings.stepSeconds, base + HOP_GROWTH_STEP);
          hopLockedUntil = 0;
        }
      } else if (!cappedByVisibility) {
        // Kein Zugewinn oder Timeout → halbieren, aber nach einer Weile erholen.
        effectiveHop = Math.max(1, Math.round((base / 2) * 10) / 10);
        hopLockedUntil = Date.now() + HOP_RECOVERY_MS;
      }

      lastJumpAt = Date.now();
      jumpInProgress = false;
      reportBadge();
    }
    return buffered;
  }

  /**
   * Liefert null, wenn ein Sprung erlaubt ist, sonst den Grund (fürs Popup).
   */
  function blockReason() {
    if (!settingsLoaded) return 'loading';
    if (jumpInProgress || manualRunning) return 'busy';
    if (!settings.enabled) return 'off';
    if (!onWatchPage()) return 'not-watch';

    const v = currentVideo();
    if (!v || !Number.isFinite(v.duration) || v.duration < MIN_VIDEO_SECONDS) return 'no-video';
    if (adPlaying()) return 'ad';

    // Im Hintergrund-Tab oder bei weggescrolltem Video sieht niemand hin.
    const unseen = document.visibilityState === 'hidden' || !videoVisible;
    if (unseen && !settings.preloadUnseen) return 'hidden';
    if (v.readyState < 2) return 'not-ready';
    if (bufferedAhead(v) >= settings.targetSeconds) return 'target-reached';
    if (dataSaverActive()) return 'data-saver';
    // Kurz nach echter Nutzer-Aktion nichts machen (weniger störend)
    if (Date.now() - lastUserActionAt < USER_COOLDOWN_MS) return 'cooldown';
    // Standard: nicht in die laufende Wiedergabe springen (sichtbarer Ruckler).
    if (!v.paused && settings.pauseOnly && !unseen) return 'paused-only';
    if (v.paused && !settings.preloadWhilePaused) return 'paused-skip';
    if (Date.now() - lastJumpAt < currentIntervalMs(v)) return 'interval';
    return null;
  }

  function reportBadge() {
    const busy = jumpInProgress;
    if (busy === badgeBusy) return;
    badgeBusy = busy;
    try {
      chrome.runtime.sendMessage({ type: 'badge', busy }, () => void chrome.runtime.lastError);
    } catch {
      // Kein Hintergrund-Worker erreichbar (z. B. Testkontext).
    }
  }

  function tick() {
    const reason = blockReason();
    lastReason = reason || 'running';
    reportBadge();
    if (reason) return;
    // Rejections dürfen nicht als unbehandelte Promise-Fehler enden.
    jumpOnce().catch(() => {
      jumpInProgress = false;
      lastJumpAt = Date.now();
      lastJumpResult = 'error';
    });
  }

  /**
   * Füllt den Puffer auf Knopfdruck: pausiert bei laufender Wiedergabe, lädt
   * im unsichtbaren Pausenzustand nach und spielt danach automatisch weiter.
   */
  async function fillBuffer() {
    if (manualRunning || !onWatchPage()) return;
    const v = currentVideo();
    if (!v || adPlaying()) return;
    // Livestreams (duration = Infinity) und Kurzvideos lohnen sich nicht.
    if (!Number.isFinite(v.duration) || v.duration < MIN_VIDEO_SECONDS) return;

    manualRunning = true;
    // Ein altes Teilfüll-Ergebnis darf während des neuen Laufs nicht angezeigt werden.
    lastFill = null;
    const wasPlaying = !v.paused;
    const startedAt = Date.now();
    try {
      if (wasPlaying) {
        // Unser eigenes Pause-Event soll nicht als Nutzeraktion gelten.
        suppressUserMarksUntil = Date.now() + SELF_ACTION_WINDOW_MS;
        v.pause();
      }

      const deadline = startedAt + FILL_TIMEOUT_MS;
      for (let i = 0; i < 120; i++) {
        if (bufferedAhead(v) >= settings.targetSeconds) break;
        if (!v.isConnected || Date.now() > deadline) break;
        const ok = await jumpOnce();
        if (!ok) break;
        await sleep(250);
      }
    } finally {
      lastFill = {
        result: v.isConnected && bufferedAhead(v) >= settings.targetSeconds ? 'full' : 'partial',
        at: Date.now()
      };
      // Nur fortsetzen, wenn der Nutzer nicht selbst eingegriffen hat.
      const touchedByUser = lastUserActionAt > startedAt;
      if (wasPlaying && v.isConnected && v.paused && !v.ended && !touchedByUser) {
        suppressUserMarksUntil = Date.now() + SELF_ACTION_WINDOW_MS;
        const resumed = v.play();
        if (resumed && typeof resumed.then === 'function') {
          // Erst danach den Füllvorgang beenden: sonst kann der automatische
          // Vorlauf im Pausen-Moment einen Sprung starten und die Wiedergabe
          // sofort wieder anhalten.
          await Promise.race([resumed, sleep(800)]).catch(() => {});
        }
      }
      manualRunning = false;
    }
  }

  /* ------------------------------------------------------------------ Status */

  function status() {
    const v = currentVideo();
    // Beim Abspielen wird bewusst kleiner gesprungen; die Debug-Anzeige
    // soll die tatsächlich verwendete Weite zeigen.
    const hop = v
      ? currentHopSize(v)
      : effectiveHop === null
        ? settings.stepSeconds
        : effectiveHop;
    const base = {
      onWatchPage: onWatchPage(),
      enabled: settings.enabled,
      targetSeconds: settings.targetSeconds,
      jumpInProgress,
      manualPreload: manualRunning,
      effectiveHop: Math.round(hop * 10) / 10,
      hopLocked: Date.now() < hopLockedUntil,
      reason: lastReason,
      lastJump: lastJumpResult,
      videoVisible,
      dataSaver: dataSaverActive(),
      fillable: isFillable(v),
      full: Boolean(v) && bufferedAhead(v) >= settings.targetSeconds,
      lastFill
    };
    if (!v) return { ...base, hasVideo: false };

    return {
      ...base,
      hasVideo: true,
      paused: v.paused,
      currentTime: Math.round(v.currentTime),
      duration: Number.isFinite(v.duration) ? Math.round(v.duration) : 0,
      bufferedAhead: Math.round(bufferedAhead(v)),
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
      settings.enabled = Boolean(msg.value);
      chrome.storage.sync.set({ enabled: settings.enabled });
      sendResponse({ ok: true });
    }
  });

  /* ------------------------------------------------------------------- Start */

  function startTicker() {
    if (tickTimer) return;
    tickTimer = setInterval(tick, 1000);
  }

  function stopTicker() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function updateTicker() {
    if (onWatchPage()) {
      startTicker();
    } else {
      stopTicker();
    }
  }

  loadSettings();

  document.addEventListener('yt-navigate-finish', () => {
    currentVideo();
    // YouTube kann dasselbe <video>-Element für das nächste Video weiterverwenden;
    // die adaptive Sprungweite darf deshalb nicht vom vorherigen Video übernommen werden.
    effectiveHop = null;
    hopLockedUntil = 0;
    lastGain = 0;
    lastJumpResult = 'none';
    lastFill = null;
    lastReason = 'init';
    lastJumpAt = Date.now();
    lastUserActionAt = Date.now();
    updateTicker();
  });

  // Leichtgewichtiger Fallback
  setInterval(updateTicker, 8000);

  updateTicker();
})();
