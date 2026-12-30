// Claude Bridge plugin. stdin: {tool, args, root}. stdout: the result. A non-zero exit is an error.
// timeline.cjs is a copy of ../shared/timeline.js made before installing, so the approved code is fixed.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { speedArgs, multicam } from './extras.mjs';

const T = createRequire(import.meta.url)('./timeline.cjs');
const fail = message => { throw new Error(message); };

function inside(root, name) {
  if (typeof name !== 'string' || !name) fail('A file path is needed.');
  const base = fs.realpathSync(root);
  const full = path.resolve(base, name);
  // Follow links on the part that already exists, so a link cannot lead outside the root.
  let existing = full;
  while (!fs.existsSync(existing)) existing = path.dirname(existing);
  const rel = path.relative(base, fs.realpathSync(existing));
  if (rel.startsWith('..') || path.isAbsolute(rel) || path.relative(base, full).startsWith('..')) fail('The path must be inside the project root.');
  return full;
}

const number = (value, name) => (Number.isFinite(value) ? value : fail(`${name} must be a number.`));

function probe(file) {
  const d = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file], { encoding: 'utf8' }));
  return { duration: Number(d.format.duration) || 0, video: d.streams.some(s => s.codec_type === 'video'), audio: d.streams.some(s => s.codec_type === 'audio') };
}

function write(file, project) {
  if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
  fs.writeFileSync(file + '.tmp', JSON.stringify(project, null, 2));
  fs.renameSync(file + '.tmp', file);
}

