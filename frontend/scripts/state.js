const $ = id => document.getElementById(id);
const T = Timeline;
let media = [], hist = T.history(T.create()), selected = null, playhead = 0, file = null, proposal = null, scale = 20, saveTimer;
const tl = () => hist.now;
const clip = () => tl().clips.find(c => c.id === selected);
// Media path -> bin name.
let bins = {};
const data = () => ({ media: media.map(m => m.path), bins, timeline: tl() });
let savedState = JSON.stringify(data());
const unsaved = () => JSON.stringify(data()) !== savedState;
const say = text => { $('status').textContent = text; };

function el(tag, cls, text = '') {
  return Object.assign(document.createElement(tag), { className: cls, textContent: text });
}

function render() { drawTimeline(); inspect(); }

// Redraw, then autosave shortly after (only once the project has a file).
function changed() {
  render();
  clearTimeout(saveTimer);
  if (file) saveTimer = setTimeout(() => forge.autosave({ file, data: data() }).catch(e => say('Autosave failed: ' + e.message)), 1500);
}

// Every edit goes through here so it can be undone.
function apply(next) {
  const h = T.commit(hist, next);
  if (h === hist) return false;
  hist = h;
  changed();
  return true;
}

async function job(label, fn) {
  say(label + '…');
  document.querySelectorAll('button').forEach(b => b.disabled = true);
  try { say((await fn()) || ''); }
  catch (e) { say(e.message); }
  document.querySelectorAll('button').forEach(b => b.disabled = false);
}
