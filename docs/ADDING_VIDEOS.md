# Adding a video to Agirê TV

A video is one JSON file in `content/tv/<id>.json` plus its media files. `npm run validate:content` checks it.

## Rules
- **Free licence only:** `CC-BY-SA-4.0`, `CC-BY-4.0` or `CC0-1.0`.
- **No embeds.** Link the media files themselves:
  - your own files under `content/tv/media/<id>/` (served at `/content/tv/media/<id>/…`), or
  - `https` files on an allowed host. The Internet Archive (`archive.org` and its servers) is allowed by default. Add PeerTube instances with `NEXT_PUBLIC_MEDIA_HOSTS=peertube.example.org` and use the instance's downloadable MP4/WebM file URL, not the watch page.
- **Formats:** give two sources so every device plays one:
  - video: WebM (VP9) and MP4 (H.264);
  - narration: Ogg (Opus) and M4A (AAC);
  - subtitles: WebVTT (`.vtt`).
- **Downloads of remote files** work only if the host sends CORS headers (the Internet Archive and PeerTube do).

## Narration tracks
- Keep the picture file silent (`"videoHasOwnAudio": false`) and add one entry in `audioTracks` per language (`ku-kurmanji`, `ku-sorani`, `ku-zazaki`, …).
- Mark a track `"status": "recorded"` once a narrator has recorded it. `"placeholder"` tells the child that the recording is still missing.
- Narration files must be as long as the picture.

## Fields
`id`, `level` (1 to 3), `subject`, `title` and `description` (per language code), `poster` (an emoji, shown as woven art), `durationSeconds`, `license`, `source` (`kind`: `self` | `peertube` | `archive`, the original's `pageUrl`, a `credit` line), `contributor`, `createdAt`, `needsReview`, `video`, `videoHasOwnAudio`, `audioTracks`, `subtitles`.

See `content/tv/rengen-kilime.json` for a complete example.
