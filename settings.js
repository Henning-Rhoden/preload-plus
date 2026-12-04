/* Preload+ – gemeinsame Einstellungen (v1.7.2)
 *
 * Wird als Content-Script VOR content.js geladen und außerdem von
 * popup.html und options.html per <script> eingebunden. Dadurch gibt es
 * die Standardwerte und Grenzen nur noch an einer Stelle.
 */
(() => {
  'use strict';

  const DEFAULTS = Object.freeze({
    language: 'auto',
    enabled: true,
    targetSeconds: 240,
    stepSeconds: 3,
    intervalSeconds: 6,
    quiet: true,
    freezeFrame: true,
    pauseOnly: true,
    preloadWhilePaused: true,
    preloadUnseen: false,
    respectDataSaver: true,
    stepTimeoutMs: 12000
  });

  const LIMITS = Object.freeze({
    targetSeconds: { min: 30, max: 3600 },
    stepSeconds: { min: 1, max: 30 },
    intervalSeconds: { min: 2, max: 120 },
    stepTimeoutMs: { min: 3000, max: 60000 }
  });

  // Ab hier kappt Chromium den Video-Puffer ohnehin (150 MB ≈ 5 min bei 1080p).
  // Mehr geht nur mit angehobenen Startparametern; die Optionsseite warnt davor.
  const PRACTICAL_TARGET_MAX_SECONDS = 300;

  function clampNumber(value, min, max, fallback) {
    if (value === null || value === undefined) return fallback;
    if (typeof value === 'string' && value.trim() === '') return fallback;
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  /**
   * Nimmt beliebige (auch unvollständige oder manipulierte) Werte aus dem
   * Storage und liefert immer einen vollständigen, gültigen Settings-Satz.
   */
  function sanitize(raw) {
    const merged = { ...DEFAULTS, ...(raw && typeof raw === 'object' ? raw : {}) };
    return {
      language: ['auto', 'de', 'en'].includes(merged.language) ? merged.language : DEFAULTS.language,
      enabled: typeof merged.enabled === 'boolean' ? merged.enabled : DEFAULTS.enabled,
      targetSeconds: Math.round(
        clampNumber(
          merged.targetSeconds,
          LIMITS.targetSeconds.min,
          LIMITS.targetSeconds.max,
          DEFAULTS.targetSeconds
        )
      ),
      stepSeconds: Math.round(
        clampNumber(
          merged.stepSeconds,
          LIMITS.stepSeconds.min,
          LIMITS.stepSeconds.max,
          DEFAULTS.stepSeconds
        )
      ),
      intervalSeconds: Math.round(
        clampNumber(
          merged.intervalSeconds,
          LIMITS.intervalSeconds.min,
          LIMITS.intervalSeconds.max,
          DEFAULTS.intervalSeconds
        )
      ),
      quiet: typeof merged.quiet === 'boolean' ? merged.quiet : DEFAULTS.quiet,
      freezeFrame:
        typeof merged.freezeFrame === 'boolean' ? merged.freezeFrame : DEFAULTS.freezeFrame,
      pauseOnly: typeof merged.pauseOnly === 'boolean' ? merged.pauseOnly : DEFAULTS.pauseOnly,
      preloadWhilePaused:
        typeof merged.preloadWhilePaused === 'boolean'
          ? merged.preloadWhilePaused
          : DEFAULTS.preloadWhilePaused,
      preloadUnseen:
        typeof merged.preloadUnseen === 'boolean'
          ? merged.preloadUnseen
          : DEFAULTS.preloadUnseen,
      respectDataSaver:
        typeof merged.respectDataSaver === 'boolean'
          ? merged.respectDataSaver
          : DEFAULTS.respectDataSaver,
      stepTimeoutMs: Math.round(
        clampNumber(
          merged.stepTimeoutMs,
          LIMITS.stepTimeoutMs.min,
          LIMITS.stepTimeoutMs.max,
          DEFAULTS.stepTimeoutMs
        )
      )
    };
  }

  globalThis.YTP = Object.freeze({
    DEFAULTS,
    LIMITS,
    PRACTICAL_TARGET_MAX_SECONDS,
    clampNumber,
    sanitize
  });
})();
