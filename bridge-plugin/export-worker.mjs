// Runs one export in its own process, so long videos outlast the bridge's 60 s plugin limit.
import fs from 'node:fs';
import { createRequire } from 'node:module';

const [project, out, quality] = process.argv.slice(2);
const stop = new AbortController();
let percent = 0;
const report = (status, error) => fs.writeFileSync(out + '.job.json', JSON.stringify({ status, percent, error, at: Date.now() }));
// Heartbeat, and the place a cancel request is noticed.
const tick = setInterval(() => {
  if (fs.existsSync(out + '.cancel')) stop.abort();
  report('running');
}, 2000);
const limit = setTimeout(() => stop.abort(), 2 * 3600_000);
try {
  const { timeline } = JSON.parse(fs.readFileSync(project, 'utf8'));
  const exportTimeline = createRequire(import.meta.url)('./app/backend/export/exporter.js');
  await exportTimeline(timeline, out, quality, { signal: stop.signal, onProgress: p => (percent = p) });
  clearInterval(tick);
  percent = 100;
  report('done');
} catch (e) {
  clearInterval(tick);
  report(stop.signal.aborted ? 'cancelled' : 'failed', String(e.message).slice(-600));
} finally {
  clearTimeout(limit);
  fs.rmSync(out + '.cancel', { force: true });
}
