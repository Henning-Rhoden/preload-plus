/* Preload+ – Hintergrund-Worker (v1.11.0)
 *
 * Kümmert sich um die Tastenkürzel und das Badge am Toolbar-Symbol.
 * Es werden keine Inhalte gelesen oder gespeichert; der Worker reicht nur
 * Befehle an den aktiven Tab weiter.
 */
'use strict';

const BADGE_COLOR = '#e11d2e';
const LOW_BADGE_COLOR = '#f59e0b';
// Der Punkt soll auch bei sehr kurzen Sprüngen wahrnehmbar bleiben.
const BADGE_LINGER_MS = 1200;
// Tab-Pause überlebt Navigation und Reload, aber nicht das Schließen des Tabs.
const PAUSED_TABS_KEY = 'pausedTabs';

// Jeder Tab bekommt sein eigenes Badge; nur so bleibt der Punkt am Tab, der
// tatsächlich arbeitet, und ein zweiter YouTube-Tab löscht ihn nicht.
const clearTimers = new Map();
// Tabs, die in dieser Worker-Instanz gerade arbeiten. Ein Punkt aus einer
// früheren Instanz ist verwaist und wird beim Start geräumt – außer der Tab
// meldet sich vorher wieder als beschäftigt.
const busyTabs = new Set();

function setTabBadge(tabId, text, color) {
  try {
    if (color) chrome.action.setBadgeBackgroundColor({ color, tabId }, () => void chrome.runtime.lastError);
    chrome.action.setBadgeText({ text, tabId }, () => void chrome.runtime.lastError);
  } catch {
    // Der Tab kann zwischenzeitlich geschlossen worden sein.
  }
}

function setTabState(tabId, { busy, low }) {
  if (tabId === undefined || tabId === null) return;
  clearTimeout(clearTimers.get(tabId));
  clearTimers.delete(tabId);
  if (busy) {
    busyTabs.add(tabId);
    setTabBadge(tabId, '•', BADGE_COLOR);
    return;
  }
  busyTabs.delete(tabId);
  if (low) {
    // Der Warnpunkt bleibt stehen, bis der Content wieder Entwarnung gibt.
    setTabBadge(tabId, '•', LOW_BADGE_COLOR);
    return;
  }
  clearTimers.set(
    tabId,
    setTimeout(() => {
      clearTimers.delete(tabId);
      setTabBadge(tabId, '');
    }, BADGE_LINGER_MS)
  );
}

/* ------------------------------------------------------- Tab-Pause */

async function readPausedTabs() {
  try {
    const stored = await chrome.storage.session.get({ [PAUSED_TABS_KEY]: {} });
    return stored[PAUSED_TABS_KEY] || {};
  } catch {
    return {};
  }
}

async function isTabPaused(tabId) {
  if (tabId === undefined || tabId === null) return false;
  const paused = await readPausedTabs();
  return Boolean(paused[tabId]);
}

// Read-Modify-Write auf demselben Storage-Objekt serialisieren, damit zwei
// gleichzeitige Tab-Aktionen sich nicht gegenseitig überschreiben.
let pauseWrites = Promise.resolve();

function enqueuePauseWrite(task) {
  const next = pauseWrites.then(task, task);
  pauseWrites = next.catch(() => {});
  return next;
}

async function setTabPaused(tabId, value) {
  if (tabId === undefined || tabId === null) return { ok: false, paused: false };
  return enqueuePauseWrite(async () => {
    const paused = await readPausedTabs();
    if (value) paused[tabId] = true;
    else delete paused[tabId];
    try {
      await chrome.storage.session.set({ [PAUSED_TABS_KEY]: paused });
      return { ok: true, paused: Boolean(value) };
    } catch {
      // Nicht so tun, als wäre die Pause dauerhaft gespeichert worden.
      return { ok: false, paused: Boolean(value) };
    }
  });
}

async function toggleEnabled() {
  const stored = await chrome.storage.sync.get({ enabled: true });
  await chrome.storage.sync.set({ enabled: !stored.enabled });
}

function fillActiveTab() {
  chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab || tab.id === undefined) return;
    chrome.tabs.sendMessage(tab.id, { type: 'fillBuffer' }, () => void chrome.runtime.lastError);
  });
}

/**
 * Per-Tab-Badges überleben einen Neustart des Workers, die zugehörigen Timer
 * nicht. Beim Start werden deshalb alle Punkte geräumt, die nicht von dieser
 * Instanz stammen; ein Tab, der sich bereits wieder als beschäftigt gemeldet
 * hat, bleibt unberührt.
 */
function clearStaleBadges() {
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs || []) {
      if (tab.id === undefined || tab.id === null) continue;
      if (busyTabs.has(tab.id)) continue;
      setTabBadge(tab.id, '');
    }
  });
}

// Bei jedem Start des Workers: Farbe setzen, globales Badge und verwaiste
// Tab-Punkte räumen.
chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
chrome.action.setBadgeText({ text: '' });
clearStaleBadges();

chrome.runtime.onInstalled.addListener(() => {
  chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  chrome.action.setBadgeText({ text: '' });
});

chrome.runtime.onStartup.addListener(() => {
  // Die Tab-Punkte räumt bereits clearStaleBadges() beim Worker-Start.
  chrome.action.setBadgeText({ text: '' });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== 'string') return;
  const tabId = sender && sender.tab ? sender.tab.id : undefined;

  if (msg.type === 'badge') {
    setTabState(tabId, { busy: Boolean(msg.busy), low: Boolean(msg.low) });
    return;
  }

  if (msg.type === 'tabPauseState') {
    isTabPaused(tabId)
      .then((paused) => sendResponse && sendResponse({ paused }))
      .catch(() => sendResponse && sendResponse({ paused: false }));
    return true;
  }

  if (msg.type === 'tabPause') {
    setTabPaused(tabId, Boolean(msg.value))
      .then((result) => sendResponse && sendResponse(result))
      .catch(() => sendResponse && sendResponse({ ok: false, paused: false }));
    return true;
  }
});

// Geschlossene oder neu geladene Tabs dürfen keinen hängenden Punkt hinterlassen.
chrome.tabs.onRemoved.addListener((tabId) => {
  clearTimeout(clearTimers.get(tabId));
  clearTimers.delete(tabId);
  busyTabs.delete(tabId);
  setTabPaused(tabId, false).catch(() => {});
});

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (!info || info.status !== 'loading') return;
  clearTimeout(clearTimers.get(tabId));
  clearTimers.delete(tabId);
  busyTabs.delete(tabId);
  setTabBadge(tabId, '');
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-enabled') {
    // Ein Storage-Fehler darf den Worker nicht mit einer unbehandelten
    // Promise-Rejection zurücklassen.
    toggleEnabled().catch(() => {});
  } else if (command === 'fill-buffer') {
    fillActiveTab();
  }
});
