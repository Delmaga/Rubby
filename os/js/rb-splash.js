/* ==========================================================================
   RUBBY OS — thème Rubby « Splash » : interface liquide
   • Barre des tâches en liquide (bords qui ondulent, gouttes qui flottent,
     bulle qui monte sous l'icône survolée) — filtre « gooey ».
   • Barres de titre qui dégoulinent, menus et notifications en gouttes.
   • Fond d'écran : grande éclaboussure (dessin original) animée.
   • Ouverture d'appli : l'éclaboussure jaillit puis devient la fenêtre.
   • Clic : petites gouttes projetées.
   ========================================================================== */
{
const N = window.NOVA, R = window.RT;
const on = () => N.settings.data && N.settings.data.look.skin === 'rubby' && N.settings.data.look.theme !== 'minuit';
const anim = () => N.settings.get('look.anim') && !R.reduced;
let gid = 0;

/* éclaboussure : dessin original (corps, doigts, reflets, gouttes) */
const SPLASH = 'M14 128C6 104 10 70 36 54C60 40 86 54 110 44C134 34 146 16 166 18C184 20 182 40 164 47C152 52 140 56 146 66C152 77 172 70 180 82C188 95 166 104 150 95C138 88 130 80 116 84C102 88 106 100 93 104C80 108 72 95 61 93C49 91 43 104 39 118C36 130 30 142 22 140C17 139 15 134 14 128Z';
const HI = ['M30 112C28 94 34 74 52 66C60 63 62 70 56 74C44 82 40 96 40 110C40 118 31 120 30 112Z', 'M96 58C110 54 124 46 134 38C140 34 146 40 140 44C128 52 114 60 100 63C93 64 90 60 96 58Z', 'M150 84C158 86 166 88 170 85C174 83 176 87 172 90C166 94 156 93 150 90C146 88 146 83 150 84Z', 'M158 26C163 23 170 24 171 28C172 31 168 32 165 30C162 29 157 30 158 26Z'];
const DROPS = [[184, 6, 6], [194, 38, 8], [176, 60, 4.5], [134, 108, 3.5], [66, 70, 3], [200, 12, 3]];
N.splashSVG = (cls = '') => { const id = 'rbs' + (++gid);
  return `<svg class="rb-svg ${cls}" viewBox="0 0 210 150" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--liq1)"/><stop offset=".55" style="stop-color:var(--liq2)"/><stop offset="1" style="stop-color:var(--liq3)"/></linearGradient></defs>
    <path d="${SPLASH}" fill="url(#${id})"/><path d="${SPLASH}" fill="none" stroke="var(--liq3)" stroke-width="2" opacity=".35"/>${HI.map(h => `<path d="${h}" fill="#fff" opacity=".42"/>`).join('')}
    ${DROPS.map(([x, y, r], i) => `<g class="dp" style="--i:${i}"><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/><circle cx="${x - r * .35}" cy="${y - r * .35}" r="${r * .32}" fill="#fff" opacity=".6"/></g>`).join('')}</svg>`; };

/* filtre gooey (fusion des gouttes) */
function defs() { if (document.getElementById('rbGooDefs')) return; const d = document.createElement('div'); d.id = 'rbGooDefs'; d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  d.innerHTML = `<svg width="0" height="0"><filter id="rbGoo" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" result="g"/><feComposite in="SourceGraphic" in2="g" operator="atop"/></filter></svg>`; document.body.appendChild(d); }
defs();

/* ---------- barre des tâches liquide ---------- */
const DROPSPEC = () => Array.from({ length: 9 }, (_, i) => ({ s: 10 + Math.random() * 16, x: 6 + i * 11 + Math.random() * 4, y: Math.random() < .5 ? 10 + Math.random() * 6 : 64 + Math.random() * 6, dx: (Math.random() - .5) * 18, dy: (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 8), t: 2.4 + Math.random() * 2.6 }));
const dropspec = DROPSPEC();
function liquidBar() {
  const bar = document.getElementById('nvBar'); if (!bar) return;
  const want = on() && bar.classList.contains('flottant');
  let l = bar.querySelector(':scope > .rb-liq');
  if (!want) { if (l) l.remove(); bar.querySelectorAll(':scope > .rb-gloss').forEach(x => x.remove()); return; }
  if (l) return;
  l = document.createElement('div'); l.className = 'rb-liq'; l.setAttribute('aria-hidden', 'true');
  l.innerHTML = `<i class="core"></i>${dropspec.map(d => `<i class="d" style="--s:${d.s.toFixed(0)}px;--x:${d.x.toFixed(0)}%;--y:${d.y.toFixed(0)}px;--dx:${d.dx.toFixed(0)}px;--dy:${d.dy.toFixed(0)}px;--t:${d.t.toFixed(1)}s"></i>`).join('')}<i class="hov"></i>`;
  bar.prepend(l);
  const sh = document.createElement('i'); sh.className = 'rb-gloss'; sh.innerHTML = '<b></b><b></b><b></b>'; bar.prepend(sh);
}
document.addEventListener('pointermove', e => {
  if (!on()) return; const bar = document.getElementById('nvBar'), l = bar && bar.querySelector('.rb-liq'); if (!l) return;
  const b = e.target.closest && e.target.closest('#nvBar .nv-tb'); l.classList.toggle('on', !!b);
  if (b) { const r = bar.getBoundingClientRect(), br = b.getBoundingClientRect(); l.style.setProperty('--hx', ((br.left + br.width / 2 - r.left) / N.scale + 18) + 'px'); }
}, { passive: true });

/* ---------- barres de titre qui dégoulinent ---------- */
function drip(w) {
  if (!w || !w.el || w.el.querySelector('.rb-ttl')) return; const tt = w.el.querySelector('.nv-tt'); if (!tt) return;
  const l = document.createElement('div'); l.className = 'rb-ttl'; l.setAttribute('aria-hidden', 'true');
  const n = 4 + (w.id % 3); l.innerHTML = '<i class="core"></i>' + Array.from({ length: n }, (_, i) => `<i class="dr" style="left:${(8 + i * (84 / n) + Math.random() * 8).toFixed(0)}%;--w:${(12 + Math.random() * 12).toFixed(0)}px;--h:${(14 + Math.random() * 20).toFixed(0)}px;animation-delay:-${(Math.random() * 4).toFixed(1)}s;animation-duration:${(3 + Math.random() * 3).toFixed(1)}s"></i>`).join('') + '<i class="sh"></i>';
  tt.prepend(l);
}
function dripAll() { document.querySelectorAll('.rb-ttl').forEach(x => x.remove()); decorateAll(); }
/* ---------- contours liquides : fenêtres, menus, panneaux, notifications ---------- */
const rnd = (a, b) => a + Math.random() * (b - a);
function liqHTML(kind, w = 600, h = 400) {
  /* Éclaboussure « sobre » : peu de lobes, de tailles très différentes, placés
     surtout près des coins (là où une goutte s'écrase naturellement), quelques
     coulures en bas et 2-3 gouttelettes détachées. Le reste du bord reste lisse. */
  const big = kind === 'win', per = 2 * (w + h);
  const pt = t => { t = ((t % per) + per) % per; if (t < w) return [t, 0]; if (t < w + h) return [w, t - w]; if (t < 2 * w + h) return [2 * w + h - t, h]; return [0, per - t]; };
  const corners = [0, w, w + h, 2 * w + h];
  const n = big ? Math.max(4, Math.min(7, Math.round(per / 420))) : kind === 'small' ? 2 : 3;
  const used = [];
  const lobes = Array.from({ length: n }, (_, i) => {
    let t; const nearCorner = i < (big ? 2 : 1);
    for (let k = 0; k < 12; k++) { t = nearCorner ? corners[Math.floor(rnd(0, 4))] + rnd(-.06, .06) * per : rnd(0, per); if (used.every(u => Math.min(Math.abs(u - t), per - Math.abs(u - t)) > per / (n + 2))) break; }
    used.push(t); const [x, y] = pt(t);
    const sz = nearCorner ? rnd(big ? 70 : 34, big ? 104 : 48) : rnd(big ? 30 : 18, big ? 62 : 30);
    const off = rnd(.08, .3) * sz; const nx = x <= 1 ? -off : x >= w - 1 ? off : 0, ny = y <= 1 ? -off : y >= h - 1 ? off : 0;
    /* petite gouttelette satellite à côté des gros lobes */
    const sat = sz > 60 ? `<i class="fd" style="left:${((x + nx * 2.2) / w * 100).toFixed(2)}%;top:${((y + ny * 2.2) / h * 100).toFixed(2)}%;--s:${rnd(9, 15).toFixed(0)}px;animation-delay:-${rnd(0, 4).toFixed(1)}s"></i>` : '';
    return `<i class="b" style="left:${(x / w * 100).toFixed(2)}%;top:${(y / h * 100).toFixed(2)}%;--s:${sz.toFixed(0)}px;--nx:${nx.toFixed(0)}px;--ny:${ny.toFixed(0)}px;animation-delay:-${rnd(0, 5).toFixed(1)}s;animation-duration:${rnd(5, 8).toFixed(1)}s"></i>` + sat;
  }).join('');
  const drops = Array.from({ length: big ? 2 : 1 }, () => `<i class="fd" style="left:${rnd(15, 85).toFixed(0)}%;top:calc(100% + ${rnd(26, 40).toFixed(0)}px);--s:${rnd(7, big ? 13 : 9).toFixed(0)}px;animation-delay:-${rnd(0, 4).toFixed(1)}s"></i>`).join('');
  const drips = big ? Array.from({ length: 2 }, (_, i) => `<i class="dr3" style="left:${(i ? rnd(58, 88) : rnd(12, 42)).toFixed(0)}%;--w:${rnd(16, 24).toFixed(0)}px;--h:${rnd(26, 44).toFixed(0)}px;animation-delay:-${rnd(0, 4).toFixed(1)}s;animation-duration:${rnd(4, 7).toFixed(1)}s"></i>`).join('') : '';
  return `<div class="box"><i class="core"></i>${lobes}${drops}${drips}</div><i class="gl"></i><i class="gl2"></i>`;
}
const SEL = '.nv-win,.nv-start.on,.nv-pop.on,.nv-toast,.nv-ctx,.nv-dlg';
function decorate(el) {
  if (el.querySelector(':scope > .rb-wl')) return;
  const kind = el.classList.contains('nv-win') ? 'win' : el.matches('.nv-toast,.nv-ctx') ? 'small' : 'panel';
  const d = document.createElement('div'); d.className = 'rb-wl ' + kind; d.setAttribute('aria-hidden', 'true'); d.innerHTML = liqHTML(kind, el.offsetWidth || 600, el.offsetHeight || 400); d.dataset.w = el.offsetWidth; el.prepend(d);
}
function redecorate(el) { const d = el.querySelector(':scope > .rb-wl'); if (d && Math.abs((+d.dataset.w || 0) - el.offsetWidth) > 160) { d.remove(); decorate(el); } }
function decorateAll() {
  const sc = document.getElementById('nvScreen'); if (!sc) return;
  if (!on()) { sc.querySelectorAll('.rb-wl').forEach(x => x.remove()); return; }
  sc.querySelectorAll(SEL).forEach(el => { if (!el.classList.contains('full')) { decorate(el); redecorate(el); } });
}
let decT = 0; const decSoon = () => { cancelAnimationFrame(decT); decT = requestAnimationFrame(decorateAll); };

/* ---------- fond d'écran éclaboussure ---------- */
function wall() {
  const w = document.getElementById('nvWall'); if (!w) return; let s = w.querySelector('.rb-wsplash');
  const want = on() && N.settings.get('look.wall').type === 'preset' && N.settings.get('look.wall').i === 0;
  if (!want) { if (s) s.remove(); return; } if (s) return;
  s = document.createElement('div'); s.className = 'rb-wsplash'; s.innerHTML = N.splashSVG('big') + N.splashSVG('small'); w.appendChild(s);
}

/* ---------- éclaboussure à l'ouverture ---------- */
function burst(w) {
  const s = document.getElementById('nvScreen'); if (!s) return; const r = w.el.getBoundingClientRect(), sr = s.getBoundingClientRect(), k = N.scale || 1;
  const b = document.createElement('div'); b.className = 'rb-burst'; b.style.left = ((r.left + r.width / 2 - sr.left) / k) + 'px'; b.style.top = ((r.top + r.height / 2 - sr.top) / k) + 'px';
  b.style.setProperty('--liq2', w.app.color || 'var(--acc)'); b.innerHTML = N.splashSVG() + Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + Math.random() * .4, d = 120 + Math.random() * 140; return `<i style="--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d * .7).toFixed(0)}px;--s:${(8 + Math.random() * 14).toFixed(0)}px"></i>`; }).join('');
  s.appendChild(b); setTimeout(() => b.remove(), 900);
}
const baseOpen = N.wm.open.bind(N.wm);
N.wm.open = (id, args) => {
  const ex = N.apps[id] && N.apps[id].single && N.wm.wins.find(x => x.app.id === id);
  const w = baseOpen(id, args); if (!w) return w; if (on()) decorate(w.el);
  if (!ex && on() && anim() && N.settings.get('look.splash') !== false && id !== 'run' && N.storage.get('setup', false)) {
    burst(w); w.el.classList.remove('nv-open'); w.el.classList.add('rb-pop'); setTimeout(() => w.el.classList.remove('rb-pop'), 800);
  }
  return w;
};

