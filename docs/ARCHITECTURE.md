# Architecture

## Now

- `desktop/`: Electron window and the preload bridge. The page has no Node access.
- `frontend/`: `index.html`, `styles/`, `scripts/` (shared state, project actions, icons), `components/` (media list, timeline, inspector, assistant).
- `shared/timeline.js`: pure edit operations. Each returns a new timeline, which is what makes undo and testing simple.
- `backend/`: `ipc/` (requests from the UI), `projects/` (save/load), `media/` (metadata), `analysis/` (silence, scenes), `editing/` (keep ranges), `export/` (FFmpeg), `ai/` (planner), `utils/`.

Flow: UI -> preload -> `ipc` -> backend module -> FFmpeg. The AI proposes a plan and the user approves it. Source files are never changed.

## Target

    UI ------------\
    AI planner -----> command layer -> shared/timeline.js -> project file
    MCP server ----/                                             |
                             preview compositor, exporter <------+

- Command layer: named operations with checked arguments. The only way to change a project.
- Timeline model v3: `tracks[]`, `linkId`, `effects[]` with keyframes. Old project files are converted on open.
- Long jobs (proxies, thumbnails, transcription, export) go through one queue with progress and cancel.
- Preview and export read the same effect definitions, so they cannot drift apart.

Worth considering for exchange with other editors: [OpenTimelineIO](https://github.com/AcademySoftwareFoundation/OpenTimelineIO) import/export.
