# Changelog

## 1.13.1

- **Popup stürzt bei fehlender Übersetzung nicht mehr ab:** `label()` griff auf
  eine nicht definierte Variable `fallback` zu (`ReferenceError`). Fehlt ein
  Text, zeigt das Popup jetzt den Schlüsselnamen; ein Browser-Test prüft das.
- **Versionsköpfe aktualisiert:** Alle Skripte nennen im Kopf die aktuelle
  Version 1.13.1. Ein Node-Test gleicht die Kopfzeilen mit `manifest.json` ab.
- **Kleinere Download-ZIPs:** `npm run build` komprimiert die Einträge jetzt mit
  DEFLATE; bereits komprimierte PNGs bleiben unkomprimiert (STORE). Beide ZIPs
  bleiben inhaltsgleich und werden weiterhin nach dem Schreiben geprüft.
- **Stabilerer Nutzer-Seek-Test:** Der Live-Test merkt sich das Video-Element
  und beobachtet die Position über einen kurzen Zeitraum. Tauscht YouTube das
  Element aus oder setzt der Player die Wiedergabe neu auf, wird das als
  Diagnose gemeldet statt als Fehler der Erweiterung.
- **About-Seite:** Funktionspunkt zu stabiler Oberfläche bei fehlenden
  Übersetzungen ergänzt.
- **Doku & Screenshots:** Screenshots neu erzeugt (Version 1.13.1), Store-Texte,
  Checklisten, Dashboard-Felder und READMEs auf 1.13.1 aktualisiert.

## 1.13.0

- **Aufräumen nach einem Fehler beim Rücksprung:** Wirft das Zurückspringen oder
  das Verbuchen eine Ausnahme, wird der Sprung trotzdem beendet (Overlay weg,
  Zustand frei, letzter Sprung „error“). Der Tab bleibt dadurch nicht mehr auf
  „busy“ blockiert. Ein neuer Test deckt den Fall ab.
- **Video-Element-Wechsel sofort erkannt:** Ein DOM-Beobachter hängt die Listener
  an ein neues `<video>` sofort an, statt bis zu eine Sekunde auf den nächsten
  Tick zu warten.
- **Formularfelder zählen nicht als Nutzereingabe:** Tippen in Suche, Kommentaren
  oder anderen Eingabefeldern wird nicht mehr als Player-Eingabe gewertet und
  lässt einen laufenden Sprung unberührt.
- **Nur noch HTTPS im Manifest:** Host-Berechtigungen und Content-Script-Regeln
  gelten nur für `https://www.youtube.com/*` und `https://youtube.com/*`; die
  Store-Unterlagen nennen dieselben Muster.
- **Tests für die Verdrahtung in `content.js`:** Neuer Node-Test mit Fake-DOM und
  steuerbaren Timern prüft Listener, Stall-Warnung, Video-Wechsel, Badge und
  Tab-Pause. Die Engine-Tests decken jetzt auch das Aufräumen nach einer
  Ausnahme und das automatische Fortsetzen (erfolgreich und verweigert) ab.
- **Stabilerer YouTube-Test:** Seiten laden bei Bedarf mit frischer Navigation
  neu, der Stall-Test wartet auf einen ruhigen Seitenstart und ein bereites
  Video, der Nutzer-Seek im Füll-Test sendet eine echte Taste, und die
  Tab-Pause wartet, bis kein Sprung mehr läuft. Der Auto-Resume wird nur
  bestätigt, wenn YouTube die Wiedergabe nicht selbst gestört hat; den
  Resume-Pfad decken die Engine-Tests für Erfolg und Verweigerung ab.
- **Release-Prüfung erweitert:** Sie vergleicht die Struktur von `README.md` und
  `README.de.md`, prüft „What's new“ auf die aktuelle Version und gleicht die
  Host-Berechtigungen der Store-Unterlagen mit dem Manifest ab.
- **Popup ohne doppelte Fallback-Texte:** Texte kommen nur noch aus den Locales;
  die wiederholten deutschen Ersatztexte im Code sind entfernt.
