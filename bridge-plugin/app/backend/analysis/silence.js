const run = require('../utils/run');
const probe = require('../media/probe');

module.exports = async function silences(file) {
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
};
