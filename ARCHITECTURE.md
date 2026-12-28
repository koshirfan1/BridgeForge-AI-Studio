# Architecture

- Desktop: Electron (`desktop/`). The page has no Node access; it calls a fixed set of IPC actions through `preload.js`.
- UI: plain HTML/JS (`frontend/`), to move to React + TypeScript as panels grow.
- Video pipeline (`video-engine/`): ffprobe metadata, silencedetect, keep ranges, one FFmpeg export. Source files are never changed.
- AI agent flow (`ai-agent/`): request + analysis -> plan -> user approves -> edit stored in the project. Rule-based today.
- MCP integration (planned): expose probe, analyze, plan and export as MCP tools, so Claude drives the same engine with the same approval step.

Electron over Tauri: one JavaScript stack, a bundled Chromium for consistent preview, and no Rust toolchain.
