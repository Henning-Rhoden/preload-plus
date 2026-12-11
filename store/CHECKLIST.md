# Preload+ – Chrome Web Store upload checklist

Work through this once, top to bottom.

> **Note:** There is currently no public repository. Host PRIVACY.md yourself
> (Gist, personal page, etc.) so the Privacy policy URL is reachable.

## 0. Before anything else

- [ ] Host `PRIVACY.md` publicly and copy the reachable URL.
- [ ] Paste that URL into the Chrome Web Store “Privacy policy” field.
- [ ] Contact email is already set: rhodenhenning@gmail.com.

## 1. Developer account

- [ ] Sign in at <https://chrome.google.com/webstore/devconsole> with the Google
      account you want to keep.
- [ ] Pay the one-time **5 USD** registration fee.
- [ ] Verify the contact email address.
- [ ] Complete the **EU trader declaration** (private individual → non-trader;
      the listing then shows without trader information).

## 2. Build the upload package

The ZIP must contain the extension, not the repository extras. From the project
root:

```bash
rm -rf dist && mkdir -p dist/stage
cp -r manifest.json background.js content.js settings.js logic.js i18n.js \
      popup.html popup.js options.html options.js about.html about.js \
      ui.css icons _locales LICENSE.md dist/stage/
cd dist/stage && zip -r ../preload-plus-1.11.0.zip . && cd ../..
rm -rf dist/stage
```

Check before uploading:

- [ ] `manifest.json` is at the ZIP root (not inside a folder).
- [ ] No `store/`, `tests/`, `.git/` or `node_modules/` in the ZIP.
- [ ] The version in the ZIP matches the listing (`1.11.0`).
- [ ] `npm run check:release` besteht (Version, Doku, Screenshots, Store-Dateien).
- [ ] Screenshots bei Bedarf mit `xvfb-run -a npm run screenshots` aus der
      aktuellen UI neu erzeugen (alte Bilder werden erst nach Erfolg ersetzt).

## 3. Upload

- [ ] Dashboard → **New item** oder bei bestehendem Listing **neue Version** → `dist/preload-plus-1.11.0.zip` hochladen.
- [ ] Wait for the automatic package validation.

## 4. Store listing

Copy the texts from `store/listing.md`.

- [ ] Name: **Preload+**
- [ ] Short description (≤132 characters)
- [ ] Detailed description (English and German)
- [ ] Category: **Tools**
- [ ] Language: German, add English as a second language
- [ ] Graphics:
  - [ ] Store icon 128×128 (comes from `manifest.json`)
  - [ ] Screenshots 1280×800 (JPG): `store/screenshots/en/` and `store/screenshots/de/`
        (01/02 mit aktueller Popup-UI inkl. Tab-Pause-Button und Versionsanzeige
        1.11.0; 05/06 mit den Videoende-/Browserlimit-Hinweisen; 03/04 mit der
        Options-UI ohne Versionsanzeige)
  - [ ] Small promo tile 440×280: `store/assets/promo-440x280.png`
- [ ] Website / support URL: optional
- [ ] Privacy policy URL: the publicly hosted PRIVACY.md

## 5. Privacy practices tab

- [ ] Single purpose: the sentence from `store/listing.md`.
- [ ] Data usage: **no data collected** (nothing is transmitted; settings stay in
      `chrome.storage.sync`).
- [ ] Permission justification: `storage` and the YouTube host permission, as
      written in `store/listing.md`.
- [ ] Remote code: **No**.
- [ ] Confirm the three certification checkboxes truthfully (no data sale, no
      unrelated use, no creditworthiness use).

## 6. Submit and wait

- [ ] Visibility: **Public**, all regions.
- [ ] Submit for review. First reviews of new publishers commonly take a few
      days, sometimes one to two weeks.
- [ ] If rejected, read the exact policy cited; most likely candidates are
      trademark (name/icon) or "functionality does not match description". Fix
      and resubmit — do not resubmit unchanged.

## 7. After publishing

- [ ] Test the store install in a fresh browser profile (not the dev profile).
- [ ] Watch the first reviews for two recurring themes: data usage and the
      still frame during playback. Both are documented in the listing; if they
      still surprise people, adjust the description, not the code.
- [ ] Keep the tests running (`npm test`, `npm run check`, `npm run test:e2e`) before every update.
- [ ] Expect YouTube player changes; a broken release can be fixed and pushed as
      a new version within the review window.

## Known risks (honest)

- **Trademark:** the name no longer contains "YouTube" and the icon is neutral,
  but the description still mentions YouTube descriptively. That is allowed; do
  not add the logo or imply affiliation.
- **Gray area:** the extension seeks within the player to grow the buffer. It
  does not download, block ads or bypass DRM. Keep it that way.
- **Review verifiability:** the effect is subtle on fast connections. The popup
  shows the buffer, which helps reviewers see that it works.
