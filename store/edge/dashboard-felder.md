# Partner-Center-Felder – Preload+ 1.12.2 (Microsoft Edge Add-ons)

Werte zum direkten Übernehmen in das Microsoft Edge Add-ons Partner Center.

## Produkt

| Feld | Wert |
| --- | --- |
| Name | `Preload+` (aus `manifest.json`) |
| Version | `1.12.2` |
| Kurzbeschreibung | aus `manifest.json` (`extDescription`), DE/EN |
| Kategorie | `Productivity` |
| Sprachen | `Deutsch`, `English` |
| Sichtbarkeit | `Öffentlich` |
| Märkte | `Alle Märkte` |
| Preis | `Kostenlos` |
| Altersfreigabe / Mature content | `Nein` |
| Support-Kontakt | `rhodenhenning@gmail.com` |
| Website | optional; leer lassen oder GitHub-Repo |
| Datenschutz-URL | `https://rhodenhenning-commits.github.io/preload-plus-privacy/` |

## Store-Listing (pro Sprache)

| Feld | Wert / Datei |
| --- | --- |
| Beschreibung | Textblock aus `listing.md` (250–10.000 Zeichen) |
| Extension Logo | `assets/logo-300x300.png` (300×300, 1:1; pro Sprache hochladen) |
| Screenshots 1–6 (Deutsch) | `../screenshots/de/` in Reihenfolge `01-buffer`, `02-fill`, `03-pause`, `04-controls`, `05-video-end`, `06-buffer-limit` (1280×800) |
| Screenshots 1–6 (Englisch) | `../screenshots/en/` in derselben Reihenfolge (1280×800) |
| Small Promotional Tile | `../assets/promo-440x280.png` (440×280, optional) |
| Large Promotional Tile | `../assets/marquee-1400x560.png` (1400×560, optional) |
| Suchbegriffe | `youtube`, `buffer`, `preload`, `preloading`, `video buffer`, `slow connection`, `buffering` (max. 7 Begriffe, je ≤ 30 Zeichen, zusammen ≤ 21 Wörter) |
| „What's new“ | Abschnitt „What's new in 1.12.2“ / „Was ist neu in 1.12.2“ aus `listing.md` |

## Privacy-Tab

| Feld | Wert |
| --- | --- |
| Single Purpose | siehe `privacy-practices.md` |
| Berechtigungsbegründungen | `storage` und YouTube-Host-Berechtigung, siehe `privacy-practices.md` |
| Datennutzung | keine Erhebung, keine Übertragung, kein Verkauf |
| Remote-Code | nein |
| Zertifizierungsnotizen | Prüfschritte aus `privacy-practices.md` |

## Paket

- Upload-Datei: `dist/preload-plus-1.12.2-edge-install.zip` (mit `npm run build` erzeugen)
- Gleiches Manifest-V3-Paket wie für Chrome/Brave; keine Edge-spezifischen Dateien nötig.
- Das ZIP wird nicht ins Git gelegt.
