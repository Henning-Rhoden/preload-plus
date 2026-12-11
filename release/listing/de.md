# Preload+ – Listing Deutsch

Zum Kopieren in das Dashboard, Sprache „Deutsch“.

## Kurzbeschreibung (max. 132 Zeichen)

```
Baut im Hintergrund einen größeren YouTube-Puffer auf, damit lange Videos auch bei langsamer Verbindung weiterlaufen.
```

## Ausführliche Beschreibung

```
Preload+ verschafft dem YouTube-Player einen größeren Vorsprung.

YouTube puffert normalerweise nur 10–25 Sekunden voraus. Bei einer langsamen oder
instabilen Verbindung reicht das kaum, und das Video bleibt stehen. Preload+
baut eine Reserve von mehreren Minuten auf: Der Player lädt ein Stück weiter
voraus, danach kehrt die Wiedergabe an deine Position zurück.

WAS ES MACHT
• Lädt bei pausiertem Video nach – ohne sichtbaren Sprung
• Kehrt an deine Position zurück, auch wenn der Player selbst einen Seek auslöst
  (Qualitätswechsel, Stream-Neustart)
• „Puffer auffüllen“ pausiert für den Fülllauf (bis zu etwa 60 s), lädt nach und
  spielt automatisch weiter
• Meldet, wie viel hinzugekommen ist, ob das Ziel erreicht wurde, und warnt,
  falls die Wiedergabe pausiert bleibt
• Begrenzt das Ziel auf die Restlaufzeit und meldet am Videoende einen
  vollständigen Puffer
• Weist nach mehreren Sprüngen ohne Zugewinn darauf hin, dass das Pufferlimit
  von Chromium erreicht sein könnte
• Warnt mit einem orangen Toolbar-Punkt, wenn weniger als 15 Sekunden Puffer
  voraus sind oder die Wiedergabe länger als 1,2 Sekunden stockt (nur bei
  aktiver Erweiterung)
• „Diesen Tab pausieren“ stoppt das automatische Vorladen für einen Tab, bis du
  es aufhebst, den Tab schließt oder den Browser neu startest; manuelles Füllen
  bleibt möglich
• Optionales intelligenteres Vorladen, wenn das Video nicht sichtbar ist
• Freeze-Frame und Stummschaltung während des kurzen Sprungs
• Diagnose im Popup: Puffer, Sprungweite, Status, letzter Sprung
• Voreinstellungen (Konservativ / Normal / Aggressiv) plus eigene Werte
• Rücksicht auf Datensparmodus und sehr langsame Verbindungen
• Tastenkürzel Alt+Shift+S (an/aus) und Alt+Shift+F (füllen)
• Oberfläche auf Deutsch und Englisch

WAS ES NICHT MACHT
• Keine Downloads, keine Offline-Kopien
• Kein Adblocker, kein Tracking, keine externen Server
• Überspringt Werbung, Livestreams, Shorts und Videos unter zwei Minuten
• Funktioniert nur auf Desktop-Watch-Seiten (www.youtube.com/watch oder
  youtube.com/watch)

GUT ZU WISSEN
• Mehr Puffer bedeutet mehr Datenverkehr. Der Datensparmodus stoppt das
  automatische Vorladen bei gedrosselten oder sehr langsamen Verbindungen.
• Chromium begrenzt den Medienpuffer auf etwa 150 MB (rund 5 Minuten bei 1080p).
• Vorladen während der Wiedergabe ist optional und standardmäßig aus; es kann
  ein kurzes Standbild zeigen.
• Unabhängiges Projekt, nicht mit YouTube oder Google verbunden.

DATENSCHUTZ
Keine Telemetrie, keine Analyse, keine externen Server. Einstellungen liegen im
Sync-Speicher des Browsers. Kontakt: rhodenhenning@gmail.com
```

## Screenshots (in dieser Reihenfolge hochladen)

| # | Datei | Motiv |
| --- | --- | --- |
| 1 | `graphics/screenshots/de/01-buffer.jpg` | Popup mit Puffer 3:06, Ziel 4:00 |
| 2 | `graphics/screenshots/de/03-pause.jpg` | „Diesen Tab pausieren“ aktiv |
| 3 | `graphics/screenshots/de/04-controls.jpg` | Einstellungsseite |
| 4 | `graphics/screenshots/de/05-video-end.jpg` | Hinweis am Videoende |
| 5 | `graphics/screenshots/de/06-buffer-limit.jpg` | Hinweis zum Pufferlimit |

## „Was ist neu?“ (max. 500 Zeichen)

```
Neu in 1.12.0

• Nach dem Sprung zum Pufferpunkt kehrt die Wiedergabe zuverlässig an deine
  Position zurück – auch wenn der Player währenddessen selbst springt, etwa bei
  einem Qualitätswechsel.
• Am Videoende und nach eigenem Spulen bleibt die volle Sprungweite erhalten;
  die Wiedergabe springt nicht mehr ans Ende.
• Stabilere Warnung bei stockender Wiedergabe, aufgeräumte Einstellungsseite.
```
