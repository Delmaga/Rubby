/* ==========================================================================
   RUBBY OS — applications en plus : Rubby Lite, Horloge, Paint, Jeux
   ========================================================================== */
{
const N = window.NOVA, esc = N.esc, V = N.vfs;
const uid = () => Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);
const dayStr = d => d.toISOString().slice(0, 10);
const eur = n => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

/* Rubby Lite : js/rubbylite.js */
/* ======================= HORLOGE ======================= */
const ZONES = [['Paris', 'Europe/Paris'], ['Londres', 'Europe/London'], ['New York', 'America/New_York'], ['Los Angeles', 'America/Los_Angeles'], ['Tokyo', 'Asia/Tokyo'], ['Dubaï', 'Asia/Dubai'], ['Sydney', 'Australia/Sydney'], ['Montréal', 'America/Toronto']];
let alarmT = 0;
const checkAlarms = () => { const now = new Date(), hm = now.toTimeString().slice(0, 5), A = N.storage.get('alarms', []); A.forEach(a => { if (a.on && a.t === hm && a.last !== now.toDateString()) { a.last = now.toDateString(); N.sound.play('notify'); setTimeout(() => N.sound.play('notify'), 600); N.notify({ title: '⏰ ' + (a.l || 'Alarme'), body: a.t, app: 'clock' }); } }); N.storage.set('alarms', A); };
N.on('booted', () => { if (N.secondary) return; clearInterval(alarmT); alarmT = setInterval(checkAlarms, 15000); });
N.app({ id: 'clock', name: 'Horloge', icon: 'bell', color: '#0369a1', cat: 'Outils', system: true, w: 640, h: 520, size: '2 Mo',
  desc: 'Horloges du monde, alarmes, minuteur et chronomètre.',
  launch(win) {
    let tab = 'world', sw = { run: false, t0: 0, acc: 0, laps: [] }, tm = { left: 300, run: false, end: 0 };
    const fmt = ms => { const t = Math.max(0, ms), h = Math.floor(t / 3600000), m = Math.floor(t / 60000) % 60, s = Math.floor(t / 1000) % 60, c = Math.floor(t / 10) % 100; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + (tab === 'sw' ? ',' + String(c).padStart(2, '0') : ''); };
    function draw() {
      const now = new Date(); let b = '';
      if (tab === 'world') b = `<div class="ck-big">${now.toLocaleTimeString('fr-FR')}</div><p style="text-align:center;margin:0 0 14px" class="nv-mut">${now.toLocaleDateString('fr-FR', { dateStyle: 'full' })}</p><div class="ck-w">${ZONES.map(([n, z]) => `<div><small class="nv-mut">${n}</small><b>${now.toLocaleTimeString('fr-FR', { timeZone: z, hour: '2-digit', minute: '2-digit' })}</b><small class="nv-mut">${now.toLocaleDateString('fr-FR', { timeZone: z, weekday: 'short' })}</small></div>`).join('')}</div>`;
      if (tab === 'alarm') { const A = N.storage.get('alarms', []); b = `<form class="rl-add" data-al><input class="nv-in" type="time" name="t" required style="flex:0 0 140px"><input class="nv-in" name="l" placeholder="Libellé"><button class="nv-btn pri">Ajouter</button></form>${A.map((a, i) => `<div class="rl-t"><b style="font-size:22px">${a.t}</b><span>${esc(a.l || 'Alarme')}</span><label class="nv-tg"><input type="checkbox" data-aon="${i}" ${a.on ? 'checked' : ''}></label><button class="nv-ib" data-adel="${i}">${N.ic('trash', 16)}</button></div>`).join('') || '<p class="nv-mut">Aucune alarme. Rubby OS doit rester ouvert pour qu’elles sonnent.</p>'}`; }
      if (tab === 'timer') { const left = tm.run ? tm.end - Date.now() : tm.left * 1000; b = `<div class="ck-big">${fmt(left)}</div><div class="nv-row" style="justify-content:center;gap:6px;flex-wrap:wrap;margin-bottom:12px">${[60, 300, 600, 900, 1800, 3600].map(s => `<button class="nv-btn sm" data-tset="${s}">${s >= 3600 ? s / 3600 + ' h' : s / 60 + ' min'}</button>`).join('')}</div><div class="nv-row" style="justify-content:center;gap:8px"><button class="nv-btn pri" data-t="go">${tm.run ? 'Pause' : 'Démarrer'}</button><button class="nv-btn" data-t="reset">Réinitialiser</button></div>`; }
      if (tab === 'sw') { const el = sw.acc + (sw.run ? Date.now() - sw.t0 : 0); b = `<div class="ck-big">${fmt(el)}</div><div class="nv-row" style="justify-content:center;gap:8px;margin-bottom:12px"><button class="nv-btn pri" data-s="go">${sw.run ? 'Arrêter' : 'Démarrer'}</button><button class="nv-btn" data-s="lap" ${sw.run ? '' : 'disabled'}>Tour</button><button class="nv-btn" data-s="reset">Réinitialiser</button></div><div class="ck-laps">${sw.laps.map((l, i) => `<div class="nv-sr"><span>Tour ${sw.laps.length - i}</span><b>${fmt(l)}</b></div>`).join('')}</div>`; }
      win.body.innerHTML = `<div class="ck"><nav class="nv-tbar">${[['world', 'Horloges'], ['alarm', 'Alarmes'], ['timer', 'Minuteur'], ['sw', 'Chronomètre']].map(([k, l]) => `<button class="nv-btn sm${tab === k ? ' pri' : ''}" data-tab="${k}">${l}</button>`).join('')}</nav><div class="ck-b">${b}</div></div>`;
    }
    const iv = setInterval(() => { if (tm.run && tm.end <= Date.now()) { tm.run = false; tm.left = 0; N.sound.play('notify'); setTimeout(() => N.sound.play('notify'), 500); N.notify({ title: '⏱ Minuteur terminé', app: 'clock' }); } if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.ck form')) return; draw(); }, tab === 'sw' ? 50 : 250);
    win.on('close', () => clearInterval(iv));
    win.body.addEventListener('click', e => {
      const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); return; }
      const ts = e.target.closest('[data-tset]'); if (ts) { tm = { left: +ts.dataset.tset, run: false }; draw(); return; }
      const tt = e.target.closest('[data-t]'); if (tt) { if (tt.dataset.t === 'go') { if (tm.run) { tm.left = Math.round((tm.end - Date.now()) / 1000); tm.run = false; } else if (tm.left > 0) { tm.end = Date.now() + tm.left * 1000; tm.run = true; } } else tm = { left: 300, run: false }; draw(); return; }
      const s = e.target.closest('[data-s]'); if (s) { const k = s.dataset.s; if (k === 'go') { if (sw.run) { sw.acc += Date.now() - sw.t0; sw.run = false; } else { sw.t0 = Date.now(); sw.run = true; } } if (k === 'lap') sw.laps.unshift(sw.acc + Date.now() - sw.t0); if (k === 'reset') sw = { run: false, t0: 0, acc: 0, laps: [] }; draw(); return; }
      const ad = e.target.closest('[data-adel]'); if (ad) { const A = N.storage.get('alarms', []); A.splice(+ad.dataset.adel, 1); N.storage.set('alarms', A); draw(); }
    });
    win.body.addEventListener('change', e => { const a = e.target.closest('[data-aon]'); if (a) { const A = N.storage.get('alarms', []); A[+a.dataset.aon].on = e.target.checked; N.storage.set('alarms', A); } });
    win.body.addEventListener('submit', e => { e.preventDefault(); const F = Object.fromEntries(new FormData(e.target)); const A = N.storage.get('alarms', []); A.push({ t: F.t, l: F.l, on: true }); N.storage.set('alarms', A); draw(); });
    draw();
  } });

