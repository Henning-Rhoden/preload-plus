# Preload+ 1.12.2 – Chrome Web Store package

Everything needed for the store listing and the upload lives in this folder.
The upload ZIP is built by `npm run build` into `dist/` and is not committed;
the old duplicate `release/` folder was removed. The Microsoft Edge Add-ons
package lives in `store/edge/`.

## Contents

| File | Purpose |
| --- | --- |
| `CHECKLIST.md` | Step-by-step flow from account to publication |
| `dashboard-felder.md` | Name, category, languages, visibility, contact, prices |
| `listing.md` | Short and long description, screenshot order, “What's new?” (DE/EN) |
| `privacy-practices.md` | Texts for the Developer Dashboard privacy tab |
| `privacy/index.html` | Ready privacy page (DE/EN) for GitHub Pages or another host |
| `privacy/privacy-policy.md` | Privacy policy as a text source |
| `assets/icon128.png` | Store icon 128×128 |
| `assets/promo-440x280.png` | Small promo tile 440×280 |
| `assets/marquee-1400x560.png` | Marquee for the store home page (optional) |
| `screenshots/de/` | Six screenshots 1280×800 (German); five are uploaded |
| `screenshots/en/` | Six screenshots 1280×800 (English); five are uploaded |

## Order

1. **Privacy policy.** Hosted at
   <https://rhodenhenning-commits.github.io/preload-plus-privacy/>
   (repository: <https://github.com/rhodenhenning-commits/preload-plus-privacy>).
   Check that it is reachable and enter that URL as “Privacy policy URL”.
2. **Prepare the account.** Developer account, 5 USD fee, verify the email,
   complete the EU trader declaration (`dashboard-felder.md`).
3. **Build the ZIP.** Run `npm run build`; upload
   `dist/preload-plus-1.12.2-install.zip` in the dashboard (“New item” or “New
   version”). Wait for the automatic validation.
4. **Fill in the listing.** Texts from `listing.md`, screenshots in the order
   `01-buffer`, `03-pause`, `04-controls`, `05-video-end`, `06-buffer-limit`
   (five per language; `02-fill` is kept for the README and demo), graphics
   from `assets/`.
5. **Privacy practices.** Values from `privacy-practices.md`.
6. **Submit.** Visibility “Public”, all regions, free.

## Check before uploading

- Rebuild the ZIP after any code change: `npm run build`. It is not stored in
  Git; only `dist/preload-plus-1.12.2-install.zip` is uploaded.
- Screenshots show 1.12.2; the options page is captured without the version
  pill.
- The privacy URL is really reachable (not only entered).
- The contact address `rhodenhenning@gmail.com` is verified in the account.

Note: the marquee contains German text. If English becomes the primary listing
language, use `screenshots/en/01-buffer.jpg` as a template and replace the text
in the image.
