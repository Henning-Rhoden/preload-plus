# Changelog

## 1.7.2

- **Neuer Name:** Aus „YouTube Preload+“ wird **Preload+**. Der Name enthält
  keine fremde Marke mehr; „YouTube“ steht nur noch beschreibend in der Doku.
- **Neutrales Icon** (ansteigende Pufferbalken statt Play-Button).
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
