const run = require('../utils/run');

module.exports = async function probe(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file]);
  const d = JSON.parse(stdout);
  const v = d.streams.find(s => s.codec_type === 'video');
  // Still pictures have no real length, so they get 5 seconds on the timeline.
  const image = /image2|_pipe/.test(d.format.format_name || '');
  return {
    image,
    duration: image ? 5 : Number(d.format.duration) || 0,
    width: v?.width, height: v?.height,
    hasVideo: !!v, hasAudio: d.streams.some(s => s.codec_type === 'audio')
  };
};
