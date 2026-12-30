# Read this first (main record)

BridgeForge AI Studio: Electron desktop video editor driven by AI edit plans.
Every code folder has a README.md with what is done and what is left.

## Status
- v0.1: 28 tests pass on this PC and the app launches. The UI has NOT been checked by hand.
- No git repo yet.

## Where things are
| Folder | Job |
|---|---|
| desktop/ | window and preload bridge |
| frontend/ | UI |
| backend/ | processing, one subfolder per job |
| docs/ | ARCHITECTURE.md, ROADMAP.md |

## Change log (add a line after every change)
2026-12-28
1. First version: media import, preview, trim, silence removal, colour, loudness, MP4 export, project save/open.
2. Added `.gitignore`.
3. Restructured: `ai-agent/planner.js` -> `backend/ai/`; `video-engine/ffmpeg.js` split into `backend/{utils,media,analysis,editing,export}`; main.js handlers -> `backend/ipc` and `backend/projects`; `renderer.js` split into `frontend/{scripts,components}`; CSS -> `frontend/styles`; architecture and roadmap -> `docs/`.
4. Added this file and folder READMEs. Added planned folders `backend/captions`, `backend/mcp`. Fixed `.gitignore` so it no longer ignores `backend/projects`.
5. Fixed `frontend/styles/app.css`: added the missing timeline styles (lanes, clips, playhead, markers) and media list style. Not yet run.
6. Added merge (button and J key; `merge` in `shared/timeline.js`) with a test. Not yet run.
7. Added scene detection (`backend/analysis/scenes.js`, "Detect scenes" button adds timeline markers) with a test for marker placement. Not yet run.
8. Added Lucide icons to all buttons (`frontend/scripts/icons.js`). Not yet run. Phase 0 still needs: `npm test`, manual check, `git init` and first commit.
9. Phase 1.3 (part): Space play/stop, J/K/L shuttle, arrow keys step one frame, HH:MM:SS:FF timecode with a test. Merge moved from J to Ctrl+J. Not yet run.
10. Phase 1.1 (part): Select (V) and Razor (C) tools, ripple delete (Shift+Delete) with a test. Not yet run.
11. Added logo (`frontend/assets/logo.svg`) to the header; the window icon uses `frontend/assets/logo.png` if present (must be copied by hand). Not yet run.
12. Phase 1.2 (part): drag clip edges to trim, snapping (S) with a magnet button, with a test. Split moved from S to Ctrl+K. Not yet run.
13. Phase 1.2 (part): copy, paste at playhead and duplicate (Ctrl+C/V/D) with a test. Not yet run.
14. Phase 1.5 (part): markers can be selected, named, coloured and deleted, with a test. Not yet run.
15. Added `tests/export.test.js` (real FFmpeg), `CHANGELOG.md`, new `docs/ROADMAP.md` for the 10-phase plan, updated README and architecture. Backend tests passed on a copy outside this PC; not yet run here.
16. Added `bridge-plugin/` (plugin for the existing Claude Bridge, so no `backend/mcp` server is needed) with `tests/plugin.test.js`. Tested outside this PC; not yet installed.

17. Fixed: export can no longer overwrite a source or imported file by a case-only name difference; the silence estimate counts only the selected clip; preview now moves to the next clip, skips gaps and plays A1/A2 audio. Added `tests/safety.test.js`. Not yet run.

18. Added per-clip colour sliders and volume, and fixed still-image duration (`tests/adjust.test.js`). 19 tests pass on this PC; app launches; UI not checked by hand. Image preview still missing.

19. Any number of video and audio tracks (buttons), overlays on V2+ export over V1, images can be added from the media list, colour sliders show in the preview. 21 tests pass; UI not checked by hand. Phase 1 still needs: linked audio, multi-select, ripple/roll/slip/slide, keyframes.

20. Fixed a syntax error in `inspector.js` (introduced with change 18) that broke the UI. Added volume keyframes and a UI syntax test. 23 tests pass; UI not checked by hand.

21. Added slip (`,` `.`) and roll (`[` `]`), and `tests/ui.test.js`, which runs the UI scripts against a fake page. 24 tests pass; not checked by hand. Phase 1 still needs: linked audio, multi-select, ripple/slide trim, zoom/position keyframes.

22. Project files are validated before use; silence removal also cuts linked (detached) audio; "boring" requests find silence; added a Reel 9:16 export preset (`tests/hardening.test.js`). 28 tests pass; UI not checked by hand.

23. Phase 0 (recorded late): FFmpeg startup check, failed imports listed, export progress and cancel (temp file), unsaved-changes prompt, autosave recovery, missing-media relink. UI not checked by hand.