/* ======================= PAINT ======================= */
N.app({ id: 'paint', name: 'Paint', icon: 'pen', color: '#db2777', cat: 'Création', system: true, w: 860, h: 600, size: '3 Mo',
  desc: 'Dessin : pinceau, gomme, formes, remplissage, texte, annuler, enregistrer dans Images ou comme fond d’écran.',
  launch(win, args) {
    let tool = 'pen', col = '#ff3d6e', size = 6, undo = [], start = null, snap = null;
    win.body.innerHTML = `<div class="pt"><div class="pt-tools">${[['pen', 'Pinceau'], ['eraser', 'Gomme'], ['line', 'Ligne'], ['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['fill', 'Remplissage'], ['text', 'Texte']].map(([k, l]) => `<button class="nv-btn sm" data-tool="${k}" aria-pressed="${tool === k}">${l}</button>`).join('')}<input type="color" value="${col}" data-col aria-label="Couleur"><input type="range" min="1" max="60" value="${size}" data-size aria-label="Épaisseur"><span style="flex:1"></span><button class="nv-btn sm" data-a="undo">Annuler</button><button class="nv-btn sm" data-a="clear">Effacer</button><button class="nv-btn sm pri" data-a="save">Enregistrer</button><button class="nv-btn sm" data-a="wall">Fond d’écran</button></div><div class="pt-c"><canvas></canvas></div></div>`;
    const cv = win.body.querySelector('canvas'), cx = cv.getContext('2d'), box = win.body.querySelector('.pt-c');
    const fit = () => { const img = cv.width ? cx.getImageData(0, 0, cv.width, cv.height) : null; const w = Math.round(box.clientWidth), h = Math.round(box.clientHeight); if (!w || !h || (w === cv.width && h === cv.height)) return; cv.width = w; cv.height = h; cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); if (img) { const tmp = document.createElement('canvas'); tmp.width = img.width; tmp.height = img.height; tmp.getContext('2d').putImageData(img, 0, 0); cx.drawImage(tmp, 0, 0); } };
    const ro = new ResizeObserver(fit); ro.observe(box); win.on('close', () => ro.disconnect()); fit();
    if (args.path) { const n = V.node(args.path); if (n) { const im = new Image(); im.onload = () => cx.drawImage(im, 0, 0, Math.min(cv.width, im.width), Math.min(cv.height, im.height)); im.src = V.imgURL(n); } }
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    const push = () => { undo.push(cx.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 30) undo.shift(); };
    const flood = (x, y) => { x |= 0; y |= 0; const d = cx.getImageData(0, 0, cv.width, cv.height), W = cv.width, H = cv.height, a = d.data, i0 = (y * W + x) * 4, t = [a[i0], a[i0 + 1], a[i0 + 2], a[i0 + 3]], c = [parseInt(col.slice(1, 3), 16), parseInt(col.slice(3, 5), 16), parseInt(col.slice(5, 7), 16), 255]; if (t.every((v, k) => Math.abs(v - c[k]) < 4)) return; const st = [[x, y]], same = i => Math.abs(a[i] - t[0]) < 32 && Math.abs(a[i + 1] - t[1]) < 32 && Math.abs(a[i + 2] - t[2]) < 32; let n = 0;
      while (st.length && n < 4e6) { const [px, py] = st.pop(); const i = (py * W + px) * 4; if (px < 0 || py < 0 || px >= W || py >= H || !same(i)) continue; a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = 255; n++; st.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]); } cx.putImageData(d, 0, 0); };
    cv.addEventListener('pointerdown', async e => { cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); push();
      if (tool === 'fill') return flood(x, y);
      if (tool === 'text') { const t = await N.ui.prompt('Texte', 'Texte à écrire', ''); if (t) { cx.fillStyle = col; cx.font = `${size * 3 + 10}px Manrope, sans-serif`; cx.fillText(t, x, y); } return; }
      start = [x, y]; snap = cx.getImageData(0, 0, cv.width, cv.height); cx.beginPath(); cx.moveTo(x, y); });
    cv.addEventListener('pointermove', e => { if (!start) return; const [x, y] = pos(e); cx.lineCap = cx.lineJoin = 'round'; cx.lineWidth = size; cx.strokeStyle = tool === 'eraser' ? '#fff' : col;
      if (tool === 'pen' || tool === 'eraser') { cx.lineTo(x, y); cx.stroke(); return; }
      cx.putImageData(snap, 0, 0); cx.beginPath();
      if (tool === 'line') { cx.moveTo(start[0], start[1]); cx.lineTo(x, y); } else if (tool === 'rect') cx.rect(start[0], start[1], x - start[0], y - start[1]); else cx.ellipse((start[0] + x) / 2, (start[1] + y) / 2, Math.abs(x - start[0]) / 2, Math.abs(y - start[1]) / 2, 0, 0, Math.PI * 2);
      cx.stroke(); });
    const end = () => { start = null; snap = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    win.body.addEventListener('click', async e => {
      const t = e.target.closest('[data-tool]'); if (t) { tool = t.dataset.tool; win.body.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b === t)); return; }
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'undo' && undo.length) cx.putImageData(undo.pop(), 0, 0);
      if (a.dataset.a === 'clear') { push(); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); }
      if (a.dataset.a === 'save' || a.dataset.a === 'wall') { const url = cv.toDataURL('image/jpeg', .88); let nm = 'Dessin ' + new Date().toLocaleString('fr-FR').replace(/[/:]/g, '-');
        if (a.dataset.a === 'save') { const r = await N.ui.prompt('Enregistrer', 'Nom de l’image (dans Images)', nm); if (!r) return; nm = r; }
        const p = V.write('/Images', nm.replace(/\.img$/, '') + '.img', 'img', { data: url }, false); N.notify({ title: 'Image enregistrée', body: p, app: 'paint' });
        if (a.dataset.a === 'wall') N.settings.set('look.wall', { type: 'img', path: p }); }
    });
    win.body.addEventListener('input', e => { if (e.target.matches('[data-col]')) col = e.target.value; if (e.target.matches('[data-size]')) size = +e.target.value; });
  } });

