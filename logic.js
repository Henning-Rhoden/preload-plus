/* Preload+ – Puffer- und Timing-Berechnungen (v1.9.1)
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

  const roundTenth = (value) => Math.round(value * 10) / 10;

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
    bufferedAhead,
    bufferedTotal,
    isBuffered,
    hopSeconds,
    intervalMs
  });
})();
