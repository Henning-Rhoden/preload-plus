# Preload+ – Privacy Policy

Last updated: 11 December 2026

Preload+ is a browser extension that preloads video data on YouTube watch pages.
This policy explains what it does with data – which is deliberately very little.

## What the extension stores

Your settings (target buffer, hop size, switches, language, preset) are stored with
`chrome.storage.sync`. If browser sync is enabled, your browser may sync them
across your devices. The developer has no access to this data.

The per-tab pause is stored locally in `chrome.storage.session` under the tab ID.
It survives navigation and reloads, ends with the tab or browser session, and is
never synced. No other data is stored.

## What the extension reads

The extension runs only on `https://www.youtube.com/*` and `https://youtube.com/*`
and reads what is needed for its job: the video element's playback position and
buffer ranges, whether the video is visible, whether an ad is showing, and – only when the data-saver option is enabled – the browser's connection type and save-data
flag. It also notices pointer, keyboard and touch input on the page locally, only to
tell a user seek apart from a seek the player triggers itself; no key, pointer
position or other input content is read or stored. This information stays in the
page and is never sent anywhere.

## What the extension sends

Nothing. It makes no external network requests, uses no analytics, no crash
reporting and no remote code. It does not communicate with the developer or any
third party. (Loading the packaged UI strings from the extension folder is
local and never leaves the browser.)

## Permissions

- `storage` – save and sync your settings.
- Host permission for `www.youtube.com` and `youtube.com` – run the content
  script only on those YouTube hosts.

## Data sharing

No data is sold, shared or transferred to third parties.

## Contact

Questions or requests: write to **rhodenhenning@gmail.com**.

## Changes

If this policy changes, the update will be published with the extension and
noted in the changelog.
