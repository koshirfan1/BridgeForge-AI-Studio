const { execFile } = require('child_process');

module.exports = (bin, args) => new Promise((ok, fail) =>
  execFile(bin, args, { maxBuffer: 1 << 26 }, (e, stdout, stderr) =>
    e ? fail(new Error(stderr.slice(-800) || e.message)) : ok({ stdout, stderr })));
