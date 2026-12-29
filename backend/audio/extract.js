const run = require('../utils/run');

// asetrate changes pitch and speed together; atempo then puts the speed back.
const pitch = k => `aresample=48000,asetrate=${48000 * k},aresample=48000,atempo=${(1 / k).toFixed(4)}`;
const EFFECTS = {
  none: null,
  clean: 'highpass=f=80,afftdn=nf=-25,loudnorm=I=-16:TP=-1.5',
  loud: 'loudnorm=I=-14:TP=-1.5',
  deep: pitch(0.85),
  high: pitch(1.18)
};
const CODECS = { mp3: ['-c:a', 'libmp3lame', '-q:a', '2'], wav: ['-c:a', 'pcm_s16le'] };

// Saves the sound of one source range as a new file. The source is never changed.
module.exports = async function extract(file, out, { from = 0, to, format = 'mp3', effect = 'none' } = {}) {
  if (!Object.hasOwn(CODECS, format) || !Object.hasOwn(EFFECTS, effect)) throw new Error('Unknown audio format or effect.');
  if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to <= from) throw new Error('Nothing to extract.');
  const filter = EFFECTS[effect] ? ['-af', EFFECTS[effect]] : [];
  await run('ffmpeg', ['-y', '-v', 'error', '-ss', String(from), '-t', String(to - from), '-i', file, '-vn', ...filter, '-ar', '48000', ...CODECS[format], out]);
  return out;
};
