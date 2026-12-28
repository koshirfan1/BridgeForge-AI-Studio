# Phase 3: Effects, keyframes, transitions

**Maqsad:** Effect Controls panel jaisa system. Phase 2 ke baad.

## 3.1 Effects engine
- `fx: {}` ki jagah effects ki list: `{type, params, enabled, keyframes}`.
- Har effect ek alag file: params, preview shader, FFmpeg filter.
- Drag karke lagana, order badalna, copy/paste, presets save.

## 3.2 Motion
- Position, scale, rotation, anchor, opacity, crop.
- Monitor par hi drag karke adjust.

## 3.3 Keyframes
- Har param par stopwatch button, linear aur ease in/out.
- Timeline ke neeche keyframe editor.

## 3.4 Transitions
| Transition | FFmpeg |
|---|---|
| Cross dissolve, dip to black/white | `xfade` (fade, fadeblack, fadewhite) |
| Wipe, slide, push | `xfade` (wipeleft, slideleft ...) |
| Audio crossfade | `acrossfade` |

## 3.5 Speed aur time
- Speed %, reverse, freeze frame (`setpts`, `atempo`, `reverse`, `tpad`).
- Speed ramping (time remapping) keyframes se.

## 3.6 Compositing
- Green screen (`chromakey`), blend modes (`blend`), shape masks, adjustment layer.
- Blur, sharpen, denoise (`gblur`, `unsharp`, `hqdn3d`), stabilization (`vidstab`, agar FFmpeg build mein ho).

**Done jab:** picture-in-picture, green screen aur keyframed zoom preview aur export dono mein same hon.
