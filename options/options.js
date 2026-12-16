/* Preload+ – Einstellungen (v1.12.0)
 * Standardwerte, Grenzen und Validierung kommen aus settings.js.
 */

const {
  DEFAULTS,
  LIMITS,
  PRESETS,
  PRACTICAL_TARGET_MAX_SECONDS,
  sanitize,
  clampNumber,
  applyPreset,
  presetFor
} = globalThis.YTP;
const { t } = globalThis.I18N;

const field = (id) => document.getElementById(id);
const statusLine = field('status');
const targetWarning = field('target-warning');

const version = chrome.runtime.getManifest().version;
for (const element of document.querySelectorAll('#version, #version-foot')) {
  element.textContent = `v${version}`;
}

field('open-about').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('options/about.html') });
});

const MINUTES = {
  min: LIMITS.targetSeconds.min / 60,
  max: LIMITS.targetSeconds.max / 60
};
const TIMEOUT_SECONDS = {
  min: LIMITS.stepTimeoutMs.min / 1000,
  max: LIMITS.stepTimeoutMs.max / 1000
};

/** Grenzen nur aus settings.js in die Formularfelder übernehmen. */
function applyLimitsToForm() {
  const target = field('targetMinutes');
  target.min = String(MINUTES.min);
  target.max = String(MINUTES.max);
  target.step = '0.001';

  const step = field('stepSeconds');
  step.min = String(LIMITS.stepSeconds.min);
  step.max = String(LIMITS.stepSeconds.max);
  step.step = '1';

  const interval = field('intervalSeconds');
  interval.min = String(LIMITS.intervalSeconds.min);
  interval.max = String(LIMITS.intervalSeconds.max);
  interval.step = '1';

  const timeout = field('stepTimeoutSeconds');
  timeout.min = String(TIMEOUT_SECONDS.min);
  timeout.max = String(TIMEOUT_SECONDS.max);
  timeout.step = '0.001';
}

let saveTimer = null;
let statusTimer = null;
let pendingExternal = false;

function updateTargetWarning() {
  if (!targetWarning) return;
  const minutes = Number(field('targetMinutes').value);
  const tooLarge = Number.isFinite(minutes) && minutes * 60 > PRACTICAL_TARGET_MAX_SECONDS;
  targetWarning.hidden = !tooLarge;
}

let editing = false;

/**
 * Übernimmt gespeicherte Werte, ohne ein Feld zu verlieren, in dem der Nutzer
 * schon tippt (der Storage-Callback kann nach dem ersten Fokus eintreffen).
 */
function applyStoredSettings(stored) {
  const active = document.activeElement;
  const keep =
    active && active.id && active.matches('input, select')
      ? { id: active.id, value: active.value, checked: active.checked }
      : null;
  toForm(sanitize(stored));
  if (!keep) return;
  const element = field(keep.id);
  if (!element) return;
  if (element.type === 'checkbox') element.checked = keep.checked;
  else element.value = keep.value;
}

function toForm(settings) {
  field('language').value = settings.language;
  field('enabled').checked = Boolean(settings.enabled);
  // Immer aus den Werten ableiten: Ein gespeichertes "custom" kann sonst von
  // den tatsächlichen Werten abweichen und bei der nächsten Eingabe springen.
  if (field('preset')) field('preset').value = presetFor(settings);
  // Drei Nachkommastellen erhalten auch krumme Altwerte, statt sie beim
  // nächsten Speichern still zu verändern.
  field('targetMinutes').value = String(Math.round((settings.targetSeconds / 60) * 1000) / 1000);
  field('stepSeconds').value = String(settings.stepSeconds);
  field('intervalSeconds').value = String(settings.intervalSeconds);
  field('stepTimeoutSeconds').value = String(Math.round(settings.stepTimeoutMs) / 1000);
  field('quiet').checked = Boolean(settings.quiet);
  field('freezeFrame').checked = Boolean(settings.freezeFrame);
  field('preloadMode').value = settings.preloadMode;
  field('preloadUnseen').checked = Boolean(settings.preloadUnseen);
  field('respectDataSaver').checked = Boolean(settings.respectDataSaver);
  updateTargetWarning();
}

function fromForm() {
  const settings = sanitize({
    language: field('language').value,
    enabled: field('enabled').checked,
    targetSeconds: Math.round(
      clampNumber(
        field('targetMinutes').value,
        MINUTES.min,
        MINUTES.max,
        DEFAULTS.targetSeconds / 60
      ) * 60
    ),
    stepSeconds: Math.round(
      clampNumber(
        field('stepSeconds').value,
        LIMITS.stepSeconds.min,
        LIMITS.stepSeconds.max,
        DEFAULTS.stepSeconds
      )
    ),
    intervalSeconds: Math.round(
      clampNumber(
        field('intervalSeconds').value,
        LIMITS.intervalSeconds.min,
        LIMITS.intervalSeconds.max,
        DEFAULTS.intervalSeconds
      )
    ),
    stepTimeoutMs: Math.round(
      clampNumber(
        field('stepTimeoutSeconds').value,
        TIMEOUT_SECONDS.min,
        TIMEOUT_SECONDS.max,
        DEFAULTS.stepTimeoutMs / 1000
      ) * 1000
    ),
    quiet: field('quiet').checked,
    freezeFrame: field('freezeFrame').checked,
    preloadMode: field('preloadMode').value,
    preloadUnseen: field('preloadUnseen').checked,
    respectDataSaver: field('respectDataSaver').checked
  });
  // Das Preset wird aus den Werten abgeleitet, nicht aus der Auswahl: So kann
  // ein späterer storage.onChanged-Refresh die Anzeige nicht zurücksetzen.
  settings.preset = presetFor(settings);
  return settings;
}

