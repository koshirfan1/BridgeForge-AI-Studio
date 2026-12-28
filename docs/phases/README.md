# BridgeForge: Premiere Pro jaisa editor, phase by phase

Ye plan hai, abhi ye features bane hue nahi hain. Har phase pichle par tika hai, is liye tarteeb se karein.

| Phase | File | Kya milega | Size |
|---|---|---|---|
| 0 | [PHASE-0-foundation.md](PHASE-0-foundation.md) | Stable base, git, tests | Chhota |
| 1 | [PHASE-1-timeline-tools.md](PHASE-1-timeline-tools.md) | Professional editing tools | Bara |
| 2 | [PHASE-2-preview-performance.md](PHASE-2-preview-performance.md) | Real preview, proxies, tez export | Sab se mushkil |
| 3 | [PHASE-3-effects-transitions.md](PHASE-3-effects-transitions.md) | Effects, keyframes, transitions, speed | Bara |
| 4 | [PHASE-4-text-captions.md](PHASE-4-text-captions.md) | Titles aur auto captions | Darmiyana |
| 5 | [PHASE-5-audio.md](PHASE-5-audio.md) | Audio mixer aur cleanup | Darmiyana |
| 6 | [PHASE-6-color.md](PHASE-6-color.md) | Color correction, LUTs, scopes | Darmiyana |
| 7 | [PHASE-7-ai-tools.md](PHASE-7-ai-tools.md) | AI assistant aur MCP | Bara |
| 8 | [PHASE-8-export-delivery.md](PHASE-8-export-delivery.md) | Export queue aur presets | Chhota |

## Har feature ke liye rules
1. Pehle `shared/timeline.js` mein pure function aur us ka test.
2. Phir backend (FFmpeg, argument arrays), phir UI.
3. Source media kabhi modify nahi hoti.
4. Preview aur export ka natija ek jaisa hona chahiye.
5. `npm test` pass ho, app mein haath se check ho, AGENTS.md update ho, tab feature "done".
