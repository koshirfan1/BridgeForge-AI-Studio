// Turns a request into an edit plan. Offline rules for now; a Claude or MCP
// planner can replace plan() as long as it returns the same { notes, edit }.
// `in` and `out` are the part of the source that the selected clip uses.
function plan(request, { silences, in: from = 0, out: to = Infinity }) {
  const text = request.toLowerCase();
  const all = /viral|youtube|improve|better/.test(text);
  const notes = [], edit = {};
  // Only silence inside the clip counts, minus the 0.15 s kept at each side.
  const secs = silences.reduce((n, [a, b]) => n + Math.max(0, Math.min(b - 0.15, to) - Math.max(a + 0.15, from)), 0);
  if ((all || /silen|pause|tight|boring|dead air/.test(text)) && secs > 0) {
    edit.silences = silences;
    notes.push(`Remove about ${secs.toFixed(1)} s of silence`);
    if (/boring/.test(text)) notes.push('Only silence is detected for now, not other dull parts');
  }
  if (all || /cinematic|colou?r|film/.test(text)) { edit.cinematic = true; notes.push('Apply a cinematic colour grade'); }
  if (all || /audio|sound|voice|loud/.test(text)) { edit.loudness = true; notes.push('Level the audio to -14 LUFS'); }
  // Cleanup can hurt music, so only an explicit request turns it on.
  if (/noise|hiss|clean/.test(text)) { edit.denoise = true; notes.push('Reduce background noise'); }
  if (/voice|speech|clean|professional/.test(text)) { edit.voice = true; notes.push('Enhance the voice'); }
  return { notes, edit };
}
module.exports = { plan };