24. Linked clips trim, ripple delete and slip together (roll does not yet); plugin cut/delete follow links; network-path media refused at import (`tests/linked.test.js`). 30 tests pass; app starts. Open question for the user: export currently cuts audio that runs past the last video clip.

25. Media thumbnails (cached in the app's userData) and search (`backend/media/thumbnail.js`). 31 tests pass; not checked by hand. Bins are still missing.

26. Media bins with a filter, saved as `bins` in the project (media path -> name). 31 tests pass; not checked by hand. Still missing in media management: tags, collections.

27. Auto captions (`backend/captions`, `transcripts` in the timeline). faster-whisper 1.2.1 is installed on this PC. 33 tests pass; transcription from the app and the UI are not yet checked by hand.

28. UI redesign (icon toolbar, dark theme, media cards). Picture on video clips and waveform on audio clips. Export uses Intel Quick Sync (`h264_qsv`) when a test encode works, else libx264 (speed not measured yet). 35 tests pass; look not checked by hand.

Phase 1 wrap-up: added ripple trim, slide, and zoom/position keyframes (V1 only); roll and slide now refuse linked clips. 30 tests pass; UI not checked by hand.

Decision: the owner will not use the app by hand; Claude drives it through the Claude Bridge plugin (`bridge-plugin/`), so new work goes to plugin tools first. Plugin now has export and the Phase 1 edits; `bridge-plugin/app/` is a copy of `backend/` and `shared/` (copy again after changing them). Not yet installed.

Plugin 1.1.0: `set_captions`, and video or audio files can go on audio tracks. Plugin tests pass. Needs reinstalling. Background blur is not in the plugin yet.

Added `set_fade` (V1 fade in/out) to the plugin; the listed plugin, export, caption, timeline and UI tests pass.

## Next, in order
- 1.7.0: `change_speed` (new file) and `multicam`, logic in `bridge-plugin/extras.mjs`. That logic passed a sandbox test; the plugin wiring is NOT run. No agent restart is needed after install (registry is read per call); install leaves the plugin disabled, so enable it. Left: app preview proxies, masks.
- 1.6.0: background export (`export_video` with `background: true`, `export_status`, `export-worker.mjs`, 2 h cap; the worker is a detached process that outlives the plugin call) and title styles pop, slide, banner. NOT run; needs install. Batch 3 left: preview proxies, multicam. AI Director needs no code yet: Claude plans with these tools.
- 1.5.0 verified on the PC (`exports/test15.mp4`: remove_parts, bw, LUT, PiP, chroma key on frames; duration 6 s). EQ, ducking and stabilize ran without error but their effect is unchecked.
- Plugin 1.5.0 (Batch 2): `set_fx` (preset, LUT, stabilize, green screen, EQ, ducking). Filters checked on Linux only; not run on the PC, needs install. Reframe and beat cuts: use Bridge `reframe` and `audio_beats` with `cut_clip`. Masks not built.
- 1.3.0 export verified on the PC (`exports/test13.mp4`: transition, title, crop, rotate). Plugin 1.4.0 adds `remove_parts` for text-based editing; not run, needs reinstall. Idea: lower-third title is small for reels.
- Plugin 1.3.0 (Batch 1, part): `set_transition`, `set_transform`, `add_title`; export passes the filter graph as a file. Filter syntax checked on Linux only; export itself NOT run. Left: speed, text-based editing, background export, app UI and preview for these.
0. Plugin 1.2.0: `blur_background` added to the manifest and now renders through a temp file. Not run. Needs reinstalling. Open: the 55 s limit is probably too short for Mask R-CNN on CPU, and `bg_blur.py` is tuned to one video (large people only).
1. `npm start`, try the UI by hand, fix what breaks. `git init` and first commit.
2. Media: thumbnails, bins, search (prompt phase 2).
3. Captions: reuse Claude Bridge `transcribe`.
4. Claude connection: install `bridge-plugin/` (needs PLUGIN_STORE outside the Desktop root), then show Claude's plan in the app for approval.
5. Proxies and hardware encoding (h264_qsv), then colour and audio controls.

## Rules
One command runs everything: `npm start` from the project root (frontend and backend together).
Only one `package.json` and one `node_modules`, both at the project root. Never add them inside subfolders, including `backend/mcp`.
Never modify source media. The user approves a plan before it is applied. FFmpeg is called with argument arrays, never a shell string.
Leftover `ai-agent/` and `video-engine/` folders are unused (delete permission is off).
