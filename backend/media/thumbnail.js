const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const run = require('../utils/run');

// Makes a small JPEG once per file version and returns its path, or null for files without a picture.
module.exports = async function thumbnail(file, dir, info) {
  if (!info.hasVideo) return null;
  const { mtimeMs, size } = await fs.stat(file);
  const out = path.join(dir, crypto.createHash('sha1').update(`${file}|${mtimeMs}|${size}`).digest('hex') + '.jpg');
  if (await fs.stat(out).catch(() => null)) return out;
  await fs.mkdir(dir, { recursive: true });
  const at = info.image ? 0 : Math.min(1, info.duration / 10);
  await run('ffmpeg', ['-y', '-v', 'error', '-ss', String(at), '-i', file, '-frames:v', '1', '-vf', 'scale=160:-2', out]);
  return out;
};
