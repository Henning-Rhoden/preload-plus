# Preload+ 1.12.2 – Microsoft Edge Add-ons package

Everything needed for the Microsoft Edge Add-ons listing and upload lives in
this folder together with the shared screenshots and promo graphics in
`store/`.

The Edge package has the same contents as the Chrome package and an extra Edge
file name. `npm run build` writes both `dist/preload-plus-1.12.2-install.zip`
and `dist/preload-plus-1.12.2-edge-install.zip`; `dist/` is cleaned on every
build and is not committed. `store/` stays the Chrome Web Store package.

## Contents

| File | Purpose |
| --- | --- |
| `CHECKLIST.md` | Step-by-step flow through Partner Center |
| `dashboard-felder.md` | Field values for Partner Center (German) |
| `listing.md` | Descriptions, search terms, screenshots and “What's new” (DE/EN) |
| `privacy-practices.md` | Single purpose, permission reasons, data use and certification notes |
| `assets/logo-300x300.png` | Extension logo 300×300 (required per language) |
| `../screenshots/de/` | Six screenshots 1280×800 (German); all six fit the Edge limit |
| `../screenshots/en/` | Six screenshots 1280×800 (English); all six fit the Edge limit |
| `../assets/promo-440x280.png` | Small promotional tile 440×280 (optional) |
| `../assets/marquee-1400x560.png` | Large promotional tile 1400×560 (optional) |

## Order

1. **Privacy policy.** Hosted at
   <https://rhodenhenning-commits.github.io/preload-plus-privacy/>
   (repository: <https://github.com/rhodenhenning-commits/preload-plus-privacy>).
   The policy is browser-neutral and also applies to Edge. Check that it is
   reachable and enter that URL as **Privacy policy URL**.
2. **Account.** Sign in at
   <https://partner.microsoft.com/dashboard/microsoftedge/> with a Microsoft
   account and register for the Microsoft Edge program. Registration is free.
3. **Build the ZIP.** Run `npm run build`; upload
   `dist/preload-plus-1.12.2-edge-install.zip` in Partner Center under
   **New extension** (or **New submission** for an update). Wait for package
   validation.
4. **Properties.** Category **Productivity**, support contact
   `rhodenhenning@gmail.com`, website optional, mature content **No**.
5. **Privacy.** Copy the answers from `privacy-practices.md`. The extension
   collects no data and loads no remote code.
6. **Store listing (DE and EN).** Use the texts from `listing.md`:
   - extension logo: `assets/logo-300x300.png` (300×300, 1:1; one per language)
   - screenshots: all six per language from `../screenshots/{de,en}/` in this
     order: `01-buffer`, `02-fill`, `03-pause`, `04-controls`, `05-video-end`,
     `06-buffer-limit` (Edge allows up to 6, 1280×800 is valid)
   - small promotional tile: `../assets/promo-440x280.png` (optional)
   - large promotional tile: `../assets/marquee-1400x560.png` (optional)
   - search terms: see `listing.md` (7 terms, each ≤ 30 characters, ≤ 21 words)
   - short description comes from `manifest.json`; do not edit it in Partner
     Center – change it in the manifest and rebuild if needed.
7. **Availability.** Public, all markets, free.
8. **Submit.** First certification usually takes up to 7 business days.
9. **After publishing.** Test the store install in a fresh Edge profile.

## Check before uploading

- Rebuild the ZIP after any code change: `npm run build`. Upload
  `dist/preload-plus-1.12.2-edge-install.zip`; it is not stored in Git.
- The ZIP has `manifest.json` at its root and contains no `store/`, `tests/`,
  `.git/` or `node_modules/`.
- `npm run check:release` passes; it checks the version, screenshots, graphics
  and Store templates.
- Screenshots show version 1.12.2. The popup/options images are shared with the
  Chrome package and can be regenerated with `xvfb-run -a npm run screenshots`.
- The privacy URL is reachable without a login.
- Contact email `rhodenhenning@gmail.com` is verified in the Microsoft account.

## Notes for Edge review

- The extension only runs on `www.youtube.com` and `youtube.com` and uses only
  the `storage` permission. It makes no network requests of its own.
- The effect is easiest to see on a video longer than two minutes: open a watch
  page, click the toolbar icon, then click **Puffer auffüllen** / **Fill
  buffer**. The popup shows the forward buffer before and after the fill.
- Chromium caps the media buffer at roughly 150 MB. Preload+ now stops cleanly
  at that limit and restores the buffer at the playback position first.
- Edge and Chrome share the same Chromium code base; the Edge package uses the
  same files and APIs as the Chrome package.
