const fs = require('fs/promises');

exports.read = async file => JSON.parse(await fs.readFile(file, 'utf8'));
// Write to a temp file first so a crash cannot leave a half-written project.
exports.write = async (file, { media, bins = {}, timeline }) => {
  await fs.writeFile(file + '.tmp', JSON.stringify({ version: 2, media, bins, timeline }, null, 2));
  await fs.rename(file + '.tmp', file);
};
