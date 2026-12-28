const path = require('path');

// Windows treats "Clip.mp4" and "clip.mp4" as one file, so compare without case there.
module.exports = function sameFile(a, b, platform = process.platform) {
  const key = p => (platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
  return key(a) === key(b);
};
