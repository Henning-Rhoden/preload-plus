# Changelog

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
