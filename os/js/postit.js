/* Rubby OS — Post-it sur le bureau : notes colorées qu’on déplace, sous les fenêtres */
(() => {
  const N = window.NOVA; if (!N || !N.app || N.secondary) return;
  const COLS = ['#fde68a', '#fbcfe8', '#bbf7d0', '#bae6fd', '#ddd6fe', '#fed7aa'];
  const load = () => { const L = N.storage.get('postits'); return Array.isArray(L) ? L : []; }, save = L => N.storage.set('postits', L);
  let layer = null;
  function ensure() { if (layer && layer.isConnected) return layer; const desk = document.getElementById('nvDesk'); if (!desk) return null; layer = document.createElement('div'); layer.className = 'pi-layer'; desk.after(layer); return layer; }
  function render() { const ly = ensure(); if (!ly) return; ly.innerHTML = ''; load().forEach(p => ly.appendChild(el(p))); }
  function upd(id, ch) { save(load().map(p => p.id === id ? Object.assign(p, ch) : p)); }
  function el(p) { const d = document.createElement('div'); d.className = 'pi'; d.dataset.id = p.id; Object.assign(d.style, { left: p.x + 'px', top: p.y + 'px', width: (p.w || 220) + 'px', height: (p.h || 200) + 'px' }); d.style.setProperty('--pc', p.c || COLS[0]);
    d.innerHTML = `<header><span class="pi-cols">${COLS.map(c => `<i data-c="${c}" style="background:${c}"></i>`).join('')}</span><button data-new title="Nouveau post-it">＋</button><button data-del title="Supprimer">✕</button></header><textarea placeholder="Écris ici…" maxlength="3000" spellcheck="false"></textarea>`;
    const ta = d.querySelector('textarea'); ta.value = p.t || ''; let tt = null; ta.addEventListener('input', () => { clearTimeout(tt); tt = setTimeout(() => upd(p.id, { t: ta.value }), 300); });
    d.querySelector('header').addEventListener('pointerdown', e => { if (e.target.closest('button,i')) return; const r = d.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top, par = d.parentElement.getBoundingClientRect(); d.setPointerCapture(e.pointerId); d.classList.add('drag');
      const mv = ev => { d.style.left = Math.max(0, Math.min(par.width - 60, ev.clientX - par.left - ox)) + 'px'; d.style.top = Math.max(0, Math.min(par.height - 40, ev.clientY - par.top - oy)) + 'px'; };
      const up = () => { d.removeEventListener('pointermove', mv); d.removeEventListener('pointerup', up); d.classList.remove('drag'); upd(p.id, { x: parseInt(d.style.left), y: parseInt(d.style.top) }); };
      d.addEventListener('pointermove', mv); d.addEventListener('pointerup', up); });
    new ResizeObserver(() => { if (!d.isConnected) return; const w = d.offsetWidth, h = d.offsetHeight; if (w && h && (Math.abs(w - (p.w || 220)) > 2 || Math.abs(h - (p.h || 200)) > 2)) { p.w = w; p.h = h; upd(p.id, { w, h }); } }).observe(d);
    d.addEventListener('click', async e => { const c = e.target.closest('[data-c]'); if (c) { d.style.setProperty('--pc', c.dataset.c); upd(p.id, { c: c.dataset.c }); return; }
      if (e.target.closest('[data-new]')) return add({ x: p.x + 30, y: p.y + 30, c: p.c });
      if (e.target.closest('[data-del]')) { if (ta.value.trim() && !(await (N.ui && N.ui.confirm ? N.ui.confirm('Post-it', 'Supprimer ce post-it ?') : Promise.resolve(true)))) return; save(load().filter(x => x.id !== p.id)); d.remove(); } });
    return d; }
  function add(o) { const L = load(); if (L.length >= 30) { N.notify && N.notify({ title: 'Post-it', body: '30 post-it maximum : supprimes-en un.' }); return; } const ly = ensure(); const W = ly ? ly.clientWidth : 1200;
    const p = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), x: Math.max(20, W - 280 - (L.length % 5) * 30), y: 40 + (L.length % 5) * 30, c: COLS[L.length % COLS.length], t: '' }, o || {}); L.push(p); save(L); if (ly) { const d = el(p); ly.appendChild(d); setTimeout(() => d.querySelector('textarea').focus(), 50); } return p; }
  N.postit = { add, render };
  N.app({ id: 'postit', name: 'Post-it', icon: 'note', color: '#f59e0b', cat: 'Productivité', system: true, w: 360, h: 200, desc: 'Colle des notes colorées sur ton bureau.',
    launch(win) { setTimeout(() => { try { win.close ? win.close() : N.wm && N.wm.close && N.wm.close(win); } catch (e) {} add(); }, 30); win.body.innerHTML = ''; } });
  const boot = () => { if (document.getElementById('nvDesk')) render(); else setTimeout(boot, 1000); };
  N.on && N.on('booted', boot); setTimeout(boot, 3000);
})();
