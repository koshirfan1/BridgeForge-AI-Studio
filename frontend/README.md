# frontend
Plain HTML and JS. `index.html` loads scripts in order; they share globals.
- `scripts/state.js`: shared variables and `job()`. `scripts/project.js`: import, open, save, export.
- `components/`: `media-list.js`, `timeline.js`, `assistant.js`.
- `styles/app.css`: all styling.

Todo: split/merge controls, captions panel, unsaved-changes warning.
