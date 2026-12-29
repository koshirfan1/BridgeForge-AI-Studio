const { execFile } = require('child_process');

module.exports = (bin, args, { signal, onData, cwd } = {}) => new Promise((ok, fail) => {
  const child = execFile(bin, args, { maxBuffer: 1 << 26, signal, cwd }, (e, stdout, stderr) => {
    if (!e) return ok({ stdout, stderr });
    if (e.code === 'ENOENT') return fail(new Error(`${bin} was not found. Install FFmpeg and add it to PATH.`));
    if (e.name === 'AbortError') return fail(new Error('Cancelled.'));
    fail(new Error(stderr.slice(-800) || e.message));
  });
  if (onData) child.stdout.on('data', chunk => onData(String(chunk)));
});
