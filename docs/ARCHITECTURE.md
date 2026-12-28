# Architecture

- `desktop/`: Electron window and the preload bridge. The page has no Node access.
- `frontend/`: `index.html`, `styles/`, `scripts/` (shared state, project actions), `components/` (media list, timeline, assistant).
- `backend/`: `ipc/` (requests from the UI), `projects/` (save/load), `media/` (metadata), `analysis/` (silence), `editing/` (keep ranges), `export/` (FFmpeg), `ai/` (planner), `utils/`.

Flow: UI -> preload -> `ipc` -> backend module -> FFmpeg. The AI proposes a plan and the user approves it. Source files are never changed.

Planned: an MCP server in `backend/mcp/` so Claude can drive the same modules.
