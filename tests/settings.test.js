'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadSettings } = require('./helpers');

const YTP = loadSettings();

test('DEFAULTS enthält alle Schlüssel und ist eingefroren', () => {
  const keys = Object.keys(YTP.DEFAULTS).sort();
  const sanitized = YTP.sanitize({});
  assert.deepEqual(Object.keys(sanitized).sort(), keys);
  assert.ok(keys.length >= 10);
  assert.ok(Object.isFrozen(YTP.DEFAULTS));
  assert.ok(Object.isFrozen(YTP));
});

test('sanitize({}) liefert exakt die Standardwerte', () => {
  assert.deepEqual({ ...YTP.sanitize({}) }, { ...YTP.DEFAULTS });
});

test('Zahlen werden geklemmt, gerundet und validiert', () => {
  assert.equal(YTP.sanitize({ targetSeconds: 1 }).targetSeconds, 30);
  assert.equal(YTP.sanitize({ targetSeconds: 99999 }).targetSeconds, 3600);
  assert.equal(YTP.sanitize({ targetSeconds: '180' }).targetSeconds, 180);
  assert.equal(YTP.sanitize({ targetSeconds: 180.6 }).targetSeconds, 181);
  assert.equal(YTP.sanitize({ targetSeconds: 'abc' }).targetSeconds, 240);
  assert.equal(YTP.sanitize({ targetSeconds: null }).targetSeconds, 240);
  assert.equal(YTP.sanitize({ stepSeconds: 0 }).stepSeconds, 1);
  assert.equal(YTP.sanitize({ stepSeconds: 99 }).stepSeconds, 30);
  assert.equal(YTP.sanitize({ intervalSeconds: 1 }).intervalSeconds, 2);
  assert.equal(YTP.sanitize({ intervalSeconds: 999 }).intervalSeconds, 120);
  assert.equal(YTP.sanitize({ stepTimeoutMs: 100 }).stepTimeoutMs, 3000);
  assert.equal(YTP.sanitize({ stepTimeoutMs: 999999 }).stepTimeoutMs, 60000);
});

test('Booleans und Sprache werden streng geprüft', () => {
  const s = YTP.sanitize({
    enabled: 'yes',
    quiet: 0,
    preloadUnseen: 1,
    respectDataSaver: null,
    language: 'fr'
  });
  assert.equal(s.enabled, YTP.DEFAULTS.enabled);
  assert.equal(s.quiet, YTP.DEFAULTS.quiet);
  assert.equal(s.preloadUnseen, YTP.DEFAULTS.preloadUnseen);
  assert.equal(s.respectDataSaver, YTP.DEFAULTS.respectDataSaver);
  assert.equal(s.language, 'auto');
  assert.equal(YTP.sanitize({ language: 'de' }).language, 'de');
  assert.equal(YTP.sanitize({ language: 'en' }).language, 'en');
  assert.equal(YTP.sanitize({ enabled: false }).enabled, false);
  assert.equal(YTP.sanitize({ preloadUnseen: true }).preloadUnseen, true);
});

test('preloadMode ist ein einziges, immer gültiges Modell', () => {
  assert.equal(YTP.DEFAULTS.preloadMode, 'paused');
  assert.equal(YTP.sanitize({}).preloadMode, 'paused');
  assert.equal(YTP.sanitize({ preloadMode: 'always' }).preloadMode, 'always');
  assert.equal(YTP.sanitize({ preloadMode: 'sometimes' }).preloadMode, 'paused');
  assert.equal(YTP.sanitize({ preloadMode: 1 }).preloadMode, 'paused');
  // Alte Speicherstände: pauseOnly === false war „auch beim Abspielen“.
  assert.equal(YTP.sanitize({ pauseOnly: false }).preloadMode, 'always');
  assert.equal(YTP.sanitize({ pauseOnly: true }).preloadMode, 'paused');
  // Die früher wirkungslose Kombination wird auf den Standard gezogen.
  assert.equal(
    YTP.sanitize({ pauseOnly: true, preloadWhilePaused: false }).preloadMode,
    'paused'
  );
  // Ein explizites Modell gewinnt gegen alte Schlüssel.
  assert.equal(
    YTP.sanitize({ preloadMode: 'paused', pauseOnly: false }).preloadMode,
    'paused'
  );
});

