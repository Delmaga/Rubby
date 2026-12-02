/* ==========================================================================
   Bibliothèque — tes objets rangés sur des étagères, par la tranche.
   - Ajout : image → recadrage vertical → nom, prix, rayon, note
   - Rangement automatique (nom, prix, date, rayon), recherche, rayons
   - Étagères en bois (chêne, noyer, ébène, verre), vue couvertures, vue liste
   - Images stockées dans IndexedDB (repli : stockage local)
   ========================================================================== */
(() => {
const N = window.NOVA, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
N.icons.book = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5z"/><path d="M4 19.5A2.5 2.5 0 006.5 22H20v-5"/><path d="M9 7h7"/></svg>';
N.icons.shelf = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M3 11h18M5 3v8M8 4v7M11 3v8M15 5l3 6M6 13v8M9 14v7M13 13v8M16 13v8"/></svg>';

/* ---------- stockage des images (IndexedDB) ---------- */
const IDB = (() => {
  let dbp = null, mem = {};
  const open = () => dbp || (dbp = new Promise((res, rej) => { try { const r = indexedDB.open('rubby-bibliotheque', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }));
  const tx = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction('img', mode), s = t.objectStore('img'), r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }));
  return {
    put: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => { mem[k] = v; N.storage.set('lib.img.' + k, v); }),
    get: k => tx('readonly', s => s.get(k)).then(v => v || mem[k] || N.storage.get('lib.img.' + k, null)).catch(() => mem[k] || N.storage.get('lib.img.' + k, null)),
    del: k => tx('readwrite', s => s.delete(k)).catch(() => {}).finally(() => { delete mem[k]; N.storage.set('lib.img.' + k, null); })
  };
})();
const urls = {}; /* id -> objectURL / dataURL en cache */
let COVERS = {}; /* id -> URL de couverture distante (livres) */
const imgURL = async id => { if (urls[id]) return urls[id]; const v = await IDB.get(id); if (!v) return COVERS[id] || ''; urls[id] = typeof v === 'string' ? v : URL.createObjectURL(v); return urls[id]; };

/* ---------- données ---------- */
const KEY = 'library';
const DEF = { items: [], sort: 'name', dir: 1, view: 'shelf', wood: 'noyer', shelf: 'all', cur: '€', group: false, size: 'm', showName: false };
const load = () => Object.assign({}, DEF, N.storage.get(KEY, {}));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const money = (v, cur) => (Number(v) || 0).toLocaleString('fr-FR', { minimumFractionDigits: (Number(v) % 1) ? 2 : 0, maximumFractionDigits: 2 }) + ' ' + (cur || '€');
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const SORTS = [['manual', 'Mon ordre (libre)'], ['name', 'Nom (A → Z)'], ['price', 'Prix'], ['date', 'Date d’ajout'], ['shelf', 'Rayon'], ['color', 'Couleur']];
const WOODS = [['chene', 'Chêne clair'], ['noyer', 'Noyer'], ['ebene', 'Ébène'], ['verre', 'Verre fumé']];
const coll = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
const hueOf = c => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(c || ''); if (!m) return 0; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 400 + mx; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
function sorted(d, list) {
  const k = d.sort, s = d.dir;
  if (k === 'manual') { const ix = {}; (d.order || []).forEach((t, i) => { ix[t] = i; }); return list.slice().sort((a, b) => ((ix[a.id] ?? 1e9) - (ix[b.id] ?? 1e9)) || (a.added - b.added)); }
  return list.slice().sort((a, b) => {
    let r = 0;
    if (k === 'name') r = (a.series && a.series === b.series && a.vol != null && b.vol != null) ? a.vol - b.vol : coll.compare(a.name, b.name);
    else if (k === 'price') r = (+a.price || 0) - (+b.price || 0);
    else if (k === 'date') r = a.added - b.added;
    else if (k === 'shelf') r = coll.compare(a.shelf || '', b.shelf || '') || coll.compare(a.name, b.name);
    else if (k === 'color') r = hueOf(a.color) - hueOf(b.color);
    return (r || coll.compare(a.name, b.name)) * s;
  });
}

/* ---------- traitement d'image ---------- */
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const fileToURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
function avgColor(cv) {
  const t = document.createElement('canvas'); t.width = t.height = 12; const c = t.getContext('2d'); c.drawImage(cv, 0, 0, 12, 12);
  const p = c.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0; for (let i = 0; i < p.length; i += 4) { r += p[i]; g += p[i + 1]; b += p[i + 2]; } const n = p.length / 4;
  return '#' + [r, g, b].map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('');
}
const RATIOS = [['1:6', 1 / 6, 'Tranche'], ['2:3', 2 / 3, 'Livre'], ['1:2', 1 / 2, 'Étroit'], ['3:4', 3 / 4, 'Large'], ['9:16', 9 / 16, 'Téléphone']];

/* Recadreur : l'image bouge et zoome sous un cadre vertical fixe */
function cropper(host, src, ratio0) {
  const st = { img: null, z: 1, min: 1, x: 0, y: 0, ratio: ratio0 || 2 / 3, rot: 0 };
  host.innerHTML = `<div class="lb-crop"><canvas></canvas><div class="lb-mask"><i class="lb-frame"><b></b><b></b><b></b><b></b></i></div></div>
  <div class="lb-cropbar"><div class="lb-ratios">${RATIOS.map(([k, v, l]) => `<button type="button" class="nv-btn sm${Math.abs(v - st.ratio) < .01 ? ' pri' : ''}" data-ratio="${v}">${k} <small>${l}</small></button>`).join('')}</div>
  <label class="lb-zoom">${N.ic('search', 14)}<input type="range" min="100" max="400" value="100"></label><button type="button" class="nv-btn sm" data-rot title="Pivoter">↻</button><button type="button" class="nv-btn sm" data-fit>Ajuster</button></div>
  <p class="nv-mut lb-hint">Glisse l’image pour la placer, molette ou curseur pour zoomer.</p>`;
  const cv = host.querySelector('canvas'), ctx = cv.getContext('2d'), wrap = host.querySelector('.lb-crop'), frame = host.querySelector('.lb-frame'), zr = host.querySelector('input[type=range]');
  const W = 440, H = 340; cv.width = W * 2; cv.height = H * 2; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const fr = () => { const fh = H - 40, fw = fh * st.ratio; return fw > W - 40 ? { w: W - 40, h: (W - 40) / st.ratio } : { w: fw, h: fh }; };
  const iw = () => st.rot % 2 ? st.img.height : st.img.width, ih = () => st.rot % 2 ? st.img.width : st.img.height;
  function fit() { const f = fr(); st.min = Math.max(f.w / iw(), f.h / ih()); st.z = st.min; st.x = 0; st.y = 0; zr.value = 100; clamp(); draw(); }
  function clamp() { const f = fr(), w = iw() * st.z, h = ih() * st.z; st.x = Math.max(-(w - f.w) / 2, Math.min((w - f.w) / 2, st.x)); st.y = Math.max(-(h - f.h) / 2, Math.min((h - f.h) / 2, st.y)); }
  function draw() {
    if (!st.img) return; const f = fr(); frame.style.width = f.w + 'px'; frame.style.height = f.h + 'px';
    ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save(); ctx.translate(W / 2 + st.x, H / 2 + st.y); ctx.rotate(st.rot * Math.PI / 2); ctx.scale(st.z, st.z); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(st.img, -st.img.width / 2, -st.img.height / 2); ctx.restore();
  }
  loadImg(src).then(i => { st.img = i; fit(); });
  let drag = null;
  wrap.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, sx: st.x, sy: st.y }; wrap.setPointerCapture(e.pointerId); wrap.classList.add('drag'); });
  wrap.addEventListener('pointermove', e => { if (!drag) return; const k = N.scale || 1; st.x = drag.sx + (e.clientX - drag.x) / k; st.y = drag.sy + (e.clientY - drag.y) / k; clamp(); draw(); });
  wrap.addEventListener('pointerup', () => { drag = null; wrap.classList.remove('drag'); });
  wrap.addEventListener('wheel', e => { e.preventDefault(); const v = Math.max(100, Math.min(400, +zr.value - Math.sign(e.deltaY) * 8)); zr.value = v; st.z = st.min * v / 100; clamp(); draw(); }, { passive: false });
  zr.addEventListener('input', () => { st.z = st.min * zr.value / 100; clamp(); draw(); });
  host.addEventListener('click', e => {
    const r = e.target.closest('[data-ratio]'); if (r) { st.ratio = +r.dataset.ratio; host.querySelectorAll('[data-ratio]').forEach(b => b.classList.toggle('pri', b === r)); fit(); }
    if (e.target.closest('[data-rot]')) { st.rot = (st.rot + 1) % 4; fit(); }
    if (e.target.closest('[data-fit]')) fit();
  });
  return {
    ratio: () => st.ratio,
    /* rendu final : 480 px de large, hauteur selon le format */
    export() {
      const f = fr(), OW = 480, OH = Math.round(OW / st.ratio), k = OW / f.w, o = document.createElement('canvas'); o.width = OW; o.height = OH; const c = o.getContext('2d');
      c.fillStyle = '#111'; c.fillRect(0, 0, OW, OH); c.imageSmoothingQuality = 'high';
      c.translate(OW / 2 + st.x * k, OH / 2 + st.y * k); c.rotate(st.rot * Math.PI / 2); c.scale(st.z * k, st.z * k); c.drawImage(st.img, -st.img.width / 2, -st.img.height / 2);
      return o;
    }
  };
}
const toBlob = cv => new Promise(res => cv.toBlob(b => res(b), 'image/jpeg', .86));

