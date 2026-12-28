const run = require('../utils/run');
const probe = require('../media/probe');
const keepRanges = require('../editing/ranges');

module.exports = async function exportVideo(file, out, edit, preset) {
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
};
