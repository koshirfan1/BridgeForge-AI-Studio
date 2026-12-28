const $ = id => document.getElementById(id);
let clips = [], clip = null, file = null, proposal = null;

async function job(label, fn) {
  $('status').textContent = label + '…';
  document.querySelectorAll('button').forEach(b => b.disabled = true);
  try { $('status').textContent = (await fn()) || ''; }
  catch (e) { $('status').textContent = e.message; }
  document.querySelectorAll('button').forEach(b => b.disabled = false);
}
