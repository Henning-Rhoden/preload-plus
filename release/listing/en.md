# Preload+ – Listing English

Copy into the Developer Dashboard, language “English”.

## Short description (132 characters max)

```
Builds a larger YouTube buffer in the background so long videos keep playing on slow connections.
```

## Detailed description

```
Preload+ gives the YouTube player a larger head start.

YouTube normally buffers only 10–25 seconds ahead. On a slow or unstable
connection that is barely enough, and the video stalls. Preload+ builds a reserve
of several minutes by letting the player fetch data a little further ahead, then
returning to your position.

WHAT IT DOES
• Preloads while the video is paused, so you never see a jump
• Returns to your position even if the player seeks internally (quality switch,
  stream restart)
• “Fill buffer” pauses for the fill (up to about 60 s), preloads and resumes
  automatically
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
browser's sync storage. Contact: rhodenhenning@gmail.com
```

## Screenshots (upload in this order)

| # | File | Content |
| --- | --- | --- |
| 1 | `graphics/screenshots/en/01-buffer.jpg` | Popup with 3:06 buffered, target 4:00 |
| 2 | `graphics/screenshots/en/03-pause.jpg` | “Pause this tab” active |
| 3 | `graphics/screenshots/en/04-controls.jpg` | Options page |
| 4 | `graphics/screenshots/en/05-video-end.jpg` | End-of-video notice |
| 5 | `graphics/screenshots/en/06-buffer-limit.jpg` | Buffer-limit notice |

## “What's new” (500 characters max)

```
What's new in 1.12.0

• After the hop to the buffer point, playback reliably returns to your position
  – even if the player seeks on its own meanwhile, e.g. on a quality switch.
• At the end of a video and after your own seek, the full hop size is kept;
  playback no longer jumps to the end.
• More reliable stall warning and a cleaner options page.
```
