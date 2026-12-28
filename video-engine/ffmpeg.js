const { execFile } = require('child_process');

const run = (bin, args) => new Promise((ok, fail) =>
  execFile(bin, args, { maxBuffer: 1 << 26 }, (e, stdout, stderr) =>
    e ? fail(new Error(stderr.slice(-800) || e.message)) : ok({ stdout, stderr })));

async function probe(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file]);
  const d = JSON.parse(stdout);
  const v = d.streams.find(s => s.codec_type === 'video');
  return {
    duration: Number(d.format.duration) || 0,
    width: v?.width, height: v?.height,
    hasVideo: !!v, hasAudio: d.streams.some(s => s.codec_type === 'audio')
  };
}

async function silences(file) {
  const info = await probe(file);
  if (!info.hasAudio) return [];
  const { stderr } = await run('ffmpeg', ['-i', file, '-vn', '-af', 'silencedetect=noise=-35dB:d=0.7', '-f', 'null', '-']);
  const out = [];
  let start = null;
  for (const [, kind, t] of stderr.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    if (kind === 'start') start = Math.max(0, +t);
    else if (start !== null) { out.push([start, +t]); start = null; }
  }
  if (start !== null) out.push([start, info.duration]);
  return out;
}

// Parts to keep: the trimmed range minus silences (0.15 s breathing room).
function keepRanges(duration, edit) {
  let at = edit.in || 0;
  const end = edit.out || duration;
  const keep = [];
  for (const [a, b] of edit.silences || []) {
    const s = a + 0.15, e = b - 0.15;
    if (e <= s || e <= at || s >= end) continue;
    if (s > at) keep.push([at, s]);
    at = e;
  }
  if (end > at) keep.push([at, end]);
  return keep;
}

async function exportVideo(file, out, edit, preset) {
  const info = await probe(file);
  if (!info.hasVideo) throw new Error('Choose a video clip to export.');
  const keep = keepRanges(info.duration, edit);
  if (!keep.length) throw new Error('Nothing left to export. Check the trim points.');
  const pick = keep.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join('+');
  const [height, crf] = preset === 'youtube' ? [1080, 18] : [720, 27];
  const vf = [`select='${pick}'`, 'setpts=N/FRAME_RATE/TB', `scale=-2:${height}`];
  if (edit.cinematic) vf.push('eq=contrast=1.08:saturation=1.1', 'colorbalance=rs=-0.04:bs=0.05:rh=0.05:bh=-0.04', 'vignette=PI/5');
  const args = ['-y', '-i', file, '-vf', vf.join(',')];
  if (info.hasAudio) {
    const af = [`aselect='${pick}'`, 'asetpts=N/SR/TB'];
    if (edit.loudness) af.push('loudnorm=I=-14:TP=-1.5');
    args.push('-af', af.join(','), '-c:a', 'aac', '-ar', '48000', '-b:a', '192k');
  }
  args.push('-c:v', 'libx264', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out);
  await run('ffmpeg', args);
  return out;
}

module.exports = { probe, silences, exportVideo };
