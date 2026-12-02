/* ==========================================================================
   NOVA WM — gestionnaire de fenêtres
   Simulé : fenêtres HTML positionnées dans l'écran logique (coordonnées
   indépendantes de la mise à l'échelle). Gère focus, ordre, réduction,
   agrandissement, redimensionnement et ancrage sur les bords.
   Futur : compositeur graphique (ex. protocole Wayland) avec la même logique.
   ========================================================================== */
{
const N = window.NOVA, esc = N.esc;
let uid = 0;
const W = N.wm = {
  wins: [], z: 100, focused: null,
  host: () => document.getElementById('nvWins'),
  area() { const bh = N.shell ? N.shell.barSpace() : { top: 0, bottom: 48, left: 0 }, ban = N.W < 640 ? 48 : 0; return { x: bh.left, y: bh.top + ban, w: N.W - bh.left, h: N.H - bh.top - bh.bottom - ban }; },
  open(appId, args = {}) {
    const app = N.apps[appId]; if (!app) return null;
    if (app.single) { const ex = this.wins.find(w => w.app.id === appId); if (ex) { this.restore(ex); ex.emit('args', args); return ex; } }
    const A = this.area(), small = N.W < 700, n = this.wins.length % 6, top0 = A.y + (A.h > 560 ? 52 : 8);
    const w = Math.min(app.w, A.w - 20), h = Math.min(app.h, A.y + A.h - top0 - 10);
    const el = document.createElement('section'); el.className = 'nv-win' + (N.settings.get('look.anim') ? ' nv-open' : '');
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', N.appName(appId));
    el.style.cssText = `left:${Math.round(A.x + Math.max(8, (A.w - w) / 2 + (n - 2) * 26))}px;top:${Math.round(Math.max(top0, Math.min(A.y + A.h - h - 6, A.y + (A.h - h) / 2 + (n - 2) * 22)))}px;width:${w}px;height:${h}px`;
    el.innerHTML = `<header class="nv-tt">${N.appIcon(appId, 22)}<span class="nv-ttl">${esc(N.appName(appId))}</span><button data-w="min" aria-label="Réduire" title="Réduire">${N.ic('x').replace(/<path[^>]*>/, '<path d="M5 12h14"/>')}</button><button data-w="max" aria-label="Agrandir" title="Agrandir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="5" width="14" height="14" rx="2"/></svg></button><button data-w="close" class="cl" aria-label="Fermer" title="Fermer">${N.ic('x')}</button></header><div class="nv-wb"></div>${['e', 's', 'w', 'se', 'sw'].map(d => `<i class="nv-rs nv-rs-${d}" data-rs="${d}"></i>`).join('')}`;
    this.host().appendChild(el);
    const win = { id: ++uid, app, el, body: el.querySelector('.nv-wb'), title: N.appName(appId), max: false, min: false, H: {},
      on(t, f) { (this.H[t] = this.H[t] || []).push(f); }, emit(t, d) { (this.H[t] || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } }); },
      setTitle(t) { this.title = t; el.querySelector('.nv-ttl').textContent = t; N.emit('wm'); }, close: () => W.close(win) };
    this.wins.push(win); this.wire(win); if (small) this.toggleMax(win, true); this.focus(win);
    try { app.launch(win, args); } catch (e) { console.error(e); win.body.innerHTML = `<p style="padding:16px">Erreur au lancement de l’application : ${esc(e.message)}</p>`; }
    N.emit('wm'); return win;
  },
  focus(w) { if (!w) return; this.focused = w; w.el.style.zIndex = ++this.z; this.wins.forEach(x => x.el.classList.toggle('nv-blur', x !== w)); N.emit('wm'); },
  target(w) { const b = document.querySelector(`#nvBar [data-app="${w.app.id}"],#nvDock [data-app="${w.app.id}"]`), r = w.el.getBoundingClientRect(); if (!b || !r.width) return null; const t = b.getBoundingClientRect(); return { x: (t.left + t.width / 2 - (r.left + r.width / 2)) / N.scale, y: (t.top + t.height / 2 - (r.top + r.height / 2)) / N.scale }; },
  anim(w, cls, ms, done) { if (!N.settings.get('look.anim') || window.RT.reduced) return done(); const t = this.target(w) || { x: 0, y: N.H / 2 }; w.el.style.setProperty('--gx', t.x + 'px'); w.el.style.setProperty('--gy', t.y + 'px'); w.el.classList.add(cls); clearTimeout(w.at); w.at = setTimeout(() => { w.el.classList.remove(cls); done(); }, ms); },
  minimize(w) { if (w.min) return; this.anim(w, 'nv-genie', 340, () => this._min(w)); w.min = true; N.emit('wm'); },
  _min(w) { w.min = true; w.el.classList.add('nv-min'); if (this.focused === w) { this.focused = null; const top = this.wins.filter(x => !x.min).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]; if (top) this.focus(top); } N.emit('wm'); },
  restore(w) { clearTimeout(w.at); w.el.classList.remove('nv-genie'); const was = w.el.classList.contains('nv-min'); w.min = false; w.el.classList.remove('nv-min'); this.focus(w); if (was) this.anim(w, 'nv-ungenie', 320, () => {}); },
  toggleMax(w, force) { const v = force ?? !w.max; if (v && !w.max) w.prev = { l: w.el.style.left, t: w.el.style.top, w: w.el.style.width, h: w.el.style.height }; w.max = v; if (v) this.fitMax(w); else if (w.prev) Object.assign(w.el.style, { left: w.prev.l, top: w.prev.t, width: w.prev.w, height: w.prev.h }); w.el.classList.toggle('nv-max', v); w.emit('resize'); N.emit('wm'); },
  /* écrans reliés : rectangles des écrans (repère de l'écran principal) */
  spanRects() { const s = N.span; if (!s || !s.rects || s.rects.length < 2) return null; const P = s.rects.find(r => r.primary) || s.rects[0]; return s.rects.map(r => ({ x: r.x - P.x, y: r.y - P.y, w: r.w, h: r.h, primary: r === P })); },
  bounds() { const R = this.spanRects(); if (!R) return { x0: 0, y0: 0, x1: N.W, y1: N.H }; return { x0: Math.min(...R.map(r => r.x)), y0: Math.min(...R.map(r => r.y)), x1: Math.max(...R.map(r => r.x + r.w)), y1: Math.max(...R.map(r => r.y + r.h)) }; },
  rectAt(x, y) { const R = this.spanRects(); return R ? R.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) || null : null; },
  areaFor(w) { const R = this.spanRects(); if (!R) return this.area(); const el = w.el, cx = parseFloat(el.style.left) + el.offsetWidth / 2, cy = parseFloat(el.style.top) + 20; const r = this.rectAt(cx, cy); return !r || r.primary ? this.area() : { x: r.x, y: r.y, w: r.w, h: r.h }; },
  fitMax(w) { const A = this.areaFor(w); Object.assign(w.el.style, { left: A.x + 'px', top: A.y + 'px', width: A.w + 'px', height: A.h + 'px' }); },
  relayout() { const A = this.area(), B = this.bounds(), sp = !!this.spanRects(); this.wins.forEach(w => { if (w.max) this.fitMax(w); else { const l = parseFloat(w.el.style.left), t = parseFloat(w.el.style.top); w.el.style.left = Math.min(Math.max((sp ? B.x0 : A.x) - w.el.offsetWidth + 80, l), B.x1 - 80) + 'px'; w.el.style.top = Math.min(Math.max(sp ? B.y0 : A.y, t), sp ? B.y1 - 40 : A.y + A.h - 40) + 'px'; } }); },
  close(w) { if (w.closing) return; w.closing = true; if (N.settings.get('look.anim') && !window.RT.reduced && !w.min) { w.el.classList.add('nv-closing'); setTimeout(() => this._close(w), 170); } else this._close(w); },
  _close(w) { w.emit('close'); w.el.remove(); this.wins = this.wins.filter(x => x !== w); if (this.focused === w) { this.focused = null; const top = this.wins.filter(x => !x.min).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]; if (top) this.focus(top); } N.emit('wm'); },
  /* envoie une fenêtre sur un autre écran (elle s'y rouvre, la copie d'ici se ferme) */
  async sendToScreen(w, pt) {
    /* écrans reliés : on déplace simplement la fenêtre sur l'écran suivant */
    const R = this.spanRects(); if (R) { const el = w.el, cur = this.rectAt(parseFloat(el.style.left) + el.offsetWidth / 2, parseFloat(el.style.top) + 20) || R.find(r => r.primary); const nx = R[(R.indexOf(cur) + 1) % R.length]; if (w.max) this.toggleMax(w, false); el.style.left = (nx.x + Math.max(20, (nx.w - el.offsetWidth) / 2)) + 'px'; el.style.top = (nx.y + Math.max(20, (nx.h - el.offsetHeight) / 3)) + 'px'; this.focus(w); return; }
    const RNs = window.rubbyNative && window.rubbyNative.screens; if (!RNs) return;
    try { const ok = await RNs.send(w.app.id, w.args && typeof w.args === 'object' ? w.args : null, pt || null); if (ok) this.close(w); else N.notify({ title: 'Écrans', body: 'Aucun autre écran Rubby trouvé.' }); } catch (e) { N.notify({ title: 'Écrans', body: String(e.message || e) }); }
  },
  closeAll() { this.wins.slice().forEach(w => this._close(w)); },
  showDesktop() { const anyOpen = this.wins.some(w => !w.min); this.wins.forEach(w => anyOpen ? this.minimize(w) : this.restore(w)); },
  wire(w) {
    const el = w.el, tt = el.querySelector('.nv-tt'), snap = document.getElementById('nvSnap');
    el.addEventListener('pointerdown', () => { if (this.focused !== w) this.focus(w); }, true);
    tt.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; N.sound.play('click'); const a = b.dataset.w; if (a === 'close') this.close(w); else if (a === 'min') this.minimize(w); else this.toggleMax(w); });
    tt.addEventListener('dblclick', e => { if (!e.target.closest('button')) this.toggleMax(w); });
    tt.addEventListener('contextmenu', e => { e.preventDefault(); N.shell.menu(e, [{ l: w.max ? 'Restaurer' : 'Agrandir', f: () => this.toggleMax(w) }, { l: 'Réduire', f: () => this.minimize(w) }, window.rubbyNative && window.rubbyNative.screens ? { l: 'Envoyer sur l’autre écran', f: () => this.sendToScreen(w) } : null, '-', { l: 'Fermer', f: () => this.close(w) }].filter(Boolean)); });
    let d = null, zone = null;
    tt.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || e.button !== 0) return; const p = N.pt(e);
      d = { x: p.x, y: p.y, l: el.offsetLeft, t: el.offsetTop, moved: false }; tt.setPointerCapture(e.pointerId);
    });
    tt.addEventListener('pointermove', e => {
      if (!d) return; const p = N.pt(e), dx = p.x - d.x, dy = p.y - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      if (!d.moved && w.max) { const rw = parseFloat(w.prev ? w.prev.w : '600'); this.toggleMax(w, false); d.l = p.x - rw / 2; d.t = this.area().y; }
      d.moved = true; const A = this.area(), B = this.bounds(), sp = !!this.spanRects();
      el.style.left = Math.min(B.x1 - 80, Math.max(B.x0 - el.offsetWidth + 100, d.l + dx)) + 'px'; el.style.top = Math.min(sp ? B.y1 - 40 : A.y + A.h - 40, Math.max(sp ? B.y0 : A.y, d.t + dy)) + 'px';
      d.sx = e.screenX; d.sy = e.screenY;
      /* glissée au-delà du bord : vers l'autre écran */
      zone = (window.rubbyNative && window.rubbyNative.screens && (e.clientX > innerWidth + 24 || e.clientX < -24 || e.clientY < -24 || e.clientY > innerHeight + 24)) ? 'other' : sp ? (p.y <= A.y + 4 && p.y >= 0 && p.x >= 0 && p.x <= N.W ? 'max' : p.x <= 4 && p.x >= 0 && !this.rectAt(-10, p.y) ? 'left' : p.x >= N.W - 4 && p.x <= N.W && !this.rectAt(N.W + 10, p.y) ? 'right' : null) : p.y <= A.y + 4 ? 'max' : p.x <= 4 ? 'left' : p.x >= N.W - 4 ? 'right' : null;
      if (zone === 'other') { snap.style.display = 'none'; el.style.opacity = '.55'; } else el.style.opacity = '';
      if (zone) { const r = zone === 'max' ? A : { x: zone === 'left' ? A.x : A.x + A.w / 2, y: A.y, w: A.w / 2, h: A.h }; Object.assign(snap.style, { display: 'block', left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); } else snap.style.display = 'none';
    });
    const end = () => { if (d && d.moved && zone === 'other') { el.style.opacity = ''; const z = d; d = null; zone = null; snap.style.display = 'none'; this.sendToScreen(w, { x: z.sx, y: z.sy }); return; }
      if (d && d.moved && zone) { const A = this.area(); if (zone === 'max') this.toggleMax(w, true); else { w.prev = { l: el.style.left, t: el.style.top, w: el.style.width, h: el.style.height }; Object.assign(el.style, { left: (zone === 'left' ? A.x : A.x + A.w / 2) + 'px', top: A.y + 'px', width: A.w / 2 + 'px', height: A.h + 'px' }); w.emit('resize'); } } d = null; zone = null; snap.style.display = 'none'; };
    tt.addEventListener('pointerup', end); tt.addEventListener('pointercancel', end);
    el.querySelectorAll('[data-rs]').forEach(h => {
      let r = null;
      h.addEventListener('pointerdown', e => { e.stopPropagation(); if (w.max) return; const p = N.pt(e); r = { x: p.x, y: p.y, l: el.offsetLeft, w: el.offsetWidth, h: el.offsetHeight, d: h.dataset.rs }; h.setPointerCapture(e.pointerId); });
      h.addEventListener('pointermove', e => { if (!r) return; const p = N.pt(e), dx = p.x - r.x, dy = p.y - r.y;
        if (r.d.includes('e')) el.style.width = Math.max(280, r.w + dx) + 'px';
        if (r.d.includes('s')) el.style.height = Math.max(180, r.h + dy) + 'px';
        if (r.d.includes('w')) { const nw = Math.max(280, r.w - dx); el.style.width = nw + 'px'; el.style.left = (r.l + r.w - nw) + 'px'; }
        w.emit('resize'); });
      h.addEventListener('pointerup', () => { r = null; });
    });
  }
};
}