function showStatus(text, durationMs = 2500) {
  statusLine.textContent = text;
  clearTimeout(statusTimer);
  if (durationMs > 0) {
    statusTimer = setTimeout(() => {
      statusLine.textContent = '';
    }, durationMs);
  }
}

function persist(settings, message) {
  chrome.storage.sync.set(settings, () => {
    if (chrome.runtime.lastError) {
      showStatus(`${t('saveFailed')} ${chrome.runtime.lastError.message}`, 0);
      return;
    }
    showStatus(message || t('saveOk'));
  });
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persist(fromForm());
  }, 400);
}

applyLimitsToForm();

// Ohne Standardwerte lesen, damit sanitize alte pauseOnly-Speicherstände
// erkennen und in preloadMode übersetzen kann.
chrome.storage.sync.get(null, (stored) => {
  applyStoredSettings(stored);
});

// Änderungen aus einem anderen Tab (oder über Popup/Tastenkürzel) übernehmen,
// aber niemals ein Feld überschreiben, in dem gerade getippt wird.
for (const element of document.querySelectorAll('input, select')) {
  element.addEventListener('focus', () => {
    editing = true;
  });
  element.addEventListener('blur', () => {
    editing = false;
    if (!pendingExternal) return;
    pendingExternal = false;
    chrome.storage.sync.get(null, (stored) => {
      if (!editing) applyStoredSettings(stored);
    });
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  if (editing) {
    pendingExternal = true;
    return;
  }
  chrome.storage.sync.get(null, (stored) => {
    if (!editing) applyStoredSettings(stored);
  });
});

for (const element of document.querySelectorAll('input')) {
  element.addEventListener('input', () => {
    updateTargetWarning();
    const inferred = presetFor(fromForm());
    if (field('preset') && field('preset').value !== inferred) {
      field('preset').value = inferred;
    }
    scheduleSave();
  });
  // Beim Verlassen/Bestätigen werden geklemmte Werte sichtbar zurückgeschrieben.
  element.addEventListener('change', () => {
    clearTimeout(saveTimer);
    const settings = fromForm();
    toForm(settings);
    persist(settings);
  });
}

// Preset wählen → Werte setzen und als Preset speichern
if (field('preset')) {
  field('preset').addEventListener('change', () => {
    clearTimeout(saveTimer);
    const name = field('preset').value;
    const presetValues = applyPreset(name);
    if (!presetValues) {
      // "Benutzerdefiniert" ist ein Anzeigezustand, keine Auswahl: Die Werte
      // bleiben, die Anzeige folgt wieder den tatsächlichen Werten.
      toForm(fromForm());
      return;
    }
    const current = fromForm();
    const next = sanitize({
      ...current,
      ...presetValues,
      language: current.language,
      enabled: current.enabled,
      quiet: current.quiet,
      freezeFrame: current.freezeFrame,
      respectDataSaver: current.respectDataSaver,
      preset: name
    });
    toForm(next);
    persist(next);
  });
}

// Eigene Auswahl: Werte übernehmen und das daraus abgeleitete Preset anzeigen.
field('preloadMode').addEventListener('change', () => {
  clearTimeout(saveTimer);
  const settings = fromForm();
  if (field('preset') && field('preset').value !== settings.preset) {
    field('preset').value = settings.preset;
  }
  persist(settings);
});

field('language').addEventListener('change', async () => {
  clearTimeout(saveTimer);
  const settings = fromForm();
  await globalThis.I18N.setLanguage(settings.language);
  persist(settings);
});

field('reset').addEventListener('click', async () => {
  clearTimeout(saveTimer);
  const settings = { ...DEFAULTS };
  toForm(settings);
  await globalThis.I18N.setLanguage(settings.language);
  persist(settings, t('resetDone'));
});

field('copy-flags').addEventListener('click', async () => {
  const text = field('flags').textContent.trim();
  try {
    await navigator.clipboard.writeText(text);
    showStatus(t('copied'));
  } catch {
    showStatus(t('copyFailed'), 0);
  }
});

// Eine noch offene 400-ms-Speicherung darf beim Schließen der Seite nicht
// verloren gehen. Der Storage-Aufruf ist best effort; der Change-Handler
// schreibt normalerweise bereits vorher.
window.addEventListener('pagehide', () => {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    persist(fromForm());
  } catch {
    // Beim Schließen ist kein Storage-Zugriff mehr garantiert.
  }
});
