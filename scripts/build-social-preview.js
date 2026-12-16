'use strict';

/*
 * Baut das GitHub-Social-Preview-Bild (1280x640) aus der echten Popup-UI.
 * Gleiche Gestaltung wie die Store-Screenshots, nur flacher. Die
 * Versionsnummer im Popup wird ausgeblendet, damit das Bild nicht veraltet.
 *
 * Aufruf: npm run social-preview   (ohne Display: xvfb-run -a npm run social-preview)
 */

const fs = require('node:fs');
const path = require('node:path');
const { launch, sleep } = require('../test/e2e/helpers');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, '.github', 'social-preview.png');
const TMP = fs.mkdtempSync(path.join(ROOT, '.social-'));
const WIDTH = 1280;
const HEIGHT = 640;

const SETTINGS = {
  enabled: true,
  targetSeconds: 240,
  stepSeconds: 3,
  intervalSeconds: 6,
  stepTimeoutMs: 12000,
  quiet: true,
  freezeFrame: true,
  preloadMode: 'paused',
  preloadUnseen: false,
  respectDataSaver: true,
  preset: 'normal',
  language: 'en'
};

// Gleicher Zustand wie Store-Screenshot en/01-buffer: 3:06 Puffer voraus,
// Ziel 4:00, insgesamt 3:34 geladen.
const POPUP_STATE = {
  onWatchPage: true,
  enabled: true,
  targetSeconds: 240,
  jumpInProgress: false,
  manualPreload: false,
  effectiveHop: 3,
  hopLocked: false,
  reason: 'interval',
  lastJump: 'ok',
  videoVisible: true,
  dataSaver: false,
  hasVideo: true,
  paused: true,
  currentTime: 120,
  duration: 634,
  bufferedAhead: 186,
  bufferedTotal: 214,
  fillable: true,
  full: false,
  targetCapped: false,
  bufferLimit: false,
  lastFill: null
};

const COPY = {
  title: 'More buffer for\nYouTube videos.',
  sub: 'Preload+ preloads several minutes while a video is paused, instead of the usual 10 to 25 seconds.',
  bullets: [
    'Target buffer: 4 minutes (adjustable)',
    'Works in Chrome and Brave',
    'No downloads, no external servers'
  ]
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function setSettings(ctx) {
  const page = await ctx.newPage(`chrome-extension://${ctx.extId}/options/about.html`);
  await page.evaluate(`chrome.storage.sync.set(${JSON.stringify(SETTINGS)})`);
  await page.close();
}

async function preparePage(ctx, url, width, height, scale = 1) {
  const page = await ctx.newPage(url);
  await page.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: scale,
    mobile: false
  });
  await page.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: 'dark' }]
  });
  await page.goto(url);
  return page;
}

async function capturePng(page, clip) {
  const { data } = await page.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: true,
    clip
  });
  return `data:image/png;base64,${data}`;
}

async function capturePopup(ctx) {
  const page = await preparePage(
    ctx,
    `chrome-extension://${ctx.extId}/popup/popup.html`,
    400,
    900,
    2
  );
  await page.evaluate(`(async () => {
    await globalThis.I18N.ready;
    render(${JSON.stringify(POPUP_STATE)});
    // Versionsnummer ausblenden: sie wuerde im Bild veralten.
    document.getElementById('version').style.visibility = 'hidden';
    document.activeElement?.blur();
    await new Promise((resolve) => setTimeout(resolve, 450));
  })()`);
  const height = await page.evaluate(
    'Math.ceil(document.body.getBoundingClientRect().height)'
  );
  const image = await capturePng(page, {
    x: 0,
    y: 0,
    width: 332,
    height,
    scale: 2
  });
  await page.close();
  return image;
}

function buildHtml(uiImage, icon) {
  const title = escapeHtml(COPY.title).replace(/\n/g, '<br>');
  const bullets = COPY.bullets.map((text) => `<li>${escapeHtml(text)}</li>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  body {
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #f3f6f9;
    background:
      radial-gradient(760px 500px at 92% 4%, rgba(15, 92, 76, .62), transparent 64%),
      radial-gradient(700px 560px at 100% 100%, rgba(78, 24, 37, .48), transparent 68%),
      radial-gradient(500px 400px at 0% 100%, rgba(12, 34, 46, .45), transparent 72%),
      #070b10;
  }
  .copy { position: absolute; left: 76px; top: 102px; width: 540px; }
  .brand { display: flex; align-items: center; gap: 13px; }
  .brand img { width: 38px; height: 38px; border-radius: 9px; }
  .brand-name { font-size: 22px; font-weight: 720; letter-spacing: -.02em; }
  h1 {
    margin: 26px 0 18px;
    font-size: 50px;
    line-height: 1.045;
    font-weight: 760;
    letter-spacing: -.042em;
  }
  .sub {
    max-width: 520px;
    color: #b7c1ce;
    font-size: 18px;
    line-height: 1.55;
  }
  ul { display: grid; gap: 12px; margin: 26px 0 0; padding: 0; list-style: none; }
  li { display: flex; align-items: baseline; gap: 12px; font-size: 15.5px; color: #eef2f6; }
  li::before {
    content: "";
    width: 8px; height: 8px; border-radius: 50%;
    background: #52e0c0;
    box-shadow: 0 0 18px rgba(82, 224, 192, .55);
    flex: none;
  }
  .ui {
    position: absolute;
    top: 86px; right: 148px; width: 336px;
    overflow: hidden;
    border-radius: 16px;
    background: #0e1014;
    box-shadow: 0 28px 80px rgba(0, 0, 0, .55), 0 0 0 1px rgba(255, 255, 255, .055);
  }
  .ui img { display: block; width: 100%; height: auto; }
</style>
</head>
<body>
  <div class="copy">
    <div class="brand"><img src="${icon}" alt=""><span class="brand-name">Preload+</span></div>
    <h1>${title}</h1>
    <p class="sub">${escapeHtml(COPY.sub)}</p>
    <ul>${bullets}</ul>
  </div>
  <div class="ui"><img src="${uiImage}" alt=""></div>
</body>
</html>`;
}

async function main() {
  const iconFile = fs.readFileSync(path.join(ROOT, 'icons', 'icon128.png'));
  const icon = `data:image/png;base64,${iconFile.toString('base64')}`;
  const ctx = await launch();
  try {
    await setSettings(ctx);
    const uiImage = await capturePopup(ctx);
    const file = path.join(TMP, 'social-preview.html');
    fs.writeFileSync(file, buildHtml(uiImage, icon));
    const page = await preparePage(ctx, `file://${file}`, WIDTH, HEIGHT, 1);
    await page.evaluate(`(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.complete ? null : new Promise((resolve) => { img.onload = img.onerror = resolve; })));
    })()`);
    await sleep(250);
    const { data } = await page.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 }
    });
    await page.close();
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, Buffer.from(data, 'base64'));
    const size = fs.statSync(OUT).size;
    console.log(`${path.relative(ROOT, OUT)} (${WIDTH}x${HEIGHT}, ${Math.round(size / 1024)} KB)`);
  } finally {
    await ctx.close();
    fs.rmSync(TMP, { recursive: true, force: true });
  }
}

main().catch((error) => {
  try {
    fs.rmSync(TMP, { recursive: true, force: true });
  } catch {
    // ignorieren
  }
  console.error(error);
  process.exit(1);
});
