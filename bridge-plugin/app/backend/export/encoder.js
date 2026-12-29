const run = require('../utils/run');

let hardware; // tested once per app start: being listed by FFmpeg does not mean it works

// Video encoder arguments: the Intel graphics chip when it works, otherwise the processor.
module.exports = async function encoder(crf) {
  hardware ??= run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=320x240:d=0.2', '-pix_fmt', 'nv12', '-c:v', 'h264_qsv', '-f', 'null', '-'])
    .then(() => true, () => false);
  return (await hardware)
    ? ['-c:v', 'h264_qsv', '-global_quality', String(crf), '-pix_fmt', 'nv12']
    : ['-c:v', 'libx264', '-crf', String(crf), '-pix_fmt', 'yuv420p'];
};