- **About-Seite aktualisiert:** Funktionen zu Formularfeldern und Video-Wechsel
  ergänzt.
- **Doku:** Hinweis auf Chrome for Testing in beiden READMEs (normales Chrome
  ignoriert seit Version 137 `--load-extension`).

## 1.12.2

- **Microsoft-Edge-Unterstützung:** Die Erweiterung nennt Edge in Manifest, Oberfläche und Anleitungen; das Store-Paket für die Microsoft Edge Add-ons liegt unter `store/edge/`.
- **Kein Endlos-Springen an der Puffergrenze:** Verdrängt der Browser den Puffer
  an der Abspielposition (Speicherlimit, z. B. bei langen Videos in hoher
  Auflösung), erkennen die Sprünge das jetzt als Grenze statt als Erfolg.
  Preload+ stellt den Puffer an der Abspielposition mit bis zu drei kleinen
  Reparatur-Sprüngen wieder her und beendet danach das automatische Vorladen.
  Das Popup meldet die Grenze; Play, ein Nutzer-Seek oder eine Änderung des
  Zielpuffers setzen den Zustand zurück.

## 1.12.1

- **Aufgeräumtes Store-Paket:** `store/` und `release/` waren doppelt vorhanden und
  auseinandergelaufen. Jetzt gibt es nur noch `store/` mit Listing, Checkliste,
  Dashboard-Feldern, Datenschutzseiten, Screenshots und Grafiken. Die veraltete,
  im Git liegende Release-ZIP wurde entfernt; `npm run build` erzeugt das
  Installationspaket frisch in `dist/`.
- **Doku und Daten angeglichen:** Checkliste, Listing, Dashboard-Felder und
  Store-README nennen einheitlich fünf Upload-Screenshots pro Sprache (plus den
  sechsten Füll-Screenshot für README/Demo), die gehostete Datenschutz-URL und
  den aktuellen ZIP-Namen. `store/CHECKLIST.md` behauptet nicht mehr, es gebe
  kein öffentliches Repository.
- **Sichere Übersetzungen:** `data-i18n-html` fügt nur noch erlaubte Auszeichnungen
  (`strong`, `em`, `code`, `br`) über DOM-Knoten ein. Unbekannte Tags bleiben
  Text; `innerHTML` wird nicht mehr verwendet.
- **Freeze-Frame robuster:** Das Standbild folgt Größen- und Scroll-Änderungen des
  Players während des Sprungs und räumt seine Listener danach wieder ab.
- **Bessere Testbarkeit der Verdrahtung:** Watch-Seiten-Erkennung,
  Datensparmodus sowie Seek- und Play/Pause-Zuordnung liegen als reine Funktionen
  in `logic.js` und werden von `content.js` genutzt. Neue Tests prüfen diese
  Funktionen und die Positivliste der Übersetzungen.
- **Lesbarere Engine:** `jumpOnce()` ist in kleinere Schritte (`restoreOrigin`,
  `recordHop`) aufgeteilt; das Verhalten bleibt gleich. Die YouTube-Selektoren in
  `content.js` stehen zentral an einer Stelle.
- **NOTICE gekürzt:** Statt des doppelten GPL-Texts nur noch der kurze Hinweis mit
  Verweis auf `LICENSE.md`.
- **Werkzeug-Reste entfernt:** Ein nicht versionierter Arbeitsordner des
  Entwicklungswerkzeugs wurde aus dem Projekt gelöscht.
- **Release-Prüfung erweitert:** Sie kontrolliert jetzt auch Icon, Promo-Tile,
  Marquee, alle Store-Vorlagen und dass kein alter `release/`-Ordner mehr existiert.

## 1.12.0

