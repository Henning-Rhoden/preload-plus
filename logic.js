/* Preload+ – Puffer- und Timing-Berechnungen (v1.11.0)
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
    return Math.max(0, Number(ahead) || 0) + TARGET_TOLERANCE_SECONDS >= target;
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
    effectiveTargetSeconds,
    isTargetReached,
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
    bufferWarning
  });
})();
