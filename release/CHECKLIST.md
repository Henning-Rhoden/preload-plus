# Release-Checkliste – Preload+ 1.12.0

Einmal von oben nach unten. Jede Zeile entspricht einem Schritt im Dashboard.

## 0. Vorbereitung

- [x] Datenschutzerklärung gehostet: `https://rhodenhenning-commits.github.io/preload-plus-privacy/`
- [ ] Diese URL im Dashboard als „Privacy policy URL“ eintragen.
- [ ] Prüfen, dass `preload-plus-1.12.0-install.zip` aus `release/` stammt und nicht
      nachträglich verändert wurde (`sha256sum` notieren).
- [ ] Screenshot-Reihenfolge aus `listing/de.md` bzw. `listing/en.md` bereitlegen.

## 1. Developer-Konto

- [ ] Bei <https://chrome.google.com/webstore/devconsole> anmelden.
- [ ] Einmalige Gebühr von 5 USD bezahlen.
- [ ] Kontaktadresse `rhodenhenning@gmail.com` bestätigen.
- [ ] EU-Händlererklärung ausfüllen: Privatperson → „Nein“ (kein Händler).

## 2. Paket hochladen

- [ ] „Neues Element“ oder „Neue Version“ wählen.
- [ ] `release/preload-plus-1.12.0-install.zip` hochladen.
- [ ] Automatische Prüfung abwarten; Fehler beheben, statt erneut zu laden.

Gegenprobe am Paket:

- [ ] `manifest.json` liegt im ZIP-Stamm, nicht in einem Unterordner.
- [ ] Keine `store/`, `release/`, `tests/`, `.git/` oder `node_modules/` im ZIP.
- [ ] Version im ZIP ist `1.12.0`.
- [ ] `npm run check:release` läuft lokal ohne Fehler.

## 3. Store-Listing

- [ ] Name, Kategorie, Sprachen und Sichtbarkeit aus `dashboard-felder.md`.
- [ ] Kurzbeschreibung und Langbeschreibung aus `listing/de.md` und `listing/en.md`.
- [ ] Screenshots 1–5 je Sprache in der dort genannten Reihenfolge.
- [ ] Icon 128×128 (`graphics/icon128.png`).
- [ ] Small Promo Tile (`graphics/promo-440x280.png`).
- [ ] Marquee (`graphics/marquee-1400x560.png`) – optional.
- [ ] „Was ist neu?“ aus den Listing-Dateien einfügen.
- [ ] Datenschutz-URL gesetzt und im Inkognito-Fenster erreichbar.

## 4. Datenschutzpraktiken

- [ ] Single Purpose aus `privacy-practices.md`.
- [ ] Begründung für `storage` und die YouTube-Host-Berechtigung eintragen.
- [ ] Datennutzung: keine Erhebung, keine Übertragung, kein Verkauf.
- [ ] Remote-Code: „Nein“.
- [ ] Drei Zertifizierungs-Kästchen wahrheitsgemäß bestätigen.

## 5. Einreichen

- [ ] Sichtbarkeit „Öffentlich“, alle Regionen, kostenlos.
- [ ] Einreichen und Bestätigungsmail abwarten.
- [ ] Bei Ablehnung die genannte Policy prüfen; häufigste Kandidaten sind
      Markenrecht (Name/Icon) und „Funktion entspricht nicht der Beschreibung“.

## 6. Nach der Veröffentlichung

- [ ] Installation aus dem Store in einem frischen Profil testen.
- [ ] Erste Bewertungen beobachten: Datennutzung und Standbild bei Wiedergabe
      sind im Listing erklärt; wenn es dennoch überrascht, den Text schärfen.
- [ ] Vor jedem Update: `npm test`, `npm run check`, `npm run build`,
      `npm run check:release`, danach `release/` mit der neuen ZIP aktualisieren.

## Bekannte Risiken

- **Marke:** Name und Icon sind neutral; YouTube wird nur beschreibend genannt.
  Kein Logo verwenden und keine Verbindung zu Google suggerieren.
- **Grauzone:** Die Erweiterung spult im Player, um den Puffer zu vergrößern.
  Keine Downloads, kein Adblocking, kein DRM-Umgehen – dabei bleiben.
- **Nachvollziehbarkeit im Review:** Auf schnellen Verbindungen ist der Effekt
  subtil. Das Popup zeigt den Puffer und macht ihn sichtbar.
