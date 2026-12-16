'use strict';

/*
 * Baut die Store-Screenshots aus der echten Popup-/Options-UI.
 *
 * Voraussetzungen: Brave/Chrome (BROWSER_PATH oder Standardpfad) und ein
 * Display; ohne Display hilft `xvfb-run -a npm run screenshots`.
 * Die alten Bildordner werden erst ersetzt, wenn alle neuen Bilder erzeugt
 * wurden.
 */

const fs = require('node:fs');
const path = require('node:path');
const { launch, sleep, waitFor } = require('../test/e2e/helpers');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'store', 'screenshots');
// Im Projektordner, damit das abschließende Umbenennen nicht an /tmp scheitert.
const TMP = fs.mkdtempSync(path.join(ROOT, '.screenshots-'));
const WIDTH = 1280;
const HEIGHT = 800;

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
  preset: 'normal'
};

const BASE = {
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

const POPUP_STATES = {
  buffer: BASE,
  fill: {
    ...BASE,
    manualPreload: true,
    reason: 'busy',
    bufferedAhead: 226,
    bufferedTotal: 252
  },
  videoEnd: {
    ...BASE,
    targetSeconds: 112,
    currentTime: 120,
    bufferedAhead: 112,
    bufferedTotal: 506,
    full: true,
    targetCapped: true
  },
  bufferLimit: {
    ...BASE,
    bufferLimit: true,
    bufferedAhead: 186,
    bufferedTotal: 214
  }
};

const COPY = {
  de: {
    brand: 'Preload+',
    tagline: 'Mehr Puffer. Weniger Warten.',
    motifs: [
      {
        file: '01-buffer',
        title: 'Mehr Puffer für\nlange Videos.',
        sub: 'Preload+ lädt mehrere Minuten vor, während das Video pausiert – statt der üblichen 10 bis 25 Sekunden.',
        bullets: ['Zielpuffer: 4 Minuten (einstellbar)', 'Keine Downloads, keine externen Server'],
        ui: 'popup',
        state: 'buffer'
      },
      {
        file: '02-fill',
        title: 'Puffer füllen mit\neinem Klick.',
        sub: 'Die Wiedergabe pausiert kurz, während der Puffer wächst, und läuft danach automatisch weiter.',
        bullets: ['Funktioniert auch bei pausierten Videos', 'Pufferstatus im Popup'],
        ui: 'popup',
        state: 'fill'
      },
      {
        file: '03-pause',
        title: 'Vorladen ohne\nsichtbaren Sprung.',
        sub: 'Standardmäßig wird nur bei pausiertem Video vorgeladen; während der Wiedergabe bleibt der Player unberührt.',
        bullets: ['Standbild statt Szenenwechsel', 'Stumm während des Sprungs'],
        ui: 'options',
        scroll: 'target'
      },
      {
        file: '04-controls',
        title: 'Kontrolle über\nPuffer und Daten.',
        sub: 'Zielpuffer, Sprungweite und Datensparmodus einstellen; das Popup zeigt den letzten Sprung.',
        bullets: ['Tastenkürzel Alt+Shift+S und Alt+Shift+F', 'Datensparmodus standardmäßig an'],
        ui: 'options',
        scroll: 'panel'
      },
      {
        file: '05-video-end',
        title: 'Bis zum Ende\nvorgepuffert.',
        sub: 'Am Videoende zählt die Restlaufzeit. Preload+ hört auf, einem Zielpuffer hinterherzujagen, den das Video nicht mehr hergibt.',
        bullets: ['Ziel automatisch auf Restlaufzeit begrenzt', 'Klarer Hinweis am Videoende'],
        ui: 'popup',
        state: 'videoEnd'
      },
      {
        file: '06-buffer-limit',
        title: 'Mehr Puffer geht\nnicht immer.',
        sub: 'Nimmt der Browser keinen weiteren Puffer an, sagt Preload+ nach mehreren erfolglosen Sprüngen vorsichtig Bescheid.',
        bullets: ['Erkennt wiederholte Sprünge ohne Zuwachs', 'Bleibt ein Hinweis – kein harter Fehler'],
        ui: 'popup',
        state: 'bufferLimit'
      }
    ]
  },
  en: {
    brand: 'Preload+',
    tagline: 'More buffer. Less waiting.',
    motifs: [
      {
        file: '01-buffer',
        title: 'More buffer for\nlong videos.',
        sub: 'Preload+ preloads several minutes while the video is paused, instead of the usual 10 to 25 seconds.',
        bullets: ['Target buffer: 4 minutes (adjustable)', 'No downloads, no external servers'],
        ui: 'popup',
        state: 'buffer'
      },
      {
        file: '02-fill',
        title: 'Fill the buffer with\none click.',
        sub: 'Playback pauses briefly while the buffer grows, then resumes automatically.',
        bullets: ['Works with paused videos too', 'Buffer status in the popup'],
        ui: 'popup',
        state: 'fill'
      },
      {
        file: '03-pause',
        title: 'Preloading without a\nvisible jump.',
        sub: 'By default, preloading only happens while the video is paused; playback is left untouched.',
        bullets: ['Freeze frame instead of a scene change', 'Muted during the hop'],
        ui: 'options',
        scroll: 'target'
      },
      {
        file: '04-controls',
        title: 'Control over buffer\nand data.',
        sub: 'Set target buffer, hop size and data saver; the popup shows the last hop.',
        bullets: ['Shortcuts Alt+Shift+S and Alt+Shift+F', 'Data saver on by default'],
        ui: 'options',
        scroll: 'panel'
      },
      {
        file: '05-video-end',
        title: 'Buffered to the\nend of the video.',
        sub: 'At the end of a video the remaining runtime counts. Preload+ stops chasing a target the video cannot provide.',
        bullets: ['Target capped at the remaining runtime', 'Clear hint at the end of the video'],
        ui: 'popup',
        state: 'videoEnd'
      },
      {
        file: '06-buffer-limit',
        title: 'More buffer is not\nalways possible.',
        sub: 'If the browser accepts no more buffer, Preload+ says so cautiously after several hops without a gain.',
        bullets: ['Detects repeated hops without a gain', 'A hint, not a hard error'],
        ui: 'popup',
        state: 'bufferLimit'
      }
    ]
  }
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function setSettings(ctx, language) {
  const page = await ctx.newPage(`chrome-extension://${ctx.extId}/options/about.html`);
  await page.evaluate(
    `chrome.storage.sync.set(${JSON.stringify({ ...SETTINGS, language })})`
  );
  await page.close();
}

async function preparePage(ctx, url, width, height, scale = 2) {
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

async function capturePopup(ctx, state) {
  const page = await preparePage(
    ctx,
    `chrome-extension://${ctx.extId}/popup/popup.html`,
    400,
    900
  );
  await page.evaluate(`(async () => {
    await globalThis.I18N.ready;
    render(${JSON.stringify(state)});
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
    scale: 1
  });
  await page.close();
  return image;
}

async function captureOptions(ctx, scroll) {
  const page = await preparePage(
    ctx,
    `chrome-extension://${ctx.extId}/options/options.html`,
    800,
    1200
  );
  await waitFor(
    async () => {
      const value = await page.evaluate("document.getElementById('preset').value");
      if (value !== 'normal') throw new Error(`Preset noch ${value}`);
    },
    5000,
    100
  );
  await page.evaluate(`(() => {
    const row = document.getElementById('targetMinutes').closest('.row');
    const panel = document.querySelector('.panel');
    const target = ${JSON.stringify(scroll)} === 'target' ? row : panel;
    target.scrollIntoView({ block: 'start' });
    window.scrollBy(0, -18);
  })()`);
  await sleep(250);
  // Clip-Koordinaten sind Seitenkoordinaten; ohne scrollY würde trotz
  // gescrollter Seite wieder der Seitenanfang aufgenommen.
  const scrollY = await page.evaluate('window.scrollY');
  const image = await capturePng(page, {
    x: 20,
    y: scrollY,
    width: 760,
    height: 940,
    scale: 1
  });
  await page.close();
  return image;
}

function buildHtml(language, motif, uiImage, icon) {
  const copy = COPY[language];
  const title = escapeHtml(motif.title).replace(/\n/g, '<br>');
  const bullets = motif.bullets
    .map((text) => `<li>${escapeHtml(text)}</li>`)
    .join('');
  const uiClass = motif.ui === 'options' ? 'options' : 'popup';
  return `<!DOCTYPE html>
<html lang="${language}">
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
  .copy { position: absolute; left: 72px; top: 190px; width: 560px; }
  .brand { display: flex; align-items: center; gap: 14px; }
  .brand img { width: 40px; height: 40px; border-radius: 10px; }
  .brand-name { font-size: 23px; font-weight: 720; letter-spacing: -.02em; }
  h1 {
    margin: 30px 0 21px;
    font-size: 57px;
    line-height: 1.035;
    font-weight: 760;
    letter-spacing: -.045em;
  }
  .sub {
    max-width: 535px;
    color: #b7c1ce;
    font-size: 18.5px;
    line-height: 1.55;
  }
  ul { display: grid; gap: 14px; margin: 30px 0 0; padding: 0; list-style: none; }
  li { display: flex; align-items: baseline; gap: 12px; font-size: 16px; color: #eef2f6; }
  li::before {
    content: "";
    width: 8px; height: 8px; border-radius: 50%;
    background: #52e0c0;
    box-shadow: 0 0 18px rgba(82, 224, 192, .55);
    flex: none;
  }
  .ui {
    position: absolute;
    overflow: hidden;
    background: #0e1014;
    box-shadow: 0 28px 80px rgba(0, 0, 0, .55), 0 0 0 1px rgba(255, 255, 255, .055);
  }
  .ui img { display: block; width: 100%; height: auto; }
  .ui.popup { top: 150px; right: 195px; width: 365px; border-radius: 17px; }
  .ui.options { top: 145px; right: 15px; width: 600px; max-height: 655px; border-radius: 18px; }
  .ui.options img { width: 600px; }
</style>
</head>
<body>
  <div class="copy">
    <div class="brand"><img src="${icon}" alt=""><span class="brand-name">${escapeHtml(copy.brand)}</span></div>
    <h1>${title}</h1>
    <p class="sub">${escapeHtml(motif.sub)}</p>
    <ul>${bullets}</ul>
  </div>
  <div class="ui ${uiClass}"><img src="${uiImage}" alt=""></div>
</body>
</html>`;
}

async function captureComposite(ctx, language, motif, uiImage, icon) {
  const file = path.join(TMP, `${language}-${motif.file}.html`);
  fs.writeFileSync(file, buildHtml(language, motif, uiImage, icon));
  const page = await preparePage(ctx, `file://${file}`, WIDTH, HEIGHT, 1);
  await page.evaluate(`(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.complete ? null : new Promise((resolve) => { img.onload = img.onerror = resolve; })));
  })()`);
  const { data } = await page.send('Page.captureScreenshot', {
    format: 'jpeg',
    quality: 94,
    fromSurface: true,
    clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 }
  });
  await page.close();
  return data;
}

async function main() {
  const iconFile = fs.readFileSync(path.join(ROOT, 'icons', 'icon128.png'));
  const icon = `data:image/png;base64,${iconFile.toString('base64')}`;
  const ctx = await launch();
  try {
    for (const language of ['de', 'en']) {
      await setSettings(ctx, language);
      const langDir = path.join(TMP, language);
      fs.mkdirSync(langDir, { recursive: true });

      const popupCache = new Map();
      for (const motif of COPY[language].motifs) {
        let uiImage;
        if (motif.ui === 'popup') {
          if (!popupCache.has(motif.state)) {
            popupCache.set(motif.state, await capturePopup(ctx, POPUP_STATES[motif.state]));
          }
          uiImage = popupCache.get(motif.state);
        } else {
          uiImage = await captureOptions(ctx, motif.scroll);
        }
        const data = await captureComposite(ctx, language, motif, uiImage, icon);
        fs.writeFileSync(path.join(langDir, `${motif.file}.jpg`), Buffer.from(data, 'base64'));
        console.log(`${language}/${motif.file}.jpg`);
      }
    }
  } finally {
    await ctx.close();
  }

  for (const language of ['de', 'en']) {
    const target = path.join(OUT, language);
    fs.rmSync(target, { recursive: true, force: true });
    fs.renameSync(path.join(TMP, language), target);
  }
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('Screenshots ersetzt: store/screenshots/{de,en}');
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
