// Amber is kept, dark is cut.
function draw() {
  $('line').querySelectorAll('i').forEach(n => n.remove());
  if (!clip?.duration) return;
  const e = clip.edit;
  const cuts = [...(e.silences || []), [0, e.in || 0], [e.out || clip.duration, clip.duration]];
  for (const [a, b] of cuts) {
    const i = document.createElement('i');
    i.style.left = a / clip.duration * 100 + '%';
    i.style.width = (b - a) / clip.duration * 100 + '%';
    $('line').append(i);
  }
}

$('in').onclick = () => { if (clip) { clip.edit.in = $('video').currentTime; draw(); } };
$('out').onclick = () => { if (clip) { clip.edit.out = $('video').currentTime; draw(); } };
$('reset').onclick = () => { if (clip) { clip.edit = {}; draw(); } };
$('video').ontimeupdate = () => { $('head').style.left = $('video').currentTime / clip?.duration * 100 + '%'; };
$('line').onclick = e => {
  if (clip?.duration) $('video').currentTime = (e.clientX - $('line').getBoundingClientRect().left) / $('line').clientWidth * clip.duration;
};
