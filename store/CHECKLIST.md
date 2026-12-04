# Preload+ – Chrome Web Store upload checklist

Work through this once, top to bottom. Nothing here needs code changes.

> **TODO before publishing (blocking):** `<REPOSITORY_URL>` and `<PRIVACY_URL>`
> are still placeholders in `PRIVACY.md`, `store/listing.md` and this file.
> They must be replaced with reachable URLs; see section 0.

## 0. Before anything else (5 minutes)

- [ ] Replace `<REPOSITORY_URL>` in `PRIVACY.md` (the contact address
      `rhodenhenning@gmail.com` is already set).
- [ ] Replace `<REPOSITORY_URL>` and `<PRIVACY_URL>` in `store/listing.md`.
- [ ] Publish `PRIVACY.md` publicly (GitHub repo or GitHub Pages) and copy the
      URL – the Developer Dashboard requires a reachable privacy policy URL.
- [ ] Create the repo and push (see section 6).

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
cp -r manifest.json background.js content.js settings.js i18n.js \
      popup.html popup.js options.html options.js about.html about.js \
      ui.css icons _locales LICENSE.md dist/stage/
cd dist/stage && zip -r ../preload-plus-1.8.0.zip . && cd ../..
rm -rf dist/stage
```

Check before uploading:

- [ ] `manifest.json` is at the ZIP root (not inside a folder).
- [ ] No `store/`, `tests/`, `.git/` or `node_modules/` in the ZIP.
- [ ] The version in the ZIP matches the listing (`1.8.0`).

## 3. Upload

- [ ] Dashboard → **New item** → upload `dist/preload-plus-1.8.0.zip`.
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
  - [ ] Small promo tile 440×280: `store/assets/promo-440x280.png`
- [ ] Website / support URL: repository URL
- [ ] Privacy policy URL: the published `PRIVACY.md`

## 5. Privacy practices tab

- [ ] Single purpose: the sentence from `store/listing.md`.
- [ ] Data usage: **no data collected** (nothing is transmitted; settings stay in
      `chrome.storage.sync`).
- [ ] Permission justification: `storage` and the YouTube host permission, as
      written in `store/listing.md`.
- [ ] Remote code: **No**.
- [ ] Confirm the three certification checkboxes truthfully (no data sale, no
      unrelated use, no creditworthiness use).

## 6. Repository and release

The project folder is already a git repository after setup.

```bash
git remote add origin git@github.com:<USER>/preload-plus.git
git push -u origin main
git tag -a v1.8.0 -m "Preload+ 1.8.0"
git push origin v1.8.0
```

- [ ] Attach `dist/preload-plus-1.8.0.zip` to the GitHub release.
- [ ] Replace the "store package is prepared" note in both READMEs with the real
      store link once the listing is live.

## 7. Submit and wait

- [ ] Visibility: **Public**, all regions.
- [ ] Submit for review. First reviews of new publishers commonly take a few
      days, sometimes one to two weeks.
- [ ] If rejected, read the exact policy cited; most likely candidates are
      trademark (name/icon) or "functionality does not match description". Fix
      and resubmit — do not resubmit unchanged.

## 8. After publishing

- [ ] Test the store install in a fresh browser profile (not the dev profile).
- [ ] Add the store link to both READMEs and the About page if you want.
- [ ] Watch the first reviews for two recurring themes: data usage and the
      still frame during playback. Both are documented in the listing; if they
      still surprise people, adjust the description, not the code.
- [ ] Keep the tests running (`npm test`, `npm run check`, `npm run test:e2e`)
      before every update.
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
