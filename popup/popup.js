/* Preload+ – Popup (v1.12.0) */

const { DEFAULTS } = globalThis.YTP;
const { t } = globalThis.I18N;

const els = {
  toggle: document.getElementById('toggle'),
  hint: document.getElementById('hint'),
  ahead: document.getElementById('ahead'),
  target: document.getElementById('target'),
  total: document.getElementById('total'),
  progress: document.getElementById('progress'),
  progressTrack: document.getElementById('progress-track'),
  fill: document.getElementById('fill'),
  fillLabel: document.getElementById('fill-label'),
  tabPause: document.getElementById('tab-pause'),
  tabPauseLabel: document.getElementById('tab-pause-label'),
  openOptions: document.getElementById('open-options'),
  openAbout: document.getElementById('open-about'),
  debug: document.getElementById('debug'),
  hop: document.getElementById('hop'),
  player: document.getElementById('player'),
  state: document.getElementById('state'),
  jump: document.getElementById('jump'),
  network: document.getElementById('network'),
  hopTime: document.getElementById('hop-time'),
  noGainRow: document.getElementById('nogain-row'),
  noGain: document.getElementById('nogain'),
  lockRow: document.getElementById('lock-row'),
  locked: document.getElementById('locked'),
  version: document.getElementById('version')
};

els.version.textContent = `v${chrome.runtime.getManifest().version}`;

// Warum gerade nicht vorgeladen wird (kommt als Kürzel aus content.js).
const REASON_KEYS = {
  init: 'reasonWaiting',
  loading: 'reasonWaiting',
  interval: 'reasonWaiting',
  cooldown: 'reasonWaiting',
  busy: 'reasonBusy',
  running: 'reasonBusy',
  off: 'reasonOff',
  'not-watch': 'reasonNoVideo',
  'no-video': 'reasonNoVideo',
  'not-ready': 'reasonNoVideo',
  ad: 'reasonAd',
  hidden: 'reasonHidden',
  'target-reached': 'reasonTargetReached',
  'data-saver': 'reasonDataSaver',
  'paused-only': 'reasonPausedOnly',
  'buffer-limit': 'reasonBufferLimit',
  'tab-paused': 'reasonTabPaused'
};

const JUMP_KEYS = {
  ok: 'jumpOk',
  timeout: 'jumpTimeout',
  capped: 'jumpCapped',
  error: 'jumpTimeout',
  none: 'jumpNone'
};

