# Preload+ – Chrome Web Store listing

Copy the blocks below into the Developer Dashboard.

> **Note:** There is currently no public repository. Use the contact email for
> support. Host the privacy policy (PRIVACY.md) yourself (e.g. GitHub Gist or
> personal page) and put the reachable URL into the Privacy policy field.

## Common fields

- **Name:** Preload+
- **Category:** Tools
- **Language:** German (add English as a second listing language)
- **Website / support URL:** (optional – leave empty or add later)
- **Contact:** rhodenhenning@gmail.com
- **Privacy policy URL:** (host PRIVACY.md and paste the public URL here)

### Single purpose (required)

> Preload video data on YouTube watch pages so playback survives slow or unstable
> connections.

### Permission justification

- `storage`: "Stores the extension's settings (buffer target, hop size, switches,
  language, preset) via chrome.storage, so they persist and can sync with the browser."
- Host permissions `*://www.youtube.com/*` and `*://youtube.com/*`: "The
  extension only works on YouTube watch pages. The content script has to run
  there to observe the video buffer and trigger the short preload seeks."

### Remote code

> No. All code is packaged with the extension; nothing is loaded remotely.

### Data usage

> The extension does not collect, transmit or sell any user data. Settings stay in
> the browser's sync storage.

---

## English

**Short description (132 characters max):**

> Builds a larger YouTube buffer in the background so long videos keep playing on slow connections.

**Detailed description:**

```
Preload+ gives the YouTube player a larger head start.

YouTube normally buffers only 10–25 seconds ahead. On a slow or unstable
connection that is barely enough, and the video stalls. Preload+ builds a reserve
of several minutes by letting the player fetch data a little further ahead, then
returning to your position.

WHAT IT DOES
• Preloads while the video is paused, so you never see a jump
• Returns to your position even if the player seeks internally (quality switch, stream restart)
• “Fill buffer” pauses for the fill (up to about 60 s), preloads and resumes automatically
• Reports how much was added, whether the target was reached, and warns if
  playback did not resume
• Caps the target at the remaining runtime and reports a complete buffer at the
  end of a video
• After several hops without a gain, points out that Chromium's buffer limit
  may have been reached
• Warns with an orange toolbar dot when the buffer drops below 15 seconds or
  playback stalls for more than 1.2 seconds (only while the extension is enabled)
• “Pause this tab” stops automatic preloading for one tab until you resume it,
  close it or restart the browser; manual filling keeps working
• Optional smarter preloading while the video is not visible (background tab)
• Freeze frame and mute during the short hop
• Diagnostics in the popup: buffer, hop size, status, last hop
• Presets (Conservative / Normal / Aggressive) plus custom settings
• Respects data saver and very slow connections
• Keyboard shortcuts Alt+Shift+S (toggle) and Alt+Shift+F (fill)
• German and English interface

WHAT IT DOES NOT DO
• No downloads and no offline copies
• No ad blocking, no tracking, no external servers
• Skips ads, live streams, Shorts and videos under two minutes
• Only works on desktop watch pages (www.youtube.com/watch or youtube.com/watch)

GOOD TO KNOW
• More buffer means more data traffic. The data saver option stops automatic
  preloading on metered or very slow connections.
• Chromium caps the media buffer at roughly 150 MB (about 5 minutes at 1080p).
• Preloading during playback is optional and off by default; it can show a short
  still frame.
• Independent project, not affiliated with YouTube or Google.

PRIVACY
No telemetry, no analytics, no external servers. Settings are stored in the
browser’s sync storage. Contact: rhodenhenning@gmail.com
```

**Screenshot captions:**

1. "More buffer for long videos"
2. "Fill the buffer with one click"
3. "Preloading without a visible jump"
4. "Control over buffer and data"
5. "Buffered to the end of the video"
6. "More buffer is not always possible"

---

## Deutsch

**Kurzbeschreibung (max. 132 Zeichen):**

> Baut im Hintergrund einen größeren YouTube-Puffer auf, damit lange Videos auch bei langsamer Verbindung weiterlaufen.

**Ausführliche Beschreibung:**

```
Preload+ verschafft dem YouTube-Player einen größeren Vorsprung.

YouTube puffert normalerweise nur 10–25 Sekunden voraus. Bei einer langsamen oder
instabilen Verbindung reicht das kaum, und das Video bleibt stehen. Preload+
baut eine Reserve von mehreren Minuten auf: Der Player lädt ein Stück weiter
voraus, danach kehrt die Wiedergabe an deine Position zurück.

WAS ES MACHT
• Lädt bei pausiertem Video nach – ohne sichtbaren Sprung
• Kehrt an deine Position zurück, auch wenn der Player selbst einen Seek auslöst (Qualitätswechsel, Stream-Neustart)
• „Puffer auffüllen“ pausiert für den Fülllauf (bis zu etwa 60 s), lädt nach und spielt automatisch weiter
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
• Funktioniert nur auf Desktop-Watch-Seiten (www.youtube.com/watch oder youtube.com/watch)

GUT ZU WISSEN
• Mehr Puffer bedeutet mehr Datenverkehr. Der Datensparmodus stoppt das
  automatische Vorladen bei gedrosselten oder sehr langsamen Verbindungen.
• Chromium begrenzt den Medienpuffer auf etwa 150 MB (rund 5 Minuten bei 1080p).
• Vorladen während der Wiedergabe ist optional und standardmäßig aus; es kann ein
  kurzes Standbild zeigen.
• Unabhängiges Projekt, nicht mit YouTube oder Google verbunden.

DATENSCHUTZ
Keine Telemetrie, keine Analyse, keine externen Server. Einstellungen liegen im
Sync-Speicher des Browsers. Kontakt: rhodenhenning@gmail.com
```

**Screenshot-Untertitel:**

1. „Mehr Puffer für lange Videos“
2. „Puffer füllen mit einem Klick“
3. „Vorladen ohne sichtbaren Sprung“
4. „Kontrolle über Puffer und Daten“
5. „Bis zum Videoende durchgepuffert“
6. „Mehr Puffer geht nicht immer“
