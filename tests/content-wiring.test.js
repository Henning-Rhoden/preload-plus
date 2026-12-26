'use strict';

/*
 * Tests für die Verdrahtung in content.js: Video-Listener, Stall-Warnung,
 * Wechsel des Video-Elements und die Nachrichten des Popups.
 * Eine kleine Fake-DOM mit steuerbaren Timern ersetzt die YouTube-Seite.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

const logicSandbox = {};
vm.runInNewContext(read('content/logic.js'), logicSandbox, { filename: 'logic.js' });
const { STALL_GRACE_MS } = logicSandbox.YTPL;

class FakeTarget {
  constructor() {
    this.listeners = new Map();
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }

  removeEventListener(type, fn) {
    const set = this.listeners.get(type);
    if (set) set.delete(fn);
  }

  listenerCount(type) {
    const set = this.listeners.get(type);
    return set ? set.size : 0;
  }

  dispatchEvent(event) {
    const set = this.listeners.get(event.type);
    if (set) for (const fn of [...set]) fn(event);
    return true;
  }

  emit(type, extra = {}) {
    return this.dispatchEvent({ type, target: this, ...extra });
  }
}

function makeVideo({ duration = 634, start = 30, end = 45 } = {}) {
  const video = new FakeTarget();
  video.nodeType = 1;
  video.tagName = 'VIDEO';
  video.isConnected = true;
  video.duration = duration;
  video.paused = true;
  video.muted = false;
  video.readyState = 4;
  video.networkState = 2;
  video.ended = false;
  video.currentTime = start;
  video.buffered = {
    length: 1,
    start: () => 0,
    end: () => end
  };
  video.play = () => {
    video.paused = false;
    return Promise.resolve();
  };
  video.pause = () => {
    video.paused = true;
  };
  return video;
}

function createHarness() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();

  const startTimer = (fn, ms, interval) => {
    const id = nextId++;
    const delay = Math.max(0, Number(ms) || 0);
    timers.set(id, { fn, at: now + delay, interval: interval ? Math.max(1, delay) : 0 });
    return id;
  };
  const clearTimer = (id) => {
    timers.delete(id);
  };

  /** Führt alle fälligen Timer bis zum Zeitpunkt now + ms in Reihenfolge aus. */
  function advance(ms) {
    const deadline = now + ms;
    for (let guard = 0; guard < 10000; guard += 1) {
      let next = null;
      for (const [id, timer] of timers) {
        if (timer.at <= deadline && (!next || timer.at < next.timer.at)) {
          next = { id, timer };
        }
      }
      if (!next) break;
      now = next.timer.at;
      if (next.timer.interval > 0) next.timer.at = now + next.timer.interval;
      else timers.delete(next.id);
      next.timer.fn();
    }
    now = deadline;
  }

  const doc = new FakeTarget();
  doc.visibilityState = 'visible';
  doc.documentElement = { nodeType: 1 };

  let video = makeVideo();
  doc.querySelector = (selector) => {
    if (selector === 'video.html5-main-video') return video;
    if (selector === 'video') return video;
    return null;
  };

  const observers = [];
  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }
    observe(target, options) {
      this.target = target;
      this.options = options;
    }
    disconnect() {
      this.disconnected = true;
    }
    trigger(mutations) {
      this.callback(mutations);
    }
  }

  const messages = [];
  const messageListeners = [];
  const storageListeners = [];
  const stored = { freezeFrame: false, quiet: false };
  const chrome = {
    storage: {
      sync: {
        get: (defaults, callback) => callback({ ...stored })
      },
      onChanged: { addListener: (fn) => storageListeners.push(fn) }
    },
    runtime: {
      id: 'test-extension',
      lastError: null,
      onMessage: { addListener: (fn) => messageListeners.push(fn) },
      sendMessage: (message, callback) => {
        messages.push(message);
        if (callback) callback();
      }
    }
  };

  const sandbox = {
    setTimeout: (fn, ms) => startTimer(fn, ms, false),
    clearTimeout: clearTimer,
    setInterval: (fn, ms) => startTimer(fn, ms, true),
    clearInterval: clearTimer,
    chrome,
    document: doc,
    location: { hostname: 'www.youtube.com', pathname: '/watch', search: '?v=abc' },
    navigator: {},
    MutationObserver: FakeMutationObserver,
    console
  };
  vm.runInNewContext(read('content/settings.js'), sandbox, { filename: 'settings.js' });
  vm.runInNewContext(read('content/logic.js'), sandbox, { filename: 'logic.js' });
  vm.runInNewContext(read('content/preload.js'), sandbox, { filename: 'preload.js' });
  vm.runInNewContext(read('content/content.js'), sandbox, { filename: 'content.js' });

  return {
    doc,
    advance,
    messages,
    observers,
    getVideo: () => video,
    setVideo(next) {
      video = next;
    },
    status() {
      let response;
      for (const listener of messageListeners) {
        listener({ type: 'status' }, {}, (value) => {
          response = value;
        });
      }
      return response;
    },
    send(message) {
      let response;
      for (const listener of messageListeners) {
        listener(message, {}, (value) => {
          response = value;
        });
      }
      return response;
    }
  };
}

