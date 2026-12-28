const fs = require('fs/promises');

exports.read = async file => JSON.parse(await fs.readFile(file, 'utf8'));
exports.write = (file, clips) => fs.writeFile(file,
  JSON.stringify({ version: 1, clips: clips.map(c => ({ path: c.path, edit: c.edit })) }, null, 2));
