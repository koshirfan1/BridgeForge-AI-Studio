# Changelog

## Unreleased (2026-12-28)

- New: auto captions (faster-whisper, local), editable, follow cuts, burned into the export.

- New: media bins (type a bin name under a file, filter by bin), saved in the project.

- New: thumbnails in the media list and a media search box.

- Fixed: trim, ripple delete and slip keep linked (detached) audio in step; the bridge plugin's cut and delete do too.
- Fixed: network-path media is refused at import with a message, instead of saving a project that cannot be reopened.

- Security: opened project files are checked (numbers, track names, local media paths only).
- Fixed: removing silence now also cuts linked (detached) audio.
- Fixed: "Remove boring parts" finds silence.
- New: Reel 9:16 (1080×1920) export preset, centre crop.

- Any number of video and audio tracks; higher video tracks export as overlays. Images can now be added from the media list. Colour sliders show in the preview. (This supersedes the preview notes below.)

- Per-clip brightness, contrast, saturation (V1) and volume (V1, A1, A2). They show in the export, not yet in the preview.
- Fixed: still images had almost no length; they now last up to 5 s and export. Preview does not show them yet.
- 19 tests pass on this PC; `npm start` launches without console errors. The UI has not been checked by hand.

Not yet run as an app.

- Fixed: export overwrite check on Windows, silence estimate for a trimmed clip, preview across clips with A1/A2 audio.

- Editing: Select and Razor tools, ripple delete, snapping, edge-drag trim, copy/paste/duplicate.
- Playback: Space, J/K/L, frame step, HH:MM:SS:FF timecode.
- Markers: select, name, colour, delete.
- UI: button icons (Lucide) and logo.
- Keys changed: Split is Ctrl+K, Merge is Ctrl+J, S toggles snapping.
- Tests: timeline operations, and an FFmpeg export/analysis test.

## 0.1.0

- Media import, preview, cut timeline, trim, silence removal, colour grade, loudness, scene detection, MP4 export, project save/open.
