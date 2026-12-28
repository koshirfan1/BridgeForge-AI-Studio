// Turns a request into an edit plan. Offline rules for now; a Claude or MCP
// planner can replace plan() as long as it returns the same { notes, edit }.
function plan(request, { silences }) {
  const text = request.toLowerCase();
  const all = /viral|youtube|improve|better/.test(text);
  const notes = [], edit = {};
  if ((all || /silen|pause|tight/.test(text)) && silences.length) {
    const secs = silences.reduce((n, [a, b]) => n + Math.max(0, b - a - 0.3), 0);
    edit.silences = silences;
    notes.push(`Remove about ${secs.toFixed(1)} s of silence`);
  }
  if (all || /cinematic|colou?r|film/.test(text)) { edit.cinematic = true; notes.push('Apply a cinematic colour grade'); }
  if (all || /audio|sound|voice|loud/.test(text)) { edit.loudness = true; notes.push('Level the audio to -14 LUFS'); }
  return { notes, edit };
}
module.exports = { plan };
