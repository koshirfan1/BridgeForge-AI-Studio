# Phase 2: Real preview aur performance

**Maqsad:** sab se bari kami door karna. Abhi preview ek waqt mein sirf ek clip chalata hai; V2, effects aur audio mix nazar nahi aate. Premiere jaisa banane ke liye ye zaroori hai.

## 2.1 Compositing preview
- Program monitor `<canvas>` (WebGL) par: saare video tracks ki layers ek saath.
- Audio Web Audio API se mix, playback ki ghari isi par chale.
- Pehla qadam: hidden `<video>` elements se frames. Baad mein zaroorat par WebCodecs.

## 2.2 Source monitor
- Media file alag dekhein, In/Out lagayen, phir insert (`,`) ya overwrite (`.`).

## 2.3 Proxies
- Import par background mein 540p proxy (`ffmpeg -vf scale=-2:540`).
- Editing proxy se, export hamesha original se. Proxy on/off button.

## 2.4 Hardware encoding
- Startup par check karein kaun sa encoder waqai chalta hai: `h264_nvenc` (NVIDIA) ya `h264_qsv` (Intel).
- Na chale to `libx264`.

## 2.5 Render cache aur job queue
- Bhaari hisson ka preview pehle se render (timeline par hara/laal bar).
- Proxy, waveform aur render jobs background queue mein, progress aur cancel ke sath.
- V2 overlays aur images ko export mein support (`overlay` filter; abhi V2 export error deta hai).

**Done jab:** 3 layers wala 1080p timeline bina atke chale aur preview export se milta ho.
