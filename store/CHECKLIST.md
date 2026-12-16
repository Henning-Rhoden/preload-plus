# Preload+ – Chrome Web Store upload checklist

Work through this once, top to bottom.

> The privacy policy is hosted at
> <https://rhodenhenning-commits.github.io/preload-plus-privacy/>
> (repository: <https://github.com/rhodenhenning-commits/preload-plus-privacy>).
> Check that it is reachable and use that URL in the “Privacy policy” field.
> Everything for the store lives in `store/`; `release/` no longer exists.

## 0. Before anything else

- [ ] Check the hosted privacy policy URL is reachable.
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
npm run build
```

The script writes `dist/preload-plus-1.12.1-install/` and
`dist/preload-plus-1.12.1-install.zip`, re-reads the archive and checks every entry and
its size. It fails instead of producing an incomplete package. The ZIP is a
build output and is not committed to Git.

Check before uploading:

- [ ] `manifest.json` is at the ZIP root (not inside a folder).
- [ ] No `store/`, `tests/`, `.git/` or `node_modules/` in the ZIP.
- [ ] The version in the ZIP matches the listing (`1.12.1`).
- [ ] `npm run check:release` besteht (Version, Doku, Screenshots, Store-Dateien).
- [ ] Screenshots bei Bedarf mit `xvfb-run -a npm run screenshots` aus der
      aktuellen UI neu erzeugen (alte Bilder werden erst nach Erfolg ersetzt).

## 3. Upload

- [ ] Dashboard → **New item** oder bei bestehendem Listing **neue Version** → `dist/preload-plus-1.12.1-install.zip` hochladen.
- [ ] Wait for the automatic package validation.

## 4. Store listing

Copy the texts from `store/listing.md`; field values are in `dashboard-felder.md`.

- [ ] Name: **Preload+**
- [ ] Short description (≤132 characters)
- [ ] Detailed description (English and German)
- [ ] Category: **Tools**
- [ ] Language: German, add English as a second language
- [ ] Graphics:
  - [ ] Store icon 128×128: `store/assets/icon128.png`
  - [ ] Screenshots 1280×800 (JPG): upload five per language from
        `store/screenshots/en/` and `store/screenshots/de/` in this order:
        `01-buffer`, `03-pause`, `04-controls`, `05-video-end`,
        `06-buffer-limit`. `02-fill` stays in the repository for the README
        and demo, but the store dashboard allows at most five screenshots.
  - [ ] Small promo tile 440×280: `store/assets/promo-440x280.png`
  - [ ] Marquee 1400×560 (optional): `store/assets/marquee-1400x560.png`
- [ ] Website / support URL: optional
- [ ] Privacy policy URL: <https://rhodenhenning-commits.github.io/preload-plus-privacy/>

## 5. Privacy practices tab

- [ ] Single purpose: the sentence from `store/privacy-practices.md` / `store/listing.md`.
- [ ] Data usage: **no data collected** (nothing is transmitted; settings stay in
      `chrome.storage.sync`).
- [ ] Permission justification: `storage` and the YouTube host permission, as
      written in `store/privacy-practices.md`.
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
