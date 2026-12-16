# Preload+ – Microsoft Edge Add-ons upload checklist

Work through this once, top to bottom.

> The privacy policy is hosted at
> <https://rhodenhenning-commits.github.io/preload-plus-privacy/>
> (repository: <https://github.com/rhodenhenning-commits/preload-plus-privacy>).
> Check that it is reachable and use that URL in the **Privacy policy** field.
> Everything for Edge lives in `store/edge/`; screenshots and promo graphics are
> shared with `store/`.

## 0. Before anything else

- [ ] Check that <https://rhodenhenning-commits.github.io/preload-plus-privacy/>
      is reachable without a login.
- [ ] Contact email `rhodenhenning@gmail.com` is verified in the Microsoft
      account.
- [ ] Version is `1.12.2` in `manifest.json` and `package.json`.

## 1. Developer account

- [ ] Sign in at
      <https://partner.microsoft.com/dashboard/microsoftedge/> with a Microsoft
      account.
- [ ] Register for the Microsoft Edge program (free; no Google-style 5 USD fee).
- [ ] Complete the account verification requested by Partner Center.

## 2. Build the upload package

From the project root:

```bash
npm run build
npm run check:release
```

`npm run build` writes `dist/preload-plus-1.12.2-install/` and
`dist/preload-plus-1.12.2-edge-install.zip`, re-reads the archive and checks every
entry and its size. The ZIP is a build output and is not committed to Git.

Check before uploading:

- [ ] `manifest.json` is at the ZIP root (not inside a folder).
- [ ] No `store/`, `tests/`, `.git/` or `node_modules/` in the ZIP.
- [ ] The version in the ZIP matches the listing (`1.12.2`).
- [ ] `npm run check:release` passes (version, docs, screenshots, Store files).
- [ ] Screenshots show the current UI/version; regenerate if needed with
      `xvfb-run -a npm run screenshots` from the current UI.

## 3. Upload and properties

- [ ] Partner Center → Microsoft Edge → **New extension** or **New submission**
      → upload `dist/preload-plus-1.12.2-edge-install.zip`.
- [ ] Wait for automatic package validation.
- [ ] **Properties** tab:
  - [ ] Category: **Productivity**
  - [ ] Website: optional (leave empty or use the GitHub repository)
  - [ ] Support contact detail: `rhodenhenning@gmail.com`
  - [ ] Mature content: **No**

## 4. Privacy

Copy the answers from `store/edge/privacy-practices.md`:

- [ ] Single purpose
- [ ] Permission justification for `storage`
- [ ] Permission justification for `*://www.youtube.com/*` and
      `*://youtube.com/*`
- [ ] Data usage: **no data collected, stored remotely, sold or shared**
- [ ] Remote code: **No**
- [ ] Certification notes: use the concrete review steps from
      `privacy-practices.md`

## 5. Store listing (German and English)

Copy the texts from `store/edge/listing.md`.

- [ ] Extension name: **Preload+** (from manifest)
- [ ] Short description: from `manifest.json` (`extDescription`); change it in
      the manifest and rebuild if needed
- [ ] Detailed description: DE and EN blocks from `listing.md` (250–10,000
      characters per language)
- [ ] Extension logo (required per language):
      `store/edge/assets/logo-300x300.png` (300×300)
- [ ] Screenshots (up to 6 per language; upload all six in this order):
      `01-buffer`, `02-fill`, `03-pause`, `04-controls`, `05-video-end`,
      `06-buffer-limit` from `store/screenshots/en/` and
      `store/screenshots/de/`
- [ ] Small promotional tile: `store/assets/promo-440x280.png` (optional)
- [ ] Large promotional tile: `store/assets/marquee-1400x560.png` (optional)
- [ ] Search terms: `youtube`, `buffer`, `preload`, `preloading`,
      `video buffer`, `slow connection`, `buffering`
- [ ] Support contact: `rhodenhenning@gmail.com`
- [ ] Privacy policy URL:
      <https://rhodenhenning-commits.github.io/preload-plus-privacy/>
- [ ] “What's new in 1.12.2” from `listing.md`

## 6. Submit and wait

- [ ] Availability: **Public**, all markets, **Free**.
- [ ] Submit for certification. First reviews usually take up to 7 business
      days.
- [ ] If rejected, read the exact policy cited, fix it and resubmit; do not
      resubmit unchanged. Likely review topics: YouTube trademark/affiliation,
      description matching functionality, and the buffer-seek behavior. The
      listing states clearly that the project is independent and not affiliated
      with YouTube, Google or Microsoft.

## 7. After publishing

- [ ] Test the store install in a fresh Edge profile (not the development
      profile).
- [ ] Open a YouTube video longer than two minutes, open the popup and confirm
      the buffer, **Puffer auffüllen** / **Fill buffer** and the settings page
      work.
- [ ] Keep `npm test`, `npm run check` and `npm run test:e2e` green before every
      update.

## Known risks (honest)

- **Trademark:** the name contains no “YouTube” and the icon is neutral, but
  the description mentions YouTube descriptively. That is allowed; do not add
  the YouTube or Edge logo or imply affiliation.
- **Gray area:** the extension seeks within the player to grow the buffer. It
  does not download, block ads or bypass DRM. Keep it that way.
- **Edge differs from Chrome slightly:** Edge may show its own store review
  questions; answer them with `store/edge/privacy-practices.md`.
