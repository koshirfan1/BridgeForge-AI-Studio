# Claude Bridge plugin

Lets Claude edit `.bfproj` files through the bridge's `plugin_call`. Export stays in the app, so you approve the result.

**Done:** create, show, import, add, cut, trim, move, delete, effects, markers.
**Left:** export, captions, audio and colour tools.

## Install (on the PC)

1. In `claude-bridge\agent\.env` add a plugin store outside every project root:
   `PLUGIN_STORE=C:\Users\CHAND COMPUTER\.koshbridge-plugins`
2. In this project: `copy shared\timeline.js bridge-plugin\timeline.cjs`
3. In `claude-bridge\agent`: `node plugins\cli.js install "..\..\BridgeForge-AI-Studio\bridge-plugin"`
4. Restart the agent.

After a change to the plugin or to `shared/timeline.js`, repeat steps 2 to 4.
Close the project in the app before Claude edits it, or saving in the app overwrites the edit.