/* ---------- application ---------- */
N.app({ id: 'library', name: 'Bibliothèque', icon: 'book', color: '#92400e', cat: 'Productivité', system: true, w: 1080, h: 680, size: '4 Mo',
  desc: 'Range tes objets sur des étagères, par la tranche : image recadrée, nom, prix, rangement automatique.',
  launch(win) {
    let d = load(), q = '', open = null, flash = null; d.items.forEach(i => { if (i.cover) COVERS[i.id] = i.cover; });
    const save = () => N.storage.set(KEY, d);
    const shelves = () => [...new Set(d.items.map(i => i.shelf).filter(Boolean))].sort(coll.compare);
    const visible = () => sorted(d, d.items.filter(i => (d.shelf === 'all' || i.shelf === d.shelf) && (!q || (i.name + ' ' + (i.author || '') + ' ' + (i.shelf || '') + ' ' + (i.note || '')).toLowerCase().includes(q.toLowerCase()))));
    const SZ = { s: 168, m: 214, l: 262 };

    win.body.innerHTML = `<div class="lb" data-wood="${d.wood}">
      <header class="lb-top">
        <div class="lb-brand">${N.ic('book', 22)}<div><b>Bibliothèque</b><small data-sum></small></div></div>
        <label class="lb-search">${N.ic('search', 15)}<input placeholder="Rechercher un objet, un rayon…" data-q></label>
        <div class="lb-seg" data-views>${[['shelf', 'Étagères'], ['covers', 'Couvertures'], ['list', 'Liste']].map(([k, l]) => `<button data-view="${k}">${l}</button>`).join('')}</div>
        <button class="nv-btn pri" data-add>${N.ic('plus', 15)} Ajouter</button>
      </header>
      <div class="lb-tools">
        <div class="lb-chips" data-shelves></div>
        <div class="lb-sortbox"><span class="nv-mut">Ranger par</span><select class="nv-in" data-sort>${SORTS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
        <button class="nv-btn sm" data-dir title="Inverser l’ordre"></button>
        <button class="nv-btn sm lb-plankbtn" data-plank title="Poser une planche de séparation (glisse-la où tu veux, double-clic ou glisse-la hors de l’étagère pour l’enlever)"><svg width="15" height="15" viewBox="0 0 16 16"><rect x="6" y="1" width="4" height="14" rx="1" fill="currentColor" opacity=".9"/><path d="M1 15h14" stroke="currentColor" stroke-width="1.6"/></svg> Planche</button>
        <button class="nv-btn sm" data-opts title="Réglages">${N.ic('settings', 15)}</button></div>
      </div>
      <main class="lb-main" data-main></main>
      <div class="lb-drop" hidden><div>${N.ic('upload', 34)}<b>Dépose ton image ici</b><span>Elle sera recadrée puis rangée sur l’étagère.</span></div></div>
      <div class="lb-detail" hidden></div>
    </div>`;
    const $ = s => win.body.querySelector(s), root = $('.lb'), main = $('[data-main]');

    function header() {
      const all = d.items, tot = all.reduce((s, i) => s + (+i.price || 0), 0);
      $('[data-sum]').textContent = `${all.length} objet${all.length > 1 ? 's' : ''} · valeur ${money(tot, d.cur)}`;
      win.body.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === d.view));
      $('[data-sort]').value = d.sort; $('[data-dir]').style.display = d.sort === 'manual' ? 'none' : ''; $('[data-dir]').textContent = d.dir > 0 ? (d.sort === 'name' || d.sort === 'shelf' ? 'A → Z' : d.sort === 'color' ? 'Arc-en-ciel' : '↑ Croissant') : (d.sort === 'name' || d.sort === 'shelf' ? 'Z → A' : d.sort === 'color' ? 'Inversé' : '↓ Décroissant');
      const sh = shelves();
      $('[data-shelves]').innerHTML = `<button class="${d.shelf === 'all' ? 'on' : ''}" data-shelf="all">Tout <i>${all.length}</i></button>` + sh.map(s => `<button class="${d.shelf === s ? 'on' : ''}" data-shelf="${esc(s)}">${esc(s)} <i>${all.filter(x => x.shelf === s).length}</i></button>`).join('');
      root.dataset.wood = d.wood; root.dataset.size = d.size;
    }

    /* une tranche */
    /* épaisseur : nombre de pages pour un livre, sinon longueur du nom */
    function spineW(it) { const h0 = hash(it.id); if (it.kind === 'book') return Math.max(26, Math.min(78, Math.round((it.pages || 280) / 9) + (h0 % 6))); return d.showName ? Math.max(40, Math.min(70, 36 + Math.round(it.name.length * 1.1) + (h0 % 12))) : 34 + (h0 % 20); }
    /* dos imprimé comme un vrai livre : auteur en haut, titre en grand, éditeur en bas */
    function spineText(it, w, h) {
      const title = String(it.name).replace(/\s*[—–:].*$/, '').trim(), vol = it.vol != null ? it.vol : N.libBooks.volOf(it.name), base = title.replace(/[,.]?\s*(?:tome|t\.|vol(?:ume)?\.?|#|n°)\s*\d+.*$/i, '').trim() || title;
      const short = base.replace(/\s+/g, '').length <= Math.floor((h - 90) / 22) && !/\s/.test(base.trim()) && base.length <= 9;
      const au = String(it.author || '').split(',')[0].trim(), auParts = au.split(/\s+/).filter(Boolean);
      const pub = String(it.publisher || '').replace(/(éditions?|editions?|publishing|publishers?|press|verlag|s\.a\.s?|sarl|group|groupe)\b/gi, '').trim();
      const pubTxt = pub.length <= 7 ? pub.toUpperCase() : pub.split(/\s+/).map(x => x[0]).join('').slice(0, 4).toUpperCase();
      const nL = base.replace(/\s+/g, '').length, fs = Math.max(10, Math.min(w * .5, 26, (h - 100) / (nL * 1.32)));
      return `<span class="lb-sx">${au ? `<b class="lb-sau" style="font-size:${Math.max(7, Math.min(w * .16, 10))}px">${(w < 44 ? auParts.slice(-1) : auParts.slice(0, 3)).map(esc).join('<br>')}</b>` : '<b class="lb-sau"></b>'}
        ${short ? `<span class="lb-stit up" style="font-size:${fs}px">${[...base.toUpperCase()].map(c => `<i>${esc(c)}</i>`).join('')}</span>` : `<span class="lb-stit rot" style="font-size:${Math.max(10, Math.min(w * .38, 17))}px">${esc(base)}</span>`}
        ${vol != null ? `<em class="lb-svol">${vol}</em>` : ''}${pubTxt ? `<b class="lb-spub" style="font-size:${Math.max(8, Math.min(w * .26, 13))}px">${esc(pubTxt)}</b>` : ''}</span>`;
    }
    function spine(it, i) {
      const h0 = hash(it.id), H = SZ[d.size] || 214, w = spineW(it), h = Math.round(H * (it.kind === 'book' ? (.9 + (h0 % 10) / 100) : (.86 + (h0 % 15) / 100)));
      const band = ['b0', 'b1', 'b2', 'b3'][h0 % 4];
      return `<button class="lb-sp ${band}${it.kind === 'book' ? ' bk' : ''}${flash === it.id ? ' new' : ''}${open === it.id ? ' out' : ''}" data-id="${it.id}" style="--w:${w}px;--h:${h}px;--c:${it.color || '#7c2d12'};--d:${(i % 40) * 18}ms${it.spine ? `;--s1:${it.spine[0]};--s2:${it.spine[1]};--s3:${it.spine[2]};--st:${it.spine[3]}` : ''}" aria-label="${esc(it.name)}" draggable="false">
        ${it.kind === 'book' ? (it.spinePhoto ? `<i class="lb-spine photo" data-img="spine:${it.id}"${bgOf('spine:' + it.id)}></i>` : `<i class="lb-spine tex" data-img="${it.id}"${bgOf(it.id)}></i>${spineText(it, w, h)}`) : `<i class="lb-img" data-img="${it.id}"${bgOf(it.id)}></i>`}<i class="lb-shade"></i>
        ${it.kind === 'book' && !it.spinePhoto ? '' : d.showName ? `<span class="lb-t">${esc(it.name)}</span>` : '<span class="lb-t lb-blank"></span>'}
        ${it.price ? `<span class="lb-p">${money(it.price, d.cur)}</span>` : ''}${it.kind === 'book' && (it.gut || it.hasText) ? '<i class="lb-readable" title="Lecture intégrale"></i>' : ''}
      </button>`;
    }
    const bgOf = id => urls[id] || COVERS[id] ? ` style="background-image:url('${urls[id] || COVERS[id]}')"` : '';
    /* ---------- ordre libre + planches de séparation ---------- */
    const DIVW = 20, isDiv = x => x && x.div;
    const showDivs = () => d.sort === 'manual' && d.shelf === 'all' && !q && !d.group;
    function fixOrder() { const ids = new Set(d.items.map(i => i.id)); d.order = (d.order || []).filter(t => t.startsWith('div:') || ids.has(t)); const have = new Set(d.order); d.items.slice().sort((a, b) => a.added - b.added).forEach(i => { if (!have.has(i.id)) d.order.push(i.id); }); }
    /* passe en « ordre libre » en gardant l'ordre affiché, et les planches à la même place */
    function toManual() { if (d.sort === 'manual') return; const divs = (d.order || []).map((t, i) => [t, i]).filter(([t]) => t.startsWith('div:')); d.order = sorted(d, d.items).map(i => i.id); divs.forEach(([t, i]) => d.order.splice(Math.min(i, d.order.length), 0, t)); d.sort = 'manual'; d.group = false; save(); header(); N.notify({ title: 'Bibliothèque', body: 'Ordre libre activé : range tes livres comme tu veux.', app: 'library' }); }
    function withDivs(list) { if (!showDivs()) return list; fixOrder(); const by = {}; list.forEach(i => { by[i.id] = i; }); return d.order.map(t => t.startsWith('div:') ? { div: true, id: t } : by[t]).filter(Boolean); }
    const divHTML = (t, i) => { const h0 = hash(t.id); return `<div class="lb-div${flash === t.id ? ' new' : ''}" data-div="${t.id}" style="--d:${(i % 40) * 18}ms;--g:${h0 % 40}px;--t:${(h0 % 5) - 2}deg" title="Planche de séparation — glisse-la, double-clic pour l’enlever"><i></i></div>`; };
    function addPlank() { toManual(); fixOrder(); const t = 'div:' + uid(); d.order.push(t); flash = t; save(); if (d.shelf !== 'all' || q) { d.shelf = 'all'; q = ''; $('[data-q]').value = ''; } if (d.view !== 'shelf') d.view = 'shelf'; render(); setTimeout(() => { const el = main.querySelector(`[data-div="${t}"]`); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60); }
    function dropPlank(t, el) { const go = () => { d.order = d.order.filter(x => x !== t); save(); render(); }; if (el) { el.classList.add('gone'); setTimeout(go, 380); } else go(); }
    /* FLIP : chaque tranche glisse de son ancienne place à la nouvelle */
    const tokOf = el => el.dataset.div || el.dataset.id;
    function snap() { const m = new Map(); main.querySelectorAll('.lb-sp,.lb-div').forEach(el => m.set(tokOf(el), el.getBoundingClientRect())); return m; }
    function flip(before, dur = 420) { if (!before || !before.size) return; main.querySelectorAll('.lb-sp,.lb-div').forEach(el => { const a = before.get(tokOf(el)); if (!a) return; const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return; const far = Math.abs(dy) > 20; el.animate(far ? [{ transform: `translate(${dx}px,${dy}px)`, offset: 0 }, { transform: `translate(${dx * .5}px,${dy * .5 - 30}px) rotate(${dx > 0 ? -6 : 6}deg)`, offset: .45 }, { transform: 'none' }] : [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: far ? dur + 120 : dur, easing: 'cubic-bezier(.2,.9,.25,1.15)' }); }); }
    /* découpe en rangées selon la largeur disponible → chaque rangée repose sur une planche */
    function rows(list) {
      const avail = Math.max(240, main.clientWidth - 70), out = []; let cur = [], used = 0;
      list.forEach(it => { const w = (isDiv(it) ? DIVW : spineW(it)) + 3; if (used + w > avail && cur.length) { out.push(cur); cur = []; used = 0; } cur.push(it); used += w; });
      if (cur.length) out.push(cur); return out;
    }
    let divsShown = false;
    function render() {
      divsShown = false;
      const before = d.view === 'shelf' && main.querySelector('.lb-sp,.lb-div') ? snap() : null; root.classList.toggle('lb-noin', !!before);
      header(); const list = visible();
      if (!d.items.length) {
        main.innerHTML = `<div class="lb-empty"><div class="lb-case demo">${'<div class="lb-row"><div class="lb-books"></div><div class="lb-plank"></div></div>'.repeat(3)}</div><div class="lb-emptytx"><h2>Ta bibliothèque est vide</h2><p class="nv-mut">Ajoute un objet : importe une image, recadre-la en vertical, donne-lui un nom et un prix. Il sera rangé tout seul, dans l’ordre.</p><button class="nv-btn pri" data-add>${N.ic('plus', 15)} Ajouter mon premier objet</button> <button class="nv-btn" data-demo>Voir un exemple</button></div></div>`;
        return;
      }
      if (!list.length) { main.innerHTML = `<div class="lb-empty"><div class="lb-emptytx"><h2>Rien ne correspond</h2><p class="nv-mut">Essaie un autre mot ou un autre rayon.</p></div></div>`; return; }
      if (d.view === 'shelf') {
        let html = '';
        if (d.group && d.sort === 'shelf' || d.group) {
          const groups = {}; list.forEach(it => (groups[it.shelf || 'Sans rayon'] = groups[it.shelf || 'Sans rayon'] || []).push(it));
          html = Object.keys(groups).sort(coll.compare).map(g => `<section class="lb-case"><h3 class="lb-plate"><span>${esc(g)}</span></h3>${rows(groups[g]).map(r => `<div class="lb-row"><div class="lb-books">${r.map(spine).join('')}</div><div class="lb-plank"></div></div>`).join('')}</section>`).join('');
        } else {
          let n = 0; divsShown = showDivs(); const R = rows(withDivs(list)), rowH = ({ s: 180, m: 230, l: 280 }[d.size] || 230) + 40, fill = Math.max(0, Math.ceil((main.clientHeight - 30) / rowH) - R.length);
          html = `<section class="lb-case">${R.map((r, ri) => `<div class="lb-row"><div class="lb-books">${r.map(it => isDiv(it) ? divHTML(it, n++) : spine(it, n++)).join('')}${ri === R.length - 1 ? '<i class="lb-end"></i>' : ''}</div><div class="lb-plank"></div></div>`).join('')}${'<div class="lb-row empty"><div class="lb-books"></div><div class="lb-plank"></div></div>'.repeat(fill)}</section>`;
        }
        main.innerHTML = html;
      } else if (d.view === 'covers') {
        main.innerHTML = `<div class="lb-covers">${list.map((it, i) => `<button class="lb-cv" data-id="${it.id}" style="--c:${it.color};--d:${(i % 40) * 20}ms"><i class="lb-img" data-img="${it.id}"></i><div><b>${esc(it.name)}</b><span>${money(it.price, d.cur)}</span>${it.shelf ? `<small>${esc(it.shelf)}</small>` : ''}</div></button>`).join('')}</div>`;
      } else {
        main.innerHTML = `<table class="lb-list"><thead><tr><th></th><th>Nom</th><th>Rayon</th><th>Ajouté</th><th class="r">Prix</th><th></th></tr></thead><tbody>${list.map(it => `<tr data-id="${it.id}"><td><i class="lb-img lb-thumb" data-img="${it.id}" style="--c:${it.color}"></i></td><td><b>${esc(it.name)}</b>${it.note ? `<br><small class="nv-mut">${esc(it.note.slice(0, 80))}</small>` : ''}</td><td>${esc(it.shelf || '—')}</td><td>${new Date(it.added).toLocaleDateString('fr-FR')}</td><td class="r"><b>${money(it.price, d.cur)}</b></td><td><button class="nv-ib" data-edit="${it.id}" title="Modifier">${N.ic('pen', 15)}</button></td></tr>`).join('')}</tbody><tfoot><tr><td></td><td colspan="3">${list.length} objet(s)</td><td class="r"><b>${money(list.reduce((s, i) => s + (+i.price || 0), 0), d.cur)}</b></td><td></td></tr></tfoot></table>`;
      }
      flip(before); fillImages(); if (flash) setTimeout(() => { flash = null; }, 1600);
    }
    async function fillImages() { for (const el of main.querySelectorAll('[data-img]')) { const u = await imgURL(el.dataset.img); if (u && el.isConnected) el.style.backgroundImage = `url('${u}')`; } spines(); }
    /* tranche d'un livre : on lit les couleurs du bord gauche de la couverture (là où elle rejoint
       la tranche) en haut, au milieu et en bas, et on en fait le dos du livre */
    let spBusy = false;
    async function spines() {
      if (spBusy) return; spBusy = true; let changed = false;
      try { for (const it of d.items.filter(x => x.kind === 'book' && !x.spine)) {
        let b = await IDB.get(it.id); if (!b && it.cover) { try { b = await N.libBooks.NET.blob(it.cover); if (b && b.size > 1500) await IDB.put(it.id, b); else b = null; } catch (e) { b = null; } }
        if (!b || typeof b === 'string') continue;
        try { const bmp = await createImageBitmap(b), cv = document.createElement('canvas'); cv.width = 24; cv.height = 60; const c = cv.getContext('2d');
          c.drawImage(bmp, 0, 0, Math.max(4, bmp.width * .06), bmp.height, 0, 0, 24, 60); const px = c.getImageData(0, 0, 24, 60).data;
          const avg = (y0, y1) => { let r = 0, g = 0, bl = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < 24; x++) { const i = (y * 24 + x) * 4; r += px[i]; g += px[i + 1]; bl += px[i + 2]; n++; } return [r / n, g / n, bl / n]; };
          const hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
          const t = avg(0, 18), m = avg(18, 42), bo = avg(42, 60), lum = (m[0] * .299 + m[1] * .587 + m[2] * .114);
          it.spine = [hex(t), hex(m), hex(bo), lum > 150 ? '#1c1410' : '#f8f1e4']; changed = true; } catch (e) {}
      } } finally { spBusy = false; }
      if (changed) { save(); render(); }
    }

    /* ---------- fiche détaillée : le livre sort de l'étagère ---------- */
    async function detail(id) {
      const it = d.items.find(x => x.id === id); if (!it) return; open = id; const box = $('.lb-detail'), u = await imgURL(id);
      const sp = main.querySelector(`.lb-sp[data-id="${id}"]`); if (sp) sp.classList.add('out');
      const list = visible(), idx = list.findIndex(x => x.id === id);
      box.innerHTML = `<div class="lb-dbg" data-close></div><article class="lb-card" style="--c:${it.color}">
        <div class="lb-book3d"><div class="lb-cover" style="background-image:url('${u}')"></div><div class="lb-spine3d"><span>${esc(it.name)}</span></div></div>
        <div class="lb-info">
          <small class="nv-mut">${it.shelf ? esc(it.shelf) + ' · ' : ''}n° ${idx + 1} sur ${list.length}</small>
          <h2>${esc(it.name)}</h2>${it.author ? `<div class="lb-author">${esc(it.author)}${it.year ? ' · ' + esc(it.year) : ''}</div>` : ''}${it.price ? `<div class="lb-price">${money(it.price, d.cur)}</div>` : ''}
          ${it.kind === 'book' ? `<div class="lb-readbox">${it.gut || it.hasText ? `<button class="nv-btn pri lb-readbtn" data-read="${id}">📖 Lire le livre${N.storage.get('lib.read.' + id, 0) ? ' (reprendre)' : ''}</button>` : `<button class="nv-btn" data-findtext="${id}">Chercher le texte intégral</button>`}<button class="nv-btn sm" data-importtext="${id}">Importer mon fichier (EPUB, TXT)</button><button class="nv-btn sm" data-spinephoto="${id}">📷 ${it.spinePhoto ? 'Changer la' : 'Mettre la vraie'} photo de la tranche</button><small class="nv-mut" data-textinfo>${it.gut ? 'Texte intégral : Project Gutenberg (domaine public)' : it.hasText ? 'Texte importé depuis ton fichier' : ''}</small></div>` : ''}
          ${it.note ? `<p class="lb-note">${esc(it.note)}</p>` : ''}
          <dl><dt>Ajouté le</dt><dd>${new Date(it.added).toLocaleDateString('fr-FR', { dateStyle: 'long' })}</dd>${it.edited ? `<dt>Modifié le</dt><dd>${new Date(it.edited).toLocaleDateString('fr-FR', { dateStyle: 'long' })}</dd>` : ''}${it.kind === 'book' ? `${it.pages ? `<dt>Pages</dt><dd>${it.pages}</dd>` : ''}${it.isbn ? `<dt>ISBN</dt><dd>${esc(it.isbn)}</dd>` : ''}${it.src ? `<dt>Source</dt><dd>${esc(it.src)}</dd>` : ''}` : `<dt>Format</dt><dd>${(RATIOS.find(r => Math.abs(r[1] - it.ratio) < .01) || ['2:3'])[0]}</dd>`}</dl>
          <div class="lb-acts"><button class="nv-btn${it.kind === 'book' ? '' : ' pri'}" data-edit="${id}">${N.ic('pen', 15)} Modifier</button>${it.kind === 'book' ? '' : `<button class="nv-btn" data-recrop="${id}">Recadrer</button>`}<button class="nv-btn" data-dup="${id}">Dupliquer</button><button class="nv-btn danger" data-del="${id}">${N.ic('trash', 15)} Supprimer</button></div>
          <div class="lb-nav"><button class="nv-btn sm" data-goto="${list[idx - 1] ? list[idx - 1].id : ''}" ${idx > 0 ? '' : 'disabled'}>← Précédent</button><button class="nv-btn sm" data-goto="${list[idx + 1] ? list[idx + 1].id : ''}" ${idx < list.length - 1 ? '' : 'disabled'}>Suivant →</button></div>
        </div><button class="nv-ib lb-x" data-close title="Fermer">${N.ic('x', 18)}</button></article>`;
      box.hidden = false; requestAnimationFrame(() => box.classList.add('on'));
    }
    function closeDetail() { const box = $('.lb-detail'); box.classList.remove('on'); main.querySelectorAll('.lb-sp.out').forEach(s => s.classList.remove('out')); open = null; setTimeout(() => { if (!open) box.hidden = true; }, 260); }

    /* ---------- ajout / modification ---------- */
    async function editor(it, file, recropOnly) {
      const isNew = !it; it = it || { id: uid(), name: '', price: '', shelf: d.shelf !== 'all' ? d.shelf : '', note: '', ratio: 2 / 3 };
      let src = file ? await fileToURL(file) : null; if (!src && !isNew) src = await imgURL(it.id);
      let crop = null, step = src ? (recropOnly ? 1 : 1) : 0;
      const sh = shelves();
      const res = await N.ui.dialog({ title: isNew ? 'Ajouter à la bibliothèque' : 'Modifier « ' + it.name + ' »', wide: true,
        html: `<div class="lb-ed">
          <ol class="lb-steps"><li data-st="0">Image</li><li data-st="1">Recadrage</li><li data-st="2">Infos</li></ol>
          <div class="lb-pane" data-p="0"><label class="lb-pick"><input type="file" accept="image/*" hidden>${N.ic('upload', 30)}<b>Choisir une image</b><span>ou glisse-la ici, ou colle-la (Ctrl+V)</span></label></div>
          <div class="lb-pane" data-p="1"></div>
          <div class="lb-pane" data-p="2"><div class="lb-form"><div class="lb-prev"><i></i></div><div>
            <label class="nv-lbl">Nom<input class="nv-in" name="name" maxlength="80" value="${esc(it.name)}" placeholder="Ex. : Montre, Jordan 1, One Piece tome 1…" required></label>
            <label class="nv-lbl">Prix<div class="lb-pricein"><input class="nv-in" name="price" inputmode="decimal" autocomplete="off" value="${esc(it.price)}" placeholder="0"><span>${esc(d.cur)}</span></div></label>
            <label class="nv-lbl">Rayon (étagère)<input class="nv-in" name="shelf" list="lbShelves" value="${esc(it.shelf || '')}" placeholder="Ex. : Mangas, Sneakers, Jeux…"><datalist id="lbShelves">${sh.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
            <label class="nv-lbl">Note<textarea class="nv-in" name="note" rows="3" placeholder="Facultatif">${esc(it.note || '')}</textarea></label>
          </div></div></div>
          <div class="lb-edbar"><button type="button" class="nv-btn" data-back>← Retour</button><span></span><button type="button" class="nv-btn pri" data-next>Suivant →</button></div>
        </div>`,
        buttons: [{ l: 'Annuler', v: null }, { l: 'ok', v: o => o._result || null }],
        onOpen(o) {
          o.querySelector('[data-b="1"]').style.display = 'none'; o.querySelector('.nv-dlg').classList.add('lb-dlg');
          o.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.stopPropagation(); o.querySelector('[data-next]').click(); } }, true);
          const panes = o.querySelectorAll('.lb-pane'), next = o.querySelector('[data-next]'), back = o.querySelector('[data-back]');
          const foot = o.querySelector('.nv-dlg-b, .nv-dbtns, footer');
          const go = async n => {
            if (n === 2 && crop && o._visited) { const cv = crop.export(); o._cv = cv; o._ratio = crop.ratio(); o.querySelector('.lb-prev i').style.backgroundImage = `url('${cv.toDataURL('image/jpeg', .8)}')`; o.querySelector('.lb-prev i').style.aspectRatio = String(crop.ratio()); }
            if (n === 1) o._visited = true; step = n; panes.forEach(p => p.hidden = +p.dataset.p !== n); o.querySelectorAll('.lb-steps li').forEach(l => { l.classList.toggle('on', +l.dataset.st === n); l.classList.toggle('done', +l.dataset.st < n); });
            back.style.visibility = n > (isNew ? 0 : 1) ? 'visible' : 'hidden'; next.textContent = n === 2 ? (isNew ? 'Ranger sur l’étagère' : 'Enregistrer') : 'Suivant →'; next.disabled = n === 0 && !src;
            if (n === 2) setTimeout(() => o.querySelector('[name=name]').focus(), 50);
          };
          const useFile = async f => { if (!f || !/^image\//.test(f.type)) return N.notify({ title: 'Bibliothèque', body: 'Ce fichier n’est pas une image.' }); src = await fileToURL(f); crop = cropper(panes[1], src, it.ratio); go(1); };
          o.querySelector('input[type=file]').addEventListener('change', e => useFile(e.target.files[0]));
          const pick = o.querySelector('.lb-pick'); pick.addEventListener('dragover', e => { e.preventDefault(); pick.classList.add('hov'); }); pick.addEventListener('dragleave', () => pick.classList.remove('hov')); pick.addEventListener('drop', e => { e.preventDefault(); pick.classList.remove('hov'); useFile(e.dataTransfer.files[0]); });
          o.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(f => /^image\//.test(f.type)); if (f) useFile(f); });
          back.addEventListener('click', () => go(step - 1 === 0 && !isNew ? 1 : step - 1));
          next.addEventListener('click', () => {
            if (step < 2) return go(step + 1);
            const f = Object.fromEntries(['name', 'price', 'shelf', 'note'].map(k => [k, o.querySelector(`[name=${k}]`).value.trim()]));
            if (!f.name) { o.querySelector('[name=name]').classList.add('err'); o.querySelector('[name=name]').focus(); return; }
            o._result = { f, cv: o._cv || null, ratio: o._ratio }; o.querySelector('[data-b="1"]').click();
          });
          if (src) { crop = cropper(panes[1], src, it.ratio); if (isNew || recropOnly) go(1); else { go(2); loadImg(src).then(() => { const pv = o.querySelector('.lb-prev i'); pv.style.backgroundImage = `url('${src}')`; pv.style.aspectRatio = String(it.ratio || 2 / 3); }); crop = null; setTimeout(() => { crop = cropper(panes[1], src, it.ratio); }, 0); o._fresh = false; } } else go(0);
          if (!isNew) { const chg = document.createElement('button'); chg.type = 'button'; chg.className = 'nv-btn sm'; chg.textContent = 'Changer l’image'; chg.onclick = () => go(0); o.querySelector('.lb-edbar span').appendChild(chg); }
        }
      });
      return res;
    }
    async function runEditor(it, file, recropOnly) {
      if (win._lbBusy) return; win._lbBusy = true;
      try {
        const r = await editor(it, file, recropOnly); if (!r) return null;
        const { f, cv, ratio } = r, isNew = !it, item = it || { id: uid(), added: Date.now() };
        item.name = f.name; item.price = f.price === '' ? 0 : Math.round(parseFloat(String(f.price).replace(',', '.')) * 100) / 100 || 0; item.shelf = f.shelf; item.note = f.note; if (!isNew) item.edited = Date.now();
        if (cv) { item.ratio = ratio; item.color = avgColor(cv); await IDB.put(item.id, await toBlob(cv)); if (urls[item.id] && urls[item.id].startsWith('blob:')) URL.revokeObjectURL(urls[item.id]); delete urls[item.id]; }
        if (!item.color) item.color = '#7c2d12';
        if (isNew) d.items.push(item); save(); flash = item.id; render();
        const el = main.querySelector(`[data-id="${item.id}"]`); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return item;
      } finally { win._lbBusy = false; }
    }

    /* ---------- livres ---------- */
    const B = N.libBooks;
    function addMenu(btn) {
      const r = btn.getBoundingClientRect();
      N.shell.menu({ clientX: r.left, clientY: r.bottom + 4, preventDefault() {}, stopPropagation() {} }, [{ h: 'Ajouter' }, { l: 'Un livre (recherche mondiale)', ic: 'book', f: () => addBook() }, { l: 'Un objet (avec une image)', ic: 'image', f: () => runEditor(null) }]);
    }
    async function addBook(q0) {
      let picked = null;
      const res = await N.ui.dialog({ title: 'Ajouter un livre', html: `<div class="lbk">
        <label class="lb-search lbk-q">${N.ic('search', 15)}<input placeholder="Titre, auteur ou ISBN — ex. : Le Petit Prince" value="${esc(q0 || '')}" data-bq></label>
        <div class="lbk-res" data-res><p class="nv-mut lbk-hint">Tape le nom d’un livre : plus de 40 millions de titres (Open Library, Google Books).</p></div>
        <div class="lbk-form" hidden><div class="lbk-sel"></div>
          <div class="lbk-fields"><label class="nv-lbl">Prix (facultatif)<div class="lb-pricein"><input class="nv-in" name="price" inputmode="decimal" autocomplete="off" placeholder="0"><span>${esc(d.cur)}</span></div></label>
          <label class="nv-lbl">Rayon<input class="nv-in" name="shelf" list="lbShelves2" value="${esc(d.shelf !== 'all' ? d.shelf : 'Livres')}"><datalist id="lbShelves2">${shelves().map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
          <label class="nv-lbl">Note<input class="nv-in" name="note" placeholder="Facultatif"></label></div></div></div>`,
        buttons: [{ l: 'Annuler', v: null }, { l: 'Ranger sur l’étagère', pri: true, v: o => picked ? { serie: o._serie || null, b: picked, price: o.querySelector('[name=price]').value.trim(), shelf: o.querySelector('[name=shelf]').value.trim(), note: o.querySelector('[name=note]').value.trim() } : null }],
        onOpen(o) {
          o.querySelector('.nv-dlg').classList.add('lb-dlg', 'lbk-dlg'); const inp = o.querySelector('[data-bq]'), box = o.querySelector('[data-res]'), okb = o.querySelector('[data-b="1"]'); okb.disabled = true;
          let tm = null, seq = 0, list = [];
          let page = 0;
          const card = (b, i) => `<button type="button" class="lbk-it" data-bi="${i}"><i style="${b.thumb ? `background-image:url('${b.thumb}')` : ''}">${b.thumb ? '' : esc(b.title.slice(0, 30))}</i>${b.vol != null ? `<em class="lbk-vol">T.${b.vol}</em>` : ''}<b>${esc(b.title)}</b><small>${esc(b.author || 'Auteur inconnu')}${b.year ? ' · ' + b.year : ''}</small></button>`;
          const paint = () => { box.innerHTML = list.length ? `<div class="lbk-grid">${list.map(card).join('')}</div><div class="lbk-more"><button type="button" class="nv-btn sm" data-more>Afficher plus de résultats</button></div>` : '<p class="nv-mut lbk-hint">Aucun livre trouvé. Essaie avec le nom de l’auteur ou l’ISBN.</p>'; };
          const run = async () => { const q = inp.value.trim(); if (q.length < 2) return; const my = ++seq; page = 0; box.innerHTML = '<div class="lbk-load"><i class="nv-spin"></i> Recherche dans Open Library et Google Books…</div>';
            try { list = await B.searchBooks(q); if (my !== seq) return;
              /* si la recherche ressemble à une série, on range les tomes dans l'ordre */
              const withVol = list.filter(b => b.vol != null); if (withVol.length >= 3) list.sort((a, b) => (a.series === b.series ? (a.vol ?? 1e9) - (b.vol ?? 1e9) : 0) || (!!b.cover - !!a.cover));
              paint();
            } catch (e) { if (my === seq) box.innerHTML = `<p class="lbk-err">Impossible de joindre la base de livres.<br><small>${window.rubbyNative ? esc(e.message) : 'Dans l’aperçu web, Internet est bloqué : la recherche marche dans la version installée (.exe) ou la version locale.'}</small></p>`; }
          };
          box.addEventListener('click', async e => { const m = e.target.closest('[data-more]'); if (!m) return; m.disabled = true; m.textContent = 'Recherche…'; try { const more = await B.searchBooks(inp.value.trim(), ++page); const keys = new Set(list.map(b => b.isbn || b.title + b.vol)); list = list.concat(more.filter(b => !keys.has(b.isbn || b.title + b.vol))); paint(); } catch (x) { m.textContent = 'Erreur, réessayer'; m.disabled = false; } });
          inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 380); });
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); clearTimeout(tm); run(); } }, true);
          box.addEventListener('click', e => { const b = e.target.closest('[data-bi]'); if (!b) return; picked = list[+b.dataset.bi]; box.querySelectorAll('.lbk-it').forEach(x => x.classList.toggle('on', x === b)); okb.disabled = false;
            const f = o.querySelector('.lbk-form'); f.hidden = false; f.querySelector('.lbk-sel').innerHTML = `<i style="${picked.thumb ? `background-image:url('${picked.thumb}')` : ''}"></i><div><b>${esc(picked.title)}</b><small>${esc(picked.author || '')}${picked.year ? ' · ' + picked.year : ''}${picked.pages ? ' · ' + picked.pages + ' pages' : ''}</small></div>`; f.querySelector('[name=price]').focus();
            if (picked.vol != null && picked.series) { const sb = document.createElement('button'); sb.type = 'button'; sb.className = 'nv-btn sm lbk-serie'; sb.textContent = 'Ajouter toute la série « ' + picked.title.replace(/[—–:(,].*$/, '').replace(/(?:tome|t\.|vol(?:ume)?\.?|#|n°)\s*\d+.*$/i, '').trim() + ' »'; sb.onclick = () => { o._serie = picked; okb.click(); }; f.querySelector('.lbk-sel div').appendChild(sb); } });
          if (q0) run(); else setTimeout(() => inp.focus(), 30);
        } });
      if (!res) return;
      if (res.serie) return addSeries(res);
      const b = res.b, it = { id: uid(), kind: 'book', name: b.title, author: b.author, publisher: b.publisher || '', year: b.year, pages: b.pages, isbn: b.isbn, src: b.src, cover: b.cover || b.thumb, price: res.price ? Math.round(parseFloat(res.price.replace(',', '.')) * 100) / 100 || 0 : 0, shelf: res.shelf, note: res.note, added: Date.now(), ratio: 2 / 3, color: colorFor(b.title) };
      d.items.push(it); COVERS[it.id] = it.cover; save(); flash = it.id; render();
      const el = main.querySelector(`[data-id="${it.id}"]`); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      /* garde la couverture en local si possible, puis cherche le texte intégral */
      if (it.cover) B.NET.blob(it.cover).then(async bl => { if (bl && bl.size > 1500) { await IDB.put(it.id, bl); delete urls[it.id]; } }).catch(() => {});
      findText(it.id, false);
    }
    const colorFor = s => `hsl(${hash(s) % 360} 45% 32%)`;
    /* toute la série d'un coup : chaque tome trouvé est rangé dans l'ordre sur l'étagère */
    async function addSeries(res) {
      const p = res.picked || res.b, base = p.title.replace(/[—–:(,].*$/, '').replace(/(?:tome|t\.|vol(?:ume)?\.?|#|n°)\s*\d+.*$/i, '').replace(/\b\d{1,4}\s*$/, '').trim();
      const prog = N.notify({ title: 'Bibliothèque', body: `Recherche de tous les tomes de « ${base} »…` });
      let vols = []; try { vols = await B.seriesBooks(base, p.author, n => {}); } catch (e) {}
      if (!vols.length) return N.notify({ title: 'Bibliothèque', body: 'Aucun tome trouvé pour cette série.' });
      const have = new Set(d.items.filter(i => i.kind === 'book').map(i => B.norm(i.name)));
      const add = vols.filter(v => !have.has(B.norm(v.title)));
      if (!await N.ui.confirm('Ajouter la série', `${vols.length} tome(s) trouvé(s) de « ${base} » (du tome ${vols[0].vol} au tome ${vols[vols.length - 1].vol}). ${add.length} seront ajoutés${add.length < vols.length ? ' (les autres sont déjà dans ta bibliothèque)' : ''}.`, 'Tout ajouter')) return;
      const shelf = res.shelf || base, now = Date.now();
      add.forEach((b, i) => { const it = { id: uid(), kind: 'book', name: b.title, author: b.author, publisher: b.publisher || '', year: b.year, pages: b.pages, isbn: b.isbn, src: b.src, cover: b.cover || b.thumb, vol: b.vol, series: base, price: res.price ? Math.round(parseFloat(res.price.replace(',', '.')) * 100) / 100 || 0 : 0, shelf, note: '', added: now + i, ratio: 2 / 3, color: colorFor(b.title) }; d.items.push(it); if (it.cover) COVERS[it.id] = it.cover; });
      d.shelf = shelf; d.sort = 'name'; save(); render(); N.notify({ title: 'Bibliothèque', body: `${add.length} tome(s) de « ${base} » rangés dans le rayon « ${shelf} ».` });
    }
    async function findText(id, loud) {
      const it = d.items.find(x => x.id === id); if (!it) return; const info = $('.lb-detail [data-textinfo]'); if (info && loud) info.textContent = 'Recherche du texte intégral…';
      try { const g = await B.findFullText(it.name, it.author); if (g) { it.gut = g; save(); if (open === id) detail(id); else render(); if (loud) N.notify({ title: 'Bibliothèque', body: `« ${it.name} » est dans le domaine public : lecture intégrale disponible.` }); }
        else if (loud && info) info.textContent = 'Pas de texte libre de droits trouvé (le livre est sans doute encore protégé). Tu peux importer ton propre fichier EPUB ou TXT.'; }
      catch (e) { if (loud && info) info.textContent = 'Impossible de joindre Project Gutenberg pour le moment.'; }
    }
    function importText(id) {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.epub,.txt,.html,.htm,.md';
      inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { const tx = await B.readFileText(f); if (tx.length < 200) throw new Error('Texte trop court ou illisible'); await IDB.put('txt:' + id, tx); const it = d.items.find(x => x.id === id); it.hasText = true; it.textFile = f.name; save(); detail(id); N.notify({ title: 'Bibliothèque', body: `Texte importé (${Math.round(tx.length / 1000)} k caractères).` }); } catch (e) { N.notify({ title: 'Import impossible', body: e.message }); } };
      inp.click();
    }
    /* photo de la vraie tranche : prise avec le téléphone ou trouvée en ligne, recadrée en bande verticale */
    function spinePhoto(id) {
      const it = d.items.find(x => x.id === id); if (!it) return; const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const src = await fileToURL(f); let crop = null;
        const ok = await N.ui.dialog({ title: 'Tranche de « ' + it.name + ' »', html: '<div class="lb-sp-crop"></div>', buttons: [{ l: 'Annuler', v: false }, { l: 'Utiliser cette tranche', pri: true, v: true }], onOpen(o) { o.querySelector('.nv-dlg').classList.add('lb-dlg'); crop = cropper(o.querySelector('.lb-sp-crop'), src, 1 / 6); } });
        if (!ok || !crop) return; const cv = crop.export(); await IDB.put('spine:' + id, await toBlob(cv)); delete urls['spine:' + id]; it.spinePhoto = true; save(); closeDetail(); flash = id; render(); };
      inp.click();
    }
    async function readBook(id) {
      const it = d.items.find(x => x.id === id); if (!it) return; let tx = await IDB.get('txt:' + id);
      if (!tx && it.gut) { const btn = $('.lb-detail [data-read]'); if (btn) { btn.disabled = true; btn.textContent = 'Téléchargement du livre…'; }
        try { tx = B.cleanGutenberg(await B.NET.text(it.gut.url)); await IDB.put('txt:' + id, tx); } catch (e) { if (btn) { btn.disabled = false; btn.textContent = '📖 Lire le livre'; } return N.notify({ title: 'Lecture impossible', body: window.rubbyNative ? 'Téléchargement échoué : ' + e.message : 'Le site de Project Gutenberg bloque le téléchargement depuis un navigateur. Ça marche dans la version installée (.exe) ; sinon importe le fichier EPUB.' }); } }
      if (!tx) return importText(id);
      closeDetail(); B.openReader(root, it, tx, { onClose: () => {} });
    }

    async function remove(id) {
      const it = d.items.find(x => x.id === id); if (!it) return;
      if (!await N.ui.confirm('Supprimer', `Retirer « ${it.name} » de la bibliothèque ?`, 'Supprimer', true)) return;
      d.items = d.items.filter(x => x.id !== id); d.order = (d.order || []).filter(x => x !== id); save(); IDB.del(id); IDB.del('txt:' + id); IDB.del('spine:' + id); N.storage.set('lib.read.' + id, null); closeDetail();
      const el = main.querySelector(`.lb-sp[data-id="${CSS.escape(id)}"]`); if (el) { el.classList.add('gone'); setTimeout(render, 420); } else render();
    }
    async function duplicate(id) {
      const it = d.items.find(x => x.id === id); if (!it) return; const n = Object.assign({}, it, { id: uid(), name: it.name + ' (copie)', added: Date.now() });
      const b = await IDB.get(id); if (b) await IDB.put(n.id, b); d.items.push(n); save(); flash = n.id; closeDetail(); render();
    }
    function options() {
      N.ui.dialog({ title: 'Réglages de la bibliothèque', html: `
        <label class="nv-lbl">Bois des étagères<select class="nv-in" name="wood">${WOODS.map(([k, l]) => `<option value="${k}" ${d.wood === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="nv-lbl">Taille des tranches<select class="nv-in" name="size">${[['s', 'Petites'], ['m', 'Moyennes'], ['l', 'Grandes']].map(([k, l]) => `<option value="${k}" ${d.size === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="nv-lbl">Devise<select class="nv-in" name="cur">${['€', '$', '£', 'CHF', 'FCFA'].map(c => `<option ${d.cur === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="nv-row" style="gap:10px;margin:6px 0 4px"><input type="checkbox" name="showName" ${d.showName ? 'checked' : ''}> Afficher le nom sur la tranche</label>
        <label class="nv-row" style="gap:10px;margin:6px 0 14px"><input type="checkbox" name="group" ${d.group ? 'checked' : ''}> Une étagère séparée par rayon</label>
        <div class="nv-row" style="gap:8px;flex-wrap:wrap"><button type="button" class="nv-btn sm" data-x="export">Exporter (Documents)</button><button type="button" class="nv-btn sm" data-x="import">Importer une sauvegarde</button><button type="button" class="nv-btn sm danger" data-x="wipe">Tout vider</button></div>`,
        buttons: [{ l: 'Annuler', v: null }, { l: 'Appliquer', pri: true, v: o => ({ wood: o.querySelector('[name=wood]').value, size: o.querySelector('[name=size]').value, cur: o.querySelector('[name=cur]').value, group: o.querySelector('[name=group]').checked, showName: o.querySelector('[name=showName]').checked }) }],
        onOpen(o) { o.addEventListener('click', async e => { const x = e.target.closest('[data-x]'); if (!x) return;
          if (x.dataset.x === 'export') await exportLib();
          if (x.dataset.x === 'import') importLib();
          if (x.dataset.x === 'wipe' && await N.ui.confirm('Tout vider', 'Supprimer tous les objets de la bibliothèque ?', 'Tout supprimer', true)) { d.items.forEach(i => IDB.del(i.id)); d.items = []; save(); render(); }
        }); }
      }).then(v => { if (v) { Object.assign(d, v); save(); render(); } });
    }
    async function exportLib() {
      const items = []; for (const it of d.items) { const b = await IDB.get(it.id); let img = ''; if (b) img = typeof b === 'string' ? b : await fileToURL(b); items.push(Object.assign({}, it, { img })); }
      const json = JSON.stringify({ app: 'Rubby Bibliothèque', v: 1, date: Date.now(), cur: d.cur, items });
      try { N.vfs.write('/Documents', 'Bibliotheque-sauvegarde.json', 'txt', json); N.notify({ title: 'Bibliothèque', body: 'Sauvegarde enregistrée dans Documents/Bibliotheque-sauvegarde.json' }); } catch (e) { N.notify({ title: 'Bibliothèque', body: 'Export impossible : ' + e.message }); }
    }
    function importLib() {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = async () => { try { const j = JSON.parse(await inp.files[0].text()); let n = 0; for (const it of j.items || []) { const id = d.items.some(x => x.id === it.id) ? uid() : it.id; if (it.img) { const b = await (await fetch(it.img)).blob(); await IDB.put(id, b); } const c = Object.assign({}, it, { id }); delete c.img; d.items.push(c); n++; } save(); render(); N.notify({ title: 'Bibliothèque', body: n + ' objet(s) importé(s).' }); } catch (e) { N.notify({ title: 'Bibliothèque', body: 'Fichier de sauvegarde invalide.' }); } };
      inp.click();
    }
    /* exemple : couvertures générées (dégradés + motif), rien de copié */
    async function demo() {
      const S = [['Montre automatique', 349, 'Montres', ['#0f172a', '#334155']], ['Sneakers blanches', 129.9, 'Sneakers', ['#e2e8f0', '#94a3b8']], ['Casque audio', 199, 'Tech', ['#1e1b4b', '#6366f1']], ['Manga — Tome 1', 7.2, 'Mangas', ['#7f1d1d', '#f97316']], ['Manga — Tome 2', 7.2, 'Mangas', ['#78350f', '#facc15']], ['Parfum', 89, 'Beauté', ['#4c0519', '#fb7185']], ['Manette sans fil', 69.99, 'Tech', ['#052e16', '#22c55e']], ['Veste en cuir', 240, 'Mode', ['#1c1917', '#a16207']], ['Lunettes de soleil', 155, 'Mode', ['#082f49', '#38bdf8']], ['Carnet de notes', 14.5, 'Papeterie', ['#3b0764', '#c084fc']], ['Figurine', 45, 'Collection', ['#18181b', '#ef4444']], ['Jeu de société', 39.9, 'Jeux', ['#134e4a', '#2dd4bf']]];
      for (const [name, price, shelf, [a, b]] of S) {
        const cv = document.createElement('canvas'); cv.width = 480; cv.height = 720; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 480, 720); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, 480, 720);
        c.globalAlpha = .14; c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(Math.random() * 480, Math.random() * 720, 30 + Math.random() * 120, 0, 7); c.fill(); }
        const it = { id: uid(), name, price, shelf, note: '', ratio: 2 / 3, added: Date.now() - Math.random() * 9e9, color: avgColor(cv) }; await IDB.put(it.id, await toBlob(cv)); d.items.push(it);
      }
      save(); render();
    }

    /* ---------- événements ---------- */
    win.body.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('[data-add]')) return addMenu(t.closest('[data-add]'));
      const rd = t.closest('[data-read]'); if (rd) return readBook(rd.dataset.read);
      const ft = t.closest('[data-findtext]'); if (ft) return findText(ft.dataset.findtext, true);
      const it2 = t.closest('[data-importtext]'); if (it2) return importText(it2.dataset.importtext);
      const spp = t.closest('[data-spinephoto]'); if (spp) return spinePhoto(spp.dataset.spinephoto);
      if (t.closest('[data-demo]')) return demo();
      if (t.closest('[data-plank]')) return addPlank();
      if (dragEnded) return;
      const v = t.closest('[data-view]'); if (v) { d.view = v.dataset.view; save(); return render(); }
      const s = t.closest('[data-shelf]'); if (s) { d.shelf = s.dataset.shelf; save(); return render(); }
      if (t.closest('[data-dir]')) { d.dir *= -1; save(); return render(); }
      if (t.closest('[data-opts]')) return options();
      if (t.closest('[data-close]')) return closeDetail();
      const ed = t.closest('[data-edit]'); if (ed) { const it = d.items.find(x => x.id === ed.dataset.edit); closeDetail(); return runEditor(it); }
      const rc = t.closest('[data-recrop]'); if (rc) { const it = d.items.find(x => x.id === rc.dataset.recrop); closeDetail(); return runEditor(it, null, true); }
      const du = t.closest('[data-dup]'); if (du) return duplicate(du.dataset.dup);
      const de = t.closest('[data-del]'); if (de) return remove(de.dataset.del);
      const gt = t.closest('[data-goto]'); if (gt && gt.dataset.goto) { main.querySelectorAll('.lb-sp.out').forEach(x => x.classList.remove('out')); return detail(gt.dataset.goto); }
      const b = t.closest('.lb-sp,.lb-cv,tr[data-id]'); if (b) return detail(b.dataset.id);
    });
    main.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('.lb-sp,.lb-div')) e.preventDefault(); });
    main.addEventListener('dblclick', e => { const dv = e.target.closest('.lb-div'); if (dv) dropPlank(dv.dataset.div, dv); });

    /* ---------- glisser-déposer : livres et planches se rangent où tu veux ---------- */
    let drag = null, dragEnded = false;
    main.addEventListener('pointerdown', e => {
      if (d.view !== 'shelf' || e.button !== 0 || open) return; const el = e.target.closest('.lb-sp,.lb-div'); if (!el) return; e.preventDefault(); try { getSelection().removeAllRanges(); } catch (x) {}
      drag = { el, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, vx: 0, on: false, div: el.classList.contains('lb-div') };
    });
    function dragStart() {
      const el = drag.el; drag.on = true; const wasSorted = d.sort !== 'manual' || d.group;
      if (wasSorted) { toManual(); }
      const r = el.getBoundingClientRect(), rr = root.getBoundingClientRect(), sc = rr.width / root.offsetWidth || 1; drag.sc = sc; drag.rr = rr;
      drag.ox = (drag.x0 - r.left) / sc; drag.oy = (drag.y0 - r.top) / sc;
      const g = el.cloneNode(true); g.classList.remove('new', 'out'); g.classList.add('lb-fly'); g.style.width = el.offsetWidth + 'px'; g.style.height = el.offsetHeight + 'px';
      g.style.left = (r.left - rr.left) / sc + 'px'; g.style.top = (r.top - rr.top) / sc + 'px'; root.appendChild(g); drag.g = g;
      el.classList.add('lb-hole'); root.classList.add('lb-dragging'); drag.raf = requestAnimationFrame(tick);
    }
    function tick() { if (!drag || !drag.on) return; const m = main.getBoundingClientRect();
      if (drag.y < m.top + 60) main.scrollTop -= Math.ceil((m.top + 60 - drag.y) / 4); else if (drag.y > m.bottom - 60) main.scrollTop += Math.ceil((drag.y - m.bottom + 60) / 4);
      drag.raf = requestAnimationFrame(tick); }
    function place() {
      const { el, x, y } = drag, m = main.getBoundingClientRect(); const outside = x < m.left - 10 || x > m.right + 10 || y < m.top - 10 || y > m.bottom + 10;
      drag.g.classList.toggle('lb-trash', drag.div && outside); if (outside) return;
      const rowsEl = [...main.querySelectorAll('.lb-books')]; if (!rowsEl.length) return;
      let row = rowsEl.find(b => { const r = b.getBoundingClientRect(); return y >= r.top && y <= r.bottom + 18; });
      if (!row) row = rowsEl.reduce((best, b) => { const r = b.getBoundingClientRect(), dd = Math.abs((r.top + r.bottom) / 2 - y); return !best || dd < best.dd ? { b, dd } : best; }, null).b;
      const kids = [...row.querySelectorAll(':scope > .lb-sp, :scope > .lb-div')].filter(k => k !== el);
      let ref = kids.find(k => { const r = k.getBoundingClientRect(); return x < r.left + r.width / 2; }) || row.querySelector(':scope > .lb-end');
      if (ref === el.nextElementSibling && el.parentNode === row) return; if (!ref && el.parentNode === row && !el.nextElementSibling) return;
      const before = snap(); if (ref) row.insertBefore(el, ref); else row.appendChild(el); flip(before, 300);
    }
    window.addEventListener('pointermove', e => {
      if (!drag) return; drag.vx = drag.vx * .7 + (e.clientX - drag.x) * .3; drag.x = e.clientX; drag.y = e.clientY;
      if (!drag.on) { if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7) return; dragStart(); }
      const sc = drag.sc, rr = drag.rr; drag.g.style.left = ((e.clientX - rr.left) / sc - drag.ox) + 'px'; drag.g.style.top = ((e.clientY - rr.top) / sc - drag.oy) + 'px';
      drag.g.style.setProperty('--tilt', Math.max(-16, Math.min(16, drag.vx * 1.2)) + 'deg'); place();
    });
    const endDrag = e => {
      if (!drag) return; const dr = drag; drag = null; cancelAnimationFrame(dr.raf); if (!dr.on) return;
      dragEnded = true; setTimeout(() => { dragEnded = false; }, 60); root.classList.remove('lb-dragging');
      if (dr.div && dr.g.classList.contains('lb-trash')) { dr.g.classList.add('gone'); setTimeout(() => dr.g.remove(), 420); dr.el.remove(); d.order = d.order.filter(x => x !== dr.el.dataset.div); save(); render(); return; }
      /* nouvel ordre = ordre à l'écran ; si l'affichage est filtré, on remplace juste ces places-là */
      const shown = [...main.querySelectorAll('.lb-sp,.lb-div')].map(tokOf); fixOrder();
      if (divsShown) d.order = shown; else { const set = new Set(shown), q2 = shown.slice(); d.order = d.order.map(t => set.has(t) ? q2.shift() : t); }
      save();
      const r = dr.el.getBoundingClientRect(), sc = dr.sc, rr = root.getBoundingClientRect();
      dr.g.animate([{}, { left: (r.left - rr.left) / sc + 'px', top: (r.top - rr.top) / sc + 'px', transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' }).onfinish = () => {
        dr.g.remove(); dr.el.classList.remove('lb-hole'); dr.el.classList.add('land'); render();
        const n = main.querySelector(dr.div ? `[data-div="${dr.el.dataset.div}"]` : `.lb-sp[data-id="${CSS.escape(dr.el.dataset.id)}"]`); if (n) { n.classList.add('land'); setTimeout(() => n.classList.remove('land'), 600); }
      };
    };
    window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);
    $('[data-sort]').addEventListener('change', e => { if (e.target.value === 'manual') { e.target.value = d.sort; toManual(); return render(); } d.sort = e.target.value; d.dir = 1; if (d.sort === 'price' || d.sort === 'date') d.dir = d.sort === 'date' ? -1 : 1; save(); render(); });
    $('[data-q]').addEventListener('input', e => { q = e.target.value; render(); });
    /* glisser une image n'importe où dans la fenêtre = ajout direct */
    const drop = $('.lb-drop'); let dc = 0;
    win.body.addEventListener('dragenter', e => { if ([...(e.dataTransfer?.items || [])].some(i => i.kind === 'file')) { dc++; drop.hidden = false; } });
    win.body.addEventListener('dragleave', () => { if (--dc <= 0) { dc = 0; drop.hidden = true; } });
    win.body.addEventListener('dragover', e => e.preventDefault());
    win.body.addEventListener('drop', e => { e.preventDefault(); dc = 0; drop.hidden = true; const f = [...(e.dataTransfer?.files || [])].find(f => /^image\//.test(f.type)); if (f) runEditor(null, f); });
    win.body.addEventListener('keydown', e => {
      if (e.key === 'Escape' && open) closeDetail();
      if (open && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const l = visible(), i = l.findIndex(x => x.id === open), n = l[i + (e.key === 'ArrowRight' ? 1 : -1)]; if (n) { main.querySelectorAll('.lb-sp.out').forEach(x => x.classList.remove('out')); detail(n.id); } }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); $('[data-q]').focus(); }
    });
    win.body.tabIndex = -1;
    let rw = 0; const ro = new ResizeObserver(() => { const w = main.clientWidth + main.clientHeight * 1000; if (Math.abs(w - rw) > 30) { rw = w; if (d.view === 'shelf') render(); } }); ro.observe(main);
    win.onClose = () => { ro.disconnect(); window.removeEventListener('pointerup', endDrag); window.removeEventListener('pointercancel', endDrag); };
    render();
  }
});

/* épinglée et dans le menu Démarrer, y compris pour ceux qui ont déjà un profil */
N.on('booted', () => { if (N.storage.get('lib.pinned', false)) return; N.storage.set('lib.pinned', true); const s = N.settings; ['apps.pinned', 'apps.start'].forEach(k => { const a = s.get(k) || []; if (!a.includes('library')) s.set(k, k === 'apps.pinned' ? a.concat('library') : [...a.slice(0, 5), 'library', ...a.slice(5)]); }); });
})();
