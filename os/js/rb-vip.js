/* ==========================================================================
   RUBBY OS — VIP : écran de lancement des applications (thème Rubby),
   rebond des icônes au lancement selon le style, dispositions d'ancrage
   (style Windows) au survol du bouton Agrandir.
   ========================================================================== */
{
const N = window.NOVA, esc = N.esc, R = window.RT;
const skin = () => (N.settings.data && N.settings.data.look.skin) || 'rubby';
const anim = () => N.settings.get('look.anim') && !R.reduced;
let busy = false;
function splash(id, done) {
  const s = document.getElementById('nvScreen'); if (!s || busy) return done();
  busy = true; const a = N.apps[id], name = N.appName(id), d = 900;
  const el = document.createElement('div'); el.className = 'rb-splashscr'; el.style.setProperty('--sc', a.color || '#ff3d6e'); el.style.setProperty('--d', d + 'ms');
  el.innerHTML = `<div class="rb-sp"><div class="ic">${N.appIcon(id, 118)}</div><h1>${[...name].map((c, i) => `<span style="animation-delay:${.18 + i * .03}s">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')}</h1><i class="bar"><i></i></i><small>Rubby OS</small></div>`;
  s.appendChild(el); N.sound.play('click');
  setTimeout(() => { el.classList.add('out'); done(); setTimeout(() => { el.remove(); busy = false; }, 340); }, d);
}
const baseOpen = N.wm.open.bind(N.wm);
N.wm.open = (id, args) => {
  const ex = N.apps[id] && N.apps[id].single && N.wm.wins.find(w => w.app.id === id);
  const w = baseOpen(id, args); if (!w || ex) return w;
  const sk = skin();
  if (sk === 'rubby' && anim() && N.settings.get('look.splashscr') === true && !['run'].includes(id) && N.storage.get('setup', false)) {
    w.el.classList.add('rb-hold');
    splash(id, () => { w.el.classList.remove('rb-hold', 'nv-open'); void w.el.offsetWidth; w.el.classList.add('rb-reveal'); setTimeout(() => w.el.classList.remove('rb-reveal'), 600); });
  }
  if (anim()) requestAnimationFrame(() => { const b = document.querySelector(`#nvBar [data-app="${id}"],#nvDock [data-app="${id}"]`); if (!b) return; const c = sk === 'mac' ? 'rb-bounce' : sk === 'linux' ? 'rb-pulse' : 'rb-jump'; b.classList.remove(c); void b.offsetWidth; b.classList.add(c); setTimeout(() => b.classList.remove(c), 1100); });
  return w;
};
/* Système : un trait horizontal qui s'étire, puis la fenêtre s'ouvre à la verticale */
const baseOpen2 = N.wm.open.bind(N.wm);
N.wm.open = (id, args) => { const ex = N.apps[id] && N.apps[id].single && N.wm.wins.find(w => w.app.id === id); const w = baseOpen2(id, args); if (w && !ex && skin() === 'systeme' && anim()) { const l = document.createElement('i'); l.className = 'rb-sysline'; l.setAttribute('aria-hidden', 'true'); w.el.appendChild(l); setTimeout(() => l.remove(), 900); } return w; };
/* Système : cadre holographique (rails lumineux, équerres, texture) sur les fenêtres et panneaux */
const HOLO = '<i class="h-in"></i><i class="h-rt"></i><i class="h-rb"></i><i class="h-rl"></i><i class="h-rr"></i><i class="h-c c1"></i><i class="h-c c2"></i><i class="h-c c3"></i><i class="h-c c4"></i><i class="h-n n1"></i><i class="h-n n2"></i><i class="h-n n3"></i><i class="h-tx"></i>';
function holoAll() { const sc = document.getElementById('nvScreen'); if (!sc) return; const on = false;   /* plus de cadre lumineux (demande : pas de lumière bleue) */
  sc.querySelectorAll('.rb-holo').forEach(h => { if (!on) h.remove(); }); if (!on) return;
  sc.querySelectorAll('.nv-win,.nv-start.on,.nv-pop.on,.nv-dlg,.rb-syswin,.nv-toast').forEach(el => { if (el.querySelector(':scope > .rb-holo')) return; const h = document.createElement('div'); h.className = 'rb-holo'; h.setAttribute('aria-hidden', 'true'); h.innerHTML = HOLO; el.prepend(h); }); }
let hT = 0; const holoSoon = () => { cancelAnimationFrame(hT); hT = requestAnimationFrame(holoAll); };
N.on('wm', holoSoon); N.on('settings', () => setTimeout(holoAll, 30)); N.on('booted', () => { holoAll(); const sc = document.getElementById('nvScreen'); if (sc) new MutationObserver(ms => { if (skin() === 'systeme' && ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && !n.classList.contains('rb-holo')))) holoSoon(); }).observe(sc, { childList: true, subtree: true }); });
document.addEventListener('click', () => setTimeout(holoSoon, 30), true);
/* bureau : quand la barre change de place (ex. barre verticale Linux), on replace les icônes */
let lastLay = null;
N.on('settings', ({ path }) => { if (path !== '*' && !String(path).startsWith('bar')) return; const l = N.settings.get('bar.layout'); if (lastLay !== null && l !== lastLay && N.shell.resetPos) N.shell.resetPos(); lastLay = l; });
N.on('booted', () => { lastLay = N.settings.get('bar.layout'); });
/* dispositions d'ancrage (style Windows) */
let snapT = 0;
document.addEventListener('pointerover', e => {
  if (skin() !== 'win') return; const b = e.target.closest && e.target.closest('.nv-tt [data-w="max"]'); if (!b) return;
  clearTimeout(snapT); snapT = setTimeout(() => {
    const winEl = b.closest('.nv-win'), w = N.wm.wins.find(x => x.el === winEl); if (!w || winEl.querySelector('.rb-snap')) return;
    const L = [['1fr 1fr', [[1, 1], [2, 1]]], ['2fr 1fr', [[1, 1], [2, 1]]], ['1fr 1fr 1fr', [[1, 1], [2, 1], [3, 1]]], ['1fr 1fr', [[1, 1, 2], [2, 1], [2, 2]]]];
    const f = document.createElement('div'); f.className = 'rb-snap';
    f.innerHTML = L.map((l, li) => `<button aria-label="Disposition ${li + 1}"><div style="grid-template-columns:${l[0]};grid-template-rows:${li === 3 ? '1fr 1fr' : '1fr'}">${l[1].map((z, zi) => `<i data-snap="${li}-${zi}" style="grid-column:${z[0]};grid-row:${z[1]}${z[2] ? ' / span 2' : ''}"></i>`).join('')}</div></button>`).join('');
    winEl.appendChild(f);
    const close = () => f.remove(); f.addEventListener('pointerleave', close); winEl.querySelector('.nv-tt').addEventListener('pointerleave', ev => { if (!f.contains(ev.relatedTarget)) setTimeout(() => { if (!f.matches(':hover')) close(); }, 250); }, { once: true });
    f.addEventListener('click', ev => { const z = ev.target.closest('[data-snap]'); if (!z) return; const [li, zi] = z.dataset.snap.split('-').map(Number), A = N.wm.area();
      const R2 = [[[0, 0, .5, 1], [.5, 0, .5, 1]], [[0, 0, .667, 1], [.667, 0, .333, 1]], [[0, 0, .333, 1], [.333, 0, .334, 1], [.667, 0, .333, 1]], [[0, 0, .5, 1], [.5, 0, .5, .5], [.5, .5, .5, .5]]][li][zi];
      if (w.max) N.wm.toggleMax(w, false); w.prev = { l: winEl.style.left, t: winEl.style.top, w: winEl.style.width, h: winEl.style.height };
      Object.assign(winEl.style, { left: A.x + A.w * R2[0] + 'px', top: A.y + A.h * R2[1] + 'px', width: A.w * R2[2] + 'px', height: A.h * R2[3] + 'px' }); w.emit('resize'); close(); });
  }, 450);
}, true);
document.addEventListener('pointerout', e => { if (e.target.closest && e.target.closest('.nv-tt [data-w="max"]')) clearTimeout(snapT); }, true);
}
