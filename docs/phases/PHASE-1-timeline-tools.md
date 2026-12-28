# Phase 1: Professional timeline tools

**Maqsad:** editing ki raftaar aur control Premiere jaisa. Zyada kaam `shared/timeline.js` aur `frontend/components/` mein.

## 1.1 Tools panel
| Tool | Key | Kaam |
|---|---|---|
| Selection | V | Clip select aur drag |
| Razor | C | Jahan click karein wahan cut |
| Ripple edit | B | Trim karein, aage ke clips khud khisak jayen |
| Rolling edit | N | Do clips ke beech ka cut hilayen, total length wahi |
| Slip | Y | Clip ki jagah wahi, andar ka footage badle |
| Slide | U | Clip hilayen, padosi clips adjust hon |
| Hand / Zoom | H / Z | Timeline ghumana aur zoom |

## 1.2 Trim aur selection
- Clip ke kinare pakar kar drag se trim.
- Snapping (S key; Split ko Ctrl+K par le jayen).
- Multi-select (Shift+click, box select), copy/paste/duplicate (Ctrl+C/V, Alt+drag).
- Ripple delete (Shift+Delete) aur gap delete.

## 1.3 Playback
- J/K/L shuttle, Space play/pause, arrows se ek frame aage peeche.
- In/Out points (I/O), sirf us hisse ko play ya export.
- Timecode `HH:MM:SS:FF`.

## 1.4 Tracks
- Jitne chahein V aur A tracks (abhi 2+2 fixed hain).
- Lock, mute, solo, hide.
- Video aur us ki audio linked clips, zaroorat par unlink.

## 1.5 Nazar
- Clips par thumbnails aur audio waveform (FFmpeg se ek dafa bana kar cache).
- Markers ka naam, rang aur delete.
- Media bins (folders) aur search.

**Data model:** `tracks[]` aur `linkId` add hon, project `version: 3`, purani files khud convert hon.
**Done jab:** ek 5 minute ki video sirf keyboard aur drag se edit ho sake.
