const EFFECTS = ['cinematic', 'loudness'];

function inspect() {
  const c = clip();
  $('info').textContent = c
    ? `${c.name} on ${c.track}. Starts ${c.start.toFixed(2)} s, lasts ${T.len(c).toFixed(2)} s (source ${c.in.toFixed(2)} to ${c.out.toFixed(2)}).`
    : 'Select a clip on the timeline.';
  for (const key of EFFECTS) {
    $(key).disabled = c?.track !== 'V1';
    $(key).checked = !!c?.fx[key];
  }
}

for (const key of EFFECTS) {
  $(key).onchange = () => {
    const c = clip();
    if (c) apply(T.change(tl(), c.id, { fx: { ...c.fx, [key]: $(key).checked } }));
  };
}