test('Content-Script hängt die Video-Listener einmal an und meldet den Status', () => {
  const h = createHarness();
  h.advance(2500);

  const video = h.getVideo();
  assert.equal(video.listenerCount('waiting'), 1);
  assert.equal(video.listenerCount('stalled'), 1);
  assert.equal(video.listenerCount('seeking'), 1);
  assert.equal(video.listenerCount('playing'), 1);

  const status = h.status();
  assert.equal(status.hasVideo, true);
  assert.equal(status.onWatchPage, true);
  assert.equal(status.stalled, false);
});

test('ein waiting-Ereignis setzt nach der Karenzzeit die Stall-Warnung', () => {
  const h = createHarness();
  const video = h.getVideo();
  video.paused = false;
  h.advance(1000);

  video.emit('waiting');
  h.messages.length = 0;
  h.advance(STALL_GRACE_MS - 100);
  assert.equal(h.status().stalled, false, 'noch innerhalb der Karenzzeit');

  h.advance(100);
  assert.equal(h.status().stalled, true, 'Warnung nach der Karenzzeit');
  const badge = h.messages.filter((message) => message.type === 'badge').at(-1);
  assert.equal(badge.type, 'badge');
  assert.equal(badge.busy, false);
  assert.equal(badge.low, true);
});

test('playing löscht den geplanten Stall-Timer', () => {
  const h = createHarness();
  const video = h.getVideo();
  video.paused = false;
  h.advance(1000);

  video.emit('waiting');
  h.advance(600);
  video.emit('playing');
  h.advance(STALL_GRACE_MS + 1000);

  assert.equal(h.status().stalled, false);
});

test('ein neues Video-Element bekommt die Listener sofort über den DOM-Beobachter', () => {
  const h = createHarness();
  h.advance(1000);
  const oldVideo = h.getVideo();
  const nextVideo = makeVideo({ start: 10, end: 20 });

  h.setVideo(nextVideo);
  assert.equal(h.observers.length, 1, 'Beobachter ist angemeldet');
  h.observers[0].trigger([{ addedNodes: [nextVideo], removedNodes: [oldVideo] }]);

  assert.equal(nextVideo.listenerCount('waiting'), 1, 'Listener ohne nächsten Tick');
  assert.equal(nextVideo.listenerCount('seeking'), 1);

  nextVideo.paused = false;
  nextVideo.emit('waiting');
  h.advance(STALL_GRACE_MS);
  assert.equal(h.status().stalled, true);

  // Entferntes Video: Der Status meldet kein Video mehr.
  h.setVideo(null);
  h.observers[0].trigger([{ addedNodes: [], removedNodes: [nextVideo] }]);
  assert.equal(h.status().hasVideo, false);
});

test('Tab-Pause über Nachricht setzt den Zustand und informiert den Hintergrund', () => {
  const h = createHarness();
  h.advance(1000);
  h.messages.length = 0;

  const response = h.send({ type: 'setTabPaused', value: true });
  assert.equal(response.paused, true);
  const status = h.status();
  assert.equal(status.tabPaused, true);
  assert.equal(status.reason, 'tab-paused');
  assert.ok(
    h.messages.some((message) => message.type === 'tabPause' && message.value === true),
    'Hintergrund-Worker bekommt die Pause'
  );
});
