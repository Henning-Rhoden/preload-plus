/* Preload+ – Hintergrund-Worker (v1.9.1)
 *
 * Kümmert sich um die Tastenkürzel und das Badge am Toolbar-Symbol.
 * Es werden keine Inhalte gelesen oder gespeichert; der Worker reicht nur
 * Befehle an den aktiven Tab weiter.
 */
'use strict';

const BADGE_COLOR = '#e11d2e';
// Der Punkt soll auch bei sehr kurzen Sprüngen wahrnehmbar bleiben.
const BADGE_LINGER_MS = 1200;

// Jeder Tab bekommt sein eigenes Badge; nur so bleibt der Punkt am Tab, der
// tatsächlich arbeitet, und ein zweiter YouTube-Tab löscht ihn nicht.
const clearTimers = new Map();

function setTabBadge(tabId, text) {
  try {
    chrome.action.setBadgeText({ text, tabId }, () => void chrome.runtime.lastError);
  } catch {
    // Der Tab kann zwischenzeitlich geschlossen worden sein.
  }
}

function setTabBusy(tabId, busy) {
  if (tabId === undefined || tabId === null) return;
  clearTimeout(clearTimers.get(tabId));
  clearTimers.delete(tabId);
  if (busy) {
    setTabBadge(tabId, '•');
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

// Bei jedem Start des Workers: Farbe setzen und ein evtl. hängendes Badge räumen.
chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
chrome.action.setBadgeText({ text: '' });

chrome.runtime.onInstalled.addListener(() => {
  chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  chrome.action.setBadgeText({ text: '' });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.action.setBadgeText({ text: '' });
  // Ein Punkt pro Tab kann einen Worker-Neustart überleben; beim Browserstart
  // werden deshalb auch die Tab-Badges geräumt.
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs || []) setTabBadge(tab.id, '');
  });
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'badge') return;
  setTabBusy(sender && sender.tab ? sender.tab.id : undefined, Boolean(msg.busy));
});

// Geschlossene oder neu geladene Tabs dürfen keinen hängenden Punkt hinterlassen.
chrome.tabs.onRemoved.addListener((tabId) => {
  clearTimeout(clearTimers.get(tabId));
  clearTimers.delete(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (!info || info.status !== 'loading') return;
  clearTimeout(clearTimers.get(tabId));
  clearTimers.delete(tabId);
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