- **Rücksprung ist wieder garantiert:** Während eines Sprungs löst auch der
  Player selbst gelegentlich einen Seek aus (Qualitätswechsel, Stream-Neustart).
  Bisher galt jeder solche Seek als Nutzeraktion, der Rücksprung wurde
  ausgelassen und das Video blieb am fernen Pufferpunkt stehen – sichtbar als
  großer Sprung nach vorn, oft gefolgt von ausbleibendem Pufferwachstum. Jetzt
  zählt nur eine bestätigte Zeiger-/Tastatureingabe außerhalb des Sprungziels
  als Nutzer-Seek; interne Seeks werden zurückgesprungen. Ein zweiter
  Rücksprung-Versuch fängt einen vom Player verworfenen Seek ab. Wandert die
  Position während des Wartens um mehr als 5 s vom Sprungziel weg, endet das
  Warten sofort statt erst nach dem Timeout.
- **Rückspulen bleibt erhalten:** Ein Seek vor die Ausgangsposition gilt auch
  ohne erfasstes Eingabeereignis als Nutzeraktion und wird nicht überschrieben.
- **Sprungweite wird nicht mehr fälschlich halbiert:** Ein Sprung, der nur
  durch das Videoende begrenzt war, und ein Nutzer-Seek während des Sprungs
  gelten nicht mehr als Fehlschlag. Nur echte Timeouts und ausbleibender
  Zuwachs halbieren die Weite und sperren sie für 90 Sekunden.
- **Kein Endlos-Sprung am Videoende:** Bleibt weniger als 1,5 s Laufzeit übrig,
  gilt der Puffer als vollständig. Der Ticker versucht nicht mehr jede Sekunde
  einen Sprung, der sofort als „skipped“ zurückkommt.
- **Stall-Warnung geht nicht mehr verloren:** Läuft die Prüfung während eines
  eigenen Sprungs, wird sie verschoben statt verworfen. Eine echte Stockung
  erscheint danach weiterhin als oranger Punkt.
- **Module statt Monolith:** Die Sprung-, Füll-, Status- und Warnlogik liegt
  jetzt in `preload.js`; `content.js` enthält nur noch die Verdrahtung (Video,
  Nutzereingaben, Einstellungen, Nachrichten, Ticker). Die Engine bekommt DOM
  und Zustand als Helfer und ist dadurch ohne Browser testbar.
- **Version aus einer Quelle:** Popup, Options und About holen die
  Versionsnummer zur Laufzeit aus `manifest.json`; hartkodierte Versionen in
  den Seiten entfallen.
- **Store-Paket mit Prüfung:** `npm run build` erzeugt
  `dist/preload-plus-<version>.zip` ohne Abhängigkeiten und liest die Einträge
  anschließend zurück. `npm run check:release` prüft den ZIP-Inhalt, wenn das
  Paket vorhanden ist.
- **Tests:** Neue deterministische Tests für die Engine mit nachgebautem Video
  (normaler Sprung, interner Seek, Nutzer-Seek, Videoende) sowie für
  `shouldRestoreAfterHop`, `hopAdjustment` und die Endtoleranz von
  `isTargetReached`.
- **Doku und Datenschutz:** README, About, Privacy, Listing und Checkliste an
  das neue Verhalten und den Build-Befehl angepasst; gemessener 1.12.0-Lauf
  ergänzt.

## 1.11.0

- **Nutzeraktionen haben Vorrang:** Eigene Seeks und Play/Pause-Aktionen werden
  nicht mehr über breite Zeitfenster unterdrückt. Ein Nutzer-Seek während eines
  Sprungs wird nicht überschrieben; ein Play oder Pause während des Füllens bleibt
  erhalten. Erwartete eigene Aktionen werden am Zielwert erkannt.
- **Playback-Timeouts werden wieder halbiert:** Ein fehlgeschlagener Sprung
  während der Wiedergabe gilt nur noch dann als sichtbarkeitsbedingt, wenn der
  Nutzer selbst Play gedrückt hat. Echte Timeouts halbieren die Sprungweite und
  zählen wieder für den Browserlimit-Hinweis.
- **Voller Puffer pausiert nicht mehr:** Das Tastenkürzel zum Füllen prüft das
  Ziel vor dem Pausieren. Ein bereits voller Puffer löst keinen kurzen Stopp aus.
