# Preload+

> ### ⬇ [Download Preload+](https://github.com/Henning-Rhoden/preload-plus/releases/latest) · [Step-by-step installation guide](INSTALLATION.de.md) (German)
>
> Not in the Chrome Web Store or the Microsoft Edge Add-ons yet. Unpack the
> ZIP, open `chrome://extensions`, `brave://extensions` or
> `edge://extensions`, enable **Developer mode**, click **Load unpacked** and
> select the folder that contains `manifest.json`.
>
> Every file in this repository is source code – **you only need the ZIP from
> the release.**

**More buffer for YouTube in Chrome, Brave and Microsoft Edge.**

Preload+ is an independent browser extension that gets the YouTube player
to buffer well beyond its usual 10–25 seconds. It uses short, careful seeks, an
adaptive hop size and a freeze-frame overlay – no downloads, no external servers,
no telemetry.

[![tests](https://github.com/Henning-Rhoden/preload-plus/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Henning-Rhoden/preload-plus/actions/workflows/tests.yml)
[![Version 1.13.0](https://img.shields.io/badge/version-1.13.0-blue)](manifest.json)
[![license](https://img.shields.io/badge/license-GPL--3.0-green)](LICENSE.md)
[![Manifest V3](https://img.shields.io/badge/manifest-v3-8a2be2)](manifest.json)
[![Chrome, Brave & Edge](https://img.shields.io/badge/browser-Chrome%20%7C%20Brave%20%7C%20Edge-f56a4a)](#installation)

**[Deutsch](README.de.md)** · **English**

*Independent project – not affiliated with YouTube, Google or Microsoft.*

## Demo

<p align="center"><img src="docs/demo/preload-plus-demo.gif" alt="Recording: 24 seconds buffered, one click on fill buffer, buffer grows to 3:58" width="820"></p>

Ten seconds of real footage (German interface): 24 seconds of buffer, one click
on **Puffer auffüllen** – *fill buffer* – and it grows to nearly four minutes
while playback continues.

## Screenshots

<p align="center"><img src="store/screenshots/en/01-buffer.jpg" alt="Popup showing 3:06 buffered ahead with a 4:00 target" width="820"></p>

| Fill result | Controls and settings |
| --- | --- |
| <img src="store/screenshots/en/02-fill.jpg" alt="Filling the buffer in one click: 3:46 buffered ahead" width="405"> | <img src="store/screenshots/en/04-controls.jpg" alt="Settings page with presets and buffer controls" width="405"> |

## Why

YouTube's DASH player keeps a small forward buffer. When the network stalls, the
video stalls with it. Preload+ builds a comfortable reserve ahead of the playback
position – typically three to four minutes – so short drops in bandwidth no longer
interrupt playback.

The extension does not download or store videos. It only nudges the existing
player to fetch more of what it is already streaming.

## Features

- **Automatic preloading** up to a configurable target buffer
- **End-of-video aware** – caps the target at the remaining runtime and reports
  a complete buffer at the end instead of chasing an unreachable target
- **No pointless hops at the end** – the remaining runtime counts as fully
  buffered, so the extension stops cleanly instead of retrying every second
- **Stop at the buffer limit** – if the browser evicts the buffer at the
  playback position or no gain occurs, Preload+ restores the buffer there and
  stops further hops; the popup points to Chromium's memory limit
- **Fill buffer in one click** – pauses a playing video (for up to about 60 s),
  preloads while paused and resumes automatically, without the visible hop; the popup reports
  "Buffer full" or a partial fill **and how much was added** (e.g. `+2:14 in 38 s`)
- **Stable display while filling** – the popup keeps showing the buffer at your
  playback position, so the value no longer drops to 0:00 during each hop
- **Honest resume feedback** – if a playing video cannot be resumed, the popup
  asks you to press play instead of silently staying paused
- **Low-buffer and stall warning** – during playback, an orange toolbar dot and
  a popup hint appear when less than 15 seconds are buffered ahead or playback
  has been stalling for more than 1.2 seconds; the warning is advisory, appears
  only while the extension is enabled, and does not start a fill on its own
- **Per-tab pause** – stops automatic preloading for the current tab until you
  resume it or close the tab; manual filling still works and the global switch
  is not affected
- **Presets** – Conservative / Normal / Aggressive / Custom in the settings;
  picking a preset sets target, hop size and intervals; manual edits switch to Custom
- **Toolbar badge per tab** – red while a hop is running, orange for a low
  buffer or a stall; each dot belongs to its tab, and closing or reloading the
  tab clears it
- **No stutter during playback** – by default it only hops while the video is
  paused
- **Adaptive hop size** that measures the actual gain and shrinks itself when a
  seek would leave a gap – and recovers after a timeout instead of staying
  locked for the whole video
- **Freeze-frame overlay** so the jump to the buffer end is not visible as a
  scene change; it follows the player when it is resized or the page scrolls
- **Mute during the jump**; preloading runs while paused by default, optionally also during playback
- **Real user input wins** – a seek or play/pause you perform during a hop is
  respected; seeks the player triggers itself (quality switch, stream restart)
  no longer block the return, so the video cannot be left at the far buffer point
- **Form fields do not count as input** – typing in the search, comments or
  other form fields leaves a running hop untouched
- **Video element swap detected at once** – when YouTube replaces the `<video>`
  element, the listeners attach immediately instead of on the next tick
- **Cooldown after real user input** (seek, play, pause) to stay out of the way
- **Skips ads, live streams, Shorts and videos under two minutes**
- **Smarter preloading while the video is not visible** (background tab or
  scrolled away): longer intervals and smaller hops when enabled
- **Respects data saver** and very slow connections
- **Diagnostics in the popup** – player detected, current status, last hop and
  hop lock
- **Idle reasons explained** – the popup says when data saver or an invisible
  video is why automatic preloading is paused
- **Keyboard shortcuts** – `Alt+Shift+S` toggles, `Alt+Shift+F` fills the buffer
- **Validated settings** stored centrally through `chrome.storage.sync`
- **Bilingual interface** – German and English, chosen automatically from the browser language, with a manual override in settings
- **No telemetry, no external servers, no third-party dependencies**

## How it works

1. Remember the current playback position.
2. Seek just past the end of the buffered range (3 seconds by default). The
   player fetches data there and the new range joins the old one seamlessly.
3. Seek straight back. The buffered data stays, playback continues. The freeze
   frame stays on screen until the frame at the old position is actually shown.
4. Repeat until the target buffer or the end of the video is reached.

While a hop runs, the player occasionally performs a seek of its own (quality
change, stream restart). Preload+ only treats a seek as user input when pointer
or keyboard input actually preceded it and it did not land on the hop target;
everything else is followed by the return seek. This is what keeps the flip
from being left at the distant buffer position.

The hop has to stay small: a large jump creates an unbuffered hole, and the
buffer does not get longer in the end. Because the player's fetch behaviour
differs from video to video, the extension measures the gain after every jump.
If the gain is missing or the wait times out, the hop is halved (minimum 1 s) and
kept small for 90 seconds; afterwards it grows again. A different video or a
changed hop setting resets it immediately.

Because the seek target is the end of the buffer, the player can jump several
minutes ahead for a few hundred milliseconds. The **freeze-frame** option keeps
the current frame on screen during that moment, so the user sees a short still
frame instead of a scene change. The still frame stays until the hop back is
complete and the new frame at the old position is rendered – or for at most
700 ms if a slow decoder needs longer. In normal playback that is enough to keep
the distant buffer position from flashing up.

## Installation

1. Open `chrome://extensions`, `brave://extensions` or `edge://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`
   (or unpack the release zip first).
4. Open a YouTube watch page and click the toolbar icon.

After changing the source, reload the extension on the extensions page and reload
the YouTube tab.

## Chrome Web Store and Microsoft Edge Add-ons

The Chrome Web Store package (listing, checklist, dashboard fields, privacy
policy, screenshots, promo tile) lives in `store/`. The Edge package with a
300×300 logo, listing, checklist and certification notes lives in
`store/edge/`. `npm run build` cleans `dist/` and writes two identical upload
ZIPs: `preload-plus-1.13.0-install.zip` and
`preload-plus-1.13.0-edge-install.zip`; they are not committed. Until a listing
is live, install the extension unpacked as described above.

## Usage

The popup shows the forward buffer, the target, the total buffered amount and a
progress bar. **Fill buffer** pauses a playing video, preloads while paused and
resumes automatically – the buffer grows without a visible hop. It only works on
desktop watch pages on `www.youtube.com` or `youtube.com`. When the target is already buffered the button reads **Buffer
full**; live streams, Shorts, ads and videos under two minutes show a short hint
instead. A fill that reaches only part of the target within about 60 seconds reports
that in the popup, including how many seconds were added and how long the run
took. If the player does not resume playback afterwards, the popup says so and
asks you to press play. Under the button a small diagnostics block shows the current
hop size, whether the player was detected, why preloading is idle right now and
the result of the last hop. The footer links to the settings and to the About
page.

**Pause this tab** sits under the fill button. It only stops automatic
preloading for the current tab and survives YouTube navigation and reloads;
press **Resume tab**, close the tab or restart the browser to end it. The pause
is kept per tab in the browser session and is not synced. Manual filling stays
available the whole time, and the global **Active** switch is unaffected.
During playback, a buffer below 15 seconds or a stall longer than 1.2 seconds
shows an orange dot and a popup hint. Preload+ deliberately does not fill
automatically in that case; press **Fill buffer** if you want to.

Keyboard shortcuts: **Alt+Shift+S** toggles the extension, **Alt+Shift+F** fills
the buffer. Both can be changed under `brave://extensions/shortcuts` or
`chrome://extensions/shortcuts`. A red dot on the toolbar icon shows while a hop
is running, an orange dot warns about a low buffer or stall; the dot belongs to
the tabs, so a second YouTube tab cannot clear it.

Settings apply immediately to open YouTube tabs. The options page clamps invalid
values visibly, offers **Reset to defaults**, and can copy the Chromium launch
flags. The About button opens a dedicated page with author, license and the full
feature list. The interface follows the browser language: German browsers get the
German UI, everything else falls back to English. Under **Settings → Language**
you can fix the interface to German, English or automatic at any time; open
extension pages update immediately.

## Settings

| Option | Default | Description |
| --- | --- | --- |
| Language | Automatic | Follow the browser language, or fix the UI to German or English |
| Extension enabled | on | Preload automatically on every watch page; manual filling still works; warnings only appear while enabled |
| Preset | Normal | Conservative / Normal / Aggressive / Custom – sets target, hop and intervals; Custom is shown when your values match no preset |
| Target buffer | 4 min | How much video should be buffered ahead; at the end of a video the remaining runtime is the limit |
| Hop past the buffer end | 3 s | Measured to be seamless; halved automatically on gaps or timeouts |
| Pause between hops | 6 s | Smaller is more aggressive and more noticeable |
| Wait per hop | 12 s | Abort and halve the hop if the target is not buffered in time |
| Mute during the jump | on | Prevents audio dropouts |
| Freeze frame during the jump | on | Shows a still frame instead of the position change |
| When to preload | Only while paused | Only while paused (invisible with the freeze frame) or also during playback (a brief still frame) |
| Preload while the video is not visible | off | Background tab or scrolled-away video; when on, uses longer intervals and smaller hops |
| Respect data saver | on | No automatic preloading when data saver is on or the connection is very slow |

## Chromium's hard limit

Chromium caps the MediaSource buffer at **150 MB of video and 12 MB of audio**
(about five minutes at 1080p). This is hard-coded in Chromium
(`media/base/media_switches.cc`) and cannot be raised by an extension. More
requires launching the browser with higher limits:

```bash
brave-browser --mse-video-buffer-size-limit-mb=512 --mse-audio-buffer-size-limit-mb=32
msedge --mse-video-buffer-size-limit-mb=512 --mse-audio-buffer-size-limit-mb=32
```

On Linux, add the flags after `Exec=` in the `.desktop` file (preferably a copy
under `~/.local/share/applications/`) or start the browser from a terminal. On
Windows and macOS, add them to the shortcut or launcher you use to start the
browser. The limit only applies after a full browser restart.

Without these flags, a target buffer of three to five minutes makes sense; much
more will be discarded by the browser.

## Limits and side effects

- **Invisible by default:** hops happen while paused, where they are not seen.
  If preloading during playback is enabled, every hop is a short seek; mute and
  freeze-frame reduce it to a still frame of roughly 0.3–0.5 s.
- **Traffic:** more data is fetched than during normal viewing. With *Respect
  data saver* enabled, it stops automatically when the browser reports data
  saver or a very slow connection.
- **Foreground by default:** Chrome, Brave and Edge throttle timers in background
  tabs, so preloading effectively pauses when the YouTube tab is not visible.
  The optional *Preload while the video is not visible* setting lifts that, but
  hops may run late or stall.
- **Short mute when preloading unseen:** with *Preload while the video is not
  visible* on, a scrolled-away but audible video is muted for the length of a
  hop (up to 1.2 s). The mute is deliberate – it prevents audible dropouts.
- **Not affected:** ads, live streams, Shorts and videos shorter than two
  minutes are skipped.
- **Warning, not a guarantee:** the low-buffer/stall warning starts at 15 s of
  buffer and 1.2 s of stalling, and only while the extension is enabled. It is
  advisory and never fills automatically, so a stall can still interrupt
  playback; use **Fill buffer** if needed.
- **End of video:** the target cannot exceed the remaining runtime. If the
  buffer reaches the end, the popup says so; that is not a failure to reach the
  configured target.
- **Browser-limit hint is a heuristic:** three hops in a row without any buffer
  gain suggest that Chromium is not accepting more data, but a slow network or
  a failed segment can look the same. The hint is advisory and does not disable
  filling.
- **Per-tab pause is local:** it is stored in `chrome.storage.session`, survives
  navigation and reloads, ends with the tab or browser session, and is not
  synced. Manual filling and the global switch keep working.
- **Resume can be refused:** if the player stays paused after a fill, the popup
  says so – press play to continue.
- **Not offline:** nothing is stored permanently; reloading the tab discards the
  buffer.
- If you dislike touching the player at all, FreeTube or yt-dlp offer real
  offline downloads instead.

## Measured results

Measured on “Big Buck Bunny 4K” (10:34) with Brave (Chromium 158),
paused player, target 4 minutes:

| Configuration | Buffer ahead after 80 s | Ranges |
| --- | --- | --- |
| Without the extension (control) | 24.4 s (unchanged) | 1 |
| Extension, 3 s hop | **249.6 s** | 1 (seamless) |
| Extension, 6 s hop (before auto-adjustment) | 23.7 s, buffer stalled | 2 (gap) |
| Extension, 6 s hop (with auto-adjustment) | 232 s | 1 |

With the default settings the buffer grew 16 → 44 → 92 → 157 → 250 s within
75 s, then the extension stopped because the target was reached. A hop takes
about 0.34–0.44 s and added roughly 25–45 s of buffer.

A later run with 1.4.0 verified the freeze-frame overlay, a target of 421 s, the
timeout path (3 s → 1.5 s, locked), and a 90 s playback run during which the
buffer grew from 20 s to 135 s.

### Stutter measurement (1.7.0)

Measured on “Big Buck Bunny 4K” in Brave under Xvfb (software
decode, so absolute values differ from real hardware). Frame gaps were recorded
with `requestVideoFrameCallback`: time without a newly presented frame.

| Configuration | Worst gap | Gaps over 300 ms |
| --- | --- | --- |
| Without the extension (control) | 167 ms | 0 |
| 1.6.1, hop during playback | 617 ms | 1 |
| 1.6.1, hop that timed out | 12,366 ms | 1 |
| 1.7.0, playback (paused only) | 183 ms | 0 |

The 12-second outlier was the configured wait for a buffer that never arrived at
the far position. 1.7.0 caps that wait at 1.2 s while playing, never hops during
playback by default, and preloading while paused is invisible in this setup.

### Overlay test (1.7.1)

A frame log (`requestVideoFrameCallback`) and a MutationObserver on the still
frame compare when the overlay disappears with when the first frame at the return
position is actually shown:

| Case | Overlays | Removed after the frame | Frame after the return seek |
| --- | --- | --- | --- |
| Paused hop | 2 | 1–2 ms | 25–88 ms |
| Playback hop | 2 | −2 to +3 ms | 32–511 ms |

The still frame therefore stays until the new frame arrives (the deviation is in
the millisecond range, essentially callback ordering), or at most 700 ms if the
decoder is slower. Before 1.7.1 it was
removed directly after the seek back – measured roughly 180–500 ms too early,
with the distant buffer position visible during that time.

### Seek robustness (1.12.0)

Verified in a headless Brave against “Big Buck Bunny 4K” (10:34), paused player,
target 240 s: the buffer grew from 0 to 242 s in about 80 s (20 hops), the freeze
frame covered the video during every forward hop, and the extension stopped with
“target reached”. A forced extra seek during a hop – the way a quality switch or
stream restart can look – used to leave the video at the distant buffer point;
with 1.12.0 the position returns to the origin. A manual fill at a paused player
added 234 s in 7.7 s (19 hops).

## Project structure

```
manifest.json              Manifest V3 (extension root)
background/
  service-worker.js        Service worker: shortcuts, badge and per-tab pause
content/
  settings.js              Shared defaults, limits and validation
  logic.js                 Pure buffer and timing calculations (DOM-free, unit-tested)
  preload.js               Jump, fill, status and warning engine (DOM-free via helpers)
  content.js               Page wiring: video, user input, settings, messaging, ticker
popup/
  popup.html / popup.js    Status, fill buffer, per-tab pause, diagnostics
  popup.css                Shared design system (light and dark)
  i18n.js                  Automatic language handling
options/
  options.html / options.js  Settings, reset, flag copying
  about.html / about.js      Author, license and feature list
_locales/                  German and English UI strings
icons/                     16 / 32 / 48 / 128 px icons
tests/               Node tests (no dependencies)
test/e2e/            Local browser tests (Brave or Chrome)
scripts/             Release checks and screenshot generator (no dependencies)
store/               Store package: listing, checklist, dashboard fields, privacy page, screenshots, graphics
store/edge/          Microsoft Edge Add-ons package: 300×300 logo, listing, checklist, certification notes
PRIVACY.md           Privacy policy for the store
package.json         Test and check scripts
CHANGELOG.md         Release notes
LICENSE.md           GNU GPL v3.0
README.md            English documentation
README.de.md         German documentation
```

## Development

```bash
npm test             # unit and consistency tests, no dependencies
npm run check        # syntax check of all scripts
npm run test:e2e     # popup, options and About in a real browser
npm run screenshots  # store images from the real popup/options UI
npm run build        # store ZIP in dist/ (no dependencies, validated)
npm run check:release # version, docs, screenshots and store assets
```

The Node tests cover settings normalisation, preset ranges and detection, the
manifest, locale parity, placeholders and map keys, HTML ids, file references,
the per-tab badge, the pure buffer, jump and timing calculations in `logic.js`
(watch-page detection, data saver, seek and play/pause classification), the
jump engine in `preload.js` against a simulated video, the page wiring in
`content.js` against a fake DOM with controllable timers (video listeners,
stall warning, video element swap, badge, tab pause), and the allow-list
markup rendering in `i18n.js`. The engine test also covers a player-internal
seek during a hop, a genuine user seek, cleanup after an error and the
auto-resume after filling (success and refusal). Test files are discovered
automatically from `tests/*.test.js`. The
browser tests render the three pages in German and English, check the fill
states, end-of-video progress, data-saver/hidden hints and the preset/custom
switch; they need a local Brave or Chrome (path in `BROWSER_PATH`, default
`brave-browser`). Branded Google Chrome 137 and newer ignores
`--load-extension`; for the browser tests use Brave, Chromium or Chrome for
Testing and point `BROWSER_PATH` at it. The UI tests run in CI on Node 22 under
Xvfb and fail instead of skipping if no browser is available.
`npm run test:e2e:youtube` additionally checks a real watch page (network
required) for buffer growth, auto-resume, tab-pause persistence after a reload,
the stall warning and a user seek during filling; it stays manual. The store
screenshots are generated from the real popup/options pages by
`scripts/build-screenshots.js` (`xvfb-run -a npm run screenshots` without a
display); the old files are only replaced after all twelve images succeeded.
There is no compilation step; `npm run build` only packages the store ZIP and
re-reads its entries.

## Privacy

Preload+ reads only what is needed to control the local video element: playback
position, buffer ranges, video visibility, ad markers and (when enabled) the
browser's connection type for the data-saver check. Settings are stored with
`chrome.storage.sync`; the per-tab pause is kept in `chrome.storage.session` and
ends with the tab or browser session. No data is sent to the author or to third
parties, and there is no analytics, tracking or advertising.

## License

Copyright © 2026 Henning Rhoden (Henne).

This program is free software: you can redistribute it and/or modify it under
the terms of the **GNU General Public License v3.0** as published by the Free
Software Foundation. It is distributed WITHOUT ANY WARRANTY. The full license
text is in [LICENSE.md](LICENSE.md).

## Author

**Henning Rhoden (Henne)** — author and developer.

Developed as an independent one-person project for Chrome, Brave and Microsoft Edge.
