const run = require('../utils/run');
const probe = require('../media/probe');

// Source times (seconds) where the picture changes sharply.
module.exports = async function scenes(file) {
  if (!(await probe(file)).hasVideo) return [];
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-an', '-vf', "select='gt(scene,0.3)',showinfo", '-f', 'null', '-']);
  return [...stderr.matchAll(/pts_time:\s*([\d.]+)/g)].map(m => +m[1]);
};