- **Verwaiste Content-Scripts stoppen:** Nach Extension-Reload oder Deaktivieren
  beendet der Content-Script seinen Ticker, sobald `chrome.runtime` nicht mehr
  gültig ist. Er lädt nicht mit Standardwerten weiter vor.
- **Engerer Host-Scope:** Die Erweiterung läuft nur noch auf `www.youtube.com`
  und `youtube.com`, nicht auf YouTube Music oder mobilen Subdomains.
- **Klarere Hinweise:** Datensparmodus und unsichtbares Video erklären im Popup,
  warum gerade nicht vorgeladen wird. Der Fortschrittsbalken zeigt am Videoende
  bei vollem Puffer 100 % statt 0 %.
- **Optionsseite präziser:** Zielpuffer und Wartezeit werden mit drei
  Nachkommastellen dargestellt, sodass krumme Altwerte beim Speichern nicht
  verändert werden. Grenzen kommen nur noch aus `settings.js`; eine offene
  Speicherung wird beim Schließen nachgeholt, externe Änderungen werden nach dem
  Verlassen eines Feldes übernommen.
- **Tab-Pause robuster:** Gleichzeitige Änderungen werden serialisiert; ein
  fehlgeschlagenes Speichern wird nicht mehr als Erfolg gemeldet.
- **i18n:** `$$` in Ersatzwerten bleibt erhalten; ein fehlgeschlagener
  Locale-Fetch behält die zuletzt geladenen Texte statt die UI zu leeren.
- **Tests und Release:** Neue Tests für Sprungklassifikation, erwartete Seeks,
  Preset-Grenzen, Locale-Maps und englische UI; die Browser-Tests scheitern in
  CI ohne Browser, statt still zu überspringen. Release-Prüfung prüft zusätzlich
  das Promo-Tile und läuft in CI.
- **Doku und Datenschutz:** README, About, Privacy, Listing und Checkliste an
  das tatsächliche Verhalten angepasst; Host-Scope, Session-Pause und
  Connection-API sind jetzt ausdrücklich dokumentiert.
- **Store-Bilder und Füll-Test:** Alle zwölf Screenshots in DE/EN wurden aus
  der echten 1.11.0-UI neu erzeugt (01/02/05/06 mit Version, 03/04 reine
  Options-Ansicht); `npm run screenshots` reproduziert sie. Ein Unit-Test und
  ein YouTube-E2E-Test prüfen, dass ein Nutzer-Seek während des Füllens den
  Lauf beendet und die Position erhalten bleibt.

## 1.10.0

- **Neue Store-Screenshots:** Zwei zusätzliche Motive in DE und EN zeigen den
  Videoende-Hinweis (05) und den vorsichtigen Browserlimit-Hinweis (06).
  Listing-Captions, Checkliste und Release-Prüfung sind auf sechs Screenshots
  pro Sprache erweitert.
- **Videoende statt unerreichbarem Ziel:** Der Zielpuffer wird auf die
  Restlaufzeit begrenzt. Reicht der Puffer bis zum Schluss, meldet das Popup
  „Videoende“ mit vollem Puffer, statt weiter Sprünge ohne möglichen Zugewinn
  zu versuchen. Das gilt auch für Videos, die kürzer als der Zielpuffer sind.
- **Hinweis auf das Browserlimit:** Nach mehreren Sprüngen ohne Pufferzuwachs
  zeigt das Popup einen vorsichtigen Hinweis auf die Speichergrenze von
  Chromium (oft ca. 150 MB). Die Erkennung ist eine Heuristik; langsames Netz
  oder ein Segmentfehler können dasselbe Bild ergeben. Manuelles Füllen bleibt
  möglich.
- **Warnsemantik und Hinweise:** Low-Buffer-/Stall-Warnung und oranger Badge
  erscheinen nur noch bei aktiver Erweiterung. Bei pausiertem Tab verspricht
  der Hinweis bei Livestreams oder erreichtem Ziel kein manuelles Füllen mehr;
  der Stall-Text stellt klar, dass die Erweiterung nur warnt.
