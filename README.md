# BridgeForge AI Studio

Vision: import a video, say what you want, review the AI's plan, apply, export.

## Install
Needs Node.js, plus FFmpeg and ffprobe on PATH. Create `package.json` here:

    {"name":"bridgeforge-ai-studio","version":"0.1.0","private":true,"main":"desktop/main.js","scripts":{"start":"electron ."},"devDependencies":{"electron":"45.7.0"}}

Then run `npm install` and `npm start`.

## Features (v0.1, untested)
Projects, media import with metadata, preview, cut timeline, trim, silence removal, colour grade, loudness, MP4 export presets.

See AGENTS.md (start here), docs/ARCHITECTURE.md and docs/ROADMAP.md.
