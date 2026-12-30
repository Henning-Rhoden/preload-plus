# Preload+

> ### ⬇ [Preload+ herunterladen](https://github.com/Henning-Rhoden/preload-plus/releases/latest) · [Schritt-für-Schritt-Anleitung](INSTALLATION.de.md)
>
> Noch nicht im Chrome Web Store oder in den Microsoft Edge Add-ons. ZIP
> entpacken, `chrome://extensions`, `brave://extensions` oder
> `edge://extensions` öffnen, **Entwicklermodus** einschalten,
> **Entpackte Erweiterung laden** und den Ordner mit `manifest.json` auswählen.
>
> Alle Dateien hier im Ordner sind der Quellcode – **du brauchst nur die ZIP
> aus dem Release.**

**Mehr Puffer für YouTube in Chrome, Brave und Microsoft Edge.**

Preload+ ist eine unabhängige Browser-Erweiterung, die den YouTube-Player
dazu bringt, deutlich mehr als die üblichen 10–25 Sekunden vorzuladen. Sie nutzt
kurze, vorsichtige Sprünge, eine adaptive Sprungweite und ein Freeze-Frame-Overlay
– ohne Downloads, ohne externe Server, ohne Telemetrie.

[![tests](https://github.com/Henning-Rhoden/preload-plus/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Henning-Rhoden/preload-plus/actions/workflows/tests.yml)
[![Version 1.13.1](https://img.shields.io/badge/version-1.13.1-blue)](manifest.json)
[![license](https://img.shields.io/badge/license-GPL--3.0-green)](LICENSE.md)
[![Manifest V3](https://img.shields.io/badge/manifest-v3-8a2be2)](manifest.json)
[![Chrome, Brave & Edge](https://img.shields.io/badge/browser-Chrome%20%7C%20Brave%20%7C%20Edge-f56a4a)](#installation)

**Deutsch** · **[English](README.md)**

*Unabhängiges Projekt – nicht mit YouTube, Google oder Microsoft verbunden.*

## Demo

<p align="center"><img src="docs/demo/preload-plus-demo.gif" alt="Aufnahme: Puffer bei 0:24, ein Klick auf Puffer auffüllen, Puffer wächst auf 3:58" width="820"></p>

Zehn Sekunden echte Aufnahme: Der Puffer steht bei 24 Sekunden, ein Klick auf
**Puffer auffüllen** hebt ihn auf knapp vier Minuten — die Wiedergabe läuft
weiter.

## Screenshots

<p align="center"><img src="store/screenshots/de/01-buffer.jpg" alt="Popup mit 3:06 Puffer voraus bei einem Ziel von 4:00" width="820"></p>

| Füllergebnis | Steuerung und Einstellungen |
| --- | --- |
| <img src="store/screenshots/de/02-fill.jpg" alt="Puffer mit einem Klick füllen: 3:46 voraus" width="405"> | <img src="store/screenshots/de/04-controls.jpg" alt="Einstellungsseite mit Voreinstellungen und Pufferwerten" width="405"> |

## Warum

Der DASH-Player von YouTube hält nur einen kleinen Puffer voraus. Stockt das
Netzwerk, stockt das Video. Preload+ baut eine komfortable Reserve vor der
Abspielposition auf – typischerweise drei bis vier Minuten –, damit kurze
Bandbreiteneinbrüche die Wiedergabe nicht mehr unterbrechen.

Die Erweiterung lädt keine Videos herunter und speichert sie nicht. Sie bewegt den
vorhandenen Player nur dazu, mehr von dem zu laden, was ohnehin gestreamt wird.

## Funktionen

- **Automatisches Vorladen** bis zum einstellbaren Zielpuffer
- **Videoende berücksichtigt** – begrenzt das Ziel auf die Restlaufzeit und
  meldet am Ende einen vollständigen Puffer, statt ein unerreichbares Ziel
  anzustreben
- **Kein sinnloser Sprung am Ende** – die Restlaufzeit gilt als vollständig
  gepuffert; die Erweiterung hört sauber auf, statt jede Sekunde neu zu versuchen
- **Stopp an der Puffergrenze** – verdrängt der Browser den Puffer an der
  Abspielposition oder bleibt der Zugewinn aus, stellt Preload+ den Puffer dort
  wieder her und beendet weitere Sprünge; das Popup weist auf das Speicherlimit
  von Chromium hin
- **Puffer auffüllen mit einem Klick** – pausiert ein laufendes Video (bis zu
  etwa 60 s), lädt im Pausenzustand nach und spielt automatisch weiter, ohne
  sichtbaren Sprung;
  das Popup meldet „Puffer voll“ oder einen teilweise gefüllten Puffer **und
  wie viel hinzugekommen ist** (z. B. `+2:14 in 38 s`)
- **Stabile Anzeige beim Füllen** – das Popup zeigt den Puffer an der
  Abspielposition, der Wert fällt nicht mehr bei jedem Sprung auf 0:00
- **Ehrliches Resume-Feedback** – kann eine laufende Wiedergabe nicht
  fortgesetzt werden, sagt das Popup es und bittet um Play
- **Low-Buffer- und Stall-Warnung** – bei laufender Wiedergabe erscheinen ein
  oranger Toolbar-Punkt und ein Popup-Hinweis, wenn weniger als 15 Sekunden
  Puffer voraus sind oder die Wiedergabe länger als 1,2 Sekunden stockt; die
  Warnung erscheint nur bei aktiver Erweiterung und füllt nicht automatisch
- **Per-Tab-Pause** – stoppt das automatische Vorladen für den aktuellen Tab,
  bis du es aufhebst oder den Tab schließt; manuelles Füllen und der globale
  Aktiv-Schalter bleiben unberührt
- **Voreinstellungen** – Konservativ / Normal / Aggressiv / Benutzerdefiniert;
  ein Preset setzt Zielpuffer, Sprungweite und Intervalle; manuelle Änderungen
  schalten auf „Benutzerdefiniert“
- **Badge pro Tab** – rot während eines Sprungs, orange bei knappem Puffer oder
  Stocken; jeder Punkt gehört zu seinem Tab, Schließen oder Neuladen räumt ihn
  auf
- **Kein Ruckler beim Abspielen** – standardmäßig wird nur bei pausiertem Video
  gesprungen
- **Adaptive Sprungweite**, die den tatsächlichen Zugewinn misst und sich selbst
  verkleinert, wenn ein Sprung eine Lücke hinterlassen würde – und sich nach einem
  Timeout wieder erholt statt für das ganze Video gesperrt zu bleiben
- **Freeze-Frame-Overlay**, damit der Sprung an das Puffer-Ende nicht als
  Szenenwechsel sichtbar wird; es folgt dem Player bei Größenänderung und Scrollen
- **Stummschaltung während des Sprungs**; standardmäßig wird nur bei Pause vorgeladen, optional auch während der Wiedergabe
- **Echte Nutzereingaben haben Vorrang** – ein Seek oder Play/Pause während
  eines Sprungs wird respektiert; Seeks, die der Player selbst auslöst
  (Qualitätswechsel, Stream-Neustart), blockieren den Rücksprung nicht mehr –
  das Video bleibt nicht am fernen Pufferpunkt stehen
- **Formularfelder zählen nicht als Eingabe** – Tippen in Suche, Kommentaren
  oder anderen Eingabefeldern lässt einen laufenden Sprung unberührt
- **Wechsel des Video-Elements sofort erkannt** – tauscht YouTube das `<video>`
  aus, hängen die Listener sofort am neuen Element statt erst beim nächsten Tick
- **Cooldown nach echten Nutzereingaben** (Seek, Play, Pause), um nicht zu stören
- **Überspringt Werbung, Livestreams, Shorts und Videos unter zwei Minuten**
- **Intelligenteres Vorladen bei unsichtbarem Video** (Hintergrund-Tab oder
  weggescrollt): längere Intervalle und kleinere Sprünge, wenn die Option aktiv ist
- **Rücksicht auf Datensparmodus** und sehr langsame Verbindungen
- **Diagnose im Popup** – Player erkannt, aktueller Status, letzter Sprung und Sperre
- **Gründe im Popup** – Datensparmodus oder unsichtbares Video erklären, warum
  das automatische Vorladen pausiert ist
- **Tastenkürzel** – `Alt+Shift+S` schaltet um, `Alt+Shift+F` füllt den Puffer
- **Validierte Einstellungen**, zentral über `chrome.storage.sync` gespeichert
- **Zweisprachige Oberfläche** – Deutsch und Englisch, automatisch anhand der Browsersprache, mit manuellem Override in den Einstellungen
- **Keine Telemetrie, keine externen Server, keine Abhängigkeiten von Dritten**

## So funktioniert es

1. Die aktuelle Abspielposition wird gemerkt.
2. Die Erweiterung springt knapp über das Ende des geladenen Bereichs
   (standardmäßig 3 Sekunden). Der Player lädt dort nach, und der neue Bereich
   schließt lückenlos an den alten an.
3. Sie springt sofort zurück. Die geladenen Daten bleiben erhalten, die
   Wiedergabe läuft weiter. Das Standbild bleibt so lange stehen, bis das Bild an
   der alten Position tatsächlich wieder angezeigt wird.
4. Das wiederholt sie, bis der Zielpuffer oder das Videoende erreicht ist.

Während eines Sprungs löst auch der Player selbst gelegentlich einen Seek aus
(Qualitätswechsel, Stream-Neustart). Preload+ wertet einen Seek nur dann als
Nutzereingabe, wenn wirklich eine Zeiger- oder Tastatureingabe vorausging und
er nicht am Sprungziel landet; alles andere wird zurückgesprungen. Dadurch
bleibt das Video nicht an der fernen Pufferposition hängen.

Der Sprung muss klein bleiben: Ein großer Sprung erzeugt ein ungepuffertes Loch,
und der Puffer wird unterm Strich nicht länger. Weil der Player von Video zu Video
unterschiedlich weit mitlädt, misst die Erweiterung nach jedem Sprung den
Zugewinn. Bleibt er aus oder läuft die Wartezeit ab, wird die Sprungweite
**halbiert (mindestens 1 s)** und 90 Sekunden klein gehalten; danach wächst sie
wieder. Ein neues Video oder eine geänderte Sprungweite setzt sie sofort zurück.

Weil das Sprungziel das Ende des Puffers ist, kann der Player für einige
Hundertstel bis Zehntelsekunden mehrere Minuten vorspringen. Die Option
**Freeze-Frame** hält in diesem Moment das aktuelle Bild auf dem Schirm – sichtbar
bleibt ein kurzes Standbild statt eines Szenenwechsels. Es bleibt, bis der
Rücksprung fertig ist und das neue Bild an der alten Position angezeigt wird –
höchstens 700 ms, falls ein langsamer Decoder länger braucht. Im Normalfall
blitzt die ferne Pufferposition nicht auf.

## Installation

1. `chrome://extensions`, `brave://extensions` oder `edge://extensions` öffnen.
2. **Entwicklermodus** oben rechts einschalten.
3. **Entpackte Erweiterung laden** und den Ordner mit der `manifest.json` wählen
   (die ZIP vorher entpacken).
4. Eine YouTube-Watch-Seite öffnen und auf das Symbol in der Toolbar klicken.

Nach Änderungen am Quellcode: Erweiterung auf der Erweiterungsseite neu laden und
den YouTube-Tab aktualisieren.

## Chrome Web Store und Microsoft Edge Add-ons

Das Store-Paket für den Chrome Web Store (Listing, Checkliste,
Dashboard-Felder, Privacy-Policy, Screenshots, Promo-Tile) liegt in `store/`.
Das Edge-Paket mit Logo 300×300, Listing, Checkliste und
Zertifizierungsangaben liegt in `store/edge/`. `npm run build` leert `dist/`
und erzeugt zwei inhaltsgleiche Upload-ZIPs: `preload-plus-1.13.1-install.zip`
und `preload-plus-1.13.1-edge-install.zip`; sie werden nicht ins Git gelegt.
Bis ein Listing live ist, die Erweiterung wie oben entpackt laden.

## Bedienung

Das Popup zeigt den Puffer voraus, das Ziel, die insgesamt geladene Menge und
einen Fortschrittsbalken. **Puffer auffüllen** pausiert ein laufendes Video, lädt
im Pausenzustand nach und spielt automatisch weiter – der Puffer wächst ohne
sichtbaren Sprung. Ist das Ziel bereits gepuffert, heißt der Button **Puffer
voll**; Livestreams, Shorts, Werbung und Videos unter zwei Minuten zeigen einen
kurzen Hinweis. Erreicht ein Fülllauf in rund 60 Sekunden nur einen Teil des Ziels,
meldet das Popup das – inklusive hinzugekommener Sekunden und Dauer. Setzt der
Player die Wiedergabe danach nicht fort, sagt das Popup es und bittet um Play. Der Button
ist nur auf Desktop-Watch-Seiten auf `www.youtube.com` oder `youtube.com` aktiv. Darunter
zeigt ein kleiner Diagnoseblock die aktuelle Sprungweite, ob der Player erkannt
wurde, warum gerade nicht vorgeladen wird und das Ergebnis des letzten Sprungs.
Die Fußzeile führt zu den Einstellungen und zur Über-Seite.

**Diesen Tab pausieren** steht unter dem Füll-Button. Die Pause stoppt nur das
automatische Vorladen für den aktuellen Tab und überlebt YouTube-Navigation und
Reload; sie endet mit **Tab wieder aktivieren**, dem Schließen des Tabs oder
einem Browser-Neustart. Sie liegt pro Tab im Sitzungsspeicher und wird nicht
synchronisiert. Manuelles Füllen bleibt jederzeit möglich, der globale
**Aktiv**-Schalter ist nicht betroffen. Bei laufender Wiedergabe erscheinen ein
oranger Punkt und ein Popup-Hinweis, wenn weniger als 15 Sekunden Puffer voraus
sind oder die Wiedergabe länger als 1,2 Sekunden stockt. Preload+ füllt dann
bewusst nicht automatisch; **Puffer auffüllen** hilft bei Bedarf.

Tastenkürzel: **Alt+Shift+S** schaltet die Erweiterung um, **Alt+Shift+F** füllt
den Puffer. Beide lassen sich unter `brave://extensions/shortcuts` bzw.
`chrome://extensions/shortcuts` ändern. Ein roter Punkt am Toolbar-Symbol zeigt,
während ein Sprung läuft, ein oranger Punkt warnt vor knappem Puffer oder
Stocken; er gehört zu den Tabs, ein zweiter YouTube-Tab kann ihn nicht vorzeitig
löschen.

Einstellungen gelten sofort für offene YouTube-Tabs. Die Optionsseite schreibt
geklemmte Werte sichtbar zurück, bietet **Auf Standard zurücksetzen** und kopiert
die Chromium-Startparameter. Der Über-Button öffnet eine eigene Seite mit Autor,
Lizenz und der vollständigen Funktionsliste. Die Oberfläche folgt der
Browsersprache: Deutsche Browser erhalten die deutsche UI, alles andere fällt auf
Englisch zurück. Unter **Einstellungen → Sprache** lässt sich die Oberfläche
jederzeit fest auf Deutsch, Englisch oder Automatisch stellen; offene
Erweiterungsseiten aktualisieren sich sofort.

## Einstellungen

| Option | Standard | Bedeutung |
| --- | --- | --- |
| Sprache | Automatisch | Browsersprache folgen oder die UI fest auf Deutsch/Englisch stellen |
| Erweiterung aktiv | an | Auf jeder Watch-Seite automatisch nachladen; manuelles Füllen bleibt möglich; Warnungen nur bei aktiver Erweiterung |
| Voreinstellung | Normal | Konservativ / Normal / Aggressiv / Benutzerdefiniert – setzt Ziel, Sprung und Intervalle; Benutzerdefiniert erscheint, wenn die Werte zu keinem Profil passen |
| Zielpuffer | 4 min | Wie viel Video voraus geladen sein soll; am Videoende gilt höchstens die Restlaufzeit |
| Sprung über das Puffer-Ende | 3 s | Gemessen lückenlos; bei Lücken oder Timeout automatisch halbiert |
| Pause zwischen Sprüngen | 6 s | Kleiner = aggressiver und auffälliger |
| Wartezeit pro Sprung | 12 s | Danach Abbruch und Halbierung der Sprungweite |
| Stumm während des Sprungs | an | Verhindert Ton-Aussetzer |
| Bild während des Sprungs einfrieren | an | Zeigt ein Standbild statt des Positionswechsels |
| Wann vorladen | Nur bei pausiertem Video | Nur bei pausiertem Video (mit Freeze-Frame unsichtbar) oder auch während der Wiedergabe (kurzes Standbild) |
| Auch bei unsichtbarem Video vorladen | aus | Hintergrund-Tab oder weggescrollt; bei Aktivierung längere Intervalle und kleinere Sprünge |
| Datensparmodus beachten | an | Bei Datensparmodus oder sehr langsamer Verbindung nicht automatisch vorladen |

## Die harte Grenze von Chromium

Chromium begrenzt den MediaSource-Puffer hart auf **150 MB Video und 12 MB Audio**
(bei 1080p ungefähr fünf Minuten). Das ist im Chromium-Quellcode fest verdrahtet
(`media/base/media_switches.cc`) und lässt sich von einer Erweiterung nicht
anheben. Mehr Puffer gibt es nur mit angehobenen Grenzen beim Browser-Start:

```bash
brave-browser --mse-video-buffer-size-limit-mb=512 --mse-audio-buffer-size-limit-mb=32
msedge --mse-video-buffer-size-limit-mb=512 --mse-audio-buffer-size-limit-mb=32
```

Unter Linux die Flags hinter `Exec=` in der `.desktop`-Datei ergänzen (am besten
eine Kopie unter `~/.local/share/applications/`) oder den Browser über die
Kommandozeile starten; unter Windows und macOS die Verknüpfung bzw. den
Startbefehl entsprechend anpassen. Die Grenze gilt erst nach einem kompletten
Neustart des Browsers.

Ohne diese Parameter ist ein Zielpuffer von drei bis fünf Minuten sinnvoll;
deutlich mehr wird vom Browser wieder verworfen.

## Grenzen und Nebenwirkungen

- **Nur bei pausiertem Video:** Standardmäßig wird nur bei pausiertem Video
  gesprungen, wo der Seek nicht auffällt. Ist das Vorladen während der Wiedergabe
  aktiv, reduziert Stummschaltung und Freeze-Frame jeden Sprung auf ein
  Standbild von etwa 0,3–0,5 s.
- **Datenverkehr:** Es wird mehr geladen als beim normalen Ansehen. Mit
  *Datensparmodus beachten* stoppt das Vorladen automatisch, wenn der Browser
  Datensparmodus oder eine sehr langsame Verbindung meldet.
- **Standardmäßig nur im Vordergrund:** Chrome, Brave und Edge drosseln Timer in
  Hintergrund-Tabs. Das Vorladen pausiert praktisch, sobald der YouTube-Tab nicht
  sichtbar ist. Die Option *Auch bei unsichtbarem Video vorladen* hebt das auf,
  dann können Sprünge aber verspätet kommen oder hängen bleiben.
- **Kurze Stille beim Hintergrund-Vorladen:** Mit *Auch bei unsichtbarem Video
  vorladen* wird ein weggescrolltes, aber hörbares Video für die Dauer eines
  Sprungs stummgeschaltet (bis 1,2 s). Das ist Absicht – es verhindert hörbare
  Aussetzer.
- **Nicht betroffen:** Werbung, Livestreams, Shorts und Videos unter zwei Minuten
  werden übersprungen.
- **Warnung, keine Garantie:** Die Low-Buffer-/Stall-Warnung beginnt bei 15 s
  Puffer und 1,2 s Stocken, aber nur bei aktiver Erweiterung. Sie füllt nie
  automatisch, ein Stocken kann die Wiedergabe also weiterhin unterbrechen;
  **Puffer auffüllen** hilft bei Bedarf.
- **Videoende:** Das Ziel kann nicht länger als die Restlaufzeit sein. Reicht
  der Puffer bis zum Schluss, sagt das Popup es – das ist kein verfehltes
  Zielpuffer-Ziel.
- **Stopp an der Speichergrenze:** Drei Sprünge ohne Zugewinn oder eine
  Verdrängung des Puffers an der Abspielposition deuten auf die Grenze von
  Chromium hin, können aber auch an einem langsamen Netz oder einem
  fehlgeschlagenen Segment liegen. Nach einer Verdrängung bekommt der Player
  bis zu drei kleine Reparatur-Sprünge, damit der Puffer an der Abspielposition
  wieder steht. Danach endet das automatische Vorladen, statt endlos vor- und
  zurückzuspringen. Play, ein Nutzer-Seek oder eine Änderung des Zielpuffers
  setzen den Zustand zurück.
- **Per-Tab-Pause ist lokal:** Sie liegt in `chrome.storage.session`, überlebt
  Navigation und Reload, endet mit dem Tab oder der Browser-Sitzung und wird
  nicht synchronisiert. Manuelles Füllen und der globale Schalter bleiben aktiv.
- **Fortsetzen kann abgelehnt werden:** Bleibt der Player nach einem Fülllauf
  pausiert, sagt das Popup es – Play drücken setzt fort.
- **Kein Offline-Speicher:** Es wird nichts dauerhaft gespeichert; nach einem
  Neuladen des Tabs ist der Puffer weg.
- Wer den Player-Umbau nicht mag: FreeTube oder yt-dlp bieten echte
  Offline-Downloads statt Puffer-Tricks.

## Messwerte

Gemessen an „Big Buck Bunny 4K“ (10:34) mit Brave (Chromium 158),
pausierter Player, Ziel 4 Minuten:

| Konfiguration | Puffer voraus nach 80 s | Bereiche |
| --- | --- | --- |
| Ohne Erweiterung (Kontrolle) | 24,4 s (unverändert) | 1 |
| Erweiterung, Sprung 3 s | **249,6 s** | 1 (lückenlos) |
| Erweiterung, Sprung 6 s (vor der Auto-Anpassung) | 23,7 s, Puffer stand | 2 (Lücke) |
| Erweiterung, Sprung 6 s (mit Auto-Anpassung) | 232 s | 1 |

Mit den Standardwerten wuchs der Puffer in 75 s von 16 → 44 → 92 → 157 → 250 s,
danach stoppte die Erweiterung, weil das Ziel erreicht war. Ein Sprung dauert
etwa 0,34–0,44 s und brachte rund 25–45 s Puffer.

Ein späterer Lauf mit 1.4.0 bestätigte das Freeze-Frame-Overlay, ein Ziel von
421 s, den Timeout-Pfad (3 s → 1,5 s, gesperrt) sowie eine 90-s-Wiedergabe, in
der der Puffer von 20 s auf 135 s wuchs.

### Ruckler-Messung (1.7.0)

Gemessen an „Big Buck Bunny 4K“ in Brave unter Xvfb (Software-
Decode, die Absolutwerte weichen auf echter Hardware ab). Frame-Lücken wurden
mit `requestVideoFrameCallback` erfasst: Zeit ohne neu dargestelltes Bild.

| Konfiguration | Schlimmste Lücke | Lücken über 300 ms |
| --- | --- | --- |
| Ohne Erweiterung (Kontrolle) | 167 ms | 0 |
| 1.6.1, Sprung während der Wiedergabe | 617 ms | 1 |
| 1.6.1, Sprung mit Timeout | 12.366 ms | 1 |
| 1.7.0, Wiedergabe (nur bei Pause) | 183 ms | 0 |

Der Ausreißer von 12 Sekunden war die eingestellte Wartezeit auf einen Puffer,
der am fernen Punkt nie ankam. 1.7.0 deckelt diese Wartezeit während der
Wiedergabe auf 1,2 s, springt standardmäßig gar nicht mehr beim Abspielen und
lädt im Pausenzustand unsichtbar nach.

### Overlay-Test (1.7.1)

Ein Frame-Protokoll (`requestVideoFrameCallback`) und ein MutationObserver auf
das Standbild vergleichen, wann das Overlay verschwindet und wann das erste Bild
an der Rücksprungposition tatsächlich angezeigt wird:

| Fall | Overlays | Entfernung nach dem Bild | Bild nach dem Rücksprung |
| --- | --- | --- | --- |
| Pausen-Sprung | 2 | 1–2 ms | 25–88 ms |
| Wiedergabe-Sprung | 2 | −2 bis +3 ms | 32–511 ms |

Das Standbild bleibt also bis zum neuen Bild stehen (Abweichung im Millisekunden-
bereich, im Wesentlichen die Callback-Reihenfolge) – höchstens jedoch 700 ms,
wenn der Decoder länger braucht. Vor 1.7.1 wurde es direkt nach
dem Rücksprung entfernt – gemessen rund 180–500 ms zu früh, in dieser Zeit war
die ferne Pufferposition sichtbar.

### Seek-Robustheit (1.12.0)

Geprüft in einem Brave ohne sichtbares Fenster mit „Big Buck Bunny 4K“ (10:34),
pausiertem Player und Ziel 240 s: Der Puffer wuchs in rund 80 s von 0 auf 242 s
(20 Sprünge), das Standbild lag bei jedem Vorwärtssprung über dem Video, und die
Erweiterung stoppte mit „Ziel erreicht“. Ein erzwungener Zusatz-Seek während
eines Sprungs – wie ihn ein Qualitätswechsel oder Stream-Neustart auslösen kann –
ließ das Video früher am fernen Pufferpunkt stehen; mit 1.12.0 kehrt die Position
zurück. Ein manuelles Füllen bei pausiertem Player brachte 234 s in 7,7 s
(19 Sprünge).

## Projektstruktur

```
manifest.json              Manifest V3 (Erweiterungs-Wurzel)
background/
  service-worker.js        Service Worker: Tastenkürzel, Badge und Per-Tab-Pause
content/
  settings.js              Gemeinsame Standardwerte, Grenzen und Validierung
  logic.js                 Reine Puffer-/Timing-Berechnungen (DOM-frei, unit-getestet)
  preload.js               Sprung-, Füll-, Status- und Warn-Engine (DOM-frei über Helfer)
  content.js               Verdrahtung: Video, Nutzereingaben, Einstellungen, Nachrichten, Ticker
popup/
  popup.html / popup.js    Status, Puffer auffüllen, Tab-Pause, Diagnose
  popup.css                Gemeinsames Design-System (hell und dunkel)
  i18n.js                  Automatische Spracherkennung
options/
  options.html / options.js  Einstellungen, Reset, Flags kopieren
  about.html / about.js      Autor, Lizenz und Funktionsliste
_locales/                  Deutsche und englische UI-Texte
icons/                     16 / 32 / 48 / 128 px Icons
tests/               Node-Tests (ohne Abhängigkeiten)
test/e2e/            Lokale Browsertests (Brave oder Chrome)
scripts/             Release-Prüfungen und Screenshot-Generator (ohne Abhängigkeiten)
store/               Store-Paket: Listing, Checkliste, Dashboard-Felder, Datenschutzseite, Screenshots, Grafiken
store/edge/          Microsoft-Edge-Add-ons-Paket: Logo 300×300, Listing, Checkliste, Zertifizierungsangaben
PRIVACY.md           Datenschutzerklärung für den Store
package.json         Test- und Prüfskripte
CHANGELOG.md         Versionshinweise
LICENSE.md           GNU GPL v3.0
README.md            Englische Dokumentation
README.de.md         Deutsche Dokumentation
```

## Entwicklung

```bash
npm test             # Unit- und Konsistenztests, ohne Abhängigkeiten
npm run check        # Syntaxprüfung aller Skripte
npm run test:e2e     # Popup, Options und About im echten Browser
npm run screenshots  # Store-Bilder aus der echten Popup-/Options-UI
npm run build        # Store-ZIP in dist/ (ohne Abhängigkeiten, geprüft)
npm run check:release # Version, Doku, Screenshots und Store-Dateien prüfen
```

Die Node-Tests prüfen Einstellungs-Validierung, Preset-Grenzen und -Erkennung,
Manifest, Locale-Parität, Platzhalter und Map-Schlüssel, HTML-IDs, Dateiverweise,
das Badge pro Tab, die reinen Puffer-, Sprung- und Timing-Berechnungen in
`logic.js` (Watch-Seiten-Erkennung, Datensparmodus, Seek- und Play/Pause-Zuordnung),
die Sprung-Engine in `preload.js` gegen ein nachgebautes Video, die Verdrahtung
in `content.js` gegen eine Fake-DOM mit steuerbaren Timern (Video-Listener,
Stall-Warnung, Video-Wechsel, Badge, Tab-Pause) sowie die Positivliste für
übersetzte Auszeichnungen in `i18n.js`. Der Engine-Test deckt auch einen
Player-internen Seek während eines Sprungs, einen echten Nutzer-Seek, das
Aufräumen nach einer Ausnahme und das automatische Fortsetzen nach dem Füllen
(erfolgreich und verweigert) ab. Testdateien werden automatisch über
`tests/*.test.js` gefunden. Die
Browsertests rendern die drei Seiten auf Deutsch und Englisch, prüfen die
Füllzustände, den Fortschritt am Videoende, Datensparmodus-/Unsichtbar-Hinweise
und die Preset-Umschaltung; sie brauchen ein lokales Brave oder Chrome (Pfad über
`BROWSER_PATH`, Standard `brave-browser`). Marken-Chrome ab Version 137
ignoriert `--load-extension`; für die Browsertests Brave, Chromium oder Chrome
for Testing verwenden und `BROWSER_PATH` darauf setzen. Die UI-Tests laufen in CI
auf Node 22 unter Xvfb und scheitern ohne Browser, statt still zu überspringen.
`npm run test:e2e:youtube` prüft eine echte Watch-Seite (Netz nötig) auf
Pufferwachstum, Auto-Resume, die Tab-Pause nach Reload, die Stall-Warnung und
einen Nutzer-Seek während des Füllens; der Test bleibt manuell. Die
Store-Screenshots entstehen aus der echten Popup-/Options-UI über
`scripts/build-screenshots.js` (`xvfb-run -a npm run screenshots` ohne Display);
die alten Dateien werden erst ersetzt, wenn alle zwölf Bilder erfolgreich waren.
Eine Kompilierung gibt es nicht; `npm run build` verpackt nur das Store-ZIP und
liest seine Einträge anschließend zurück.

## Datenschutz

Preload+ liest nur, was zur Steuerung des lokalen Video-Elements nötig ist:
Abspielposition, Pufferbereiche, Video-Sichtbarkeit, Werbe-Marker und – wenn
aktiviert – den Verbindungstyp des Browsers für die Datensparmodus-Prüfung. Die
Einstellungen liegen in `chrome.storage.sync`; die Pause pro Tab im
`chrome.storage.session` und endet mit dem Tab oder der Browser-Sitzung. Es werden
keine Daten an den Autor oder an Dritte gesendet; es gibt keine Analyse, kein
Tracking und keine Werbung.

## Lizenz

Copyright © 2026 Henning Rhoden (Henne).

Dieses Programm ist freie Software: Du kannst es unter den Bedingungen der **GNU
General Public License v3.0** weitergeben und/oder verändern, wie von der Free
Software Foundation veröffentlicht. Es wird OHNE JEDE GEWÄHRLEISTUNG
bereitgestellt. Der vollständige Lizenztext liegt in [LICENSE.md](LICENSE.md).

## Autor

**Henning Rhoden (Henne)** — Autor und Entwickler.

Entwickelt als unabhängiges Ein-Mann-Projekt für Chrome, Brave und Microsoft Edge.
