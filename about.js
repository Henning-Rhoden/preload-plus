/* Preload+ – Über-Seite (v1.11.0) */

const version = chrome.runtime.getManifest().version;
document.getElementById('version').textContent = `v${version}`;
document.getElementById('version-badge').textContent = version;

for (const id of ['open-options', 'open-options-2']) {
  document.getElementById(id).addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
}