function fmt(seconds) {
  if (!Number.isFinite(seconds)) return '–';
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function label(key, fallback) {
  return t(key) || fallback;
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function send(type, extra = {}) {
  const tab = await activeTab();
  if (!tab || !tab.id) return null;
  try {
    return await chrome.tabs.sendMessage(tab.id, { type, ...extra });
  } catch {
    return null;
  }
}

function showHint(text) {
  // Live-Region: nur echte Änderungen ansagen, der 800-ms-Refresh läuft sonst leer mit.
  if (els.hint.textContent !== text) els.hint.textContent = text;
  els.hint.hidden = false;
}

function render(status) {
  // Toggle immer mit dem echten Status synchron halten
  if (status && typeof status.enabled === 'boolean') {
    els.toggle.checked = status.enabled;
  }

  if (!status || !status.hasVideo) {
    els.progressTrack.setAttribute('aria-valuetext', '0 %');
    els.ahead.textContent = '–';
    els.target.textContent = '–';
    els.total.textContent = '–';
    els.progress.style.width = '0%';
    els.progressTrack.setAttribute('aria-valuenow', '0');
    els.fill.disabled = true;
    els.fillLabel.textContent = label('fillBuffer', 'Puffer auffüllen');
    els.debug.hidden = true;
    const onWatch = Boolean(status && status.onWatchPage);
    const paused = Boolean(status && status.tabPaused);
    // Auf einer Startseiten-Vorschau ist die Pause weiterhin aufhebbar.
    els.tabPause.hidden = !onWatch && !paused;
    els.tabPause.disabled = false;
    els.tabPause.setAttribute('aria-pressed', String(Boolean(status && status.tabPaused)));
    els.tabPauseLabel.textContent = label(
      status && status.tabPaused ? 'resumeTab' : 'pauseTab',
      status && status.tabPaused ? 'Tab wieder aktivieren' : 'Diesen Tab pausieren'
    );
    if (!status) {
      showHint(label('hintNoAccess', 'Kein Zugriff auf diesen Tab.'));
    } else if (!status.onWatchPage) {
      showHint(label('hintOpenVideo', 'Öffne ein YouTube-Video.'));
    } else {
      showHint(label('hintStartPlayback', 'Noch kein Video gefunden.'));
    }
    return;
  }

  const busy = Boolean(status.jumpInProgress || status.manualPreload);
  const fillable = status.fillable !== false;
  const full = Boolean(status.full);
  const recentFill =
    !busy &&
    status.lastFill &&
    Date.now() - status.lastFill.at < 10000;
  const tabPaused = Boolean(status.tabPaused);

  els.tabPause.hidden = !status.onWatchPage && !tabPaused;
  els.tabPause.disabled = false;
  els.tabPause.setAttribute('aria-pressed', String(tabPaused));
  els.tabPauseLabel.textContent = label(
    tabPaused ? 'resumeTab' : 'pauseTab',
    tabPaused ? 'Tab wieder aktivieren' : 'Diesen Tab pausieren'
  );

  function formatGain(fill) {
    if (!fill || !Number.isFinite(fill.gained)) return '';
    const g = fill.gained;
    const m = Math.floor(g / 60);
    const s = g % 60;
    const gainedStr = m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s} s`;
    const sec = Math.max(1, Math.round((fill.durationMs || 0) / 1000));
    return ` (+${gainedStr} in ${sec} s)`;
  }

  if (!status.onWatchPage) {
    // z. B. Startseiten-Vorschau: Video vorhanden, aber kein Watch-Kontext
    showHint(label('hintOpenVideo', 'Öffne ein YouTube-Video.'));
  } else if (status.stalled) {
    showHint(
      label(
        'hintStalled',
        'Die Wiedergabe stockt – der Puffer ist knapp. „Puffer auffüllen“ hilft.'
      )
    );
  } else if (status.lowBuffer) {
    showHint(
      label(
        'hintLowBuffer',
        'Puffer wird knapp – weniger als 15 Sekunden. „Puffer auffüllen“ hilft.'
      )
    );
  } else if (tabPaused && !fillable) {
    showHint(
      label(
        'hintTabPausedNotFillable',
        'Automatisches Vorladen ist für diesen Tab pausiert. Livestreams, Kurzvideos und Werbung lassen sich nicht vorladen.'
      )
    );
  } else if (!fillable) {
    showHint(
      label('hintNotFillable', 'Livestreams, Kurzvideos und Werbung lassen sich nicht vorladen.')
    );
  } else if (recentFill && status.lastFill.resumed === false) {
    // Der Puffer ist gefüllt, aber der Player blieb pausiert – das ist die
    // wichtigere Information als "voll" oder "teilweise".
    showHint(
      label(
        'hintResumeFailed',
        'Puffer gefüllt, aber die Wiedergabe läuft nicht weiter – bitte Play drücken.'
      )
    );
  } else if (recentFill && status.lastFill.result === 'full') {
    showHint(
      label('hintFillFull', 'Puffer voll') + formatGain(status.lastFill)
    );
  } else if (status.bufferLimit && !busy) {
    // Bewusst als Hinweis formuliert: Die Erkennung ist eine Heuristik.
    showHint(
      label(
        'hintBufferLimit',
        'Der Browser nimmt vermutlich keinen weiteren Puffer an (Speicherlimit, oft ca. 150 MB).'
      )
    );
  } else if (recentFill && status.lastFill.result === 'partial') {
    showHint(
      label('hintFillPartial', 'Füllen beendet – nur teilweise gefüllt') +
        formatGain(status.lastFill)
    );
  } else if (tabPaused && full) {
    showHint(
      label(
        'hintTabPausedFull',
        'Automatisches Vorladen ist für diesen Tab pausiert. Zielpuffer bereits erreicht.'
      )
    );
  } else if (tabPaused) {
    showHint(
      label(
        'hintTabPaused',
        'Automatisches Vorladen ist für diesen Tab pausiert. Manuelles Füllen bleibt möglich.'
      )
    );
  } else if (full && status.targetCapped && !busy) {
    // Das eingestellte Ziel ist länger als das restliche Video. "Zielpuffer
    // erreicht" würde hier fälschlich einen unerreichbaren Wert suggerieren.
    showHint(
      label(
        'hintVideoEnd',
        'Videoende – der Puffer ist bis zum Ende vollständig.'
      )
    );
  } else if (full && !busy) {
    showHint(label('hintFull', 'Zielpuffer erreicht.'));
  } else if (status.reason === 'data-saver') {
    showHint(
      label(
        'hintDataSaver',
        'Datensparmodus oder sehr langsame Verbindung – automatisches Vorladen ist pausiert. Manuelles Füllen bleibt möglich.'
      )
    );
  } else if (status.reason === 'hidden') {
    showHint(
      label(
        'hintHidden',
        'Das Video ist nicht sichtbar – automatisches Vorladen ist aus. In den Einstellungen „Auch vorladen, wenn das Video nicht sichtbar ist“ aktivieren.'
      )
    );
  } else if (status.reason === 'paused-only') {
    showHint(
      label(
        'hintPauseOnly',
        'Während der Wiedergabe wird nicht vorgepuffert. „Puffer auffüllen“ pausiert für den Fülllauf (bis zu etwa 60 s), füllt nach und spielt weiter.'
      )
    );
  } else {
    els.hint.hidden = true;
  }

  els.fill.disabled = !status.onWatchPage || busy || !fillable || full;
  els.fillLabel.textContent = busy
    ? label('filling', 'Puffer wird gefüllt …')
    : full
      ? label('fillFull', 'Puffer voll')
      : label('fillBuffer', 'Puffer auffüllen');

  const ahead = status.bufferedAhead;
  const target = status.targetSeconds;
  els.ahead.textContent = fmt(ahead);
  els.target.textContent = fmt(target);
  els.total.textContent = fmt(status.bufferedTotal);

  // Am exakten Videoende ist das wirksame Ziel 0; ein voller Puffer soll
  // trotzdem als 100 % erscheinen, nicht als leerer Balken.
  const ratio =
    target <= 0
      ? full
        ? 100
        : 0
      : Math.min(100, Math.round((ahead / Math.max(1, target)) * 100));
  els.progress.style.width = `${ratio}%`;
  els.progressTrack.setAttribute('aria-valuenow', String(ratio));
  els.progressTrack.setAttribute('aria-valuetext', `${ratio} %`);

  // Diagnose: Sprungweite, Player-Status, Grund und letzter Sprung
  els.debug.hidden = false;
  els.hop.textContent = `${status.effectiveHop ?? '–'} s`;
  els.player.textContent =
    status.hasVideo
      ? label('playerFound', 'erkannt')
      : label('playerMissing', 'nicht gefunden');
  els.state.textContent = label(
    REASON_KEYS[status.reason] || 'reasonIdle',
    status.reason || 'bereit'
  );
  els.jump.textContent = label(JUMP_KEYS[status.lastJump] || 'jumpNone', '–');
  // Netzwerkzustand und Ladezustand des Videos: zeigt, ob der Browser
  // ueberhaupt noch Daten nachlaedt.
  const NET_KEYS = {
    0: 'networkEmpty',
    1: 'networkIdle',
    2: 'networkLoading',
    3: 'networkNoSource'
  };
  els.network.textContent = status.hasVideo
    ? `${label(NET_KEYS[status.network] || 'networkEmpty', '–')} · ${status.ready ?? '–'}`
    : '–';
  els.hopTime.textContent =
    Number.isFinite(status.hopMs) ? `${(status.hopMs / 1000).toFixed(1)} s` : '–';
  els.noGainRow.hidden = !(status.noGain > 0);
  els.noGain.textContent = String(status.noGain ?? 0);
  els.lockRow.hidden = !status.hopLocked;
  els.locked.textContent = status.hopLocked ? label('adjusted', 'angepasst') : '';
}

let refreshing = false;

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const status = await send('status');
    render(status);
  } finally {
    refreshing = false;
  }
}

els.toggle.addEventListener('change', async () => {
  const enabled = els.toggle.checked;
  await chrome.storage.sync.set({ enabled });
  await send('setEnabled', { value: enabled });
  refresh();
});

els.fill.addEventListener('click', async () => {
  els.fill.disabled = true;
  els.fillLabel.textContent = label('filling', 'Puffer wird gefüllt …');
  await send('fillBuffer');
  // Der Status steuert ab jetzt Label und Freigabe (manualPreload).
  refresh();
});

els.tabPause.addEventListener('click', async () => {
  const next = els.tabPause.getAttribute('aria-pressed') !== 'true';
  els.tabPause.disabled = true;
  await send('setTabPaused', { value: next });
  refresh();
});

els.openOptions.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

els.openAbout.addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('options/about.html') });
});

chrome.storage.sync.get({ enabled: DEFAULTS.enabled }, ({ enabled }) => {
  els.toggle.checked = enabled;
});

// Sprachwechsel: i18n setzt statische Texte neu, danach dynamische Labels
// (z. B. „Puffer voll“) sofort wiederherstellen.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  if (changes.enabled && typeof changes.enabled.newValue === 'boolean') {
    els.toggle.checked = changes.enabled.newValue;
  }
  if (changes.language) {
    globalThis.I18N.setLanguage(changes.language.newValue || 'auto').then(refresh);
  }
});

refresh();
// Das Popup existiert nur, solange es offen ist; eine Sekunde genügt für
// Statusänderungen, ohne den Content-Script unnötig oft zu fragen.
setInterval(refresh, 1000);
// Nach dem Laden eines manuellen Sprach-Overrides dynamische Texte neu setzen.
globalThis.I18N.ready.then(refresh);
