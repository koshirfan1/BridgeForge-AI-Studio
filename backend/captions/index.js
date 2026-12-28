const path = require('path');
const run = require('../utils/run');

module.exports = async function transcribe(file, signal) {
  try {
    const { stdout } = await run('python', [path.join(__dirname, 'transcribe.py'), file], { signal });
    return JSON.parse(stdout.trim().split('\n').at(-1));
  } catch (e) {
    if (e.message.includes('No module named')) throw new Error('Captions need faster-whisper. In Command Prompt run: pip install faster-whisper');
    if (e.message.startsWith('python was not found')) throw new Error('Captions need Python. Install it and add it to PATH.');
    throw e;
  }
};
