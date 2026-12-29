const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const run = require('../utils/run');
const probe = require('../media/probe');
const T = require('../../shared/timeline');

const GRADE = ',eq=contrast=1.08:saturation=1.1,colorbalance=rs=-0.04:bs=0.05:rh=0.05:bh=-0.04,vignette=PI/5';
const STEREO = 'aresample=48000,aformat=channel_layouts=stereo';
const stamp = s => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace('.', ',');
const srt = lines => lines.map(([a, b, text], i) => `${i + 1}\n${stamp(a)} --> ${stamp(b)}\n${text.replace(/\s+/g, ' ')}\n`).join('\n');

// Values come from the project file, so only clamped numbers reach the filter graph.
const num = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
const adjust = fx => {
  const b = num(fx.brightness, -0.3, 0.3, 0), c = num(fx.contrast, 0.5, 1.5, 1), s = num(fx.saturation, 0, 2, 1);
  return b === 0 && c === 1 && s === 1 ? '' : `,eq=brightness=${b}:contrast=${c}:saturation=${s}`;
};
// Noise and voice cleanup, used for every track that has sound.
const clean = fx => (fx.denoise ? ',highpass=f=80,afftdn=nr=20:nf=-30:tn=1' : '')
  + (fx.voice ? ',equalizer=f=3000:t=q:w=1:g=3,acompressor=threshold=-18dB:ratio=3' : '');
// Zoom and pan over time. Frames are doubled first so slow moves do not jitter.
const motion = (c, w, h) => {
  const keys = (Array.isArray(c.fx.motion) ? c.fx.motion : []).slice(0, 20).filter(k => Number.isFinite(k?.[0]));
  if (!keys.length) return '';
  const line = (n, min, max, fallback) => {
    const p = keys.map(k => [+(k[0] - c.in).toFixed(3), num(k[n], min, max, fallback)]).sort((a, b) => a[0] - b[0]);
    const t = '(on/30)';
    let expr = String(p.at(-1)[1]);
    for (let i = p.length - 1; i > 0; i--) {
      const [a, va] = p[i - 1], [b, vb] = p[i];
      expr = `if(lt(${t},${b}),${va}+(${vb - va})*(${t}-(${a}))/${Math.max(0.001, b - a)},${expr})`;
    }
    return `if(lt(${t},${p[0][0]}),${p[0][1]},${expr})`;
  };
  return `,scale=${w * 2}:${h * 2},zoompan=z='${line(1, 1, 4, 1)}':x='(iw-iw/zoom)*(${line(2, 0, 1, 0.5)})':y='(ih-ih/zoom)*(${line(3, 0, 1, 0.5)})':d=1:s=${w}x${h}:fps=30,setsar=1`;
};

// Fade from and to black (or silence), in seconds, limited to half the clip.
const fade = (c, a) => {
  const len = c.out - c.in, d = v => num(v, 0, len / 2, 0);
  const i = d(c.fx.fadeIn), o = d(c.fx.fadeOut);
  return (i ? `,${a}fade=t=in:st=0:d=${i}` : '') + (o ? `,${a}fade=t=out:st=${+(len - o).toFixed(3)}:d=${o}` : '');
};

const volume = c => {
  const level = v => num(v, 0, 2, 1);
  // Key times are relative to the start of the trimmed input.
  const keys = (Array.isArray(c.fx.volumeKeys) ? c.fx.volumeKeys : []).slice(0, 20)
    .filter(k => Number.isFinite(k?.[0])).map(([s, v]) => [+(s - c.in).toFixed(3), level(v)]).sort((a, b) => a[0] - b[0]);
  if (!keys.length) return level(c.fx.volume) === 1 ? '' : `,volume=${level(c.fx.volume)}`;
  let expr = String(keys.at(-1)[1]);
  for (let i = keys.length - 1; i > 0; i--) {
    const [a, va] = keys[i - 1], [b, vb] = keys[i];
    expr = `if(lt(t,${b}),${va}+(${vb - va})*(t-(${a}))/${Math.max(0.001, b - a)},${expr})`;
  }
  return `,volume='if(lt(t,${keys[0][0]}),${keys[0][1]},${expr})':eval=frame`;
};

