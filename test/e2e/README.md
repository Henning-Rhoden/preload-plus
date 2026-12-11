# Browser-Tests (lokal)

Die Node-Tests (`npm test`) prüfen Statik, Logik und das Badge. Diese Tests
prüfen die echte Erweiterung in Brave oder Chrome for Testing. Sie brauchen
**keine npm-Abhängigkeit**: Ein kleiner CDP-Treiber steuert den Browser über
Node's eingebautes `WebSocket`.

Google Chrome (die gebrandete Version) ignoriert `--load-extension` seit
Version 137 und lädt die Erweiterung deshalb nicht. Brave, Chromium und Chrome
for Testing funktionieren weiterhin.

## Voraussetzungen

- Node 22 oder neuer
- Brave, Chromium oder Chrome for Testing lokal installiert
- Linux ohne Display: `xvfb-run` verwenden
- Für den YouTube-Test: Internetzugang

Der Browser wird über `BROWSER_PATH` gesetzt; sonst werden die üblichen Pfade
(`brave-browser`, `google-chrome`, `chromium`) durchprobiert. Zeigt
`BROWSER_PATH` auf eine Chrome-for-Testing-Installation, hat das Vorrang.

## Befehle

```bash
npm run test:e2e           # Popup, Options und About (ohne Netzwerk)
xvfb-run -a npm run test:e2e
npm run screenshots        # Store-Bilder aus der echten UI
xvfb-run -a npm run screenshots
npm run test:e2e:youtube   # echte Watch-Seite, Netzwerk nötig
YTP_E2E_URL=https://www.youtube.com/watch?v=... npm run test:e2e:youtube
```

`test:e2e` prüft:

- „Puffer voll“, Teilfüll-Hinweis und „nicht vorladbar“ im Popup
- Tab-Pause-Hinweis bei Livestream und vollem Puffer
- Datensparmodus- und Unsichtbar-Hinweis sowie 100 % Fortschritt am Videoende
- deutsche und englische UI
- `role="status"` und Sichtbarkeit der Zielpuffer-Warnung
- Laden der Icons und die Version aus `manifest.json` auf der About-Seite
- Umschalten des Presets auf „Benutzerdefiniert“ nach einer manuellen Änderung
- Erhalt krummer gespeicherter Werte beim Speichern der Optionsseite
- keine Konsolenfehler auf den drei Seiten

Der UI-Lauf läuft auch in der GitHub-Action (Node 22, Chrome for Testing, Xvfb),
damit die Seiten nicht unbemerkt veralten. Fehlt dort ein Browser, scheitert der Job statt
die Tests still zu überspringen. Der YouTube-Test bleibt wegen Netz und
Plattformabhängigkeit manuell.

`test:e2e:youtube` prüft zusätzlich:

- manuelles Füllen vergrößert den Puffer um mindestens 20 s
- nach dem Füllen läuft die Wiedergabe automatisch weiter (Regression)
- die Tab-Pause bleibt nach einem echten Reload erhalten
- die Stall-Warnung erscheint nach einer Netzwerkunterbrechung
- ein Nutzer-Seek während des Füllens beendet den Lauf und bleibt erhalten

## Manueller Leitfaden

Was die Automatik nicht abdeckt, vor einer Veröffentlichung einmal prüfen:

1. **Toolbar-Icon:** 16 px wirkt als P, 32/48 px als P+; auf hellem und dunklem
   Browser-Theme ansehen.
2. **Overlay:** Video pausieren, „Puffer auffüllen“ starten, beobachten, ob das
   Standbild bis zum neuen Frame steht (kein Aufblitzen der fernen Position).
3. **Auto-Resume:** Nach dem Füllen muss die Wiedergabe ohne zweiten Klick
   weiterlaufen.
4. **Zustände:** Ziel auf 1 Minute stellen, Puffer füllen (Button wird „Puffer
   voll“); Livestream/Short öffnen (Button aus, Hinweis sichtbar).
5. **Badge:** Zwei YouTube-Tabs öffnen, in einem füllen, Tab schließen – der
   Punkt darf nicht hängen bleiben.
6. **Tastenkürzel:** `Alt+Shift+S` und `Alt+Shift+F` auf einer Watch-Seite.
7. **Sprachen:** Einstellungen → Sprache auf Englisch, Popup und About neu
   öffnen; alle neuen Texte müssen übersetzt sein.
8. **Store-Installation:** ZIP in einem frischen Profil installieren (nicht im
   Entwicklerprofil) und eine Watch-Seite testen.