function run({ tool, args = {}, root }) {
  // Works on a video file, not a project: import the result afterwards.
  if (tool === 'blur_background') {
    const source = inside(root, args.input), out = inside(root, args.output);
    if (!/\.(mp4|mov|mkv)$/i.test(source) || !/\.mp4$/i.test(out) || fs.existsSync(out)) fail('input must be a video and output a new .mp4 file.');
    if (probe(source).duration > 15) fail('Background blur is limited to clips of 15 seconds.');
    const script = fileURLToPath(new URL('./bg_blur.py', import.meta.url));
    // Render to a temp name so a timeout cannot leave a half video under the final one.
    const part = `${out}.${Date.now()}.part.mp4`;
    try {
      execFileSync(process.env.PYTHON_PATH || 'python', [script, source, part], { timeout: 55_000, stdio: ['ignore', 'ignore', 'pipe'] });
      fs.renameSync(part, out);
    } finally {
      try { fs.rmSync(part, { force: true, recursive: true, maxRetries: 5 }); } catch { /* still locked: the .part file stays */ }
    }
    return 'Blurred video saved to ' + out;
  }
  // Like blur, this writes a new video file: import the result afterwards.
  if (tool === 'change_speed') {
    const source = inside(root, args.input), out = inside(root, args.output);
    if (!/\.(mp4|mov|mkv)$/i.test(source) || !/\.mp4$/i.test(out) || fs.existsSync(out)) fail('input must be a video and output a new .mp4 file.');
    const info = probe(source);
    const from = number(args.from ?? 0, 'from'), to = number(args.to ?? info.duration, 'to');
    if (!(from >= 0 && to > from && to - from <= 60)) fail('Choose a section of at most 60 seconds with from and to.');
    const part = `${out}.${Date.now()}.part.mp4`;
    try {
      execFileSync('ffmpeg', speedArgs(source, part, number(args.speed, 'speed'), info.audio, from, to), { timeout: 55_000, stdio: ['ignore', 'ignore', 'pipe'] });
      fs.renameSync(part, out);
    } finally {
      try { fs.rmSync(part, { force: true }); } catch { /* still locked: the .part file stays */ }
    }
    return 'Saved ' + out;
  }
  if (tool === 'export_status') {
    const out = inside(root, args.output), job = out + '.job.json';
    if (!fs.existsSync(job)) fail('No background export was started for that file.');
    const state = JSON.parse(fs.readFileSync(job, 'utf8'));
    if (state.status === 'running' && Date.now() - state.at > 60_000) state.status = 'stopped unexpectedly';
    if (args.cancel && state.status === 'running') {
      fs.writeFileSync(out + '.cancel', '');
      return 'Cancel requested.';
    }
    return JSON.stringify(state);
  }
  const file = inside(root, args.project);
  if (!file.endsWith('.bfproj')) fail('project must end in .bfproj');
  if (tool === 'create_project') {
    if (fs.existsSync(file)) fail('That project already exists.');
    write(file, { version: 2, media: [], timeline: T.create() });
    return 'Project created.';
  }
  const project = JSON.parse(fs.readFileSync(file, 'utf8'));
  const t = project.timeline;
  if (tool === 'show_project') return JSON.stringify(project, null, 1);
  if (tool === 'import_media') {
    const source = inside(root, args.file);
    if (!/\.(mp4|mov|mkv|wav|mp3)$/i.test(source)) fail('Use mp4, mov, mkv, wav or mp3.');
    probe(source);
    if (!project.media.includes(source)) project.media.push(source);
    write(file, project);
    return 'Imported ' + path.basename(source);
  }

  if (tool === 'export_video') {
    const out = inside(root, args.output);
    if (!/\.mp4$/i.test(out) || fs.existsSync(out)) fail('output must be a new .mp4 file.');
    if (args.background) {
      T.check(t);
      const job = out + '.job.json';
      if (fs.existsSync(job)) {
        const last = JSON.parse(fs.readFileSync(job, 'utf8'));
        if (last.status === 'running' && Date.now() - last.at < 60_000) fail('That file is already being exported.');
      }
      fs.writeFileSync(job, JSON.stringify({ status: 'running', percent: 0, at: Date.now() }));
      fs.rmSync(out + '.cancel', { force: true });
      const worker = fileURLToPath(new URL('./export-worker.mjs', import.meta.url));
      spawn(process.execPath, [worker, file, out, args.quality || 'draft'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      return 'Export started in the background. Check it with export_status.';
    }
    const exportTimeline = createRequire(import.meta.url)('./app/backend/export/exporter.js');
    return exportTimeline(T.check(t), out, args.quality || 'draft').then(() => 'Exported ' + out);
  }

  const clip = () => t.clips.find(c => c.id === args.clip) || fail('No clip with id ' + args.clip);
  let next;
  if (tool === 'add_clip') {
    const source = inside(root, args.file);
    if (!project.media.includes(source)) fail('Import the file first.');
    const info = probe(source);
    const track = args.track || (info.video ? 'V1' : 'A1');
    // A video file may go on an audio track, for example as background music.
    if (!/^[VA][1-9]$/.test(track) || !(track[0] === 'V' ? info.video : info.audio)) fail('That track does not fit this file.');
    next = T.add(t, { path: source, name: path.basename(source), duration: info.duration }, track);
  } else if (tool === 'cut_clip') next = T.splitLinked(t, clip().id, number(args.at, 'at'));
  else if (tool === 'trim_clip') {
    next = clip() && t;
    if (args.start !== undefined) next = T.trimStart(next, args.clip, number(args.start, 'start'));
    if (args.end !== undefined) next = T.trimEnd(next, args.clip, number(args.end, 'end'));
  } else if (tool === 'move_clip') {
    if (args.track && !/^[VA][1-9]$/.test(args.track)) fail('Unknown track.');
    next = T.move(t, clip().id, number(args.start, 'start'), args.track);
  } else if (tool === 'delete_clip') next = args.ripple ? T.rippleRemove(t, clip().id) : T.removeMany(t, [clip().id]);
  else if (tool === 'add_effect') {
    if (!['cinematic', 'loudness'].includes(args.effect)) fail('effect must be cinematic or loudness.');
    const c = clip();
    next = T.change(t, c.id, { fx: { ...c.fx, [args.effect]: args.on !== false } });
  } else if (tool === 'set_captions') {
    const source = inside(root, args.file);
    if (!project.media.includes(source)) fail('Import the file first.');
    const ok = l => Array.isArray(l) && Number.isFinite(l[0]) && Number.isFinite(l[1]) && l[1] > l[0] && typeof l[2] === 'string';
    if (!Array.isArray(args.lines) || !args.lines.every(ok)) fail('lines must be [[start, end, text], ...] in source seconds.');
    next = T.setTranscript(t, source, args.lines);
  } else if (tool === 'remove_parts') {
    const c = clip();
    if (!Array.isArray(args.ranges) || !args.ranges.length) fail('ranges must be [[from, to], ...] in source seconds.');
    const cuts = args.ranges.map(r => [number(r?.[0], 'from'), number(r?.[1], 'to')]).sort((a, b) => a[0] - b[0]);
    const kept = [];
    let at = c.in;
    for (const [a, b] of cuts) {
      if (a > at) kept.push([at, Math.min(a, c.out)]);
      at = Math.max(at, b);
    }
    if (at < c.out) kept.push([at, c.out]);
    next = T.keep(t, c.id, kept);
    // Only the first piece keeps the clip's incoming transition.
    const later = next.clips.filter(k => k.id >= t.nextId && k.track === c.track).sort((a, b) => a.start - b.start).slice(1);
    next = next === t ? t : { ...next, clips: next.clips.map(k => later.includes(k) ? { ...k, fx: { ...k.fx, transition: undefined } } : k) };
  } else if (tool === 'set_fade') {
    const c = clip();
    if (c.track !== 'V1') fail('Fades work on V1 clips only.');
    next = T.change(t, c.id, { fx: { ...c.fx, fadeIn: number(args.in ?? 0, 'in'), fadeOut: number(args.out ?? 0, 'out') } });
  } else if (tool === 'set_transition') {
    const c = clip();
    const types = ['none', 'fade', 'dissolve', 'wipeleft', 'wiperight', 'slideleft', 'slideright', 'fadeblack', 'fadewhite'];
    if (c.track !== 'V1') fail('Transitions work on V1 clips only.');
    if (!types.includes(args.type)) fail('type must be one of: ' + types.join(', '));
    const transition = args.type === 'none' ? undefined : { type: args.type, duration: number(args.duration ?? 0.5, 'duration') };
    next = T.change(t, c.id, { fx: { ...c.fx, transition } });
  } else if (tool === 'set_transform') {
    const c = clip();
    if (c.track[0] !== 'V') fail('Transform works on video clips only.');
    if (c.track === 'V1' && ['size', 'x', 'y'].some(k => args[k] !== undefined)) fail('size, x and y need the clip on V2 or higher.');
    const transform = { ...c.fx.transform };
    for (const k of ['size', 'x', 'y', 'rotate']) if (args[k] !== undefined) transform[k] = number(args[k], k);
    if (args.crop !== undefined) {
      if (!Array.isArray(args.crop) || args.crop.length !== 4) fail('crop must be [left, top, right, bottom] as fractions.');
      transform.crop = args.crop.map(v => number(v, 'crop'));
    }
    next = T.change(t, c.id, { fx: { ...c.fx, transform } });
  } else if (tool === 'add_title') {
    // { clear: true } removes every title.
    if (args.clear) next = { ...t, titles: [] };
    else {
      const at = number(args.at, 'at'), duration = number(args.duration ?? 3, 'duration');
      if (at < 0 || duration <= 0 || typeof args.text !== 'string' || !args.text.trim()) fail('A title needs text, at >= 0 and a positive duration.');
      next = { ...t, titles: [...(t.titles || []), { at, duration, text: args.text, style: ['lower', 'pop', 'slide', 'banner'].includes(args.style) ? args.style : 'center' }] };
    }
  } else if (tool === 'set_fx') {
    const c = clip(), fx = { ...c.fx };
    const pick = (key, allowed) => {
      if (args[key] === undefined) return;
      if (args[key] !== 'none' && !allowed.includes(args[key])) fail(`${key} must be none or one of: ${allowed.join(', ')}`);
      fx[key] = args[key] === 'none' ? undefined : args[key];
    };
    pick('preset', ['warm', 'cool', 'bw', 'vintage']);
    pick('eq', ['voice', 'bass', 'bright']);
    if (args.stabilize !== undefined) fx.stabilize = args.stabilize === true;
    if (args.duck !== undefined) {
      if (c.track[0] !== 'A') fail('duck is for music on an audio track.');
      fx.duck = args.duck === true;
    }
    if (args.key !== undefined) {
      if (args.key !== 'none' && (c.track[0] !== 'V' || c.track === 'V1' || !/^#[0-9a-f]{6}$/i.test(args.key))) fail('key needs a clip on V2 or higher and a colour like #00ff00.');
      fx.key = args.key === 'none' ? undefined : args.key;
    }
    if (args.lut !== undefined) {
      const lut = args.lut === 'none' ? undefined : inside(root, args.lut);
      if (lut && (!/\.cube$/i.test(lut) || !fs.existsSync(lut))) fail('lut must be an existing .cube file.');
      fx.lut = lut;
    }
    next = T.change(t, c.id, { fx });
  } else if (tool === 'multicam') {
    if (!Array.isArray(args.cameras) || args.cameras.length < 2 || !Array.isArray(args.cuts) || !args.cuts.length) fail('multicam needs at least two cameras and a list of cuts.');
    const cameras = args.cameras.map((name, i) => {
      const source = inside(root, name);
      if (!project.media.includes(source)) fail('Import every camera file first.');
      const info = probe(source);
      if (!info.video || (i === 0 && !info.audio)) fail('Cameras need video, and camera 0 needs sound.');
      return { path: source, name: path.basename(source), duration: info.duration, offset: number(args.offsets?.[i] ?? 0, 'offset') };
    });
    next = multicam(t, cameras, args.cuts.map(c => [number(c?.[0], 'time'), c?.[1]]), number(args.end, 'end'));
  } else if (tool === 'add_marker') {
    const at = +number(args.at, 'at').toFixed(2);
    next = T.mark(t, at);
    if (args.name) next = T.editMarker(next, at, { name: String(args.name) });
  } else if (['detach_audio', 'ripple_trim', 'set_volume', 'set_zoom', 'set_color'].includes(tool)) {
    const c = clip();
    if (tool === 'detach_audio') next = T.detach(t, c.id);
    else if (tool === 'ripple_trim') next = T.rippleTrim(t, c.id, args.edge === 'start' ? 'start' : 'end', number(args.at, 'at'));
    else if (tool === 'set_volume') next = T.setKey(t, c.id, number(args.at, 'at'), number(args.volume, 'volume'));
    else if (tool === 'set_zoom') next = T.setMotion(t, c.id, number(args.at, 'at'), [number(args.zoom, 'zoom'), args.x ?? 0.5, args.y ?? 0.5]);
    else next = T.change(t, c.id, { fx: { ...c.fx, ...Object.fromEntries(['brightness', 'contrast', 'saturation'].filter(k => args[k] !== undefined).map(k => [k, number(args[k], k)])) } });
  } else fail('Unknown tool: ' + tool);

  if (next === t) fail('Nothing changed: the time or position is not valid for this clip.');
  write(file, { ...project, timeline: next });
  return JSON.stringify(next, null, 1);
}

let input = '';
process.stdin.on('data', chunk => (input += chunk));
process.stdin.on('end', async () => {
  try { console.log(await run(JSON.parse(input))); }
  catch (e) { console.error(e.message); process.exit(1); }
});
