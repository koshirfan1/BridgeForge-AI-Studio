// Pure timeline operations shared by UI and backend. Each returns a new timeline.
(function (root) {
  const MIN = 0.1;
  const create = () => ({ clips: [], markers: [], nextId: 1 });
  const len = c => c.out - c.in;
  const end = (t, track) => Math.max(0, ...t.clips.filter(c => !track || c.track === track).map(c => c.start + len(c)));
  const clash = (t, c) => t.clips.some(o => o.id !== c.id && o.track === c.track &&
    c.start < o.start + len(o) - 1e-6 && o.start < c.start + len(c) - 1e-6);
  // Change one clip; an invalid result leaves the timeline as it was.
  function change(t, id, patch) {
    const old = t.clips.find(c => c.id === id);
    if (!old) return t;
    const c = { ...old, ...patch };
    const bad = c.start < 0 || c.in < 0 || c.out > c.duration + 1e-6 || len(c) < MIN || c.track[0] !== old.track[0] || clash(t, c);
    return bad ? t : { ...t, clips: t.clips.map(o => o.id === id ? c : o) };
  }
  const add = (t, m, track) => ({ ...t, nextId: t.nextId + 1, clips: [...t.clips,
    { id: t.nextId, track, path: m.path, name: m.name, start: end(t, track), in: 0, out: m.duration, duration: m.duration, fx: {} }] });
  const move = (t, id, start, track) => change(t, id, { start: Math.max(0, start), ...(track && { track }) });
  const trimStart = (t, id, at) => { const c = t.clips.find(o => o.id === id); return c ? change(t, id, { start: at, in: c.in + at - c.start }) : t; };
  const trimEnd = (t, id, at) => { const c = t.clips.find(o => o.id === id); return c ? change(t, id, { out: c.in + at - c.start }) : t; };
  function split(t, id, at) {
    const c = t.clips.find(o => o.id === id);
    if (!c || at - c.start < MIN || c.start + len(c) - at < MIN) return t;
    const cut = c.in + at - c.start;
    return { ...t, nextId: t.nextId + 1, clips: [...t.clips.map(o => o === c ? { ...c, out: cut } : o),
      { ...c, id: t.nextId, start: at, in: cut }] };
  }
  const remove = (t, id) => ({ ...t, clips: t.clips.filter(c => c.id !== id) });
  // Keep only the given source ranges of a clip and close the gaps on its track.
  function keep(t, id, ranges) {
    const c = t.clips.find(o => o.id === id);
    if (!c) return t;
    let at = c.start, nextId = t.nextId;
    const parts = ranges.map(([a, b]) => [Math.max(a, c.in), Math.min(b, c.out)]).filter(([a, b]) => b - a >= MIN)
      .map(([a, b]) => { const p = { ...c, id: nextId++, start: at, in: a, out: b }; at += b - a; return p; });
    if (!parts.length) return t;
    const gone = c.start + len(c) - at;
    return { ...t, nextId, clips: [...t.clips.filter(o => o !== c).map(o =>
      o.track === c.track && o.start > c.start ? { ...o, start: o.start - gone } : o), ...parts] };
  }
  const mark = (t, at) => ({ ...t, markers: [...new Set([...t.markers, +at.toFixed(2)])].sort((a, b) => a - b) });
  const history = now => ({ past: [], now, future: [] });
  const commit = (h, next) => next === h.now ? h : { past: [...h.past.slice(-99), h.now], now: next, future: [] };
  const undo = h => h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1), future: [h.now, ...h.future] } : h;
  const redo = h => h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h;
  const api = { create, len, end, add, change, move, trimStart, trimEnd, split, remove, keep, mark, history, commit, undo, redo };
  if (typeof module === 'object') module.exports = api; else root.Timeline = api;
})(this);
