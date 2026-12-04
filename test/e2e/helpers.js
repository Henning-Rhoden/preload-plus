'use strict';

/*
 * Minimaler CDP-Treiber für die lokalen Browser-Tests.
 * Bewusst ohne npm-Abhängigkeit: Node 22 bringt WebSocket mit.
 */

const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const START_TIMEOUT_MS = 25000;

function extensionId() {
  const hash = crypto
    .createHash('sha256')
    .update(fs.realpathSync(ROOT))
    .digest('hex')
    .slice(0, 32);
  return [...hash].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
}

function browserPath() {
  const fromEnv = process.env.BROWSER_PATH;
  if (fromEnv) return fs.existsSync(fromEnv) ? fromEnv : null;
  const candidates = [
    '/usr/bin/brave-browser',
    '/usr/bin/brave',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ];
  return candidates.find((file) => fs.existsSync(file)) || null;
}

function httpJson(port, pathname) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: pathname, timeout: 1000 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(fn, timeoutMs = 15000, intervalMs = 120) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      await sleep(intervalMs);
    }
  }
  throw lastError || new Error('Zeitüberschreitung');
}

class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Set();
    socket.onmessage = (event) => this.handle(JSON.parse(event.data));
    socket.onclose = () => {
      for (const { reject } of this.pending.values()) {
        reject(new Error('CDP-Verbindung geschlossen'));
      }
      this.pending.clear();
    };
  }

  static connect(url) {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      socket.onopen = () => resolve(new Cdp(socket));
      socket.onerror = () => reject(new Error('CDP-WebSocket fehlgeschlagen'));
    });
  }

  handle(message) {
    if (message.id && this.pending.has(message.id)) {
      const { resolve, reject } = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
      return;
    }
    if (message.method) {
      for (const listener of this.listeners) listener(message);
    }
  }

  onEvent(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify(payload));
    });
  }

  close() {
    try {
      this.socket.close();
    } catch {
      // ignorieren
    }
  }
}

async function openPage(cdp, url) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

  const errors = [];
  const off = cdp.onEvent((message) => {
    if (message.sessionId !== sessionId) return;
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      errors.push(details.exception?.description || details.text || 'Ausnahme');
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      errors.push(message.params.entry.text);
    }
  });

  const page = {
    targetId,
    sessionId,
    errors,
    send: (method, params = {}) => cdp.send(method, params, sessionId),
    async evaluate(expression) {
      const result = await cdp.send(
        'Runtime.evaluate',
        { expression, awaitPromise: true, returnByValue: true, userGesture: true },
        sessionId
      );
      if (result.exceptionDetails) {
        const details = result.exceptionDetails;
        throw new Error(details.exception?.description || details.text || 'Auswertung fehlgeschlagen');
      }
      return result.result.value;
    },
    async goto(targetUrl) {
      await page.send('Page.navigate', { url: targetUrl });
      // YouTube leitet beim ersten Aufruf um; ein laufendes evaluate bricht dann ab.
      for (let attempt = 0; attempt < 60; attempt++) {
        try {
          if ((await page.evaluate('document.readyState')) === 'complete') return;
        } catch {
          // Navigation läuft noch.
        }
        await sleep(200);
      }
    },
    async close() {
      off();
      await cdp.send('Target.closeTarget', { targetId });
    }
  };

  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Log.enable');
  if (url) await page.goto(url);
  return page;
}

async function launch() {
  const binary = browserPath();
  if (!binary) throw new Error('Kein Brave/Chrome gefunden – BROWSER_PATH setzen.');

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'preload-e2e-'));
  const child = spawn(
    binary,
    [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-blink-features=AutomationControlled',
      '--disable-features=DisableLoadExtensionCommandLineSwitch',
      `--user-data-dir=${profile}`,
      '--remote-debugging-port=0',
      `--disable-extensions-except=${ROOT}`,
      `--load-extension=${ROOT}`,
      // Nur für die Tests: YouTube darf nach dem Puffern automatisch weiterlaufen.
      '--autoplay-policy=no-user-gesture-required',
      '--window-size=1000,900'
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );

  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => (stderr = (stderr + chunk).slice(-2000)));

  try {
    // Chrome schreibt den tatsächlichen Port in DevToolsActivePort; so gibt es
    // keine Kollision mit anderen Testläufen.
    const port = await waitFor(() => {
      const [line] = fs
        .readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8')
        .trim()
        .split('\n');
      const value = Number(line);
      if (!value) throw new Error('DevToolsActivePort noch leer');
      return value;
    }, START_TIMEOUT_MS);
    const version = await waitFor(() => httpJson(port, '/json/version'), START_TIMEOUT_MS);
    const cdp = await Cdp.connect(version.webSocketDebuggerUrl);
    return {
      cdp,
      profile,
      child,
      extId: extensionId(),
      newPage: (url) => openPage(cdp, url),
      async close() {
        try {
          await cdp.send('Browser.close');
        } catch {
          // Browser ist evtl. schon weg.
        }
        cdp.close();
        await new Promise((resolve) => {
          if (child.exitCode !== null) return resolve();
          child.once('exit', resolve);
          setTimeout(() => {
            child.kill('SIGKILL');
            resolve();
          }, 3000);
        });
        try {
          fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
        } catch {
          // Ein hängender Profilordner darf den Test nicht kippen.
        }
      }
    };
  } catch (error) {
    child.kill('SIGKILL');
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    } catch {
      // ignorieren
    }
    throw new Error(
      `Browser startete nicht (${binary}). Ohne Display hilft: xvfb-run -a npm run test:e2e\n${stderr}`
    );
  }
}

module.exports = { browserPath, extensionId, launch, sleep, waitFor };
