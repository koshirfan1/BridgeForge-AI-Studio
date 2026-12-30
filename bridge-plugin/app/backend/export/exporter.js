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

const TRANSITIONS = ['fade', 'dissolve', 'wipeleft', 'wiperight', 'slideleft', 'slideright', 'fadeblack', 'fadewhite'];
const LOOKS = { warm: 'colorbalance=rs=0.08:rm=0.05:bs=-0.08', cool: 'colorbalance=rs=-0.06:bs=0.08', bw: 'hue=s=0', vintage: 'curves=preset=vintage' };
const EQ = { voice: 'highpass=f=80,equalizer=f=3000:t=q:w=1:g=3', bass: 'bass=g=5', bright: 'treble=g=4' };
const tone = fx => (Object.hasOwn(EQ, fx.eq) ? `,${EQ[fx.eq]}` : '');
const steady = fx => (fx.stabilize ? 'deshake,' : '');
const chroma = fx => (/^#[0-9a-f]{6}$/i.test(fx.key) ? `,format=yuva420p,chromakey=0x${fx.key.slice(1)}:0.15:0.05` : '');
// Cuts a fraction off each side: [left, top, right, bottom].
const crop = fx => {
  const [l, t, r, b] = [0, 1, 2, 3].map(i => num(fx.transform?.crop?.[i], 0, 0.45, 0));
  return l || t || r || b ? `crop=iw*${1 - l - r}:ih*${1 - t - b}:iw*${l}:ih*${t},` : '';
};
const angle = fx => num(fx.transform?.rotate, -360, 360, 0) * Math.PI / 180;
const clock = s => new Date(Math.round(s * 1000)).toISOString().slice(12, 22);
const ass = (titles, w, h) => {
  const unit = Math.min(w, h), x = Math.round(w / 16), y = h - Math.round(h / 6);
  // Title templates: style name and the animation tags put before the text.
  const templates = {
    center: ['center', ''], lower: ['lower', ''],
    pop: ['center', '{\\fad(150,150)\\fscx50\\fscy50\\t(0,250,\\fscx100\\fscy100)}'],
    slide: ['lower', `{\\fad(0,150)\\move(${-w / 2},${y},${x},${y},0,400)}`],
    banner: ['banner', '{\\fad(200,200)}']
  };
  const line = t => {
    const [style, tags] = Object.hasOwn(templates, t.style) ? templates[t.style] : templates.center;
    return `Dialogue: 0,${clock(t.at)},${clock(t.at + t.duration)},${style},${tags}${t.text.replace(/[{}\\]/g, '').replace(/\s+/g, ' ').slice(0, 200)}`;
  };
  return `[Script Info]\nPlayResX: ${w}\nPlayResY: ${h}\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,BorderStyle,Outline,Alignment,MarginL,MarginR,MarginV\nStyle: center,Arial,${Math.round(unit / 12)},&H00FFFFFF,&H00000000,1,3,5,40,40,40\nStyle: lower,Arial,${Math.round(unit / 18)},&H00FFFFFF,&H00000000,1,3,1,${x},40,${Math.round(h / 6)}\nStyle: banner,Arial,${Math.round(unit / 16)},&H00FFFFFF,&H40000000,3,12,2,40,40,${Math.round(h / 6)}\n[Events]\nFormat: Layer,Start,End,Style,Text\n`
    + titles.map(line).join('\n') + '\n';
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
  const inputs = [], graph = [], parts = [], luts = [];
  // Colour adjustments, preset look and LUT, in that order. LUT files are copied into the temp folder.
  const colour = fx => {
    let f = adjust(fx) + (fx.cinematic ? GRADE : '') + (Object.hasOwn(LOOKS, fx.preset) ? `,${LOOKS[fx.preset]}` : '');
    if (typeof fx.lut === 'string' && /\.cube$/i.test(fx.lut)) f += `,lut3d=lut${luts.push(fx.lut) - 1}.cube`;
    return f;
  };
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
    const look = k => `${steady(k.fx)}${crop(k.fx)}${fit},setsar=1,fps=30,format=yuv420p${colour(k.fx)},format=yuv420p`;
    const turn = angle(c.fx), tr = c.fx.transition;
    const chain = `[${i}:v]${look(c)}${turn ? `,rotate=${turn}:c=black` : ''}${motion(c, w, h)}${fade(c, '')}`;
    if (TRANSITIONS.includes(tr?.type)) {
      // The previous clip's spare footage plays under the start of this one, so lengths do not change.
      const prev = video[video.indexOf(c) - 1];
      const touching = prev && Math.abs(c.start - prev.start - T.len(prev)) < 0.05;
      const image = touching && (await probe(prev.path)).image;
      const spare = touching ? Math.min(num(tr.duration, 0.1, 3, 0.5), d / 2, image ? 3 : prev.duration - prev.out) : 0;
      if (!(spare >= 0.1)) throw new Error(`Clip ${c.id}: a transition needs a clip touching its start, with spare footage after that clip's end.`);
      const tail = input({ ...prev, in: prev.out, out: prev.out + spare }, image);
      graph.push(`${chain},settb=AVTB[b${j}]`, `[${tail}:v]${look(prev)},settb=AVTB[p${j}]`,
        `[p${j}][b${j}]xfade=transition=${tr.type}:duration=${spare}:offset=0[v${j}]`);
    } else graph.push(`${chain}[v${j}]`);
    graph.push(info.hasAudio && !c.fx.muted
      ? `[${i}:a]${STEREO},apad,atrim=0:${d}${clean(c.fx)}${tone(c.fx)}${c.fx.loudness ? ',loudnorm=I=-14:TP=-1.5,aresample=48000' : ''}${volume(c)}${fade(c, 'a')}[a${j}]`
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
    const place = c.fx.transform || {}, size = num(place.size, 0.05, 2, 1), turn = angle(c.fx);
    const spin = turn ? `,format=rgba,rotate=${turn}:c=none:ow=rotw(${turn}):oh=roth(${turn})` : '';
    graph.push(`[${i}:v]${steady(c.fx)}${crop(c.fx)}scale=${Math.round(w * size)}:${Math.round(h * size)}:force_original_aspect_ratio=decrease,fps=30${colour(c.fx)}${chroma(c.fx)}${spin},setpts=PTS-STARTPTS+${c.start}/TB[o${k}]`,
      `${top}[o${k}]overlay=(W-w)/2+(${num(place.x, -1, 1, 0)})*W:(H-h)/2+(${num(place.y, -1, 1, 0)})*H:eof_action=pass:enable='between(t,${c.start},${stop})'[t${k}]`);
    top = `[t${k}]`;
    if (info.hasAudio && !c.fx.muted) {
      graph.push(`[${i}:a]${STEREO}${clean(c.fx)}${tone(c.fx)}${c.fx.loudness ? ',loudnorm=I=-14:TP=-1.5,aresample=48000' : ''}${volume(c)},adelay=${Math.round(c.start * 1000)}:all=1[s${k}]`);
      overlaySound.push(`[s${k}]`);
    }
  }
  // FFmpeg runs inside a temp folder, so the subtitle filter needs no path escaping.
  const lines = T.captions(timeline);
  const titles = (Array.isArray(timeline.titles) ? timeline.titles : [])
    .filter(t => Number.isFinite(t?.at) && t.at >= 0 && t.duration > 0 && typeof t.text === 'string').slice(0, 100);
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'bf-cap-'));
  if (lines.length) await fs.writeFile(path.join(cwd, 'captions.srt'), srt(lines));
  if (titles.length) await fs.writeFile(path.join(cwd, 'titles.ass'), ass(titles, w, h));
  graph.push(`${top}${lines.length ? 'subtitles=captions.srt,' : ''}${titles.length ? 'ass=titles.ass,' : ''}format=yuv420p[v]`);
  // Clips marked duck (music) get quieter while the other sound is playing.
  const loud = [...overlaySound], soft = [];
  on(c => c.track[0] === 'A').forEach((c, k) => {
    graph.push(`[${input(c)}:a]${STEREO}${clean(c.fx)}${tone(c.fx)}${volume(c)},adelay=${Math.round(c.start * 1000)}:all=1[m${k}]`);
    (c.fx.duck ? soft : loud).push(`[m${k}]`);
  });
  let lead = '[main]';
  if (loud.length) {
    graph.push(`[main]${loud.join('')}amix=inputs=${loud.length + 1}:duration=first:normalize=0[lead]`);
    lead = '[lead]';
  }
  if (soft.length) {
    graph.push(soft.length > 1 ? `${soft.join('')}amix=inputs=${soft.length}:duration=longest:normalize=0,apad[bed]` : `${soft[0]}apad[bed]`,
      `${lead}asplit[keep][side]`, '[bed][side]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[under]',
      '[keep][under]amix=inputs=2:duration=first:normalize=0,alimiter[a]');
  } else graph.push(`${lead}${loud.length ? 'alimiter' : 'anull'}[a]`);
  // Render to a temp file so a failed or cancelled export never damages an existing video.
  const part = `${path.resolve(out)}.${Date.now()}.part.mp4`;
  const onData = text => {
    const us = Number([...text.matchAll(/out_time_us=(\d+)/g)].at(-1)?.[1]);
    if (us && onProgress) onProgress(Math.min(99, Math.round(us / 1e4 / cursor)));
  };
  try {
    for (const [i, file] of luts.entries()) await fs.copyFile(file, path.join(cwd, `lut${i}.cube`));
    // A file, not an argument: long timelines would pass the Windows command length limit.
    await fs.writeFile(path.join(cwd, 'graph.txt'), graph.join(';'));
    await run('ffmpeg', ['-y', '-nostats', '-progress', 'pipe:1', ...inputs, '-/filter_complex', 'graph.txt', '-map', '[v]', '-map', '[a]',
      ...await require('./encoder')(crf), '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', part], { signal, onData, cwd });
    await fs.rename(part, out);
  } finally {
    await fs.rm(part, { force: true, recursive: true, maxRetries: 5 }).catch(() => {});
    if (cwd) await fs.rm(cwd, { force: true, recursive: true, maxRetries: 5 }).catch(() => {});
  }
  return out;
};
