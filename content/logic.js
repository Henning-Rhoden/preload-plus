/* Preload+ – Puffer- und Timing-Berechnungen (v1.12.0)
 *
 * Wird als Content-Script VOR content.js geladen. Die Datei enthält bewusst
 * nur reine Funktionen ohne DOM-, Timer- oder chrome.*-Zugriff, damit die
 * Werte in Node getestet werden können.
 */
(() => {
  'use strict';

  // Bei laufender Wiedergabe kleinere Sprünge und längere Pausen
  const PLAYING_HOP_FACTOR = 0.7;
  const PLAYING_INTERVAL_FACTOR = 1.6;
  // Hintergrund: etwas vorsichtiger (größere Intervalle, kleinere Hops)
  const UNSEEN_HOP_FACTOR = 0.7;
  const UNSEEN_INTERVAL_FACTOR = 1.8;
  // Adaptive Pausen
  const LOW_GAIN_SECONDS = 5;
  const LOW_GAIN_FACTOR = 1.3;
  const NEAR_TARGET_RATIO = 0.7;
  const NEAR_TARGET_FACTOR = 1.4;
  const MID_TARGET_RATIO = 0.4;
  const MID_TARGET_FACTOR = 1.15;
  // So viele Timeouts in Folge darf das manuelle Füllen mit kleinerer Weite
  // erneut versuchen, bevor es aufgibt.
  const FILL_MAX_TIMEOUTS = 4;
  // Ein laufender Sprung hält den Hintergrund-Worker nicht am Leben. Damit der
  // Badge-Punkt nach einem Worker-Neustart nicht dauerhaft verschwindet, sendet
  // der Content-Script während eines Sprungs in diesem Abstand ein Lebenszeichen.
  const BADGE_HEARTBEAT_MS = 10000;
  // Ab hier gilt der Puffer bei laufender Wiedergabe als knapp.
  const LOW_BUFFER_SECONDS = 15;
  // Ein kurzes Stocken (z. B. beim Nachladen eines Segments) ist normal; erst
  // wenn es länger anhält, wird daraus eine Warnung.
  const STALL_GRACE_MS = 1200;
  // So viele Sprünge ohne Pufferzuwachs in Folge deuten auf die Speichergrenze
  // des Browsers hin. Das ist absichtlich nur eine vorsichtige Heuristik, denn
  // auch ein langsames Netz oder ein Segmentfehler kann einen Sprung scheitern
  // lassen.
  const BUFFER_LIMIT_STREAK = 3;
  // Kleine Rundungs- und Timing-Ungenauigkeiten sollen nicht als "noch nicht
  // voll" gelten, wenn der Puffer praktisch am Ziel liegt.
  const TARGET_TOLERANCE_SECONDS = 0.5;
  // Am Videoende lohnt sich kein weiterer Sprung mehr, wenn nur noch so wenig
  // Laufzeit übrig ist. Sonst versucht der Ticker jede Sekunde einen Sprung,
  // der sofort als "skipped" zurückkommt.
  const END_TOLERANCE_SECONDS = 1.5;
  // Ab diesem Verlust des Puffers an der Abspielposition gilt der Puffer als
  // vom Browser verdrängt (Speichergrenze).
  const EVICTION_TOLERANCE_SECONDS = 1;

  const roundTenth = (value) => Math.round(value * 10) / 10;

  /**
   * Am Videoende gibt es kein "dahinter" mehr. Das Ziel wird deshalb auf die
   * tatsächlich verbleibende Laufzeit begrenzt; sonst würde die Erweiterung
   * einen Puffer anstreben, den das Video gar nicht hergeben kann.
   *
   * Bei fehlenden oder unplausiblen Zeitwerten bleibt das eingestellte Ziel
   * unverändert, damit ein kurzer Ladezustand nicht versehentlich als
   * "Puffer voll" erscheint.
   */
  function effectiveTargetSeconds({ targetSeconds, duration, currentTime }) {
    const target = Math.max(0, Number(targetSeconds) || 0);
    if (!Number.isFinite(duration) || duration <= 0) return target;
    const current = Number.isFinite(currentTime) ? Math.max(0, currentTime) : 0;
    const remaining = Math.max(0, duration - current);
    return Math.min(target, remaining);
  }

  /** Ob der Puffer das (ggf. am Videoende begrenzte) Ziel erreicht hat. */
  function isTargetReached({ targetSeconds, duration, currentTime, bufferedAhead: ahead }) {
    const target = effectiveTargetSeconds({ targetSeconds, duration, currentTime });
    const buffered = Math.max(0, Number(ahead) || 0);
    if (buffered + TARGET_TOLERANCE_SECONDS >= target) return true;
    // Ein Rest von weniger als END_TOLERANCE_SECONDS ist kein sinnvolles Ziel
    // mehr; ein Sprung dorthin würde sofort als "skipped" enden.
    if (Number.isFinite(duration) && duration > 0) {
      const current = Number.isFinite(currentTime) ? Math.max(0, currentTime) : 0;
      if (Math.max(0, duration - current) - buffered <= END_TOLERANCE_SECONDS) return true;
    }
    return false;
  }

  /**
   * Zählt Sprünge ohne Pufferzuwachs in Folge. Ein Abbruch durch den Nutzer
   * oder ein sichtbarkeitsbedingter Abbruch ist kein Hinweis auf das
   * Browserlimit und setzt die Zählung deshalb zurück.
   */
  function nextNoGainStreak({ buffered = false, aborted = false, streak = 0 }) {
    if (buffered || aborted) return 0;
    return Math.max(0, Number(streak) || 0) + 1;
  }

  /**
   * Der Browser hat den Puffer an der Abspielposition verdrängt? Ein Sprung
   * kann trotzdem als "gebuffert" enden, wenn das Ziel geladen wurde, während
   * der alte Bereich um die Abspielposition herum verschwindet. Das ist ein
   * klares Zeichen für die Speichergrenze und darf nicht als Erfolg zählen.
   */
  function bufferEvicted({
    buffered = false,
    atOrigin = false,
    aheadBefore = 0,
    aheadAfter = 0,
    tolerance = EVICTION_TOLERANCE_SECONDS
  } = {}) {
    if (!buffered || !atOrigin) return false;
    return Math.max(0, Number(aheadBefore) || 0) - Math.max(0, Number(aheadAfter) || 0) > tolerance;
  }

  /** Puffer voraus an einer beliebigen Position (nicht nur currentTime). */
  function bufferedAheadAt(v, time) {
    const ranges = v.buffered;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) - 0.25 <= time && ranges.end(i) > time) {
        return Math.max(0, ranges.end(i) - time);
      }
    }
    return 0;
  }

  function bufferedAhead(v) {
    return bufferedAheadAt(v, v.currentTime);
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

  /**
   * Aktuelle sichere Sprungweite. Effektivwert hat Vorrang; bei laufender
   * Wiedergabe und im Hintergrund wird sie verkleinert.
   */
  function hopSeconds({ stepSeconds, effectiveHop, paused, unseen, preloadUnseen }) {
    const base = effectiveHop === null || effectiveHop === undefined ? stepSeconds : effectiveHop;
    let hop = base;
    if (!paused) hop = Math.max(1, roundTenth(base * PLAYING_HOP_FACTOR));
    if (unseen && preloadUnseen) hop = Math.max(1, roundTenth(hop * UNSEEN_HOP_FACTOR));
    return hop;
  }

  /**
   * Ob nach einem manuellen Füllen automatisch weitergespielt werden soll:
   * nur wenn das Video vorher lief, jetzt pausiert ist, nicht am Ende steht
   * und der Nutzer während des Laufs nichts selbst gemacht hat.
   */
  function shouldResume({ wasPlaying, paused, ended, touchedByUser }) {
    return Boolean(wasPlaying) && Boolean(paused) && !ended && !touchedByUser;
  }

  /**
   * Nächster Schritt im manuellen Füll-Lauf. Ein Timeout hat die Sprungweite
   * bereits halbiert; weiterversucht wird nur, solange sie schrumpft oder
   * Puffer dazukommt – sonst würde der Lauf nur Zeit verbrennen.
   */
  function fillAction({ result, shrank, grew, timeouts, userActed = false }) {
    if (userActed) return 'stop';
    if (result === 'ok') return 'continue';
    if (result !== 'timeout') return 'stop';
    if (!shrank && !grew) return 'stop';
    if (timeouts > FILL_MAX_TIMEOUTS) return 'stop';
    return 'retry';
  }

  /**
   * Ein manueller Fülllauf darf weder einen anderen Lauf noch einen laufenden
   * Sprung überlappen. Sonst liefert jumpOnce sofort 'skipped' und der Lauf
   * endet mit einem irreführenden Teilergebnis.
   */
  function canStartFill({ manualRunning, jumpInProgress, onWatchPage }) {
    return !manualRunning && !jumpInProgress && Boolean(onWatchPage);
  }

  /**
   * Badge-Nachrichten werden bei Zustandswechseln gesendet und während eines
   * laufenden Sprungs zusätzlich als Heartbeat. So überlebt der Punkt einen
   * Neustart des MV3-Workers, ohne dass ein alter Punkt ewig stehen bleibt.
   */
  function shouldSendBadge({ busy, low, lastBusy, lastLow, lastSentAt, now }) {
    const working = Boolean(busy);
    // Rot (Füllen) hat Vorrang vor Orange (knapper Puffer/Stocken).
    const warning = Boolean(low) && !working;
    if (working !== Boolean(lastBusy) || warning !== Boolean(lastLow)) return true;
    return (working || warning) && now - lastSentAt >= BADGE_HEARTBEAT_MS;
  }

  /**
   * Klassifiziert das Ergebnis eines Sprungs. Nur ein tatsächlicher Nutzer-Play
   * ist ein sichtbarkeitsbedingter Abbruch; ein Timeout während der Wiedergabe
   * wird wie jeder andere Timeout behandelt und halbiert die Sprungweite.
   */
  function jumpResult({ buffered = false, abortedByPlay = false } = {}) {
    if (buffered) return 'ok';
    return abortedByPlay ? 'capped' : 'timeout';
  }

  /**
   * Prüft, ob ein Seek-Ereignis zu einem erwarteten eigenen Seek passt. So muss
   * ein Nutzer-Seek nicht über ein breites Zeitfenster unterdrückt werden.
   */
  function isExpectedSeek({
    expectedTime,
    expectedUntil,
    currentTime,
    now,
    tolerance = 0.75
  } = {}) {
    if (!Number.isFinite(expectedTime) || !Number.isFinite(expectedUntil)) return false;
    if (!Number.isFinite(currentTime) || !Number.isFinite(now)) return false;
    if (now > expectedUntil) return false;
    return Math.abs(currentTime - expectedTime) <= tolerance;
  }

  /**
   * Entscheidet, ob nach einem Sprung an die Ausgangsposition zurückgesprungen
   * werden muss. Während eines Sprungs löst auch der Player selbst gelegentlich
   * einen Seek aus (Qualitätswechsel, Stream-Neustart). Solche internen Seeks
   * dürfen den Rücksprung nicht verhindern – sonst bleibt das Video am fernen
   * Pufferpunkt stehen und wirkt wie ein großer Sprung. Nur eine echte
   * Nutzereingabe (Tastatur, Zeiger) seit Beginn des Sprungs zählt als Grund,
   * die Position des Nutzers zu respektieren.
   */
  function shouldRestoreAfterHop({
    currentTime,
    origin,
    target,
    userInputAt = 0,
    hopStartedAt = 0,
    tolerance = 0.35,
    targetTolerance = 3
  } = {}) {
    if (!Number.isFinite(currentTime) || !Number.isFinite(origin) || !Number.isFinite(target)) {
      return false;
    }
    // Steht die Wiedergabe bereits an der Ausgangsposition, gibt es nichts zu tun.
    if (Math.abs(currentTime - origin) <= tolerance) return false;
    const userInput = Number(userInputAt) > Number(hopStartedAt);
    const nearHopTarget = Math.abs(currentTime - target) <= targetTolerance;
    // Eine bestätigte Nutzereingabe an einer anderen Position gewinnt immer.
    if (userInput && !nearHopTarget) return false;
    // Ein Rückspulen vor die Ausgangsposition ist ein Nutzer-Seek, auch wenn
    // kein Eingabeereignis erfasst wurde (z. B. Tastatur im Player). Ein
    // player-interner Seek springt dagegen nach vorn an das Puffer-Ende.
    if (currentTime < origin - 1) return false;
    return true;
  }

  /**
   * Wie sich die Sprungweite nach einem Sprung verhält. Ein Sprung, der nur
   * durch das Videoende begrenzt war, ist kein Fehlschlag; ein Nutzer-Seek
   * ebenfalls nicht. Nur ein echter Timeout oder ein Puffer ohne Zuwachs
   * halbiert die Weite.
   */
  function hopAdjustment({
    buffered = false,
    gained = 0,
    endClamped = false,
    abortedByPlay = false,
    userMovedAway = false
  } = {}) {
    if (abortedByPlay || userMovedAway) return 'keep';
    if (buffered && Number(gained) > 1 && !endClamped) return 'grow';
    if (endClamped) return 'keep';
    return 'shrink';
  }

  /**
   * Prüft, ob die aktuelle Adresse eine Desktop-Watch-Seite ist. Reine
   * Funktion, damit die Seitenerkennung ohne DOM getestet werden kann.
   */
  function isWatchLocation({ hostname, pathname, search } = {}) {
    if (hostname !== 'www.youtube.com' && hostname !== 'youtube.com') return false;
    if (pathname !== '/watch') return false;
    const query = String(search || '').replace(/^\?/, '');
    return query.split('&').some((part) => part === 'v' || part.startsWith('v='));
  }

  /**
   * Datensparmodus oder sehr langsame Verbindung? "slow-2g" und "2g" gelten
   * als gedrosselt; fehlende Verbindungsdaten bedeuten "nicht aktiv".
   */
  function isDataSaverActive({ respectDataSaver, saveData, effectiveType } = {}) {
    if (!respectDataSaver) return false;
    if (saveData) return true;
    return effectiveType === 'slow-2g' || effectiveType === '2g';
  }

  /**
   * Ordnet ein Play-/Pause-Ereignis zu: erwartete eigene Aktion oder echte
   * Nutzereingabe. Nur dafür ist das Zeitfenster gedacht.
   */
  function classifyPlayPause({ expectedPlayPause, paused, now } = {}) {
    if (
      expectedPlayPause &&
      expectedPlayPause.paused === Boolean(paused) &&
      now <= expectedPlayPause.until
    ) {
      return 'expected';
    }
    return 'user';
  }

  /**
   * Ordnet ein Seek-Ereignis zu: 'expected' (eigener Sprung), 'internal'
   * (Player-interner Seek während eines Sprungs) oder 'user'. Nur ein
   * bestätigter Nutzer-Seek oder ein Rückspulen vor die Ausgangsposition zählt
   * als Nutzeraktion.
   */
  function classifySeek({
    expectedSeek,
    currentTime,
    now,
    jumpInProgress,
    userInput,
    origin
  } = {}) {
    if (
      expectedSeek &&
      isExpectedSeek({
        expectedTime: expectedSeek.time,
        expectedUntil: expectedSeek.until,
        currentTime,
        now
      })
    ) {
      return 'expected';
    }
    const rewound = Number.isFinite(origin) && currentTime < origin - 1;
    if (jumpInProgress && !userInput && !rewound) return 'internal';
    return 'user';
  }

  /**
   * Ein Tastendruck oder Klick in einem Formularfeld ist keine Player-Eingabe.
   * Tippen in Kommentar-, Such- oder anderen Eingabefeldern darf einen
   * laufenden Sprung nicht als Nutzereingabe werten.
   */
  function isEditableTarget({ tagName, isContentEditable } = {}) {
    const tag = String(tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return Boolean(isContentEditable);
  }

  /**
   * Eine Warnung ist nur sinnvoll, solange die Wiedergabe tatsächlich läuft.
   * Pausiert der Nutzer, ist ein kleiner Puffer gewollt; während eines eigenen
   * Sprungs wären knapper Puffer und Stocken falsche Alarme.
   */
  function bufferWarning({
    enabled = true,
    bufferedAhead: ahead,
    playing,
    tabPaused,
    jumpInProgress,
    stalled
  }) {
    if (!enabled || tabPaused || jumpInProgress || !playing) return 'none';
    if (stalled) return 'stalled';
    if (ahead < LOW_BUFFER_SECONDS) return 'low';
    return 'none';
  }

  /**
   * Adaptives Intervall: länger bei Wiedergabe, nach wenig Zugewinn, nahe am
   * Ziel und im Hintergrund.
   */
  function intervalMs({
    intervalSeconds,
    paused,
    lastGain,
    ahead,
    targetSeconds,
    unseen,
    preloadUnseen
  }) {
    let interval = intervalSeconds * 1000;

    if (!paused) interval *= PLAYING_INTERVAL_FACTOR;
    if (lastGain < LOW_GAIN_SECONDS) interval *= LOW_GAIN_FACTOR;

    const ratio = ahead / Math.max(1, targetSeconds);
    if (ratio > NEAR_TARGET_RATIO) interval *= NEAR_TARGET_FACTOR;
    else if (ratio > MID_TARGET_RATIO) interval *= MID_TARGET_FACTOR;

    if (unseen && preloadUnseen) interval *= UNSEEN_INTERVAL_FACTOR;

    return Math.round(interval);
  }

  globalThis.YTPL = Object.freeze({
    PLAYING_HOP_FACTOR,
    PLAYING_INTERVAL_FACTOR,
    UNSEEN_HOP_FACTOR,
    UNSEEN_INTERVAL_FACTOR,
    FILL_MAX_TIMEOUTS,
    BADGE_HEARTBEAT_MS,
    LOW_BUFFER_SECONDS,
    STALL_GRACE_MS,
    BUFFER_LIMIT_STREAK,
    TARGET_TOLERANCE_SECONDS,
    END_TOLERANCE_SECONDS,
    EVICTION_TOLERANCE_SECONDS,
    effectiveTargetSeconds,
    bufferEvicted,
    isTargetReached,
    shouldRestoreAfterHop,
    hopAdjustment,
    nextNoGainStreak,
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
    isWatchLocation,
    isDataSaverActive,
    classifyPlayPause,
    classifySeek,
    isEditableTarget,
    bufferWarning
  });
})();
