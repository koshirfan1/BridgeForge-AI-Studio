// Speed change and multicam assembly. No imports, so they are easy to test.
export function speedArgs(input, output, speed, audio, from, to) {
  if (!(speed >= 0.25 && speed <= 4)) throw new Error('speed must be 0.25 to 4.');
  const tempo = speed < 0.5 ? `atempo=0.5,atempo=${speed * 2}` : `atempo=${speed}`;
  return ['-n', '-v', 'error', '-ss', String(from), '-t', String(to - from), '-i', input,
    '-vf', `setpts=(PTS-STARTPTS)/${speed},fps=30`, ...(audio ? ['-af', tempo] : []),
    '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', output];
}

// cameras: [{path, name, duration, offset}]; offset is where shared time 0 sits in that file.
// cuts: [[time, camera]] in shared time. Sound runs unbroken from camera 0.
export function multicam(timeline, cameras, cuts, end) {
  if (timeline.clips.length) throw new Error('Multicam needs an empty timeline.');
  if (cuts[0]?.[0] !== 0) throw new Error('The first cut must be at time 0.');
  let id = timeline.nextId;
  const clip = (track, n, from, to, fx) => {
    const c = cameras[n];
    if (!c) throw new Error('Unknown camera: ' + n);
    const a = from + c.offset, b = to + c.offset;
    if (!(a >= 0 && b <= c.duration + 0.05 && b - a >= 0.1)) throw new Error(`Camera ${n} has no footage for ${from} to ${to}.`);
    return { id: id++, track, path: c.path, name: c.name, start: from, in: a, out: Math.min(b, c.duration), duration: c.duration, fx };
  };
  const clips = cuts.map(([at, n], i) => clip('V1', n, at, i + 1 < cuts.length ? cuts[i + 1][0] : end, { muted: true }));
  clips.push(clip('A1', 0, 0, end, {}));
  return { ...timeline, clips, nextId: id };
}
