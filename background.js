/* Preload+ – Hintergrund-Worker (v1.7.2)
 *
 * Kümmert sich um die Tastenkürzel und das Badge am Toolbar-Symbol.
 * Es werden keine Inhalte gelesen oder gespeichert; der Worker reicht nur
 * Befehle an den aktiven Tab weiter.
 */
'use strict';

const BADGE_COLOR = '#e11d2e';
// Der Punkt soll auch bei sehr kurzen Sprüngen wahrnehmbar bleiben.
const BADGE_LINGER_MS = 1200;

let clearTimer = null;

function setBusyBadge(busy) {
  clearTimeout(clearTimer);
  clearTimer = null;
  if (busy) {
    chrome.action.setBadgeText({ text: '•' });
    return;
  }
  clearTimer = setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
  }, BADGE_LINGER_MS);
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
  setBusyBadge(false);
});

chrome.runtime.onStartup.addListener(() => {
  setBusyBadge(false);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'badge') return;
  setBusyBadge(Boolean(msg.busy));
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-enabled') {
    toggleEnabled();
  } else if (command === 'fill-buffer') {
    fillActiveTab();
  }
});
