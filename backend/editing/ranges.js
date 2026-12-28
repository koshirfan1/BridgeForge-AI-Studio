// Parts to keep: the trimmed range minus silences (0.15 s breathing room).
module.exports = function keepRanges(duration, edit) {
  let at = edit.in || 0;
  const end = edit.out || duration;
  const keep = [];
  for (const [a, b] of edit.silences || []) {
    const s = a + 0.15, e = b - 0.15;
    if (e <= s || e <= at || s >= end) continue;
    if (s > at) keep.push([at, s]);
    at = e;
  }
  if (end > at) keep.push([at, end]);
  return keep;
};
