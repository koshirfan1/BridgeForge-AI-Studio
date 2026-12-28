function list() {
  $('list').replaceChildren(...clips.map(c => {
    const b = document.createElement('button');
    b.className = 'clip' + (c === clip ? ' on' : '');
    b.textContent = `${c.name} (${c.duration.toFixed(1)} s${c.width ? `, ${c.width}×${c.height}` : ''})`;
    b.onclick = () => select(c);
    return b;
  }));
}

function select(c) {
  clip = c; proposal = null;
  $('notes').replaceChildren(); $('apply').hidden = true;
  const still = /\.(jpe?g|png)$/i.test(c.path);
  $('video').hidden = still; $('image').hidden = !still;
  $('video').src = still ? '' : c.url; $('image').src = still ? c.url : '';
  list(); draw();
}
