# Preload+ 1.12.0 – Store-Release

Alles, was für die Veröffentlichung im Chrome Web Store gebraucht wird, liegt in
diesem Ordner. Die ZIP ist das fertige Erweiterungspaket; alle anderen Dateien
sind Vorlagen zum Kopieren in das Developer Dashboard.

**Nicht** in die ZIP hochladen: dieser Ordner gehört nicht zum Paket.

## Inhalt

| Datei | Wofür |
| --- | --- |
| `preload-plus-1.12.0-install.zip` | Upload-Paket (21 Dateien, `manifest.json` im ZIP-Stamm) |
| `dashboard-felder.md` | Name, Kategorie, Sprachen, Sichtbarkeit, Kontakt, Preise |
| `listing/de.md` | Kurz- und Langbeschreibung, Screenshot-Reihenfolge, „Was ist neu?“ (Deutsch) |
| `listing/en.md` | dasselbe auf Englisch |
| `privacy-practices.md` | Texte für den Tab „Datenschutzpraktiken“ (Single Purpose, Begründungen, Datennutzung, Remote-Code) |
| `privacy/index.html` | fertige Datenschutzseite (DE/EN) für Netlify Drop oder eigene Website |
| `privacy/privacy-policy.md` | Datenschutzerklärung als Textquelle |
| `graphics/icon128.png` | Store-Icon 128×128 |
| `graphics/promo-440x280.png` | Small Promo Tile (Pflicht, wenn Grafiken genutzt werden) |
| `graphics/marquee-1400x560.png` | Marquee für die Startseite (optional) |
| `graphics/screenshots/de/` | 5 Screenshots 1280×800, Deutsch |
| `graphics/screenshots/en/` | 5 Screenshots 1280×800, Englisch |
| `CHECKLIST.md` | Ablauf von Konto bis Veröffentlichung |

## Reihenfolge

1. **Datenschutzerklärung.** Ist gehostet: <https://rhodenhenning-commits.github.io/preload-plus-privacy/>
   (Repo: <https://github.com/rhodenhenning-commits/preload-plus-privacy>).
   Erreichbarkeit prüfen und diese URL im Dashboard als „Privacy policy URL“
   eintragen.
2. **Konto vorbereiten.** Developer-Konto, 5 USD Gebühr, E-Mail bestätigen,
   EU-Händlererklärung ausfüllen (`dashboard-felder.md`).
3. **ZIP hochladen.** Im Dashboard „Neues Element“ bzw. „Neue Version“ wählen
   und `preload-plus-1.12.0-install.zip` hochladen. Die automatische Prüfung abwarten.
4. **Listing ausfüllen.** Texte aus `listing/de.md` und `listing/en.md`,
   Screenshots in der dort genannten Reihenfolge, Grafiken aus `graphics/`.
5. **Datenschutzpraktiken ausfüllen.** Werte aus `privacy-practices.md`.
6. **Einreichen.** Sichtbarkeit „Öffentlich“, alle Regionen, kostenlos.

## Vor dem Upload prüfen

- ZIP unverändert lassen; bei Codeänderungen neu bauen mit `npm run build` und
  die neue ZIP hierher kopieren.
- Screenshots zeigen 1.12.0, die Optionsseite ohne Versionsanzeige.
- Die Datenschutz-URL ist wirklich erreichbar (nicht nur eingetragen).
- Kontaktadresse `rhodenhenning@gmail.com` ist im Konto bestätigt.

Hinweis: Das Marquee enthält deutschen Text. Wenn Englisch die Hauptsprache des
Listings wird, stattdessen `graphics/screenshots/en/01-buffer.jpg` als Vorlage
verwenden und den Text im Bild ersetzen.