/* ======================= JEUX ======================= */
const GAMES = [['snake', 'Snake', '🐍', '#16a34a', 'Mange, grandis, ne te mords pas.'], ['g2048', '2048', '🔢', '#f59e0b', 'Fusionne les tuiles jusqu’à 2048.'], ['mines', 'Démineur', '💣', '#475569', 'Clic : creuser · clic droit : drapeau.'], ['pong', 'Pong', '🏓', '#2563eb', 'Toi contre Rubby. Souris ou flèches.']];
N.app({ id: 'games', name: 'Jeux', icon: 'play', color: '#16a34a', cat: 'Jeux', system: true, w: 640, h: 600, size: '5 Mo',
  desc: 'Snake, 2048, Démineur et Pong, jouables directement, avec meilleurs scores.',
  launch(win, args) {
    let stop = () => {};
    const best = (g, v) => { const B = N.storage.get('best', {}); if (v != null && v > (B[g] || 0)) { B[g] = v; N.storage.set('best', B); if (N.rpg) N.rpg.gain(10, 'Record !'); } return B[g] || 0; };
    function menu() { stop(); win.setTitle('Jeux'); win.body.innerHTML = `<div class="gm"><div class="gm-list">${GAMES.map(([k, n, ic, c, d]) => `<button data-g="${k}"><span class="ic" style="background:${c}">${ic}</span>${n}<small>${d}</small><small>Record : ${best(k)}</small></button>`).join('')}</div><p class="nv-mut small" style="padding:0 16px">D’autres jeux arrivent dans la Boutique. Les grands jeux PC (Steam, Epic, Riot) seront lançables dans la version installable.</p></div>`; }
    function shell(k, extra = '') { const g = GAMES.find(x => x[0] === k); win.setTitle(g[1] + ' — Jeux'); win.body.innerHTML = `<div class="gm"><div class="gm-top"><button class="nv-btn sm" data-menu>‹ Jeux</button><b>${g[1]}</b><span>Score : <b data-sc>0</b> · Record : <b>${best(k)}</b></span>${extra}<button class="nv-btn sm" data-g="${k}">Rejouer</button></div><div class="gm-area" tabindex="0"></div></div>`; const a = win.body.querySelector('.gm-area'); setTimeout(() => a.focus(), 30); return a; }
    const score = v => { const s = win.body.querySelector('[data-sc]'); if (s) s.textContent = v; };
    const G = {
      snake() { const a = shell('snake'), W = 24, H = 18, S = 20; a.innerHTML = `<canvas class="snake" width="${W * S}" height="${H * S}"></canvas>`; const c = a.querySelector('canvas').getContext('2d'); let sn = [[12, 9], [11, 9], [10, 9]], d = [1, 0], nd = d, food = [5, 5], sc = 0, dead = false;
        const place = () => { do food = [Math.random() * W | 0, Math.random() * H | 0]; while (sn.some(p => p[0] === food[0] && p[1] === food[1])); }; place();
        const key = e => { const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], z: [0, -1], s: [0, 1], q: [-1, 0], d: [1, 0] }[e.key]; if (m && (m[0] !== -d[0] || m[1] !== -d[1])) { nd = m; e.preventDefault(); } }; a.addEventListener('keydown', key);
        const iv = setInterval(() => { if (dead) return; d = nd; const h = [(sn[0][0] + d[0] + W) % W, (sn[0][1] + d[1] + H) % H]; if (sn.some(p => p[0] === h[0] && p[1] === h[1])) { dead = true; best('snake', sc); c.fillStyle = '#000a'; c.fillRect(0, 0, W * S, H * S); c.fillStyle = '#fff'; c.font = 'bold 28px Manrope'; c.textAlign = 'center'; c.fillText('Perdu ! Score : ' + sc, W * S / 2, H * S / 2); N.sound.play('error'); return; } sn.unshift(h); if (h[0] === food[0] && h[1] === food[1]) { sc++; score(sc); place(); N.sound.play('click'); } else sn.pop();
          c.fillStyle = '#0b1220'; c.fillRect(0, 0, W * S, H * S); c.fillStyle = '#ff3d6e'; c.beginPath(); c.arc(food[0] * S + S / 2, food[1] * S + S / 2, S / 2.4, 0, 7); c.fill(); sn.forEach((p, i) => { c.fillStyle = i ? '#22c55e' : '#86efac'; c.fillRect(p[0] * S + 1, p[1] * S + 1, S - 2, S - 2); }); }, 110);
        stop = () => clearInterval(iv); },
      g2048() { const a = shell('g2048'); let b = Array(16).fill(0), sc = 0; const add = () => { const e = b.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (e.length) b[e[Math.random() * e.length | 0]] = Math.random() < .9 ? 2 : 4; }; add(); add();
        const C = { 2: '#eee4da', 4: '#ede0c8', 8: '#f2b179', 16: '#f59563', 32: '#f67c5f', 64: '#f65e3b', 128: '#edcf72', 256: '#edcc61', 512: '#edc850', 1024: '#edc53f', 2048: '#edc22e' };
        const draw = () => { a.innerHTML = `<div class="g2048">${b.map(v => `<div style="${v ? `background:${C[v] || '#3c3a32'};color:${v > 4 ? '#fff' : '#776e65'};font-size:${v > 512 ? 20 : 26}px` : ''}">${v || ''}</div>`).join('')}</div>`; score(sc); };
        const slide = row => { const r = row.filter(Boolean); for (let i = 0; i < r.length - 1; i++) if (r[i] === r[i + 1]) { r[i] *= 2; sc += r[i]; r.splice(i + 1, 1); } while (r.length < 4) r.push(0); return r; };
        const move = dir => { const old = b.join(); for (let i = 0; i < 4; i++) { const idx = [0, 1, 2, 3].map(j => dir === 'L' ? i * 4 + j : dir === 'R' ? i * 4 + 3 - j : dir === 'U' ? j * 4 + i : (3 - j) * 4 + i); const r = slide(idx.map(k => b[k])); idx.forEach((k, j) => { b[k] = r[j]; }); } if (b.join() !== old) { add(); N.sound.play('click'); best('g2048', sc); } draw(); };
        a.addEventListener('keydown', e => { const m = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', q: 'L', d: 'R', z: 'U', s: 'D' }[e.key]; if (m) { e.preventDefault(); move(m); } });
        let sx = 0, sy = 0; a.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; }); a.addEventListener('pointerup', e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) > 30) move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U')); });
        draw(); },
      mines() { const a = shell('mines'), W = 12, H = 10, M = 18; let g = null, open = 0, over = false, t0 = 0;
        const init = (sx, sy) => { g = Array.from({ length: W * H }, () => ({ m: false, o: false, f: false, n: 0 })); let k = 0; while (k < M) { const i = Math.random() * W * H | 0, x = i % W, y = i / W | 0; if (g[i].m || (Math.abs(x - sx) < 2 && Math.abs(y - sy) < 2)) continue; g[i].m = true; k++; } g.forEach((c, i) => { const x = i % W, y = i / W | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && g[Y * W + X].m) c.n++; } }); t0 = Date.now(); };
        const reveal = i => { const c = g[i]; if (c.o || c.f) return; c.o = true; open++; if (c.n === 0 && !c.m) { const x = i % W, y = i / W | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) reveal(Y * W + X); } } };
        const COL = ['', '#2563eb', '#16a34a', '#dc2626', '#7c3aed', '#b45309', '#0891b2', '#111', '#666'];
        const draw = () => { a.innerHTML = `<div class="ms" style="grid-template-columns:repeat(${W},28px)">${Array.from({ length: W * H }, (_, i) => { const c = g ? g[i] : { o: false }; return `<button data-c="${i}" class="${c.o ? 'o' : ''}${c.o && c.m ? ' b' : ''}" style="color:${COL[c.n] || ''}">${c.o ? (c.m ? '💣' : c.n || '') : c.f ? '🚩' : ''}</button>`; }).join('')}</div>`; };
        a.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b || over) return; const i = +b.dataset.c; if (!g) init(i % W, i / W | 0); if (g[i].f) return; if (g[i].m) { over = true; g.forEach(c => { if (c.m) c.o = true; }); draw(); N.sound.play('error'); return; } reveal(i); score(open); draw(); if (open === W * H - M) { over = true; const s = Math.max(1, 999 - Math.round((Date.now() - t0) / 1000)); best('mines', s); score(s); N.notify({ title: 'Démineur gagné ! 🎉', body: 'Score : ' + s, app: 'games' }); } });
        a.addEventListener('contextmenu', e => { const b = e.target.closest('[data-c]'); if (!b || !g || over) return; e.preventDefault(); const c = g[+b.dataset.c]; if (!c.o) c.f = !c.f; draw(); });
        draw(); },
      pong() { const a = shell('pong'), W = 560, H = 360; a.innerHTML = `<canvas class="snake" width="${W}" height="${H}"></canvas>`; const cv = a.querySelector('canvas'), c = cv.getContext('2d'); let py = H / 2, ay = H / 2, b = { x: W / 2, y: H / 2, vx: 4, vy: 2.4 }, s = [0, 0], up = 0, raf;
        cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); py = (e.clientY - r.top) * H / r.height; });
        a.addEventListener('keydown', e => { if (e.key === 'ArrowUp') up = -7; if (e.key === 'ArrowDown') up = 7; }); a.addEventListener('keyup', () => { up = 0; });
        const loop = () => { py = Math.max(35, Math.min(H - 35, py + up)); ay += Math.max(-4.2, Math.min(4.2, b.y - ay)); b.x += b.vx; b.y += b.vy; if (b.y < 6 || b.y > H - 6) b.vy *= -1;
          if (b.x < 24 && Math.abs(b.y - py) < 40) { b.vx = Math.abs(b.vx) * 1.05; b.vy += (b.y - py) / 12; N.sound.play('click'); }
          if (b.x > W - 24 && Math.abs(b.y - ay) < 40) { b.vx = -Math.abs(b.vx) * 1.03; N.sound.play('click'); }
          if (b.x < 0 || b.x > W) { s[b.x < 0 ? 1 : 0]++; score(s[0]); best('pong', s[0]); b = { x: W / 2, y: H / 2, vx: (b.x < 0 ? 4 : -4), vy: (Math.random() - .5) * 5 }; }
          c.fillStyle = '#0b1220'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff22'; for (let y = 0; y < H; y += 20) c.fillRect(W / 2 - 1, y, 2, 10); c.fillStyle = '#fff'; c.font = 'bold 30px Manrope'; c.textAlign = 'center'; c.fillText(s[0] + '   ' + s[1], W / 2, 40);
          c.fillStyle = '#38bdf8'; c.fillRect(10, py - 35, 10, 70); c.fillStyle = '#ff3d6e'; c.fillRect(W - 20, ay - 35, 10, 70); c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x, b.y, 7, 0, 7); c.fill(); raf = requestAnimationFrame(loop); };
        loop(); stop = () => cancelAnimationFrame(raf); }
    };
    win.body.addEventListener('click', e => { if (e.target.closest('[data-menu]')) return menu(); const g = e.target.closest('[data-g]'); if (g) { stop(); stop = () => {}; G[g.dataset.g](); } });
    win.on('close', () => stop());
    args.game && G[args.game] ? G[args.game]() : menu();
  } });
}
