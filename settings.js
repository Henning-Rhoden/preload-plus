/* Preload+ – gemeinsame Einstellungen (v1.12.0)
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
    preset: 'normal',
    targetSeconds: 240,
    stepSeconds: 3,
    intervalSeconds: 6,
    quiet: true,
    freezeFrame: true,
    // Ein einziges Modell: "paused" (nur bei pausiertem Video) oder "always"
    // (auch während der Wiedergabe). Es gibt keine Kombination mehr, die
    // automatisches Vorladen still abschaltet.
    preloadMode: 'paused',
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

  /** Voreinstellungen: nur die Werte, die der Nutzer typischerweise ändert. */
  const PRESETS = Object.freeze({
    conservative: Object.freeze({
      targetSeconds: 180,
      stepSeconds: 2,
      intervalSeconds: 10,
      preloadMode: 'paused',
      preloadUnseen: false,
      stepTimeoutMs: 10000
    }),
    normal: Object.freeze({
      targetSeconds: 240,
      stepSeconds: 3,
      intervalSeconds: 6,
      preloadMode: 'paused',
      preloadUnseen: false,
      stepTimeoutMs: 12000
    }),
    aggressive: Object.freeze({
      targetSeconds: 300,
      stepSeconds: 4,
      intervalSeconds: 4,
      preloadMode: 'always',
      preloadUnseen: true,
      stepTimeoutMs: 15000
    })
  });

  function clampNumber(value, min, max, fallback) {
    if (value === null || value === undefined) return fallback;
    if (typeof value === 'string' && value.trim() === '') return fallback;
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  /**
   * Löst das einzige Vorlade-Modell auf. Gültige neue Werte haben Vorrang;
   * ältere Speicherstände mit pauseOnly/preloadWhilePaused werden übernommen.
   * Die frühere Kombination „nur Pause aus“ + „Nachladen bei Pause aus“ war
   * wirkungslos und landet deshalb auf dem Standard.
   */
  function resolvePreloadMode(input) {
    if (input.preloadMode === 'paused' || input.preloadMode === 'always') {
      return input.preloadMode;
    }
    // `pauseOnly: false` bedeutete früher „auch während der Wiedergabe“.
    return input.pauseOnly === false ? 'always' : DEFAULTS.preloadMode;
  }

  /**
   * Nimmt beliebige (auch unvollständige oder manipulierte) Werte aus dem
   * Storage und liefert immer einen vollständigen, gültigen Settings-Satz.
   */
  function sanitize(raw) {
    const input = raw && typeof raw === 'object' ? raw : {};
    const merged = { ...DEFAULTS, ...input };
    const preset = ['conservative', 'normal', 'aggressive', 'custom'].includes(merged.preset)
      ? merged.preset
      : DEFAULTS.preset;

    return {
      language: ['auto', 'de', 'en'].includes(merged.language) ? merged.language : DEFAULTS.language,
      enabled: typeof merged.enabled === 'boolean' ? merged.enabled : DEFAULTS.enabled,
      preset,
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
      preloadMode: resolvePreloadMode(input),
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

  /** Liefert die Werte eines Presets (ohne language/enabled/quiet/freezeFrame). */
  function applyPreset(name) {
    const base = PRESETS[name];
    if (!base) return null;
    return { ...base, preset: name };
  }

  // Nur diese Werte gehören zu einem Preset; Schalter wie Sprache oder Ton
  // dürfen die Preset-Erkennung nicht beeinflussen.
  const PRESET_KEYS = Object.freeze([
    'targetSeconds',
    'stepSeconds',
    'intervalSeconds',
    'preloadMode',
    'preloadUnseen',
    'stepTimeoutMs'
  ]);

  /**
   * Ermittelt anhand der tatsächlichen Werte das passende Preset.
   * Weicht ein preset-relevanter Wert ab, gilt "custom".
   */
  function presetFor(raw) {
    const settings = sanitize(raw);
    for (const [name, preset] of Object.entries(PRESETS)) {
      if (PRESET_KEYS.every((key) => settings[key] === preset[key])) return name;
    }
    return 'custom';
  }

  globalThis.YTP = Object.freeze({
    DEFAULTS,
    LIMITS,
    PRESETS,
    PRESET_KEYS,
    PRACTICAL_TARGET_MAX_SECONDS,
    clampNumber,
    sanitize,
    applyPreset,
    presetFor
  });
})();