- **Low-Buffer- und Stall-Warnung:** Bei laufender Wiedergabe erscheint ein
  oranger Badge-Punkt und ein Popup-Hinweis, wenn weniger als 15 Sekunden
  Puffer voraus sind oder die Wiedergabe länger als 1,2 Sekunden stockt.
  Eigene Sprünge, Werbung und eine pausierte Wiedergabe lösen keine Warnung
  aus; gefüllt wird weiterhin nur manuell.
- **Per-Tab-Pause:** Ein Button im Popup pausiert das automatische Vorladen
  für den aktuellen Tab. Die Pause überlebt Navigation und Reload, liegt im
  Sitzungsspeicher und endet mit „Tab wieder aktivieren“, dem Schließen des
  Tabs oder der Browser-Sitzung. Manuelles Füllen und der globale Aktiv-Schalter
  bleiben unberührt.
- **Ein Modell statt zweier Schalter:** „Nur bei Pause vorladen“ und „Auch bei
  Pause nachladen“ sind zu einer Auswahl „Wann vorladen“ zusammengeführt
  („Nur bei pausiertem Video“ / „Auch während der Wiedergabe“). Die frühere
  Kombination, die automatisches Vorladen still komplett abschaltete, ist damit
  nicht mehr möglich. Alte Einstellungen werden beim Laden übernommen:
  `pauseOnly: false` wird zu „auch während der Wiedergabe“, alles andere zu
  „nur bei Pause“.
- **Manuelles Füllen gibt nach einem Timeout nicht mehr auf:** Statt den Lauf
  abzubrechen, wird mit der bereits halbierten Sprungweite weiterversucht –
  solange die Weite schrumpft oder Puffer dazukommt. Echte Nutzereingaben,
  Werbung und das Videoende beenden den Lauf weiterhin sofort.
- **Kein hängender Badge-Punkt nach Worker-Neustart:** Per-Tab-Badges
  überleben den Service Worker, die Räum-Timer nicht. Beim Start räumt der
  Worker deshalb alle Punkte, die nicht von der laufenden Instanz stammen;
  Tabs, die sich bereits wieder als beschäftigt gemeldet haben, bleiben
  unberührt.
- **Stabile Pufferanzeige während des Füllens:** Solange ein Sprung läuft,
  misst das Popup den Puffer an der Abspielposition statt am fernen
  Sprungziel. Der Wert fällt nicht mehr bei jedem Sprung auf 0:00.
- **Resume-Erkennung:** Nach dem Füllen wird die Wiedergabe bis zu zweimal
  fortgesetzt. Bleibt sie pausiert, meldet das Popup das und bittet um Play,
  statt den Zustand stillschweigend zu übernehmen.
- **Keine doppelten Nutzer-Listener:** Wird dasselbe Video-Element erneut
  eingehängt, werden Seek-/Play-/Pause-Listener nicht mehrfach registriert.
- **Tab-Pause beim Laden:** Eine späte Antwort der Startabfrage überschreibt
  keinen inzwischen erfolgten Klick mehr.
- **Preset „Benutzerdefiniert“ ist stabil:** Es ist ein reiner Anzeigezustand
  (nicht mehr direkt wählbar) und wird immer aus den tatsächlichen Werten
  abgeleitet, statt bei der nächsten Eingabe zu springen.
- **Statuszeile nach dem Füllen:** Sie zeigt nicht mehr bis zu eine Sekunde
  lang „lädt gerade nach“, obwohl der Lauf beendet ist.
- **Füllen startet nicht mehr mitten im Sprung:** Ein laufender Sprung und ein
  manueller Lauf schließen sich aus. Sonst endete der Lauf sofort mit einem
  irreführenden Teilergebnis und konnte die Wiedergabe parallel zum Sprung
  umschalten.
- **Sprachwechsel bleibt konsistent:** Ein langsamer älterer Locale-Fetch
  überschreibt keine neuere Auswahl mehr. `$&`/`$1` in Ersetzungswerten werden
  nicht länger als Ersetzungsmuster interpretiert.
