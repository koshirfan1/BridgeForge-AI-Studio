const fs = require('fs/promises');
const run = require('../utils/run');
const probe = require('../media/probe');
const T = require('../../shared/timeline');

const GRADE = ',eq=contrast=1.08:saturation=1.1,colorbalance=rs=-0.04:bs=0.05:rh=0.05:bh=-0.04,vignette=PI/5';
const STEREO = 'aresample=48000,aformat=channel_layouts=stereo';

// Values come from the project file, so only clamped numbers reach the filter graph.
const num = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
const adjust = fx => {
  const b = num(fx.brightness, -0.3, 0.3, 0), c = num(fx.contrast, 0.5, 1.5, 1), s = num(fx.saturation, 0, 2, 1);
  return b === 0 && c === 1 && s === 1 ? '' : `,eq=brightness=${b}:contrast=${c}:saturation=${s}`;
};
const volume = fx => (num(fx.volume, 0, 2, 1) === 1 ? '' : `,volume=${num(fx.volume, 0, 2, 1)}`);

// Renders V1 (gaps become black) and mixes in the A1/A2 clips.
module.exports = async function exportTimeline(timeline, out, preset, { signal, onProgress } = {}) {
  const on = test => timeline.clips.filter(test).sort((a, b) => a.start - b.start);
  if (on(c => c.track === 'V2').length) throw new Error('V2 overlays cannot be exported yet. Move those clips to V1.');
  const video = on(c => c.track === 'V1');
  if (!video.length) throw new Error('Add a clip to V1 first.');
  const [w, h, crf] = preset === 'youtube' ? [1920, 1080, 18] : [1280, 720, 27];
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
    graph.push(`[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p${adjust(c.fx)}${c.fx.cinematic ? GRADE : ''}[v${j}]`);
    graph.push(info.hasAudio
      ? `[${i}:a]${STEREO},apad,atrim=0:${d}${c.fx.loudness ? ',loudnorm=I=-14:TP=-1.5,aresample=48000' : ''}${volume(c.fx)}[a${j}]`
      : `${silent(d)}[a${j}]`);
    parts.push(`[v${j}][a${j}]`);
    cursor = c.start + d;
  }
  graph.push(`${parts.join('')}concat=n=${parts.length}:v=1:a=1[v][main]`);
  const music = on(c => c.track[0] === 'A').map((c, k) => {
    graph.push(`[${input(c)}:a]${STEREO},adelay=${Math.round(c.start * 1000)}:all=1${volume(c.fx)}[m${k}]`);
    return `[m${k}]`;
  });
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
      '-c:v', 'libx264', '-crf', String(crf), '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', part], { signal, onData });
    await fs.rename(part, out);
  } finally {
    await fs.rm(part, { force: true, recursive: true, maxRetries: 5 }).catch(() => {});
  }
  return out;
};
