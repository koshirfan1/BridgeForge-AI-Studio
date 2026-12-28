# Roadmap

Master plan (10 phases) measured against the code as of 2026-12-28. The app itself has not been run yet.
`docs/phases/` holds the older, more detailed notes; its numbering differs from this table.

| Phase | Done (in code) | Missing |
|---|---|---|
| 1 Editing foundation | 2+2 fixed tracks, drag, split, merge, trim (also by edge drag), delete, ripple delete, snap, zoom, markers, copy/paste, undo/redo | Any number of tracks, linked audio, multi-select, ripple/roll/slip/slide, keyframes |
| 2 Media management | Import, metadata, preview, relink | Thumbnails, bins, search, tags, collections |
| 3 Video engine | FFmpeg export, 2 presets, progress, cancel | Hardware encoding, proxies, V2 overlays, codecs, 4K presets |
| 4 Audio | Loudness levelling, silence removal, A tracks mixed | Volume, fades, EQ, noise reduction, ducking, beat sync |
| 5 Colour | One cinematic grade | Sliders, LUTs, presets |
| 6 Effects and motion | - | Effect list per clip, transitions, speed |
| 7 Motion graphics | - | Titles, lower thirds, templates |
| 8 AI assistant | Offline keyword planner with approve step | Claude planner, chat panel |
| 9 Analysis | Silence, scene changes | Speech to text, faces, objects, quality |
| 10 Claude bridge | Plugin for the existing Claude Bridge (`bridge-plugin/`), not yet installed | Export, captions, audio and colour tools |

## Next, in order

1. **Run it.** `npm test`, `npm start`, make the first git commit. Fix what breaks.
2. **Real timeline data model** (project version 3): a `tracks[]` list, linked video/audio, and an ordered `effects[]` per clip with keyframes. Phases 4 to 6 all depend on this.
3. **One command layer.** The UI, the AI planner and the MCP server call the same named operations (`cut_clip`, `trim_clip`, `add_effect`...), so there is one behaviour and one set of tests.
4. **Bridge plugin** moves onto that layer. No separate MCP server: the existing Claude Bridge is the connection.
5. **Preview that matches export**: canvas compositor, then proxies, then `h264_qsv`/`h264_nvenc` with a `libx264` fallback.
6. **Media library** (thumbnails, waveform, bins), then captions (faster-whisper), audio, colour, titles.

## Rules

- Source media is never changed. AI edits are a plan the user approves, and one undo step.
- A feature is done when `npm test` passes and it has been checked in the running app.
