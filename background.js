/* Preload+ – Hintergrund-Worker (v1.8.0)
 *
 * Kümmert sich um die Tastenkürzel und das Badge am Toolbar-Symbol.
 * Es werden keine Inhalte gelesen oder gespeichert; der Worker reicht nur
 * Befehle an den aktiven Tab weiter.
 */
'use strict';

const BADGE_COLOR = '#e11d2e';
// Der Punkt soll auch bei sehr kurzen Sprüngen wahrnehmbar bleiben.
const BADGE_LINGER_MS = 1200;

// Ein Tab kann einen Sprung laufen haben, ein anderer nicht. Der Punkt am
// Symbol bleibt, solange irgendein Tab beschäftigt ist.
const busyTabs = new Set();
let clearTimer = null;

function updateBadge() {
  clearTimeout(clearTimer);
  clearTimer = null;
  if (busyTabs.size > 0) {
    chrome.action.setBadgeText({ text: '•' });
    return;
  }
  clearTimer = setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
  }, BADGE_LINGER_MS);
}

function setTabBusy(tabId, busy) {
  if (tabId === undefined || tabId === null) return;
  if (busy) busyTabs.add(tabId);
  else busyTabs.delete(tabId);
  updateBadge();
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
  busyTabs.clear();
  updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  busyTabs.clear();
  updateBadge();
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'badge') return;
  setTabBusy(sender && sender.tab ? sender.tab.id : undefined, Boolean(msg.busy));
});

// Geschlossene oder neu geladene Tabs dürfen keinen hängenden Punkt hinterlassen.
chrome.tabs.onRemoved.addListener((tabId) => {
  if (busyTabs.delete(tabId)) updateBadge();
});

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info && info.status === 'loading' && busyTabs.delete(tabId)) updateBadge();
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-enabled') {
    toggleEnabled();
  } else if (command === 'fill-buffer') {
    fillActiveTab();
  }
});
