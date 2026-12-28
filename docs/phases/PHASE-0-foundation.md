# Phase 0: Foundation

**Maqsad:** jo bana hai wo pakka chale, taake aage ka kaam mazboot base par ho.

## 0.1 Test aur bug fix
- `npm test` ke saare tests pass hon.
- Haath se check: import, timeline, split, merge, trim, scene detect, silence removal, export, project save/open.
- Har bug ke liye pehle test, phir fix.

## 0.2 Git
- `git init` aur pehla commit. `node_modules/` aur export hui videos `.gitignore` mein.
- GitHub repo se jorne se pehle dekhein ke wahan pehle se kya hai, taake kuch overwrite na ho.

## 0.3 Error handling
- FFmpeg/ffprobe na milen to startup par saaf message.
- Import mein fail hone wali files ka naam dikhayen (abhi chup chaap skip hoti hain).
- Export ka progress bar (`ffmpeg -progress pipe:1`) aur Cancel button. `run.js` mein `spawn` use karein.

## 0.4 Project safety
- App band karte waqt unsaved changes ka sawal.
- Autosave recovery: `.autosave.bfproj` naya ho to kholne ka option.
- Missing media ko dobara link karne ka button, aur us ke clips project mein mehfooz rahen.

**Done jab:** 30 minute editing mein koi crash ya data loss na ho.