test('unbekannte Schlüssel und kaputte Eingaben werden verworfen', () => {
  const s = YTP.sanitize({ hack: 1, targetSeconds: 300 });
  assert.equal('hack' in s, false);
  assert.equal(s.targetSeconds, 300);
  assert.deepEqual({ ...YTP.sanitize(null) }, { ...YTP.DEFAULTS });
  assert.deepEqual({ ...YTP.sanitize('kaputt') }, { ...YTP.DEFAULTS });
  assert.deepEqual({ ...YTP.sanitize([1, 2]) }, { ...YTP.DEFAULTS });
});

test('clampNumber verhält sich wie erwartet', () => {
  assert.equal(YTP.clampNumber('10', 1, 30, 3), 10);
  assert.equal(YTP.clampNumber('', 1, 30, 3), 3);
  assert.equal(YTP.clampNumber(undefined, 1, 30, 3), 3);
  assert.equal(YTP.clampNumber('abc', 1, 30, 3), 3);
  assert.equal(YTP.clampNumber(0, 1, 30, 3), 1);
  assert.equal(YTP.clampNumber(100, 1, 30, 3), 30);
});

test('presetFor erkennt Presets und markiert Abweichungen als custom', () => {
  for (const name of Object.keys(YTP.PRESETS)) {
    assert.equal(YTP.presetFor(YTP.applyPreset(name)), name);
  }
  assert.equal(YTP.presetFor({}), 'normal');
  assert.equal(YTP.presetFor({ targetSeconds: 240 }), 'normal');
  assert.equal(YTP.presetFor({ targetSeconds: 241 }), 'custom');
  assert.equal(YTP.presetFor({ stepSeconds: 2 }), 'custom');
  assert.equal(YTP.presetFor({ preloadMode: 'always' }), 'custom');
  // Schalter außerhalb der Preset-Werte ändern die Zuordnung nicht.
  assert.equal(YTP.presetFor({ language: 'de', quiet: false }), 'normal');
});

test('Praxisgrenze liegt innerhalb der harten Grenzen', () => {
  assert.ok(YTP.PRACTICAL_TARGET_MAX_SECONDS >= YTP.LIMITS.targetSeconds.min);
  assert.ok(YTP.PRACTICAL_TARGET_MAX_SECONDS < YTP.LIMITS.targetSeconds.max);
});

test('jede Grenze ist sinnvoll (min < max)', () => {
  for (const [name, limit] of Object.entries(YTP.LIMITS)) {
    assert.ok(limit.min < limit.max, name);
  }
});

test('jedes Preset liegt innerhalb der harten Grenzen', () => {
  for (const [name, preset] of Object.entries(YTP.PRESETS)) {
    assert.ok(
      preset.targetSeconds >= YTP.LIMITS.targetSeconds.min &&
        preset.targetSeconds <= YTP.LIMITS.targetSeconds.max,
      `${name}: targetSeconds`
    );
    assert.ok(
      preset.stepSeconds >= YTP.LIMITS.stepSeconds.min &&
        preset.stepSeconds <= YTP.LIMITS.stepSeconds.max,
      `${name}: stepSeconds`
    );
    assert.ok(
      preset.intervalSeconds >= YTP.LIMITS.intervalSeconds.min &&
        preset.intervalSeconds <= YTP.LIMITS.intervalSeconds.max,
      `${name}: intervalSeconds`
    );
    assert.ok(
      preset.stepTimeoutMs >= YTP.LIMITS.stepTimeoutMs.min &&
        preset.stepTimeoutMs <= YTP.LIMITS.stepTimeoutMs.max,
      `${name}: stepTimeoutMs`
    );
  }
});
