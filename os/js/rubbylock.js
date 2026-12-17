/* Rubby OS — écran de verrouillage Rubby (après une veille) : code à chiffres devant le PC, passe-droit pour le téléphone relié */
(() => {
  const N = window.NOVA || {}, RN = window.rubbyNative; if (!RN || !RN.rlock) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let el = null, code = '', clockT = null, waitT = null, state = { show: false };
  const name = () => { try { const p = N.account && N.account.profile; return (p && (p.display_name || p.username)) || ''; } catch (e) { return ''; } };
  function draw() {
    if (!el) return; const d = new Date();
    el.querySelector('[data-t]').textContent = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    el.querySelector('[data-d]').textContent = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    el.querySelector('[data-dots]').innerHTML = Array.from({ length: Math.max(4, code.length) }, (_, i) => `<i class="${i < code.length ? 'on' : ''}"></i>`).join('');
  }
  function msg(t, bad) { const m = el && el.querySelector('[data-m]'); if (m) { m.textContent = t; m.classList.toggle('bad', !!bad); } }
  async function submit() {
    if (code.length < 4) return; const c = code; code = ''; draw();
    let r; try { r = await RN.rlock.try(c); } catch (e) { r = { ok: false }; }
    if (r.ok) return;
    el.querySelector('.rl-card').classList.remove('shake'); void el.offsetWidth; el.querySelector('.rl-card').classList.add('shake');
    if (r.wait > 0) wait(r.wait); else msg((r.left != null ? `Code incorrect (${r.left} essai${r.left > 1 ? 's' : ''} avant une pause)` : 'Code incorrect') + (r.left != null && r.left <= 2 ? ' · le propriétaire est prévenu sur son téléphone' : ''), true);
  }
  function wait(ms) { clearInterval(waitT); const end = Date.now() + ms; const tick = () => { const s = Math.ceil((end - Date.now()) / 1000); if (s <= 0) { clearInterval(waitT); msg('Tape ton code Rubby'); el && el.classList.remove('wait'); return; } el && el.classList.add('wait'); msg(`Trop d’essais : réessaie dans ${s} s`, true); }; tick(); waitT = setInterval(tick, 500); }
  function key(k) { if (el.classList.contains('wait')) return; if (/^\d$/.test(k) && code.length < 8) { code += k; draw(); if (code.length === 8) submit(); } else if (k === 'Backspace') { code = code.slice(0, -1); draw(); } else if (k === 'Enter') submit(); else if (k === 'Escape') { code = ''; draw(); } }
  function show() {
    if (el) return; el = document.createElement('div'); el.className = 'rl-lock'; el.tabIndex = 0;
    el.innerHTML = `<div class="rl-bg"></div><div class="rl-top"><div class="rl-time" data-t></div><div class="rl-date" data-d></div></div>
      <div class="rl-card"><div class="rl-av">${esc((name() || 'R').slice(0, 1).toUpperCase())}</div><b>${esc(name() || 'Rubby OS')}</b><p data-m>Tape ton code Rubby</p><div class="rl-dots" data-dots></div>
      <div class="rl-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '→'].map(k => `<button data-k="${k === '⌫' ? 'Backspace' : k === '→' ? 'Enter' : k}">${k}</button>`).join('')}</div>
      <small>Code oublié ? Prends la main depuis ton téléphone relié (ça déverrouille tout seul), puis change-le dans l’appli Allumage.</small></div>`;
    document.body.appendChild(el); draw(); clockT = setInterval(draw, 10000); requestAnimationFrame(() => el.classList.add('on')); el.focus();
    el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) key(b.dataset.k); el.focus(); });
    el.addEventListener('keydown', e => { e.preventDefault(); e.stopPropagation(); key(e.key); }, true);
    /* rien ne passe à travers : clics, clavier, molette */
    ['pointerdown', 'wheel', 'contextmenu'].forEach(t => el.addEventListener(t, e => { if (!e.target.closest('.rl-card')) e.preventDefault(); e.stopPropagation(); }, { capture: true, passive: false }));
    if (state.wait > 0) wait(state.wait);
  }
  function hide() { if (!el) return; clearInterval(clockT); clearInterval(waitT); const x = el; el = null; code = ''; x.classList.remove('on'); setTimeout(() => x.remove(), 300); }
  /* tant que c’est verrouillé, le clavier ne va nulle part ailleurs */
  document.addEventListener('keydown', e => { if (el && !el.contains(e.target)) { e.preventDefault(); e.stopPropagation(); el.focus(); } }, true);
  RN.rlock.onState(s => { state = s || {}; if (state.show) show(); else hide(); });
  RN.rlock.get().then(s => { if (s && s.show) { state = s; show(); } }).catch(() => {});
  N.rlock = { now: () => RN.rlock.now(), get: () => RN.rlock.get(), set: (c, on) => RN.rlock.set(c, on) };
})();