- **Füllergebnis und Status bleiben zusammen:** Der Grund wird vor dem Ergebnis
  bestimmt, damit ein Player-Wechsel das gerade gesetzte `lastFill` nicht
  löscht. Das 60-Sekunden-Budget gilt jetzt auch für den letzten Sprung.
- **Badge-Heartbeat:** Während eines Sprungs sendet der Content-Script alle
  zehn Sekunden ein Lebenszeichen. Ein Worker-Neustart reißt den Punkt damit
  nicht mehr dauerhaft ab.
- **Store und Doku:** Die Screenshots 03/04 zeigen die aktuelle
  Einstellungs-UI; die README-Bezeichnungen für „Wann vorladen“ sind
  angeglichen.

## 1.9.1

- **Preset-Umschaltung korrigiert:** Eigene Änderungen speichern jetzt wirklich
  „Benutzerdefiniert“; ein Storage-Refresh setzt die Auswahl nicht mehr zurück.
- **i18n-Platzhalter:** `$name$`-Platzhalter werden auch aus der manuell
  gewählten Locale korrekt eingesetzt; `$$` wird als Dollarzeichen behandelt.
- **Robustheit:** Verwaiste Content-Scripts nach einem Extension-Reload werfen
  keine unbehandelten Fehler mehr; doppeltes Schreiben von `enabled` entfernt,
  Tastenkürzel-Promise abgefangen, Tab-Badges beim Browserstart geräumt.
- **Testbarkeit:** Puffer- und Timing-Berechnungen liegen jetzt in `logic.js`
  und sind ohne Browser unit-getestet (Pufferweite, Sprungweite, Intervall).
- **Tests und CI:** Node 22, automatische Testdatei-Erkennung, Unit-Tests für
  `logic.js` und i18n sowie ein automatischer Browser-UI-Job mit Xvfb; der
  netzwerkabhängige YouTube-Test bleibt manuell. Preset-Regressionstest ergänzt.
- **Store:** Screenshots in DE und EN mit aktueller UI und Version 1.9.1 neu
  erstellt; README, About und Checkliste aktualisiert.

## 1.9.0

- **Zustandsobjekt:** Laufzeitvariablen in `content.js` in einem zentralen
  `state`-Objekt gebündelt – bessere Wartbarkeit ohne Verhaltensänderung.
- **Fill-Feedback:** Nach „Puffer auffüllen“ zeigt das Popup, wie viel
  hinzugekommen ist und wie lange es gedauert hat (z. B. „+2:14 in 38 s“).
- **Presets:** Konservativ / Normal / Aggressiv / Benutzerdefiniert in den
  Einstellungen. Manuelle Änderungen schalten automatisch auf „Benutzerdefiniert“.
- **Intelligenteres Hintergrund-Verhalten:** Bei aktivem „Vorladen wenn nicht
  sichtbar“ werden Intervalle verlängert und Hops verkleinert, solange der Tab
  im Hintergrund ist oder das Video weggescrollt wurde.
- **Store & Privacy:** Privacy Policy ohne Platzhalter finalisiert (Kontakt per
  E-Mail). Listing und Checkliste an fehlendes öffentliches Repo angepasst.

## 1.8.0

- **Puffer-Status im Popup:** Bei erreichtem Ziel heißt der Button „Puffer
  voll“; Livestreams, Shorts und Werbung werden als nicht vorladbar
  ausgewiesen, statt ins Leere zu klicken.
- **Rückmeldung nach dem Füllen:** Erreicht der 60-Sekunden-Lauf nur einen Teil
  des Zielpuffers, sagt das Popup das jetzt.
- **Badge pro Tab:** Der Punkt am Symbol bleibt nur, solange der zugehörige Tab
  arbeitet; geschlossene oder neu geladene Tabs räumen ihn auf.
- **Overlay:** Das Standbild bleibt bis zu 700 ms stehen, damit auch langsame
  Decoder das neue Bild zeigen.
- **Füllen:** Ein alter Teilfüll-Hinweis verschwindet beim Start eines neuen
  Laufs. Die Wiedergabe wird erst freigegeben, wenn sie wirklich läuft; der
  automatische Vorlauf kann sie nicht mehr im Pausen-Moment wieder anhalten.
