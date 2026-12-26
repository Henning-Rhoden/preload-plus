/* Preload+ – Vorlade-Engine (v1.12.0)
 *
 * Enthält den Sprung an das Puffer-Ende, den manuellen Füll-Lauf, die
 * Statusanzeige und die Warnungen. Die Engine greift bewusst nicht direkt auf
 * das DOM zu: Video, Sichtbarkeit und Seitenerkennung kommen als Helfer von
 * content.js. Dadurch lässt sie sich mit einem nachgebauten Video testen.
 */
(() => {
  'use strict';

  const {
    bufferedAhead,
    bufferedAheadAt,
    bufferedTotal,
    isBuffered,
    bufferEvicted,
    hopSeconds,
    intervalMs,
    shouldResume,
    fillAction,
    canStartFill,
    jumpResult,
    bufferWarning,
    effectiveTargetSeconds,
    isTargetReached,
    nextNoGainStreak,
    shouldRestoreAfterHop,
    hopAdjustment,
    BUFFER_LIMIT_STREAK
  } = globalThis.YTPL;

  // Kürzere Videos lohnen sich nicht; Werbung und Livestreams werden ohnehin
  // gesondert erkannt.
  const MIN_VIDEO_SECONDS = 120;
  // Nach einer echten Nutzer-Interaktion (Seek/Play/Pause) kurz nichts machen.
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
  // Nach einer Verdrängung an der Abspielposition bekommt der Player bis zu
  // drei kleine Reparatur-Sprünge, um den Puffer dort wieder herzustellen.
  // Klappt das, wird das Vorladen an der Speichergrenze sauber beendet.
  const EVICTION_REPAIR_LIMIT = 3;
  const BUFFER_RECOVERY_MIN_SECONDS = 5;
  // Begrenzt den Canvas-Speicher auch auf 4K-Displays mit DPR 2.
  const MAX_FREEZE_PIXELS = 4_000_000;

  /**
   * Baut die Engine für einen Tab.
   *
   * ctx.state          gemeinsamer Laufzeitzustand aus content.js
   * ctx.currentVideo   liefert das aktuelle <video> (und räumt Zustand auf)
   * ctx.onWatchPage    true auf einer Watch-Seite
   * ctx.adPlaying      true, solange Werbung läuft
   * ctx.isUnseen       true, wenn Video oder Tab gerade nicht sichtbar ist
   * ctx.dataSaverActive true bei Datensparmodus/sehr langsamer Verbindung
   * ctx.reportBadge    meldet den aktuellen Badge-Zustand
   * ctx.sleep          Promise-basiertes Warten (in Tests ersetzbar)
   */
  function createPreload(ctx) {
    const {
      state,
      currentVideo,
      onWatchPage,
      adPlaying,
      isUnseen,
      dataSaverActive,
      reportBadge,
      sleep
    } = ctx;

    /* --------------------------------------------------------------- Video */

    /** Ob sich ein manuelles Füllen für dieses Video lohnt. */
    function isFillable(v) {
      return (
        Boolean(v) &&
        Number.isFinite(v.duration) &&
        v.duration >= MIN_VIDEO_SECONDS &&
        !adPlaying()
      );
    }

    async function waitForBuffer(v, time, timeoutMs, stopWhenPlaying) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (!v.isConnected) return false;
        if (isBuffered(v, time)) return true;
        // Der Player hat die Wiedergabe woandershin gesetzt (interner Seek,
        // Nutzer-Seek). Weiteres Warten am alten Ziel bringt nichts und würde
        // das Video nur länger an der falschen Position lassen.
        if (Math.abs(v.currentTime - time) > 5) return false;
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
     * currentTime allein reicht nicht: kurz danach kann noch das Bild der
     * fernen Position stehen. Ohne Overlay, im Hintergrund-Tab und ohne
     * Frame-Callbacks wird nicht gewartet.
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
          // Nur ein Frame nahe der Rücksprungposition zählt; ein noch
          // anstehendes Frame der fernen Position darf das Overlay nicht öffnen.
          if (Math.abs(meta.mediaTime - time) <= 1) finish();
          else v.requestVideoFrameCallback(check);
        };
        v.requestVideoFrameCallback(check);
      });
    }

    /* ------------------------------------------------------------- Preload */

    /**
     * Berechnet die aktuelle sichere Sprungweite. Bei laufender Wiedergabe
     * wird sie bewusst verkleinert, damit der Seek weniger auffällt.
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

    /* --------------------------------------------------------- Freeze-Frame */

    /**
     * Legt für die Dauer des Sprungs eine Canvas-Kopie des aktuellen Bildes
     * über das Video. Sonst wäre der Seek an das Puffer-Ende sichtbar.
     */
    function showFreezeFrame(v) {
      removeFreezeFrame();
      if (!document.body) return;

      const fullscreen = document.fullscreenElement;
      const host =
        fullscreen && fullscreen !== v && fullscreen.contains(v) ? fullscreen : document.body;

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

        const context = canvas.getContext('2d');
        if (!context) return;
        context.drawImage(v, 0, 0, canvas.width, canvas.height);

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

        // Das Standbild folgt Größen- und Layoutänderungen, damit es während
        // des kurzen Sprungs nicht neben dem Video steht.
        const updatePosition = () => {
          if (!canvas.isConnected) return;
          const next = v.getBoundingClientRect();
          canvas.style.left = `${next.left}px`;
          canvas.style.top = `${next.top}px`;
          canvas.style.width = `${next.width}px`;
          canvas.style.height = `${next.height}px`;
        };
        state.freezeUpdate = updatePosition;
        if (typeof window !== 'undefined') {
          window.addEventListener('resize', updatePosition);
          window.addEventListener('scroll', updatePosition, true);
        }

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
      if (state.freezeUpdate) {
        if (typeof window !== 'undefined') {
          window.removeEventListener('resize', state.freezeUpdate);
          window.removeEventListener('scroll', state.freezeUpdate, true);
        }
        state.freezeUpdate = null;
      }
      if (state.freezeCanvas) {
        state.freezeCanvas.remove();
        state.freezeCanvas = null;
      }
    }

    /* ---------------------------------------------------------------- Sprung */

    /**
     * Springt an die Ausgangsposition zurück, sofern der Nutzer nicht selbst
     * eine andere Position gewählt hat. Gibt true zurück, wenn zurückgesprungen
     * wurde.
     */
    async function restoreOrigin(v, { origin, target, jumpStartedAt }) {
      // Ein Player-interner Seek (Qualitätswechsel, Stream-Neustart) löst
      // kein echtes Nutzer-Eingabeereignis aus. Nur eine bestätigte Eingabe
      // an einer anderen Position darf den Rücksprung verhindern.
      const restore =
        v.isConnected &&
        shouldRestoreAfterHop({
          currentTime: v.currentTime,
          origin,
          target,
          userInputAt: state.lastUserInputAt,
          hopStartedAt: jumpStartedAt
        });
      if (!restore) return false;

      state.expectedSeek = { time: origin, until: Date.now() + 1500 };
      v.currentTime = origin;
      await waitForPosition(v, origin, 500);
      // Der Player kann einen Seek verwerfen (z. B. während eines
      // Segmentwechsels). Ein zweiter Versuch verhindert, dass das Video
      // am fernen Pufferpunkt stehen bleibt.
      if (v.isConnected && Math.abs(v.currentTime - origin) > 0.35) {
        v.currentTime = origin;
        await waitForPosition(v, origin, 500);
      }
      // Erst das eingefrorene Bild entfernen, wenn die Rückspulung steht
      // und das neue Bild an der Ausgangsposition tatsächlich angezeigt wird.
      await waitForFrameAt(v, origin, FIRST_FRAME_TIMEOUT_MS);
      return true;
    }

    /**
     * Verbucht das Ergebnis eines Sprungs: Zugewinn, Zähler, Sprungweite und
     * Diagnose. Erwartet, dass die Position bereits wiederhergestellt ist.
     */
    function recordHop({
      v,
      origin,
      aheadBefore,
      buffered,
      abortedByPlay,
      endClamped,
      restore,
      jumpStartedAt
    }) {
      const atOrigin = v.isConnected && Math.abs(v.currentTime - origin) <= 1;
      const userMovedAway = v.isConnected && !restore;
      const aheadAfter = atOrigin ? bufferedAhead(v) : aheadBefore;
      const evicted = bufferEvicted({ buffered, atOrigin, aheadBefore, aheadAfter });
      const normalSuccess = buffered && !evicted;
      state.lastGain =
        normalSuccess && !userMovedAway && atOrigin ? Math.max(0, aheadAfter - aheadBefore) : 0;

      const base = state.effectiveHop === null ? state.settings.stepSeconds : state.effectiveHop;
      state.lastJumpResult = jumpResult({ buffered, abortedByPlay });

      // Bei einer Verdrängung zuerst den Puffer an der Abspielposition
      // wiederherstellen, bevor das Vorladen endgültig an der Speichergrenze
      // endet. Sonst bliebe das Video an dieser Stelle unbuffert.
      let stopAtLimit = false;
      if (abortedByPlay || userMovedAway) {
        state.evictionSeen = false;
        state.evictionAttempts = 0;
      } else if (evicted) {
        state.evictionSeen = true;
        state.evictionAttempts = (state.evictionAttempts || 0) + 1;
        if (
          aheadAfter >= BUFFER_RECOVERY_MIN_SECONDS ||
          state.evictionAttempts >= EVICTION_REPAIR_LIMIT
        ) {
          stopAtLimit = true;
        }
      } else if (state.evictionSeen) {
        if (atOrigin && aheadAfter >= BUFFER_RECOVERY_MIN_SECONDS) {
          stopAtLimit = true;
        } else if (!buffered || aheadAfter < BUFFER_RECOVERY_MIN_SECONDS) {
          state.evictionAttempts = (state.evictionAttempts || 0) + 1;
          if (state.evictionAttempts >= EVICTION_REPAIR_LIMIT) stopAtLimit = true;
        }
      }
      if (stopAtLimit) {
        state.bufferLimit = true;
        state.evictionSeen = false;
        state.evictionAttempts = 0;
      }

      state.noGainStreak = nextNoGainStreak({
        buffered: normalSuccess,
        aborted: abortedByPlay || userMovedAway,
        streak: state.noGainStreak
      });
      if (!state.bufferLimit) {
        state.bufferLimit = state.noGainStreak >= BUFFER_LIMIT_STREAK;
      }

      const adjustment = hopAdjustment({
        buffered: normalSuccess,
        gained: state.lastGain,
        endClamped,
        abortedByPlay,
        userMovedAway
      });
      if (adjustment === 'grow') {
        if (Date.now() >= state.hopLockedUntil) {
          state.effectiveHop = Math.min(state.settings.stepSeconds, base + HOP_GROWTH_STEP);
          state.hopLockedUntil = 0;
        }
      } else if (adjustment === 'shrink') {
        // Kein Zugewinn oder Timeout → halbieren, aber nach einer Weile erholen.
        state.effectiveHop = Math.max(1, Math.round((base / 2) * 10) / 10);
        state.hopLockedUntil = Date.now() + HOP_RECOVERY_MS;
      }

      state.lastJumpAt = Date.now();
      state.lastJumpMs = Date.now() - jumpStartedAt;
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
      // An der Speichergrenze nicht weiter anspringen: Das verursachte sonst
      // ein endloses Vor- und Zurückspringen des Ladebalkens.
      if (state.bufferLimit) return 'skipped';

      const origin = v.currentTime;
      const aheadBefore = bufferedAhead(v);
      const bufferEnd = origin + aheadBefore;
      const limit = v.duration - 1.5;

      const safeHop = currentHopSize(v);
      const appliedHop = Math.min(safeHop, limit - bufferEnd);
      if (appliedHop < 1) return 'skipped';
      const target = Math.min(bufferEnd + appliedHop, limit);
      const endClamped = appliedHop < safeHop - 0.2;

      state.jumpOrigin = origin;
      state.jumpInProgress = true;
      state.jumpStartedAt = Date.now();
      reportBadge();
      const jumpStartedAt = state.jumpStartedAt;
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
      } catch (error) {
        state.lastJumpResult = 'error';
        throw error;
      } finally {
        // Aufräumen darf nie ausfallen: Auch wenn restoreOrigin oder recordHop
        // werfen, muss der Sprung beendet und das Overlay entfernt werden.
        // Sonst bleibt der Tab für immer auf "busy" blockiert.
        try {
          const restore = await restoreOrigin(v, { origin, target, jumpStartedAt });
          // Ein Nutzer-Play während des Sprungs darf nicht wieder pausiert werden.
          const userActed = state.lastUserActionAt > jumpStartedAt;
          if (wasPaused && restore && !userActed && !v.paused) {
            state.expectedPlayPause = { paused: true, until: Date.now() + SELF_ACTION_WINDOW_MS };
            v.pause();
          }
          // Nur zurücksetzen, wenn der Nutzer während des Sprungs nicht selbst stummgeschaltet hat.
          if (mutedByUs && state.lastVolumeActionAt <= jumpStartedAt) {
            state.suppressVolumeUntil = Date.now() + 300;
            v.muted = wasMuted;
          }
          recordHop({
            v,
            origin,
            aheadBefore,
            buffered,
            abortedByPlay,
            endClamped,
            restore,
            jumpStartedAt
          });
        } catch (error) {
          state.lastJumpResult = 'error';
          throw error;
        } finally {
          removeFreezeFrame();
          state.jumpInProgress = false;
          state.jumpOrigin = null;
          reportBadge();
        }
      }
      return state.lastJumpResult;
    }

    /** Liefert null, wenn ein Sprung erlaubt ist, sonst den Grund (fürs Popup). */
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
      // Nach einer Verdrängung darf die Reparatur auch anspringen, wenn der
      // Player an der Abspielposition gerade keine Daten mehr hat. An der
      // Speichergrenze bleibt der Grund sichtbar, auch bei readyState < 2.
      if (v.readyState < 2 && !state.evictionSeen && !state.bufferLimit) return 'not-ready';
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
      if (state.bufferLimit) return 'buffer-limit';
      if (dataSaverActive()) return 'data-saver';
      // Kurz nach echter Nutzer-Aktion nichts machen (weniger störend).
      if (Date.now() - state.lastUserActionAt < USER_COOLDOWN_MS) return 'cooldown';
      // "paused": nicht in die laufende Wiedergabe springen (sichtbarer Ruckler).
      // "always" hebt das auf; bei pausiertem Video wird immer vorgeladen, damit
      // kein Zustand mehr existiert, in dem automatisch gar nichts passiert.
      if (!v.paused && state.settings.preloadMode === 'paused' && !unseen) return 'paused-only';
      // Eine Reparatur nach einer Verdrängung darf sofort im nächsten Tick
      // laufen, damit der Puffer an der Abspielposition schnell wieder steht.
      if (!state.evictionSeen && Date.now() - state.lastJumpAt < currentIntervalMs(v)) {
        return 'interval';
      }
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

    /** Einmal pro Sekunde: prüfen, ob ein Sprung erlaubt ist. */
    function tick() {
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

    /* ---------------------------------------------------------------- Status */

    function status() {
      const v = currentVideo();
      // Während eines Sprungs steht currentTime am fernen Ziel. Die Anzeige soll
      // aber den Puffer an der Abspielposition zeigen, sonst fällt sie im Popup
      // bei jedem Sprung auf 0.
      const probeTime = state.jumpInProgress && state.jumpOrigin !== null ? state.jumpOrigin : null;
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
        lastFill: state.lastFill,
        // Diagnose im Popup: was der Browser mit dem Video macht.
        hopMs: state.lastJumpMs,
        noGain: state.noGainStreak
      };
      if (!v) return { ...base, hasVideo: false };

      return {
        ...base,
        hasVideo: true,
        paused: v.paused,
        currentTime: Math.round(probeTime === null ? v.currentTime : probeTime),
        duration: Number.isFinite(v.duration) ? Math.round(v.duration) : 0,
        bufferedAhead: Math.round(ahead),
        bufferedTotal: Math.round(bufferedTotal(v)),
        ready: v.readyState,
        network: v.networkState
      };
    }

    return Object.freeze({
      isFillable,
      currentHopSize,
      currentIntervalMs,
      jumpOnce,
      blockReason,
      currentBufferWarning,
      tick,
      fillBuffer,
      status,
      removeFreezeFrame
    });
  }

  globalThis.YTPPreload = Object.freeze({
    MIN_VIDEO_SECONDS,
    createPreload
  });
})();