/* ---------- gouttes au clic ---------- */
document.addEventListener('pointerdown', e => {
  if (!on() || !anim()) return; const s = document.getElementById('nvScreen'); if (!s || !s.contains(e.target)) return;
  if (!e.target.closest('.nv-tb,.nv-btn,.nv-di,.nv-sg button,.nv-side button,.rl2-nav button')) return;
  const sr = s.getBoundingClientRect(), k = N.scale || 1, x = (e.clientX - sr.left) / k, y = (e.clientY - sr.top) / k;
  for (let i = 0; i < 7; i++) { const d = document.createElement('i'); d.className = 'rb-drop'; const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 30 + Math.random() * 50; d.style.cssText = `left:${x}px;top:${y}px;--x:${(Math.cos(a) * v).toFixed(0)}px;--y:${(Math.sin(a) * v).toFixed(0)}px;--s:${(5 + Math.random() * 7).toFixed(0)}px`; s.appendChild(d); setTimeout(() => d.remove(), 750); }
}, true);

/* ---------- maintien (la barre et les fenêtres sont redessinées souvent) ---------- */
let mo = null;
function refresh() { defs(); liquidBar(); dripAll(); wall(); const sc = document.getElementById('nvScreen'); if (sc) { sc.classList.toggle('rb-liquid', on()); sc.classList.toggle('liq-rubis', N.settings.get('look.liq') === 'rubis'); } }
function watch() { const bar = document.getElementById('nvBar'); if (!bar) return; if (mo) mo.disconnect(); mo = new MutationObserver(() => { if (on() && !bar.querySelector(':scope > .rb-liq')) liquidBar(); }); mo.observe(bar, { childList: true }); refresh(); }
let mo2 = null;
function watchScreen() { const sc = document.getElementById('nvScreen'); if (!sc) return; if (mo2) mo2.disconnect(); mo2 = new MutationObserver(ms => { if (on() && ms.some(m => [...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1 && !n.classList.contains('rb-wl') && !n.classList.contains('rb-drop') && !n.classList.contains('rb-xpf')))) decSoon(); }); mo2.observe(sc, { childList: true, subtree: true }); decorateAll(); }
N.on('booted', () => { watch(); watchScreen(); }); N.on('settings', () => setTimeout(refresh, 20)); N.on('wm', decSoon); document.addEventListener('click', () => setTimeout(decSoon, 30), true);
setTimeout(watchScreen, 400);
setTimeout(watch, 300);
}
