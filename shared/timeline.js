// Pure timeline operations shared by UI and backend. Each returns a new timeline.
(function (root) {
  const MIN = 0.1;
  const create = () => ({ clips: [], markers: [], nextId: 1 });
  const len = c => c.out - c.in;
  // Highest video track first, then A1, A2... Old projects have no list and get the four defaults.
  const tracks = t => {
    const all = [...new Set(['V1', 'V2', 'A1', 'A2', ...(t.tracks || []), ...t.clips.map(c => c.track)])];
    const of = kind => all.filter(n => n[0] === kind).sort((a, b) => a.slice(1) - b.slice(1));
    return [...of('V').reverse(), ...of('A')];
  };
  const addTrack = (t, kind) => ({ ...t, tracks: [...(t.tracks || []), kind + (tracks(t).filter(n => n[0] === kind).length + 1)] });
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
  const cutStart = (t, id, at) => {
    const c = t.clips.find(o => o.id === id);
    if (!c) return t;
    const cut = c.in + at - c.start;
    // Rounding can leave a tiny negative number at the very start of the source.
    return change(t, id, { start: at, in: cut < 0 && cut > -1e-6 ? 0 : cut });
  };
  const cutEnd = (t, id, at) => { const c = t.clips.find(o => o.id === id); return c ? change(t, id, { out: c.in + at - c.start }) : t; };
  // Run an edit on a clip and its linked partners. All of them accept it, or nothing changes.
  function linked(t, id, edit) {
    let next = t;
    for (const o of group(t, [id])) {
      const after = edit(next, o);
      if (after === next) return t;
      next = after;
    }
    return next;
  }
  const trimStart = (t, id, at) => {
    const c = t.clips.find(o => o.id === id);
    return c ? linked(t, id, (n, o) => cutStart(n, o.id, o.start + at - c.start)) : t;
  };
  const trimEnd = (t, id, at) => {
    const c = t.clips.find(o => o.id === id);
    return c ? linked(t, id, (n, o) => cutEnd(n, o.id, o.start + len(o) + at - c.start - len(c))) : t;
  };
  function split(t, id, at) {
    const c = t.clips.find(o => o.id === id);
    if (!c || at - c.start < MIN || c.start + len(c) - at < MIN) return t;
    const cut = c.in + at - c.start;
    return { ...t, nextId: t.nextId + 1, clips: [...t.clips.map(o => o === c ? { ...c, out: cut } : o),
      { ...c, id: t.nextId, start: at, in: cut }] };
  }
  // Join a clip with the piece that touches it on the timeline and in the source (undoes a split).
  function merge(t, id) {
    const c = t.clips.find(o => o.id === id);
    if (!c) return t;
    const near = (x, y) => Math.abs(x - y) < 1e-3;
    const joins = (a, b) => a.id !== b.id && a.track === b.track && a.path === b.path &&
      near(a.start + len(a), b.start) && near(a.out, b.in) &&
      look(a.fx) === look(b.fx);
    const look = fx => JSON.stringify([!!fx.cinematic, !!fx.loudness, fx.brightness ?? 0, fx.contrast ?? 1, fx.saturation ?? 1, fx.volume ?? 1, fx.volumeKeys ?? null, !!fx.muted, fx.motion ?? null, fx.fadeIn ?? 0, fx.fadeOut ?? 0]);
    const right = t.clips.find(o => joins(c, o));
    const other = right || t.clips.find(o => joins(o, c));
    if (!other) return t;
    const [a, b] = right ? [c, other] : [other, c];
    const whole = { ...c, start: a.start, in: a.in, out: b.out };
    return { ...t, clips: t.clips.filter(o => o !== other).map(o => o === c ? whole : o) };
  }
  const remove = (t, id) => ({ ...t, clips: t.clips.filter(c => c.id !== id) });
  // Markers stay plain times, so older projects still open; names and colours sit beside them.
  const editMarker = (t, at, patch) => t.markers.includes(at)
    ? { ...t, labels: { ...t.labels, [at]: { ...t.labels?.[at], ...patch } } } : t;
  function removeMarker(t, at) {
    if (!t.markers.includes(at)) return t;
    const { [at]: gone, ...labels } = t.labels || {};
    return { ...t, markers: t.markers.filter(m => m !== at), labels };
  }
  // Put a copy of a clip at a time on its own track, or after the track if that spot is taken.
  function paste(t, clip, at) {
    const c = { ...clip, id: t.nextId, start: Math.max(0, at), fx: { ...clip.fx } };
    delete c.link;
    if (clash(t, c)) c.start = end(t, c.track);
    return { ...t, nextId: t.nextId + 1, clips: [...t.clips, c] };
  }
  // How far one edge of a clip can be dragged: limited by its source and its neighbours.
  function trimRange(t, id, edge) {
    const c = t.clips.find(o => o.id === id);
    const stop = c.start + len(c), others = t.clips.filter(o => o !== c && o.track === c.track);
    if (edge === 'start') {
      const before = others.map(o => o.start + len(o)).filter(e => e <= c.start + 1e-6);
      return [Math.max(0, c.start - c.in, ...before), stop - MIN];
    }
    const after = others.map(o => o.start).filter(s => s >= stop - 1e-6);
    return [c.start + MIN, Math.min(c.start + c.duration - c.in, ...after)];
  }
  // The closest clip edge, marker or extra point within reach, or the time itself.
  function snap(t, time, reach, skip, extra = []) {
    const points = [0, ...t.markers, ...extra, ...t.clips.filter(c => c.id !== skip).flatMap(c => [c.start, c.start + len(c)])];
    const best = points.reduce((a, b) => Math.abs(b - time) < Math.abs(a - time) ? b : a);
    return Math.abs(best - time) <= reach ? best : time;
  }
  // Delete a clip and pull the later clips on its track back to fill the space.
  // Linked clips are deleted together, and a later clip that moves takes its partners with it.
  function rippleRemove(t, id) {
    const gone = group(t, [id]);
    if (!gone.length) return t;
    const rest = t.clips.filter(c => !gone.includes(c));
    const shift = c => gone.filter(g => g.track === c.track && g.start < c.start).reduce((n, g) => n + len(g), 0);
    const clips = rest.map(c => {
      const by = Math.max(...group({ clips: rest }, [c.id]).map(shift));
      return by ? { ...c, start: c.start - by } : c;
    });
    const next = { ...t, clips };
    return clips.some(c => c.start < -1e-6 || clash(next, c)) ? t : next;
  }
  // A project file may come from someone else, and its values end up in FFmpeg arguments.
  const local = p => typeof p === 'string' && /^([a-zA-Z]:[\\/]|\/(?!\/))/.test(p) && /\.(mp4|mov|mkv|wav|mp3|jpe?g|png)$/i.test(p);
  function check(t) {
    const ok = c => c && local(c.path) && /^[VA][1-9]\d?$/.test(c.track) && [c.start, c.in, c.out].every(Number.isFinite) && c.start >= 0 && c.in >= 0 && c.out > c.in;
    const line = l => Array.isArray(l) && Number.isFinite(l[0]) && Number.isFinite(l[1]) && typeof l[2] === 'string';
    const said = Object.values(t?.transcripts || {}).every(lines => Array.isArray(lines) && lines.every(line));
    if (!said || !Array.isArray(t?.clips) || !t.clips.every(ok) || !(t.markers || []).every(Number.isFinite)) throw new Error('This project has invalid clip data, so it was not loaded.');
    return t;
  }
  // Keep the same source ranges in a clip and in its linked audio, so they stay in sync.
  function keep(t, id, ranges) {
    const c = t.clips.find(o => o.id === id);
    if (!c?.link) return keepOne(t, id, ranges);
    let next = t;
    const made = [];
    for (const o of group(t, [id])) {
      const first = next.nextId, after = keepOne(next, o.id, ranges);
      if (after !== next) made.push(after.clips.filter(x => x.id >= first).map(x => x.id));
      next = after;
    }
    const link = new Map(made.flatMap(ids => ids.map((x, i) => [x, made[0][i]])));
    return { ...next, clips: next.clips.map(x => link.has(x.id) ? { ...x, link: link.get(x.id) } : x) };
  }
  // Keep only the given source ranges of a clip and close the gaps on its track.
  function keepOne(t, id, ranges) {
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
  // Put a marker where each source time inside this clip lands on the timeline.
  const markSource = (t, id, times) => {
    const c = t.clips.find(o => o.id === id);
    if (!c) return t;
    const next = times.filter(s => s > c.in && s < c.out).reduce((n, s) => mark(n, c.start + s - c.in), t);
    return next.markers.length === t.markers.length ? t : next;
  };
  // Transcripts are kept per file in source time, so captions follow every cut and move.
  const setTranscript = (t, path, lines) => ({ ...t, transcripts: { ...t.transcripts, [path]: lines } });
  const editCaption = (t, path, i, text) => {
    const lines = t.transcripts?.[path];
    if (!lines?.[i] || lines[i][2] === text) return t;
    return setTranscript(t, path, lines.map((l, n) => (n === i ? [l[0], l[1], text] : l)));
  };
  // [start, end, text] in timeline time, for every clip that can be heard.
  const captions = t => t.clips.filter(c => !c.fx.muted && t.transcripts?.[c.path]).flatMap(c => t.transcripts[c.path]
    .filter(([a, b, text]) => text && b > c.in && a < c.out)
    .map(([a, b, text]) => [c.start + Math.max(a, c.in) - c.in, c.start + Math.min(b, c.out) - c.in, text]))
    .sort((x, y) => x[0] - y[0]);
  // Point every clip that uses a missing file at its replacement.
  const relink = (t, path, m) => ({ ...t, ...(t.transcripts?.[path] && { transcripts: { ...t.transcripts, [m.path]: t.transcripts[path] } }), clips: t.clips.map(c => c.path === path
    ? { ...c, path: m.path, name: m.name, duration: m.duration, out: Math.min(c.out, m.duration) } : c) });
  // Volume keyframes are stored in source time, so split and trim keep them in place.
  function volumeAt(c, at) {
    if (c.fx.muted) return 0;
    const keys = c.fx.volumeKeys, s = c.in + at - c.start;
    if (!keys?.length) return c.fx.volume ?? 1;
    const i = keys.findIndex(k => k[0] > s);
    if (i === 0) return keys[0][1];
    if (i < 0) return keys.at(-1)[1];
    const [a, va] = keys[i - 1], [b, vb] = keys[i];
    return va + (vb - va) * (s - a) / (b - a);
  }
  function setKey(t, id, at, value) {
    const c = t.clips.find(o => o.id === id);
    if (!c || at < c.start - 1e-6 || at > c.start + len(c) + 1e-6) return t;
    const s = +(c.in + at - c.start).toFixed(3);
    const keys = [...(c.fx.volumeKeys || []).filter(k => Math.abs(k[0] - s) > 0.05), [s, value]].sort((a, b) => a[0] - b[0]);
    return keys.length > 20 ? t : change(t, id, { fx: { ...c.fx, volumeKeys: keys } });
  }
  // Slip: show a different part of the source without moving the clip.
  function slip(t, id, by) {
    return linked(t, id, (n, c) => change(n, c.id, { in: +(c.in + by).toFixed(6), out: +(c.out + by).toFixed(6) }));
  }
  // Roll: move the cut between this clip and the one touching its end.
  function roll(t, id, by) {
    const a = t.clips.find(o => o.id === id);
    const b = a && t.clips.find(o => o !== a && o.track === a.track && Math.abs(o.start - a.start - len(a)) < 1e-3);
    if (!b || a.link || b.link) return t;
    const left = { ...a, out: a.out + by }, right = { ...b, start: b.start + by, in: b.in + by };
    if (left.out > a.duration + 1e-6 || right.in < -1e-6 || len(left) < MIN || len(right) < MIN) return t;
    right.in = Math.max(0, right.in);
    return { ...t, clips: t.clips.map(o => o === a ? left : o === b ? right : o) };
  }
  // The given clips plus everything linked to them.
  function group(t, ids) {
    const links = new Set(t.clips.filter(c => ids.includes(c.id) && c.link).map(c => c.link));
    return t.clips.filter(c => ids.includes(c.id) || links.has(c.link));
  }
  const removeMany = (t, ids) => {
    const gone = group(t, ids);
    return gone.length ? { ...t, clips: t.clips.filter(c => !gone.includes(c)) } : t;
  };
  // Move a group by the distance the dragged clip moved. All of it fits, or nothing moves.
  function moveGroup(t, ids, id, start, track) {
    const all = group(t, [...ids, id]), lead = all.find(c => c.id === id);
    if (!lead || (track && track[0] !== lead.track[0])) return t;
    const by = Math.max(0, start) - lead.start;
    const moved = all.map(c => ({ ...c, start: c.start + by, track: c === lead && track ? track : c.track }));
    const next = { ...t, clips: [...t.clips.filter(c => !all.includes(c)), ...moved] };
    return moved.some(c => c.start < -1e-6 || clash(next, c)) ? t : next;
  }
  // Put a video clip's sound on its own audio track and mute the original.
  function detach(t, id) {
    const c = t.clips.find(o => o.id === id);
    if (!c || c.track[0] !== 'V' || c.fx.muted) return t;
    const copy = { ...c, id: t.nextId, link: c.id, fx: c.fx.volumeKeys ? { volumeKeys: c.fx.volumeKeys } : { volume: c.fx.volume ?? 1 } };
    let base = t, track = tracks(t).find(n => n[0] === 'A' && !clash(t, { ...copy, track: n }));
    if (!track) { base = addTrack(t, 'A'); track = base.tracks.at(-1); }
    return { ...base, nextId: t.nextId + 1, clips: [...base.clips.map(o => o.id === id ? { ...o, link: c.id, fx: { ...o.fx, muted: true } } : o), { ...copy, track }] };
  }
  // Split a clip and its linked partners together; the right halves form their own link.
  function splitLinked(t, id, at) {
    let next = split(t, id, at);
    if (next === t) return t;
    const link = t.nextId, first = next.clips.at(-1);
    if (!first.link) return next;
    const right = [first.id];
    for (const o of group(t, [id]).filter(o => o.id !== id)) {
      const after = split(next, o.id, at);
      if (after !== next) { right.push(after.clips.at(-1).id); next = after; }
    }
    return { ...next, clips: next.clips.map(c => right.includes(c.id) ? { ...c, link } : c) };
  }
  // Trim an edge to a time and close the space; later clips on the same tracks follow.
  function rippleTrim(t, id, edge, at) {
    const c = t.clips.find(o => o.id === id);
    if (!c) return t;
    const by = edge === 'start' ? at - c.start : c.start + len(c) - at;
    if (by <= 0) return t;
    const next = (edge === 'start' ? trimStart : trimEnd)(t, id, at);
    if (next === t) return t;
    const own = group(t, [id]);
    const later = group(t, t.clips.filter(o => own.some(g => g !== o && g.track === o.track && o.start >= g.start + len(g) - 1e-6)).map(o => o.id));
    const moving = new Set([...later, ...(edge === 'start' ? own : [])].map(o => o.id));
    const result = { ...next, clips: next.clips.map(o => moving.has(o.id) ? { ...o, start: o.start - by } : o) };
    return result.clips.some(o => o.start < -1e-6 || clash(result, o)) ? t : result;
  }
  // Slide: move a clip between its two touching neighbours, which grow and shrink to suit.
  function slide(t, id, by) {
    const c = t.clips.find(o => o.id === id);
    if (!c || c.link) return t;
    const same = t.clips.filter(o => o !== c && o.track === c.track), near = (x, y) => Math.abs(x - y) < 1e-3;
    const a = same.find(o => near(o.start + len(o), c.start)), b = same.find(o => near(o.start, c.start + len(c)));
    if (!a || !b || a.link || b.link) return t;
    const left = { ...a, out: a.out + by }, right = { ...b, start: b.start + by, in: b.in + by };
    if (left.out > a.duration + 1e-6 || right.in < -1e-6 || len(left) < MIN || len(right) < MIN) return t;
    right.in = Math.max(0, right.in);
    return { ...t, clips: t.clips.map(o => o === a ? left : o === b ? right : o === c ? { ...c, start: c.start + by } : o) };
  }
  // Zoom/position keyframes: [source time, zoom, x, y], with x and y from 0 to 1.
  function motionAt(c, at) {
    const keys = c.fx.motion, s = c.in + at - c.start;
    if (!keys?.length) return [1, 0.5, 0.5];
    const i = keys.findIndex(k => k[0] > s);
    if (i <= 0) return keys.at(i).slice(1);
    const a = keys[i - 1], b = keys[i], f = (s - a[0]) / (b[0] - a[0]);
    return [1, 2, 3].map(n => a[n] + (b[n] - a[n]) * f);
  }
  function setMotion(t, id, at, value) {
    const c = t.clips.find(o => o.id === id);
    if (!c || at < c.start - 1e-6 || at > c.start + len(c) + 1e-6) return t;
    const s = +(c.in + at - c.start).toFixed(3);
    const keys = [...(c.fx.motion || []).filter(k => Math.abs(k[0] - s) > 0.05), [s, ...value]].sort((a, b) => a[0] - b[0]);
    return keys.length > 20 ? t : change(t, id, { fx: { ...c.fx, motion: keys } });
  }
  // Seconds as HH:MM:SS:FF.
  function timecode(seconds, fps = 30) {
    const frames = Math.round(seconds * fps), s = Math.floor(frames / fps);
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60, frames % fps].map(n => String(n).padStart(2, '0')).join(':');
  }
  const history = now => ({ past: [], now, future: [] });
  const commit = (h, next) => next === h.now ? h : { past: [...h.past.slice(-99), h.now], now: next, future: [] };
  const undo = h => h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1), future: [h.now, ...h.future] } : h;
  const redo = h => h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h;
  const api = { captions, setTranscript, editCaption, local, check, create, len, end, add, change, move, trimStart, trimEnd, split, merge, remove, rippleRemove, trimRange, snap, paste, editMarker, removeMarker, keep, mark, markSource, relink, timecode, history, commit, undo, redo, tracks, addTrack, volumeAt, setKey, slip, roll, group, removeMany, moveGroup, detach, splitLinked, rippleTrim, slide, motionAt, setMotion };
  if (typeof module === 'object') module.exports = api; else root.Timeline = api;
})(this);