// Renders V1 (gaps become black) and mixes in the A1/A2 clips.
module.exports = async function exportTimeline(timeline, out, preset, { signal, onProgress } = {}) {
  T.check(timeline);
  const on = test => timeline.clips.filter(test).sort((a, b) => a.start - b.start);
  const video = on(c => c.track === 'V1');
  // Higher video tracks are drawn over V1, lowest first.
  const upper = on(c => c.track[0] === 'V' && c.track !== 'V1').sort((a, b) => a.track.slice(1) - b.track.slice(1) || a.start - b.start);
  if (!video.length && !upper.length) throw new Error('Add a clip to a video track first.');
  const total = Math.max(0, ...[...video, ...upper].map(c => c.start + T.len(c)));
  const [w, h, crf] = preset === 'youtube' ? [1920, 1080, 18] : preset === 'reel' ? [1080, 1920, 18] : [1280, 720, 27];
  // A reel fills the tall frame and crops the sides; landscape presets keep the whole picture.
  const fit = preset === 'reel' ? `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}` : `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`;
  const inputs = [], graph = [], parts = [];
  let n = 0, cursor = 0;
  const input = (c, image) => { inputs.push(...(image ? ['-loop', '1'] : []), '-ss', String(c.in), '-t', String(T.len(c)), '-i', c.path); return n++; };
  const silent = d => `anullsrc=r=48000:cl=stereo,atrim=0:${d}`;
  for (const c of video) {
    const gap = c.start - cursor, d = T.len(c), k = parts.length;
    if (gap > 0.05) {
      graph.push(`color=c=black:s=${w}x${h}:r=30:d=${gap},format=yuv420p,setsar=1[gv${k}]`, `${silent(gap)}[ga${k}]`);
      parts.push(`[gv${k}][ga${k}]`);
    }
    const info = await probe(c.path);
    const i = input(c, info.image), j = parts.length;
    graph.push(`[${i}:v]${fit},setsar=1,fps=30,format=yuv420p${adjust(c.fx)}${c.fx.cinematic ? GRADE : ''}${motion(c, w, h)}${fade(c, '')}[v${j}]`);
    graph.push(info.hasAudio && !c.fx.muted
      ? `[${i}:a]${STEREO},apad,atrim=0:${d}${clean(c.fx)}${c.fx.loudness ? ',loudnorm=I=-14:TP=-1.5,aresample=48000' : ''}${volume(c)}${fade(c, 'a')}[a${j}]`
      : `${silent(d)}[a${j}]`);
    parts.push(`[v${j}][a${j}]`);
    cursor = c.start + d;
  }
  if (total - cursor > 0.05) {
    const d = total - cursor, k = parts.length;
    graph.push(`color=c=black:s=${w}x${h}:r=30:d=${d},format=yuv420p,setsar=1[gv${k}]`, `${silent(d)}[ga${k}]`);
    parts.push(`[gv${k}][ga${k}]`);
    cursor = total;
  }
  graph.push(`${parts.join('')}concat=n=${parts.length}:v=1:a=1[base][main]`);
  let top = '[base]';
  const overlaySound = [];
  for (const [k, c] of upper.entries()) {
    const info = await probe(c.path), i = input(c, info.image), stop = c.start + T.len(c);
    graph.push(`[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=decrease,fps=30${adjust(c.fx)}${c.fx.cinematic ? GRADE : ''},setpts=PTS-STARTPTS+${c.start}/TB[o${k}]`,
      `${top}[o${k}]overlay=(W-w)/2:(H-h)/2:eof_action=pass:enable='between(t,${c.start},${stop})'[t${k}]`);
    top = `[t${k}]`;
    if (info.hasAudio && !c.fx.muted) {
      graph.push(`[${i}:a]${STEREO}${clean(c.fx)}${c.fx.loudness ? ',loudnorm=I=-14:TP=-1.5,aresample=48000' : ''}${volume(c)},adelay=${Math.round(c.start * 1000)}:all=1[s${k}]`);
      overlaySound.push(`[s${k}]`);
    }
  }
  // FFmpeg runs inside a temp folder, so the subtitle filter needs no path escaping.
  const lines = T.captions(timeline);
  const cwd = lines.length ? await fs.mkdtemp(path.join(os.tmpdir(), 'bf-cap-')) : undefined;
  if (cwd) await fs.writeFile(path.join(cwd, 'captions.srt'), srt(lines));
  graph.push(`${top}${cwd ? 'subtitles=captions.srt,' : ''}format=yuv420p[v]`);
  const music = on(c => c.track[0] === 'A').map((c, k) => {
    graph.push(`[${input(c)}:a]${STEREO}${clean(c.fx)}${volume(c)},adelay=${Math.round(c.start * 1000)}:all=1[m${k}]`);
    return `[m${k}]`;
  });
  music.push(...overlaySound);
  graph.push(music.length
    ? `[main]${music.join('')}amix=inputs=${music.length + 1}:duration=first:normalize=0,alimiter[a]`
    : '[main]anull[a]');
  // Render to a temp file so a failed or cancelled export never damages an existing video.
  const part = `${out}.${Date.now()}.part.mp4`;
  const onData = text => {
    const us = Number([...text.matchAll(/out_time_us=(\d+)/g)].at(-1)?.[1]);
    if (us && onProgress) onProgress(Math.min(99, Math.round(us / 1e4 / cursor)));
  };
  try {
    await run('ffmpeg', ['-y', '-nostats', '-progress', 'pipe:1', ...inputs, '-filter_complex', graph.join(';'), '-map', '[v]', '-map', '[a]',
      ...await require('./encoder')(crf), '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', part], { signal, onData, cwd });
    await fs.rename(part, out);
  } finally {
    await fs.rm(part, { force: true, recursive: true, maxRetries: 5 }).catch(() => {});
    if (cwd) await fs.rm(cwd, { force: true, recursive: true, maxRetries: 5 }).catch(() => {});
  }
  return out;
};
