# Phase 5: Audio

**Maqsad:** Audio Mixer aur Essential Sound jaisa control.

## 5.1 Clip audio
- Volume (dB), pan, timeline par volume keyframes (rubber band line).
- Fade in/out handles (`afade`).

## 5.2 Mixer
- Har track ka fader, meter, mute/solo, master limiter.

## 5.3 Cleanup aur effects
| Kaam | FFmpeg filter |
|---|---|
| Noise reduction | `afftdn` |
| Rumble hatana | `highpass` |
| EQ | `equalizer` |
| Compressor / gate | `acompressor` / `agate` |
| Loudness -14 LUFS | `loudnorm` (mojood) |

## 5.4 Music
- Auto ducking: awaaz aaye to music dheema (`sidechaincompress`).
- Beat detection se markers.
- Voiceover recording seedha timeline par.

**Done jab:** shor wali recording saaf ho, music khud duck ho aur meters clipping dikhayen.
