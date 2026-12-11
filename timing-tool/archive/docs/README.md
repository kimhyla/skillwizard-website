# Meditation Timing Tool — Complete Record (preserved 2026-12-11)

## What this is
The tool Kim uses to time line drawings over a meditation video. She drags a
drawing from the library onto a track beneath the video's waveform; it becomes
a colour block — position = when the drawing appears over the video, length =
how long it stays. The tool exports a cue list (readable + JSON). At the end of
production, the drawings are BAKED into the final video from the cue list; the
tool itself is an internal production tool, not part of the shipped product.

## Where it lives (live)
- Page: https://skillwizard.vercel.app/timing-tool/
- Source of truth: GitHub repo `kimhyla/skillwizard-website`, folder
  `timing-tool/` (`index.html` + `sample.mp4`), auto-deployed by Vercel.
- Full archive (this package) also under `timing-tool/archive/` in that repo,
  and in the local bundle `timing-tool-complete-2026-12-11.tar.gz`.

## Verified state at preservation (2026-12-11, ~10:00 EST)
- Kim's on-phone verdict: "works perfect" (playback, block dragging in all
  modes, library placement, overlay), after the overlay was enlarged to 150px.
- SHA-256 of the two deployed files (local copies verified byte-identical to
  the files Vercel serves, by direct download and comparison):
  - index.html: 2c93bf23dacffd535bafe026fafbc4ac29333aa11370c433bf2515e7bfe28d8c
  - sample.mp4: 48fd7a07595e5f5fbdc2ed23cd1b574e1b2a22088d701a4475e68481ff4b6ca5
- Drag behaviour verified by scripted drags in headless Chrome
  (tests/drag-test.js, tests/probe-mode.js): left edge moves start only, body
  drag moves the block as a unit, right edge moves end only, library drag
  places a new block.

## The delivery lesson (why it is on Vercel — do not move it back)
Six builds of this tool as hosted "artifact" pages failed on Kim's iPhone with
the same symptoms (delayed start, plays a few seconds, picture/voice stall
while the playhead continued), across completely different code and video
files. A bare page (zero JavaScript, one native video element, verified-clean
file) failed identically through that route, while the same file played
perfectly as a chat attachment and on Vercel. Conclusion, established by
elimination: the artifact hosting route's media delivery stalls iOS playback;
Vercel's CDN serves the file with byte-range support (Range answered 206),
which iOS requires. Production rule (Kim, 2026-12-11): no bespoke delivery
systems anywhere in the build — standard MP4s on commodity hosting/CDN,
native playback; the product is custom, the infrastructure is not.

## How the page works (index.html, one file, no build step)
- Waveform peaks are computed at build time from the narration audio and
  embedded in the page as data (720 buckets). The page NEVER fetches or
  decodes the video file at runtime.
- Playback discipline (hard rules, learned from the failures): exactly one
  play mechanism — the button calls play()/pause() synchronously in the tap
  handler; the button label is driven ONLY by the video element's own
  play/pause/ended events; NO video.load(), NO setInterval/setTimeout
  drivers, NO watchdogs/retries. Clock/playhead/overlay update from
  timeupdate plus one requestAnimationFrame loop that schedules its next
  frame first and isolates each step in try/catch.
- Blocks: Pointer Events with setPointerCapture. Drag body to move, drag
  edges to resize (edge zones = 35% of block width, 12–22px). Snap 0.1s,
  minimum length 1s, default new block 5s. Tap a library drawing to place it
  at the playhead; drag it onto the track to place it at a chosen time.
- KNOWN BUG THAT WAS FIXED — do not reintroduce: the pointerdown handler
  must read the block's getBoundingClientRect() BEFORE selectBlock()
  re-renders (a detached element's rect is all zeros, which made every press
  register as a right-edge grab), and a drag must update the block element's
  style in place, never recreate DOM nodes mid-drag.
- Overlay: the active block's drawing shows in a 150px white box at the
  TOP LEFT of the video. "SAMPLE — PLACEHOLDER" chip at top right.

## The sample video (sample.mp4)
Placeholder belly-breathing meditation, ~60s: a drawn wizard still
(sources/wizard.svg → wizard.png) + synthesized narration
(sources/narration.txt → narration.wav, flite voice "slt").
Encoding (the conservative spec that plays everywhere):
H.264 Main profile, level 4.0, yuv420p, constant 30fps, keyframe every 2s
(-g 60 -keyint_min 60 -sc_threshold 0), AAC-LC 48kHz 64k mono, faststart.
Measured: video stream 59.9667s, audio stream 59.975s (matched within
0.008s), 854×480, 890,201 bytes.

Rebuild command (from sources/):
  ffmpeg -f lavfi -i "flite=textfile=narration.txt:voice=slt" -ar 48000 -ac 1 narration.wav
  ffmpeg -loop 1 -framerate 30 -i wizard.png -i narration.wav -map 0:v -map 1:a \
    -vf scale=854:480 -c:v libx264 -profile:v main -level 4.0 -pix_fmt yuv420p \
    -r 30 -g 60 -keyint_min 60 -sc_threshold 0 -c:a aac -b:a 64k -ar 48000 -ac 1 \
    -t 59.975 -movflags +faststart sample.mp4
Peaks (peaks.json): max-abs per bucket over the WAV, 720 buckets, computed
with Python's wave module; embedded into index.html in place of __PEAKS__.

## Restore / redeploy (nothing to redo)
1. Take index.html and sample.mp4 from this archive (verify against
   MANIFEST.sha256: `sha256sum -c MANIFEST.sha256`).
2. Put them at `timing-tool/` in the `kimhyla/skillwizard-website` repo
   (or any static host). Vercel redeploys automatically on push.
3. Confirm https://skillwizard.vercel.app/timing-tool/ serves them
   (hash the downloaded files and compare with the manifest).

## File inventory (this archive)
- tool/index.html, tool/sample.mp4 — the deployable tool, exactly as live.
- sources/narration.txt, sources/narration.wav, sources/wizard.svg,
  sources/wizard.png, sources/peaks.json — everything the sample and the
  waveform were generated from.
- tests/drag-test.js, tests/probe-mode.js — the scripted-drag verification
  (node + chrome-headless-shell; they load tool/index.html by path — adjust
  the URL constant if the folder moves).
- README.md (this file), MANIFEST.sha256 — checksums for every file above.