- **Einstellungen:** Die Optionsseite übernimmt Änderungen aus einem anderen
  Tab sofort, ohne ein Feld zu überschreiben, in dem gerade getippt wird.
- **Icon:** Das Plus ist jetzt ab 32 px sichtbar, 16 px bleibt beim
  vereinfachten P.
- **Barrierefreiheit:** Die Zielpuffer-Warnung wird angesagt, die Kontraste für
  Einheiten und Autorenkürzel sind angehoben.
- **Doku und Store:** Screenshots 03/04 enden auf Zeilengrenzen; 04 zeigt den
  Datensparmodus. README, About und Listing aktualisiert, lokale E2E-Tests
  ergänzt.

## 1.7.2

- **Neuer Name:** Aus „YouTube Preload+“ wird **Preload+**. Der Name enthält
  keine fremde Marke mehr; „YouTube“ steht nur noch beschreibend in der Doku.
- **Neutrales Icon:** Monogramm „P+“ statt Play-Button; ab 32 px mit Plus.
- **Store-Paket:** Privacy-Policy, Store-Beschreibung (DE/EN), Screenshots im
  Store-Format, Promo-Tile, Release-ZIP und Upload-Checkliste.
- Klarstellung in Doku und About: unabhängiges Projekt, nicht mit YouTube oder
  Google verbunden.

## 1.7.1

- **Standbild bis zum neuen Bild:** Nach dem Rücksprung bleibt der Freeze-Frame
  stehen, bis an der Ausgangsposition wirklich ein neues Bild angezeigt wird.
  Vorher konnte am Ende eines Sprungs kurz das Bild der fernen Pufferposition
  aufblitzen. Im Hintergrund-Tab und ohne Frame-Callbacks wird weiterhin nicht
  gewartet, ein Timeout von 400 ms verhindert ein hängendes Overlay.
- Doku: 90-Sekunden-Erholung der Sprungweite korrekt beschrieben, veraltete
  Versionsangaben in der Installationsanleitung entfernt.

## 1.7.0

- **Kein Ruckler beim Abspielen:** Standardmäßig wird nur bei pausiertem Video
  vorgeladen (`pauseOnly`). Bisher konnte ein Sprung bis zu 12 s als Standbild
  stehen bleiben.
- **Sichtbarer Sprung gedeckelt:** Läuft das Vorladen während der Wiedergabe,
  wird die Wartezeit auf 1,2 s begrenzt und ein Play des Nutzers bricht sofort ab.
- **„Puffer auffüllen“** ersetzt „Jetzt vorladen“: pausiert, lädt nach und spielt
  automatisch weiter.
- **Erholung der Sprungweite:** Nach einem Timeout bleibt die Weite nicht mehr für
  das ganze Video gesperrt, sondern wächst nach 90 s wieder.
- **Diagnose im Popup:** Player-Status, aktueller Grund, letzter Sprung und Sperre.
- **Optionales Vorladen bei unsichtbarem Video** (Hintergrund-Tab oder
  weggescrollt), standardmäßig aus.
- **Datensparmodus** und sehr langsame Verbindungen werden beachtet.
- **Tastenkürzel:** `Alt+Shift+S` schaltet die Erweiterung um, `Alt+Shift+F` füllt
  den Puffer. Ein Badge zeigt laufende Sprünge.
- **Warnung** auf der Optionsseite, wenn der Zielpuffer über der Chromium-Grenze
  von etwa fünf Minuten liegt.
- **Barrierefreiheit:** Schalter haben jetzt programmatische Namen.
- **Aufräumarbeiten:** toter Wachstumszweig entfernt, `clampNumber` zentralisiert.
- **Tests und CI:** Node-Tests ohne Abhängigkeiten, Prüfskript, GitHub-Action.

## 1.6.1

- Automatische Sprungweite bleibt nach einem Fehlschlag klein.
- Zweisprachige Oberfläche mit manuellem Sprach-Override.
- Freeze-Frame-Overlay und Stummschaltung während des Sprungs.
