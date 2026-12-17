/* ==========================================================================
   NOVA SHELL — environnement de bureau
   Bureau (icônes = dossier /Bureau du VFS), barre des tâches, menu démarrer,
   menus contextuels, zone de notification, dialogues, démarrage/verrouillage,
   résolution et mise à l'échelle simulées.
   Futur : « desktop environment » natif dialoguant avec le compositeur.
   ========================================================================== */
{
const R = window.RT, N = window.NOVA, esc = N.esc;
const S = N.shell = {};
const q = s => document.getElementById(s);
const BH = { s: 40, m: 48, l: 58 }, ICON = { s: 34, m: 44, l: 56 };
let osx, scr, POS = {}, sel = null, clockT = 0, ro = null, notifs = [], offs = [], thumbs = {};
N.clip = null;

/* ---------- coordonnées logiques ---------- */
N.pt = e => { const r = scr.getBoundingClientRect(); return { x: (e.clientX - r.left) / N.scale, y: (e.clientY - r.top) / N.scale }; };
const barH = () => BH[N.settings.get('bar.size')] || 48;
S.barSpace = () => { if (N.ext) return { top: 0, bottom: 0, left: 0 };
  const b = N.settings.data.bar;
  if (b.layout === 'dock') return { top: 34, bottom: 0, left: 70 };
  if (b.layout === 'mac') return { top: 30, bottom: 84, left: 0 };
  if (b.layout === 'gnome') return { top: 32, bottom: 84, left: 0 };
  if (b.layout === 'ubuntu') return { top: 32, bottom: 0, left: 70 };
  if (b.layout === 'flottant') return { top: 0, bottom: b.autohide ? 0 : barH() + 16, left: 0 };
  if (b.autohide) return { top: 0, bottom: 0, left: 0 };
  return b.pos === 'top' ? { top: barH(), bottom: 0, left: 0 } : { top: 0, bottom: barH(), left: 0 };
};

/* ---------- thème ---------- */
const lum = h => { const n = parseInt(h.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
S.wallCSS = w => { const W = N.os.theme.walls; if (!w || w.type === 'preset') return W[(w && w.i) || 0] || W[0]; if (w.type === 'daily') return N.dailyWall ? `center/cover no-repeat url("${N.dailyWall}")` : W[0]; if (w.type === 'pcimg') return N.pcWall ? `center/cover no-repeat url("${N.pcWall}")` : W[0]; if (w.type === 'grad') return `linear-gradient(135deg,${w.a},${w.b})`; const n = N.vfs.node(w.path); return n ? `center/cover no-repeat url("${N.vfs.imgURL(n)}")` : W[0]; };
function applyTheme() {
  const s = N.settings.data, L = s.look, light = L.mode === 'light', m = light ? L.light : L.dark, st = scr.style;
  const set = (k, v) => st.setProperty(k, v);
  set('--acc', L.acc); set('--onacc', lum(L.acc) > .5 ? '#111' : '#fff'); set('--sec2', L.sec2 || L.acc);
  set('--ink', light ? '#1b1f24' : '#eef1f6'); set('--mut', light ? '#5b6472' : '#9aa3b2');
  set('--panel', N.rgba(m.pri, L.alpha)); set('--win', N.rgba(m.sec, Math.min(1, L.alpha + .06))); set('--solid', m.sec); set('--pri', m.pri);
  set('--line', light ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.1)'); set('--hov', light ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.08)'); set('--field', light ? 'rgba(0,0,0,.045)' : 'rgba(255,255,255,.06)');
  set('--r', L.radius + 'px'); set('--ic', ICON[L.icon] + 'px'); set('--barh', barH() + 'px');
  scr.style.fontFamily = L.font || N.os.font; scr.dataset.skin = L.skin || 'rubby'; scr.dataset.theme = L.theme || ''; scr.dataset.lay = s.bar.layout;
  scr.classList.toggle('nv-light', light); scr.classList.toggle('nv-noblur', !L.blur); scr.classList.toggle('nv-noanim', !L.anim || R.reduced); scr.classList.toggle('nv-noshadow', !L.shadow);
  q('nvWall').style.background = S.wallCSS(L.wall); scr.querySelectorAll('.nv-wall2').forEach(w => { w.style.background = q('nvWall').style.background; });
  q('nvBright').style.opacity = String(1 - s.display.bright);
}

/* ---------- résolution / mise à l'échelle ---------- */
function layout() {
  /* écrans reliés : le bureau, la barre et les menus restent sur l'écran principal, les fenêtres vont partout */
  if (N.span && N.span.rects && N.span.rects.length > 1) {
    const P = N.span.rects.find(r => r.primary) || N.span.rects[0];
    N.W = P.w; N.H = P.h; N.scale = 1;
    Object.assign(scr.style, { width: P.w + 'px', height: P.h + 'px', transform: 'none', left: P.x + 'px', top: P.y + 'px' });
    scr.classList.add('nv-span'); scr.classList.toggle('nv-narrow', N.W < 640);
    let walls = scr.querySelectorAll('.nv-wall2'); walls.forEach(w => w.remove());
    N.span.rects.filter(r => r !== P).forEach(r => { const w = document.createElement('div'); w.className = 'nv-wall2'; Object.assign(w.style, { left: (r.x - P.x) + 'px', top: (r.y - P.y) + 'px', width: r.w + 'px', height: r.h + 'px', background: q('nvWall').style.background }); scr.insertBefore(w, scr.firstChild); });
    N.wm.relayout(); renderDesk(); renderBar(); return;
  }
  scr.classList.remove('nv-span'); scr.querySelectorAll('.nv-wall2').forEach(w => w.remove());
  const sw = osx.clientWidth, sh = osx.clientHeight, d = N.settings.data.display, z = d.scale || 1;
  let Wp = sw, Hp = sh; if (d.res !== 'auto') [Wp, Hp] = d.res.split('x').map(Number);
  const fit = d.res === 'auto' ? 1 : Math.min(sw / Wp, sh / Hp);
  N.W = Math.round(Wp / z); N.H = Math.round(Hp / z); N.scale = fit * z;
  Object.assign(scr.style, { width: N.W + 'px', height: N.H + 'px', transform: `scale(${N.scale})`, left: (sw - N.W * N.scale) / 2 + 'px', top: (sh - N.H * N.scale) / 2 + 'px' });
  scr.classList.toggle('nv-narrow', N.W < 640);
  N.wm.relayout(); renderDesk(); renderBar();
}

/* ---------- bureau ---------- */
const deskArea = () => { const b = S.barSpace(); return { x: b.left, y: b.top + (N.settings.get('bar.layout') === 'dock' ? 6 : 34), w: N.W - b.left, h: N.H - b.top - b.bottom - 40 }; };
const grid = () => { const ic = ICON[N.settings.get('look.icon')]; return { w: ic + 50, h: ic + 54 }; };
const keyOf = e => e.trash ? '::trash' : e.name;
function deskItems() { let extra = []; try { extra = S.extraDesk ? S.extraDesk() : []; } catch (e) {} if (N.secondary) return extra; return N.vfs.ls('/Bureau').concat(extra, [{ name: 'Corbeille', path: N.vfs.TRASH, node: N.vfs.node(N.vfs.TRASH), trash: true }]); }
function place(items) {
  const a = N.settings.get('display.arrange'), A = deskArea(), g = grid(), rows = Math.max(1, Math.floor(A.h / g.h)), out = {}, taken = new Set();
  let list = items.slice();
  if (a === 'nom') list.sort((x, y) => (x.trash - y.trash) || N.vfs.display(x.name, x.node).localeCompare(N.vfs.display(y.name, y.node), 'fr'));
  if (a === 'type') list.sort((x, y) => (x.trash - y.trash) || N.vfs.typeLabel(x.node).localeCompare(N.vfs.typeLabel(y.node), 'fr') || x.name.localeCompare(y.name, 'fr'));
  /* macOS : les icônes du bureau se rangent à droite, comme sur un Mac */
  const R2L = N.settings.get('look.skin') === 'mac';
  const xy = (c, r) => ({ x: R2L ? A.x + A.w - 8 - (c + 1) * g.w : A.x + 8 + c * g.w, y: A.y + r * g.h });
  if (a === 'libre' || a === 'grille') list.forEach(it => {
    const p = POS[keyOf(it)]; if (!p) return;
    let c = Math.max(0, Math.round((R2L ? A.x + A.w - 8 - g.w - p.x : p.x - A.x - 8) / g.w)), r = Math.min(rows - 1, Math.max(0, Math.round((p.y - A.y) / g.h)));
    if (a === 'libre') { taken.add(c + ':' + r); out[keyOf(it)] = { x: Math.min(N.W - g.w, Math.max(A.x, p.x)), y: Math.min(A.y + A.h - g.h + 20, Math.max(A.y, p.y)) }; return; }
    while (taken.has(c + ':' + r)) { r++; if (r >= rows) { r = 0; c++; } }
    taken.add(c + ':' + r); out[keyOf(it)] = xy(c, r);
  });
  let c = 0, r = 0;
  list.forEach(it => { if (out[keyOf(it)]) return; while (taken.has(c + ':' + r)) { r++; if (r >= rows) { r = 0; c++; } } taken.add(c + ':' + r); out[keyOf(it)] = xy(c, r); });
  return out;
}
S.thumb = node => { const k = node.c && (node.c.data ? node.c.data.length + node.c.data.slice(-40) : 'g' + node.c.gen); if (!thumbs[k]) thumbs[k] = node.c && node.c.data ? node.c.data : N.svgURL(N.art(node.c.gen, 120, 80)); return thumbs[k]; };
S.fileIcon = (node, name, size) => {
  if (node.k === 'win') return node.ico ? `<i class="nv-thumb nv-wico" style="background-image:url('${node.ico}')"></i>` : node.t === 'd' ? `<i class="nv-fi nv-folder">${N.ic('folder', size)}</i>` : `<i class="nv-fi" style="color:#94a3b8">${N.ic('note', size)}</i>`;
  if (node.t === 'd') return `<i class="nv-fi nv-folder">${N.ic('folder', size)}</i>`;
  if (node.k === 'lnk') return N.appIcon(node.c);
  if (node.k === 'img') return `<i class="nv-thumb" style="background-image:url('${S.thumb(node)}')"></i>`;
  const m = { txt: ['note', '#60a5fa'], aud: ['music', '#f472b6'], vid: ['video', '#a78bfa'], pkg: ['box', '#fbbf24'] }[node.k] || ['note', '#94a3b8'];
  return `<i class="nv-fi" style="color:${m[1]}">${N.ic(m[0], size)}</i>`;
};
function renderDesk() {
  const desk = q('nvDesk'); if (!desk || desk.querySelector('.nv-ren')) return;
  const items = deskItems(), pos = place(items);
  desk.innerHTML = items.map(it => { const p = pos[keyOf(it)], full = it.trash && Object.keys(it.node.ch).length;
    return `<button class="nv-di${sel === it.path ? ' sel' : ''}" data-p="${esc(it.path)}" data-key="${esc(keyOf(it))}" style="left:${p.x}px;top:${p.y}px" title="${esc(N.vfs.display(it.name, it.node))}">
      ${it.trash ? `<i class="nv-fi nv-trashi">${N.ic('trash')}</i>${full ? `<b class="nv-badge">${full}</b>` : ''}` : S.fileIcon(it.node, it.name)}<span>${esc(N.vfs.display(it.name, it.node))}</span></button>`; }).join('');
}
function select(path) { sel = path; document.querySelectorAll('#nvDesk .nv-di').forEach(b => b.classList.toggle('sel', b.dataset.p === path)); }
function savePos() { N.storage.set('desk', POS); }

/* renommage en place (bureau et explorateur) */
S.renameInline = (el, path, done) => {
  const span = el.querySelector('span'), node = N.vfs.node(path); if (!span || !node) return;
  const disp = N.vfs.display(N.vfs.basename(path), node);
  span.innerHTML = `<input class="nv-ren" value="${esc(disp.replace(/\.lnk$/, ''))}" aria-label="Nouveau nom">`;
  const inp = span.querySelector('input'); inp.focus(); const dot = disp.lastIndexOf('.'); inp.setSelectionRange(0, node.t === 'f' && dot > 0 && node.k !== 'lnk' ? dot : disp.length);
  let fin = false;
  const commit = ok => { if (fin) return; fin = true; let v = inp.value.trim();
    if (ok && v && v !== disp) { try { if (node.k === 'img') v = v.replace(/\.png$/i, '') + '.img'; if (node.k === 'aud') v = v.replace(/\.wav$/i, '') + '.aud'; if (node.k === 'vid') v = v.replace(/\.mp4$/i, '') + '.vid'; const np = N.vfs.rename(path, v); done && done(np); } catch (e) { N.notify({ title: 'Renommage impossible', body: e.message }); N.sound.play('error'); } }
    inp.remove(); renderDesk(); done && done(null); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') commit(true); if (e.key === 'Escape') commit(false); });
  inp.addEventListener('blur', () => commit(true));
  inp.addEventListener('pointerdown', e => e.stopPropagation()); inp.addEventListener('dblclick', e => e.stopPropagation());
};
N.on('vfs:rename', ({ from, to }) => { if (N.vfs.dirname(from) === '/Bureau') { const a = N.vfs.basename(from), b = N.vfs.basename(to); if (POS[a]) { POS[b] = POS[a]; delete POS[a]; savePos(); } } });

/* actions sur un élément */
S.itemMenu = (path, el, opts = {}) => {
  const n = N.vfs.node(path), inTrash = N.vfs.inside(N.vfs.TRASH, path) && path !== N.vfs.TRASH, isTrash = path === N.vfs.TRASH, sys = N.vfs.parts(path).length === 1;
  if (!n) return [];
  if (isTrash) return [{ l: 'Ouvrir', ic: 'folder', f: () => N.launch('files', { path }) }, { l: 'Vider la corbeille', ic: 'trash', dis: !Object.keys(n.ch).length, f: S.emptyTrash }];
  const items = [{ l: 'Ouvrir', ic: n.t === 'd' ? 'folder' : 'ext', f: () => N.openPath(path) }];
  if (inTrash) return items.concat(['-', { l: 'Restaurer', ic: 'reload', f: () => N.vfs.restore(path) }, { l: 'Supprimer définitivement', ic: 'trash', f: () => S.del(path) }, '-', { l: 'Propriétés', f: () => S.props(path) }]);
  if (n.k === 'img') items.push({ l: 'Définir comme fond d’écran', ic: 'image', f: () => N.settings.set('look.wall', { type: 'img', path }) });
  items.push('-', { l: 'Couper', ic: 'cut', dis: sys, f: () => { N.clip = { op: 'cut', path }; } }, { l: 'Copier', ic: 'copy', f: () => { N.clip = { op: 'copy', path }; } });
  if (n.t === 'd') items.push({ l: 'Coller ici', ic: 'paste', dis: !N.clip, f: () => S.paste(path) });
  items.push('-', { l: 'Renommer', ic: 'pen', dis: sys, f: () => opts.rename ? opts.rename() : null }, { l: n.k === 'lnk' ? 'Supprimer le raccourci' : 'Supprimer', ic: 'trash', dis: sys, f: () => S.del(path) });
  if (N.vfs.dirname(path) !== '/Bureau' && !sys) items.push({ l: 'Copier sur le bureau', ic: 'desktop2', f: () => N.vfs.copy(path, '/Bureau') });
  items.push('-', { l: 'Propriétés', f: () => S.props(path) });
  return items;
};
S.del = async path => { const inTrash = N.vfs.inside(N.vfs.TRASH, path); if (inTrash && !(await N.ui.confirm('Supprimer définitivement ?', `« ${N.vfs.display(N.vfs.basename(path), N.vfs.node(path))} » sera effacé de la démonstration.`, 'Supprimer', true))) return; try { N.vfs.remove(path); } catch (e) { N.notify({ title: 'Suppression impossible', body: e.message }); } };
S.emptyTrash = async () => { if (await N.ui.confirm('Vider la corbeille ?', 'Tous les éléments de la corbeille seront effacés de la démonstration.', 'Vider', true)) N.vfs.emptyTrash(); };
S.paste = dir => { const c = N.clip; if (!c) return; try { if (c.op === 'cut') { N.vfs.move(c.path, dir); N.clip = null; } else N.vfs.copy(c.path, dir); } catch (e) { N.notify({ title: 'Collage impossible', body: e.message }); } };
S.props = path => { const n = N.vfs.node(path), nm = N.vfs.display(N.vfs.basename(path), n);
  N.ui.dialog({ title: 'Propriétés', html: `<div style="display:flex;gap:14px;align-items:center;margin-bottom:12px">${S.fileIcon(n, nm)}<b>${esc(nm)}</b></div><table class="nv-kv"><tbody>${[['Type', N.vfs.typeLabel(n)], ['Emplacement', N.vfs.dirname(path)], ['Taille', N.vfs.fmtSize(N.vfs.size(n))], n.t === 'd' ? ['Contenu', Object.keys(n.ch).length + ' élément(s)'] : null, ['Modifié', new Date(n.m).toLocaleString('fr-FR')], n.k === 'lnk' ? ['Cible', N.appName(n.c)] : null, n.o ? ['Emplacement d’origine', n.o] : null].filter(Boolean).map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>`, buttons: [{ l: 'Fermer', v: 1, pri: true }] }); };

function deskMenu(e) {
  const a = N.settings.get('display.arrange'), ic = N.settings.get('look.icon');
  S.menu(e, [
    { l: 'Nouveau', ic: 'plus', sub: [{ l: 'Dossier', ic: 'folder', f: () => S.newIn('/Bureau', 'd', e) }, { l: 'Document texte', ic: 'note', f: () => S.newIn('/Bureau', 'txt', e) }] },
    { l: 'Coller', ic: 'paste', dis: !N.clip, f: () => S.paste('/Bureau') }, '-',
    { l: 'Affichage', ic: 'grid', sub: [['s', 'Petites icônes'], ['m', 'Icônes moyennes'], ['l', 'Grandes icônes']].map(([k, l]) => ({ l, chk: ic === k, f: () => N.settings.set('look.icon', k) })) },
    { l: 'Disposition', ic: 'list', sub: [['libre', 'Placement libre'], ['grille', 'Aligner sur la grille'], ['nom', 'Trier par nom'], ['type', 'Trier par type']].map(([k, l]) => ({ l, chk: a === k, f: () => N.settings.set('display.arrange', k) })) },
    { l: 'Réorganiser les icônes', ic: 'reload', f: () => S.resetPos() }, '-',
    { l: 'Ouvrir le terminal', ic: 'term', f: () => N.launch('terminal') },
    { l: 'Fond d’écran suivant', ic: 'image', f: () => { const w = N.settings.get('look.wall'); N.settings.set('look.wall', { type: 'preset', i: w.type === 'preset' ? (w.i + 1) % N.os.theme.walls.length : 0 }); } },
    { l: 'Personnaliser', ic: 'palette', f: () => N.launch('settings', { cat: 'perso' }) }, { l: 'Paramètres d’affichage', ic: 'monitor', f: () => N.launch('settings', { cat: 'display' }) }
  ]);
}
S.newIn = (dir, kind, e) => {
  const path = kind === 'd' ? N.vfs.mkdir(dir, 'Nouveau dossier') : N.vfs.write(dir, 'Nouveau document.txt', 'txt', '', false);
  if (dir === '/Bureau') {
    if (e) { const p = N.pt(e); POS[N.vfs.basename(path)] = { x: p.x - 30, y: p.y - 20 }; if (N.settings.get('display.arrange') !== 'libre' && N.settings.get('display.arrange') !== 'grille') N.settings.set('display.arrange', 'grille'); savePos(); }
    renderDesk(); const el = document.querySelector(`#nvDesk [data-p="${CSS.escape(path)}"]`); if (el) { select(path); S.renameInline(el, path); }
  }
  return path;
};

function wireDesk() {
  const desk = q('nvDesk'); let drag = null, lp = 0;
  desk.addEventListener('pointerdown', e => {
    closeMenus();
    const it = e.target.closest('.nv-di');
    if (!it) { select(null); return; }
    if (e.button === 2) { select(it.dataset.p); return; }
    select(it.dataset.p); const p = N.pt(e);
    drag = { el: it, path: it.dataset.p, key: it.dataset.key, x: p.x, y: p.y, l: it.offsetLeft, t: it.offsetTop, on: false, touch: e.pointerType !== 'mouse', id: e.pointerId };
    if (drag.touch) { clearTimeout(lp); lp = setTimeout(() => { if (drag && !drag.on) { const d = drag; drag = null; S.menu(e, S.itemMenu(d.path, d.el, { rename: () => S.renameInline(d.el, d.path) })); } }, 550); }
  });
  window.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; const p = N.pt(e), dx = p.x - drag.x, dy = p.y - drag.y;
    if (!drag.on && Math.hypot(dx, dy) < 6) return;
    if (!drag.on) { drag.on = true; clearTimeout(lp); drag.el.classList.add('drag'); }
    drag.el.style.left = drag.l + dx + 'px'; drag.el.style.top = drag.t + dy + 'px';
    const tgt = hitTarget(e, drag.el); document.querySelectorAll('.nv-drop').forEach(x => x.classList.remove('nv-drop')); if (tgt) tgt.el.classList.add('nv-drop');
  });
  window.addEventListener('pointerup', e => {
    clearTimeout(lp); if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
    document.querySelectorAll('.nv-drop').forEach(x => x.classList.remove('nv-drop'));
    if (!d.on) { if (d.touch) openItem(d.path); return; }
    d.el.classList.remove('drag');
    const tgt = hitTarget(e, d.el);
    try {
      /* éléments du vrai bureau Windows (win:) ou dossier Windows comme cible : vrais déplacements de fichiers */
      if (tgt && (d.path.startsWith('win:') || tgt.dir.startsWith('win:'))) { if (S.dropWin) S.dropWin(d.path, tgt.dir); renderDesk(); return; }
      if (tgt && tgt.dir === N.vfs.TRASH) { if (d.path === N.vfs.TRASH) throw 0; N.vfs.remove(d.path); return; }
      if (tgt && tgt.dir) { if (d.path !== N.vfs.TRASH) N.vfs.move(d.path, tgt.dir); renderDesk(); return; }
    } catch (err) { if (err) N.notify({ title: 'Déplacement impossible', body: err.message }); renderDesk(); return; }
    const A = deskArea(), g = grid(); let x = d.el.offsetLeft, y = d.el.offsetTop;
    if (N.settings.get('display.arrange') !== 'libre') { x = A.x + 8 + Math.max(0, Math.round((x - A.x - 8) / g.w)) * g.w; y = A.y + Math.max(0, Math.round((y - A.y) / g.h)) * g.h; }
    POS[d.key] = { x, y };
    // les autres icônes gardent leur place actuelle
    document.querySelectorAll('#nvDesk .nv-di').forEach(b => { if (b !== d.el && !POS[b.dataset.key]) POS[b.dataset.key] = { x: b.offsetLeft, y: b.offsetTop }; });
    const a = N.settings.get('display.arrange'); savePos(); if (a === 'nom' || a === 'type') N.settings.set('display.arrange', 'grille'); else renderDesk();
  });
  desk.addEventListener('dblclick', e => { const it = e.target.closest('.nv-di'); if (it) openItem(it.dataset.p); });
  desk.addEventListener('keydown', e => {
    const it = e.target.closest('.nv-di'); if (!it || e.target.closest('input')) return; const p = it.dataset.p;
    if (e.key === 'Enter') openItem(p); else if (p.startsWith('win:')) { if (e.key === 'Delete' && S.trashWin) S.trashWin(p.slice(4)); } else if (e.key === 'F2' && p !== N.vfs.TRASH) S.renameInline(it, p); else if (e.key === 'Delete' && p !== N.vfs.TRASH) S.del(p);
  });
  desk.addEventListener('contextmenu', e => {
    e.preventDefault(); const it = e.target.closest('.nv-di');
    if (it && it.dataset.p.startsWith('win:')) { select(it.dataset.p); if (S.winMenu) S.menu(e, S.winMenu(it.dataset.p.slice(4))); return; }
    if (it) { select(it.dataset.p); S.menu(e, S.itemMenu(it.dataset.p, it, { rename: () => S.renameInline(it, it.dataset.p) })); } else deskMenu(e);
  });
  /* dépôt depuis l'explorateur de fichiers (glisser-déposer natif) */
  desk.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('text/nova-path')) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } });
  desk.addEventListener('drop', e => {
    const src = e.dataTransfer.getData('text/nova-path'); if (!src) return; e.preventDefault(); if (src.startsWith('win:')) return;
    const it = e.target.closest('.nv-di'); const dn = it && N.vfs.node(it.dataset.p);
    try {
      if (it && it.dataset.p === N.vfs.TRASH) return N.vfs.remove(src);
      if (it && dn && dn.t === 'd' && it.dataset.p !== src) return N.vfs.move(src, it.dataset.p);
      const np = N.vfs.move(src, '/Bureau'); const p = N.pt(e); POS[N.vfs.basename(np)] = { x: p.x - 40, y: p.y - 30 }; if (!['libre', 'grille'].includes(N.settings.get('display.arrange'))) N.settings.set('display.arrange', 'grille'); savePos(); renderDesk();
    } catch (err) { N.notify({ title: 'Déplacement impossible', body: err.message }); }
  });
}
function hitTarget(e, self) {
  self.style.visibility = 'hidden'; const t = document.elementFromPoint(e.clientX, e.clientY); self.style.visibility = '';
  if (!t) return null;
  const ic = t.closest('#nvDesk .nv-di'); if (ic && ic !== self) { if (ic.dataset.p.startsWith('win:')) { if (S.winIsDir && S.winIsDir(ic.dataset.p.slice(4))) return { el: ic, dir: ic.dataset.p }; } else { const n = N.vfs.node(ic.dataset.p); if (n && n.t === 'd') return { el: ic, dir: ic.dataset.p }; } }
  const z = t.closest('[data-drop-dir]'); if (z) return { el: z, dir: z.dataset.dropDir };
  return null;
}
function openItem(path) { N.sound.play('click'); if (String(path).startsWith('win:')) { if (S.openWin) S.openWin(path.slice(4)); return; } N.openPath(path); }

/* ---------- menus contextuels ---------- */
S.menu = (e, items, sub) => {
  if (!sub) closeMenus();
  const m = document.createElement('div'); m.className = 'nv-ctx'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : it.h ? `<h6>${esc(it.h)}</h6>` : `<button role="menuitem" data-i="${i}" ${it.dis ? 'disabled' : ''}>${it.chk != null ? `<b class="nv-chk">${it.chk ? '✓' : ''}</b>` : `<b class="nv-chk">${it.ic ? N.ic(it.ic, 16) : ''}</b>`}<span>${esc(it.l)}</span>${it.sub ? '<em>›</em>' : ''}</button>`).join('');
  q('nvScreen').appendChild(m);
  const p = e.x != null && e.clientX == null ? e : N.pt(e);
  const x = Math.min(p.x, N.W - m.offsetWidth - 6), y = Math.min(p.y, N.H - m.offsetHeight - 6);
  m.style.left = Math.max(4, x) + 'px'; m.style.top = Math.max(4, y) + 'px';
  m.addEventListener('pointerdown', ev => ev.stopPropagation());
  m.addEventListener('click', ev => {
    const b = ev.target.closest('[data-i]'); if (!b) return; const it = items[+b.dataset.i];
    if (it.sub) { document.querySelectorAll('.nv-ctx.sub').forEach(x => x.remove()); const r = b.getBoundingClientRect(), sr = scr.getBoundingClientRect(); const sm = S.menu({ x: (r.right - sr.left) / N.scale - 4, y: (r.top - sr.top) / N.scale }, it.sub, true); sm.classList.add('sub'); if (parseFloat(sm.style.left) < (r.right - sr.left) / N.scale - 10) sm.style.left = Math.max(4, (r.left - sr.left) / N.scale - sm.offsetWidth + 4) + 'px'; return; }
    closeMenus(); N.sound.play('click'); it.f && it.f();
  });
  m.addEventListener('pointerover', ev => { const b = ev.target.closest('[data-i]'); if (b && !items[+b.dataset.i].sub && !sub) document.querySelectorAll('.nv-ctx.sub').forEach(x => x.remove()); });
  const first = m.querySelector('button:not([disabled])'); if (first && e.type === 'keydown') first.focus();
  m.addEventListener('keydown', ev => { const bs = [...m.querySelectorAll('button:not([disabled])')], i = bs.indexOf(document.activeElement); if (ev.key === 'ArrowDown') { ev.preventDefault(); (bs[i + 1] || bs[0]).focus(); } if (ev.key === 'ArrowUp') { ev.preventDefault(); (bs[i - 1] || bs[bs.length - 1]).focus(); } if (ev.key === 'Escape') closeMenus(); });
  return m;
};
function closeMenus() { document.querySelectorAll('.nv-ctx').forEach(m => m.remove()); }
S.closeMenus = closeMenus;

/* ---------- dialogues ---------- */
N.ui = {
  dialog({ title, html, buttons = [{ l: 'OK', v: true, pri: true }], onOpen, wide }) {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'nv-dlgo';
      o.innerHTML = `<div class="nv-dlg${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h4>${esc(title)}</h4><div class="nv-dlgb">${html}</div><div class="nv-dlgf">${buttons.map((b, i) => `<button class="nv-btn${b.pri ? ' pri' : ''}${b.danger ? ' danger' : ''}" data-b="${i}">${esc(b.l)}</button>`).join('')}</div></div>`;
      q('nvScreen').appendChild(o);
      const done = v => { o.remove(); res(v); };
      o.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) { const bt = buttons[+b.dataset.b]; done(typeof bt.v === 'function' ? bt.v(o) : bt.v); } });
      o.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const pb = buttons.findIndex(b => b.pri); if (pb >= 0) o.querySelector(`[data-b="${pb}"]`).click(); } });
      onOpen && onOpen(o); const f = o.querySelector('input,select,textarea') || o.querySelector('.nv-btn.pri') || o.querySelector('.nv-btn'); f && f.focus();
    });
  },
  confirm(title, text, ok = 'Confirmer', danger) { return this.dialog({ title, html: `<p>${esc(text)}</p>`, buttons: [{ l: 'Annuler', v: false }, { l: ok, v: true, pri: !danger, danger }] }).then(Boolean); },
  prompt(title, label, value = '') { return this.dialog({ title, html: `<label class="nv-lbl">${esc(label)}<input class="nv-in" value="${esc(value)}"></label>`, buttons: [{ l: 'Annuler', v: null }, { l: 'OK', v: o => o.querySelector('input').value, pri: true }] }); },
  /* sélecteur de fichier / dossier du VFS */
  pick({ title = 'Choisir un fichier', kinds = null, dir = '/Documents', folder = false, name = '' } = {}) {
    let cur = dir;
    return this.dialog({ title, wide: true, html: `<div class="nv-pick"><div class="nv-pickp"></div><div class="nv-pickl" role="listbox"></div>${folder ? `<label class="nv-lbl">Nom du fichier<input class="nv-in" id="nvPickName" value="${esc(name)}"></label>` : ''}</div>`,
      buttons: [{ l: 'Annuler', v: null }, { l: folder ? 'Enregistrer' : 'Ouvrir', pri: true, v: o => { if (folder) { const n = o.querySelector('#nvPickName').value.trim(); return n ? { dir: cur, name: n } : null; } const s = o.querySelector('.nv-pickl .on'); return s ? s.dataset.p : null; } }],
      onOpen: o => {
        const draw = () => {
          o.querySelector('.nv-pickp').innerHTML = `<button class="nv-btn" data-up ${cur === '/' ? 'disabled' : ''}>${N.ic('up', 16)}</button><code>${esc(cur)}</code>`;
          o.querySelector('.nv-pickl').innerHTML = N.vfs.ls(cur).filter(e => e.path !== N.vfs.TRASH && (e.node.t === 'd' || !folder && (!kinds || kinds.includes(e.node.k)))).map(e => `<button data-p="${esc(e.path)}" data-d="${e.node.t === 'd' ? 1 : ''}">${S.fileIcon(e.node, e.name, 18)}<span>${esc(N.vfs.display(e.name, e.node))}</span></button>`).join('') || '<p class="nv-mut">Aucun élément compatible ici.</p>';
        };
        o.addEventListener('click', e => { if (e.target.closest('[data-up]')) { cur = N.vfs.dirname(cur); draw(); return; } const b = e.target.closest('.nv-pickl [data-p]'); if (!b) return; if (b.dataset.d) { cur = b.dataset.p; draw(); } else { o.querySelectorAll('.nv-pickl .on').forEach(x => x.classList.remove('on')); b.classList.add('on'); } });
        o.addEventListener('dblclick', e => { const b = e.target.closest('.nv-pickl [data-p]'); if (b && !b.dataset.d) o.querySelector('.nv-btn.pri').click(); });
        draw();
      } });
  }
};

/* ---------- barre des tâches ---------- */
function runningIds() { return [...new Set(N.wm.wins.map(w => w.app.id))]; }
function renderBar() {
  const bar = q('nvBar'), dock = q('nvDock'); if (!bar) return;
  const b = N.settings.data.bar, lay = b.layout, h = barH(), isz = Math.round(h * .56);
  const pinned = N.settings.get('apps.pinned').filter(id => N.isEnabled(id));
  const ids = [...new Set(pinned.concat(runningIds()))];
  const foc = N.wm.focused && N.wm.focused.app.id;
  const apps = ids.map(id => { const run = N.wm.wins.filter(w => w.app.id === id); return `<button class="nv-tb nv-app${run.length ? ' run' : ''}${foc === id ? ' foc' : ''}" data-app="${id}" title="${esc(N.appName(id))}" aria-label="${esc(N.appName(id))}${run.length ? ' (ouverte)' : ''}">${N.appIcon(id, lay === 'dock' ? 40 : (lay === 'mac' || lay === 'gnome') ? 52 : lay === 'ubuntu' ? 44 : isz)}${run.length > 1 ? `<b class="nv-cnt">${run.length}</b>` : ''}</button>`; }).join('') + (N.barExtra ? N.barExtra(lay, isz) : '');
  const start = `<button class="nv-tb nv-sbtn" id="nvStartBtn" aria-label="Menu démarrer" aria-expanded="${!!q('nvStart').classList.contains('on')}">${R.osLogo(N.os, lay === 'dock' ? 22 : isz)}${lay === 'gauche' ? '<span>Démarrer</span>' : lay === 'dock' ? '<span>Applications</span>' : ''}</button>`;
  const search = b.search && lay !== 'dock' ? `<button class="nv-tb" data-act="search" aria-label="Rechercher" title="Rechercher">${N.ic('search', 20)}</button>` : '';
  const unread = notifs.filter(n => !n.read).length, v = N.settings.get('sound.vol');
  const tray = `<div class="nv-tray"><button class="nv-tb" data-pop="net" aria-label="Réseau" title="Réseau">${N.ic('wifi', 18)}</button><button class="nv-tb" data-pop="vol" aria-label="Volume ${Math.round(v * 100)} %" title="Volume">${N.ic(v > 0 ? 'vol' : 'mute', 18)}</button><button class="nv-tb" data-pop="notif" aria-label="Notifications" title="Notifications">${N.ic('bell', 18)}${unread ? `<b class="nv-cnt">${unread}</b>` : ''}</button><button class="nv-tb nv-clock" data-pop="cal" id="nvClock" aria-label="Date et heure"></button>${lay !== 'dock' ? '<button class="nv-show" data-act="desktop" aria-label="Afficher le bureau" title="Afficher le bureau"></button>' : ''}</div>`;
  bar.className = 'nv-bar ' + (lay === 'dock' ? 'nv-tp dockmode' : b.pos === 'top' ? 'nv-tp' : 'nv-bot') + (b.autohide && lay !== 'dock' ? ' autohide' : '');
  bar.style.height = (lay === 'dock' ? 34 : h) + 'px'; if (lay === 'flottant') bar.classList.add('flottant');
  const hz = lay === 'mac' || lay === 'gnome', ub = lay === 'ubuntu';
  dock.classList.toggle('hz', hz); dock.classList.toggle('ub', ub); bar.classList.toggle('flottant', lay === 'flottant');
  if (hz || ub) {
    const fa = N.wm.focused ? N.appName(N.wm.focused.app.id) : 'Bureau';
    bar.className = 'nv-bar nv-tp menubar ' + (ub ? 'gnome' : lay); bar.style.height = (lay === 'mac' ? 30 : 32) + 'px';
    bar.innerHTML = lay === 'mac'
      ? `<button class="nv-tb nv-sbtn" id="nvStartBtn" aria-label="Menu Rubby">${R.osLogo(N.os, 18)}</button><b class="nv-mbapp">${esc(fa)}</b>${['Fichier', 'Édition', 'Affichage', 'Fenêtre', 'Aide'].map(m => `<button class="nv-mb" data-mb="${m}">${m}</button>`).join('')}<div class="nv-sp"></div>${tray}`
      : `<button class="nv-tb nv-sbtn act" id="nvStartBtn" aria-label="Activités"><span>Activités</span></button><div class="nv-sp"></div><button class="nv-tb nv-clock gclock" data-pop="cal" id="nvClock" aria-label="Date et heure"></button><div class="nv-sp"></div>${tray.replace(/<button class="nv-tb nv-clock"[^>]*><\/button>/, '')}`;
    dock.innerHTML = apps + `<span class="nv-dsep"></span><button class="nv-tb nv-app" data-act="launchpad" title="Toutes les applications" aria-label="Toutes les applications">${N.appIcon('store', 48).replace(/background:[^;"]*/, 'background:linear-gradient(135deg,#ffffff22,#ffffff08)').replace(/<svg[\s\S]*<\/svg>/, N.ic('apps'))}</button>`;
    dock.hidden = false; tick(); return;
  }
  if (lay === 'dock') { bar.innerHTML = start + '<div class="nv-sp"></div>' + tray; dock.innerHTML = apps; dock.hidden = false; }
  else { dock.hidden = true; bar.innerHTML = lay === 'centre' || lay === 'flottant' ? `<div class="nv-mid">${start}${search}${apps}</div><div class="nv-sp"></div>${tray}` : `${start}${search}${apps}<div class="nv-sp"></div>${tray}`; }
  tick();
}
function tick() {
  const d = new Date(), c = q('nvClock');
  if (c) c.innerHTML = `${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}${N.settings.get('bar.layout') === 'dock' ? '' : `<small>${d.toLocaleDateString('fr-FR')}</small>`}`;
  const lk = q('nvLockT'); if (lk) lk.innerHTML = `<b>${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</b><span>${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>`;
}
function wireBar() {
  const h = e => {
    const t = e.target;
    if (t.closest('#nvStartBtn')) {
      /* style macOS : le logo de la barre de menus ouvre un petit menu (comme la pomme), le Launchpad reste dans le dock */
      if (N.settings.get('bar.layout') === 'mac') { const b = t.closest('#nvStartBtn').getBoundingClientRect(), sc = q('nvScreen').getBoundingClientRect(); return S.menu({ x: b.left - sc.left, y: b.bottom - sc.top + 4 }, [{ l: 'À propos de Rubby OS', ic: 'info', f: () => N.launch('about') }, '-', { l: 'Paramètres…', ic: 'gear', f: () => N.launch('settings') }, { l: 'Boutique…', ic: 'store', f: () => N.launch('store') }, '-', { l: 'Toutes les applications', ic: 'grid', f: () => toggleStart(true) }, '-'].concat(S.powerItems())); }
      toggleStart(); return; }
    const act = t.closest('[data-act]'); if (act) { if (act.dataset.act === 'search') toggleStart(true, true); if (act.dataset.act === 'desktop') N.wm.showDesktop(); if (act.dataset.act === 'launchpad') toggleStart(true); return; }
    const mb = t.closest('[data-mb]'); if (mb) { S.menuBar(e, mb.dataset.mb); return; }
    const pop = t.closest('[data-pop]'); if (pop) { togglePop(pop.dataset.pop, pop); return; }
    const a = t.closest('[data-app]'); if (a) {
      N.sound.play('click'); const id = a.dataset.app, ws = N.wm.wins.filter(w => w.app.id === id);
      if (!ws.length) return N.launch(id);
      if (ws.length === 1) { const w = ws[0]; if (w.min) N.wm.restore(w); else if (N.wm.focused === w) N.wm.minimize(w); else N.wm.focus(w); return; }
      const i = ws.indexOf(N.wm.focused); N.wm.restore(ws[(i + 1) % ws.length]);
    }
  };
  const ctx = e => {
    e.preventDefault(); const a = e.target.closest('[data-app]');
    if (a) { const id = a.dataset.app, pinned = N.settings.get('apps.pinned').includes(id), ws = N.wm.wins.filter(w => w.app.id === id);
      return S.menu(e, [{ h: N.appName(id) }, { l: 'Ouvrir', ic: 'ext', f: () => N.launch(id) }, !N.apps[id].single ? { l: 'Nouvelle fenêtre', ic: 'plus', f: () => N.wm.open(id) } : null, { l: pinned ? 'Désépingler de la barre' : 'Épingler à la barre', ic: 'star', f: () => S.togglePin(id) }, ws.length ? { l: ws.length > 1 ? 'Fermer toutes les fenêtres' : 'Fermer la fenêtre', ic: 'x', f: () => ws.forEach(w => N.wm.close(w)) } : null].filter(Boolean)); }
    const b = N.settings.data.bar;
    S.menu(e, [{ h: 'Barre des tâches' }, { l: 'Icônes centrées', chk: b.layout === 'centre', f: () => N.settings.set('bar.layout', 'centre') }, { l: 'Icônes à gauche', chk: b.layout === 'gauche', f: () => N.settings.set('bar.layout', 'gauche') }, { l: 'Dock latéral', chk: b.layout === 'dock', f: () => N.settings.set('bar.layout', 'dock') }, '-', { l: 'En bas', chk: b.pos === 'bottom', dis: b.layout === 'dock', f: () => N.settings.set('bar.pos', 'bottom') }, { l: 'En haut', chk: b.pos === 'top', dis: b.layout === 'dock', f: () => N.settings.set('bar.pos', 'top') }, { l: 'Masquer automatiquement', chk: b.autohide, dis: b.layout === 'dock', f: () => N.settings.set('bar.autohide', !b.autohide) }, '-', { l: 'Paramètres de la barre…', ic: 'gear', f: () => N.launch('settings', { cat: 'perso' }) }]);
  };
  [q('nvBar'), q('nvDock')].forEach(el => { el.addEventListener('click', h); el.addEventListener('contextmenu', ctx); el.addEventListener('pointerdown', e => e.stopPropagation()); });
  /* masquage automatique */
  let hideT = 0;
  scr.addEventListener('pointermove', e => {
    const b = N.settings.data.bar, bar = q('nvBar'); if (!b.autohide || b.layout === 'dock') return; const p = N.pt(e);
    const near = b.pos === 'top' ? p.y < 6 : p.y > N.H - 6, over = bar.matches(':hover') || q('nvStart').classList.contains('on') || q('nvPop').classList.contains('on');
    if (near || over) { clearTimeout(hideT); bar.classList.add('show'); } else { clearTimeout(hideT); hideT = setTimeout(() => bar.classList.remove('show'), 700); }
  });
}
S.togglePin = id => { const s = N.settings, p = s.get('apps.pinned'); s.set('apps.pinned', p.includes(id) ? p.filter(x => x !== id) : p.concat(id)); };
S.toggleShortcut = id => { const ex = N.vfs.ls('/Bureau').find(e => e.node.k === 'lnk' && e.node.c === id); if (ex) N.vfs.purge(ex.path); else N.vfs.write('/Bureau', N.apps[id].name + '.lnk', 'lnk', id, false); };
S.hasShortcut = id => N.vfs.ls('/Bureau').some(e => e.node.k === 'lnk' && e.node.c === id);

/* ---------- menu démarrer ---------- */
let allApps = false;
function placeFloat(el, w) {
  const b = N.settings.data.bar, bh = barH(); el.style.cssText = '';
  if (b.layout === 'dock') { el.style.top = '40px'; el.style.left = '8px'; return; }
  if (b.layout === 'mac' || b.layout === 'gnome' || b.layout === 'ubuntu') { el.style.top = (b.layout === 'mac' ? 30 : 32) + 8 + 'px'; if (w === 'right') el.style.right = '8px'; else if (el.id === 'nvStart') { el.style.left = '0'; } else el.style.left = '8px'; return; }
  if (b.layout === 'flottant' && w !== 'right' && el.id === 'nvStart') { el.style.bottom = (b.autohide ? 8 : bh + 24) + 'px'; el.style.left = '50%'; el.style.translate = '-50% 0'; return; }
  if (b.pos === 'top') el.style.top = bh + 8 + 'px'; else el.style.bottom = (b.autohide ? 8 : bh + 8) + 'px';
  if (w === 'right') el.style.right = '8px'; else if (b.layout === 'centre') { el.style.left = '50%'; el.style.transform = 'translateX(-50%)'; } else el.style.left = '8px';
}
function startHTML(qs) {
  const s = N.settings, installed = Object.keys(N.apps).filter(id => N.isEnabled(id) && !N.apps[id].hidden);
  let body;
  if (qs) {
    const ql = qs.toLowerCase(), apps = installed.filter(id => N.appName(id).toLowerCase().includes(ql) || (N.apps[id].desc || '').toLowerCase().includes(ql)), files = N.vfs.find(qs).filter(e => !N.vfs.inside(N.vfs.TRASH, e.path)).slice(0, 8);
    const sets = [['fond', 'perso', 'Fond d’écran'], ['thème', 'perso', 'Thèmes'], ['couleur', 'perso', 'Couleurs'], ['sombre', 'perso', 'Mode sombre / clair'], ['résolution', 'display', 'Résolution'], ['luminosité', 'display', 'Luminosité'], ['volume', 'sound', 'Volume'], ['son', 'sound', 'Son'], ['nom', 'system', 'Nom de l’ordinateur'], ['stockage', 'system', 'Stockage'], ['réinitialiser', 'privacy', 'Réinitialiser'], ['application', 'apps', 'Gérer les applications'], ['barre', 'perso', 'Barre des tâches']].filter(x => x[0].includes(ql) || ql.includes(x[0]));
    body = `${apps.length ? `<h6>Applications</h6><div class="nv-sl">${apps.map(id => `<button data-open="${id}">${N.appIcon(id, 28)}<span>${esc(N.appName(id))}</span></button>`).join('')}</div>` : ''}
      ${files.length ? `<h6>Fichiers</h6><div class="nv-sl">${files.map(e => `<button data-path="${esc(e.path)}">${S.fileIcon(e.node, e.name, 20)}<span>${esc(N.vfs.display(e.name, e.node))}<small>${esc(N.vfs.dirname(e.path))}</small></span></button>`).join('')}</div>` : ''}
      ${sets.length ? `<h6>Paramètres</h6><div class="nv-sl">${sets.map(x => `<button data-set="${x[1]}">${N.appIcon('settings', 28)}<span>${esc(x[2])}</span></button>`).join('')}</div>` : ''}
      ${N.startExtra ? N.startExtra(qs) : ''}
      ${!apps.length && !files.length && !sets.length && !(N.startExtra && N.startExtra(qs)) ? `<p class="nv-mut" style="padding:10px">Aucun résultat pour « ${esc(qs)} ».</p>` : ''}`;
  } else if (allApps) body = `<div class="nv-sh"><h6>Toutes les applications</h6><button class="nv-link" data-all="0">‹ Épinglées</button></div><div class="nv-sl">${installed.sort((a, b) => N.appName(a).localeCompare(N.appName(b), 'fr')).map(id => `<button data-open="${id}">${N.appIcon(id, 28)}<span>${esc(N.appName(id))}<small>${esc(N.apps[id].cat)}</small></span></button>`).join('')}</div>`;
  else { const order = s.get('apps.start').filter(id => installed.includes(id)).concat(installed.filter(id => !s.get('apps.start').includes(id)));
    /* style Linux : comme l'écran « Activités » de GNOME, les fenêtres ouvertes d'abord */
    const ov = s.get('look.skin') === 'linux' && N.wm && N.wm.wins.length ? `<h6>Fenêtres ouvertes</h6><div class="nv-wov">${N.wm.wins.map(w => `<button data-wfocus="${w.id}">${N.appIcon(w.app.id, 36)}<span>${esc(w.title || N.appName(w.app.id))}</span></button>`).join('')}</div>` : '';
    body = ov + `<div class="nv-sh"><h6>Épinglées</h6><button class="nv-link" data-all="1">Toutes les applications ›</button></div><div class="nv-sg">${order.map(id => `<button data-open="${id}">${N.appIcon(id, 40)}<span>${esc(N.appName(id))}</span></button>`).join('')}</div>
      <h6>Récents</h6><div class="nv-sl">${(N.storage.get('recent', [])).filter(p => N.vfs.exists(p)).slice(0, 4).map(p => { const n = N.vfs.node(p); return `<button data-path="${esc(p)}">${S.fileIcon(n, p, 20)}<span>${esc(N.vfs.display(N.vfs.basename(p), n))}<small>${esc(N.vfs.dirname(p))}</small></span></button>`; }).join('') || '<p class="nv-mut" style="padding:4px 10px">Les fichiers ouverts récemment apparaîtront ici.</p>'}</div>`; }
  const u = s.get('sys.user');
  return `<div class="nv-sq">${N.ic('search', 18)}<input id="nvSearch" placeholder="Rechercher des applications, fichiers, paramètres" aria-label="Rechercher" value="${esc(qs || '')}"></div><div class="nv-sbody">${body}</div>
    <div class="nv-sf"><button class="nv-user" data-set="system"><i>${esc(u.slice(0, 1).toUpperCase())}</i><span>${esc(u)}</span></button><button class="nv-tb" data-power aria-label="Alimentation" title="Alimentation">${N.ic('power', 20)}</button></div>`;
}
function toggleStart(force, focusSearch) {
  const st = q('nvStart'), on = force ?? !st.classList.contains('on');
  closePop(); closeMenus(); st.classList.toggle('on', on); st.classList.toggle('full', ['mac', 'gnome', 'ubuntu'].includes(N.settings.get('bar.layout'))); const sb = q('nvStartBtn'); if (sb) sb.setAttribute('aria-expanded', on);
  if (on) { allApps = false; placeFloat(st); st.innerHTML = startHTML(''); wireSearch(); if (focusSearch || matchMedia('(pointer:fine)').matches) q('nvSearch').focus(); }
}
function wireSearch() { const i = q('nvSearch'); i.oninput = () => { const v = i.value; q('nvStart').innerHTML = startHTML(v); wireSearch(); const n = q('nvSearch'); n.focus(); n.setSelectionRange(v.length, v.length); }; i.onkeydown = e => { if (e.key === 'Enter') { const f = q('nvStart').querySelector('[data-open],[data-path]'); f && f.click(); } }; }
function wireStart() {
  const st = q('nvStart');
  st.addEventListener('pointerdown', e => e.stopPropagation());
  st.addEventListener('click', e => {
    const wf = e.target.closest('[data-wfocus]'); if (wf) { toggleStart(false); const w = N.wm.wins.find(x => String(x.id) === wf.dataset.wfocus); if (w) { N.wm.restore(w); N.wm.focus(w); } return; }
    const o = e.target.closest('[data-open]'); if (o) { toggleStart(false); N.sound.play('click'); return N.launch(o.dataset.open); }
    const p = e.target.closest('[data-path]'); if (p) { toggleStart(false); return N.openPath(p.dataset.path); }
    const s = e.target.closest('[data-set]'); if (s) { toggleStart(false); return N.launch('settings', { cat: s.dataset.set }); }
    const xl = e.target.closest('[data-xlaunch]'); if (xl) { toggleStart(false); let ar; try { ar = JSON.parse(xl.dataset.xargs || 'null'); } catch (er) {} return N.launch(xl.dataset.xlaunch, ar || undefined); }
    const a = e.target.closest('[data-all]'); if (a) { allApps = a.dataset.all === '1'; st.innerHTML = startHTML(''); wireSearch(); return; }
    if (e.target.closest('[data-power]')) S.menu(e, S.powerItems());
  });
  st.addEventListener('contextmenu', e => {
    const o = e.target.closest('[data-open]'); e.preventDefault(); if (!o) return; const id = o.dataset.open, a = N.apps[id], pinned = N.settings.get('apps.pinned').includes(id);
    S.menu(e, [{ h: N.appName(id) }, { l: 'Ouvrir', ic: 'ext', f: () => { toggleStart(false); N.launch(id); } }, { l: pinned ? 'Désépingler de la barre des tâches' : 'Épingler à la barre des tâches', ic: 'star', f: () => S.togglePin(id) }, { l: S.hasShortcut(id) ? 'Retirer du bureau' : 'Ajouter au bureau', ic: 'desktop2', f: () => S.toggleShortcut(id) }, { l: 'Placer en premier', ic: 'up', f: () => { const s = N.settings.get('apps.start').filter(x => x !== id); N.settings.set('apps.start', [id].concat(s)); st.innerHTML = startHTML(''); wireSearch(); } }, '-', { l: a.system ? 'Application système' : 'Désinstaller', ic: 'trash', dis: a.system, f: () => S.uninstall(id) }]);
  });
}
S.uninstall = async id => { if (await N.ui.confirm('Désinstaller ' + N.apps[id].name + ' ?', 'L’application sera retirée du menu, de la barre des tâches et du bureau. Vous pourrez la réinstaller depuis la Boutique.', 'Désinstaller', true)) { N.uninstall(id); N.notify({ title: N.apps[id].name + ' désinstallée', app: 'store' }); } };
S.addRecent = p => { const r = N.storage.get('recent', []).filter(x => x !== p); r.unshift(p); N.storage.set('recent', r.slice(0, 8)); };

/* ---------- fenêtres surgissantes de la zone de notification ---------- */
let calM = null;
function closePop() { const p = q('nvPop'); if (p) { p.classList.remove('on'); p.dataset.k = ''; } }
function togglePop(k, btn) {
  const p = q('nvPop'); if (p.dataset.k === k && p.classList.contains('on')) return closePop();
  q('nvStart').classList.remove('on'); closeMenus(); p.dataset.k = k; p.classList.add('on'); placeFloat(p, 'right'); if (k === 'notif') { /* le centre de notifications s'ouvre en haut à droite, comme les bulles */ Object.assign(p.style, { bottom: '', left: '', translate: '', transform: '', top: '12px', right: '12px', maxHeight: 'calc(100% - 130px)' }); p.classList.add('nv-pop-top'); } else p.classList.remove('nv-pop-top'); calM = null; drawPop();
}
function drawPop() {
  const p = q('nvPop'), k = p.dataset.k, s = N.settings.data;
  if (k === 'vol') p.innerHTML = `<h6>Son</h6><div class="nv-row">${N.ic(s.sound.vol > 0 ? 'vol' : 'mute', 20)}<input type="range" min="0" max="100" value="${Math.round(s.sound.vol * 100)}" data-k="vol" aria-label="Volume général"><b>${Math.round(s.sound.vol * 100)}</b></div><label class="nv-tg"><input type="checkbox" data-k="sys" ${s.sound.sys ? 'checked' : ''}><span>Sons système</span></label><label class="nv-tg"><input type="checkbox" data-k="dnd" ${s.sound.dnd ? 'checked' : ''}><span>Ne pas déranger</span></label><button class="nv-link" data-goset="sound">Paramètres du son ›</button>`;
  if (k === 'net') p.innerHTML = `<h6>Réseau</h6><p class="nv-row">${N.ic('wifi', 20)}<span><b>${navigator.onLine ? 'Connecté' : 'Hors ligne'}</b><br><small class="nv-mut">Connexion fournie par votre navigateur — le simulateur n’a pas de pile réseau propre.</small></span></p>`;
  if (k === 'notif') { notifs.forEach(n => { n.read = true; }); renderBar(); p.innerHTML = `<div class="nv-sh"><h6>Notifications</h6>${notifs.length ? '<button class="nv-link" data-clear>Tout effacer</button>' : ''}</div><div class="nv-nl">${notifs.map((n, i) => `<div class="nv-nt" data-ni="${i}">${n.app && N.apps[n.app] ? N.appIcon(n.app, 26) : N.appIcon('settings', 26)}<span><b>${esc(n.title)}</b>${n.body ? `<small>${esc(n.body)}</small>` : ''}<small class="nv-mut">${new Date(n.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small></span></div>`).join('') || '<p class="nv-mut">Aucune notification.</p>'}</div><label class="nv-tg"><input type="checkbox" data-k="dnd" ${s.sound.dnd ? 'checked' : ''}><span>Ne pas déranger</span></label>`; }
  if (k === 'cal') { const d = new Date(), m = calM || new Date(d.getFullYear(), d.getMonth(), 1); calM = m; const first = (m.getDay() + 6) % 7, days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    p.innerHTML = `<div class="nv-sh"><button class="nv-tb" data-cm="-1" aria-label="Mois précédent">${N.ic('back', 16)}</button><h6>${m.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h6><button class="nv-tb" data-cm="1" aria-label="Mois suivant">${N.ic('fwd', 16)}</button></div><div class="nv-cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<b>${x}</b>`).join('')}${'<i></i>'.repeat(first)}${Array.from({ length: days }, (_, i) => `<span class="${m.getMonth() === d.getMonth() && m.getFullYear() === d.getFullYear() && i + 1 === d.getDate() ? 'td' : ''}">${i + 1}</span>`).join('')}</div><p class="nv-mut" style="margin:8px 0 0">${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>`; }
}
function wirePop() {
  const p = q('nvPop');
  p.addEventListener('pointerdown', e => e.stopPropagation());
  p.addEventListener('input', e => { const k = e.target.dataset.k; if (k === 'vol') { N.settings.set('sound.vol', e.target.value / 100); e.target.nextElementSibling.textContent = e.target.value; } });
  p.addEventListener('change', e => { const k = e.target.dataset.k; if (k === 'sys') N.settings.set('sound.sys', e.target.checked); if (k === 'dnd') N.settings.set('sound.dnd', e.target.checked); if (k === 'vol') N.sound.play('click'); });
  p.addEventListener('click', e => {
    const g = e.target.closest('[data-goset]'); if (g) { closePop(); N.launch('settings', { cat: g.dataset.goset }); return; }
    if (e.target.closest('[data-clear]')) { notifs = []; drawPop(); renderBar(); return; }
    const c = e.target.closest('[data-cm]'); if (c) { calM = new Date(calM.getFullYear(), calM.getMonth() + +c.dataset.cm, 1); drawPop(); return; }
    const n = e.target.closest('[data-ni]'); if (n) { const it = notifs[+n.dataset.ni]; if (it && it.app && N.apps[it.app]) { closePop(); N.launch(it.app); } }
  });
}

/* ---------- notifications ---------- */
function toast(n) {
  const box = q('nvToasts'); if (!box) return; const b = N.settings.data.bar;
  box.style.cssText = b.pos === 'top' || b.layout === 'dock' ? `top:${(b.layout === 'dock' ? 34 : barH()) + 10}px` : 'top:12px'; /* bulles en haut à droite */
  const t = document.createElement('div'); t.className = 'nv-toast'; t.setAttribute('role', 'status');
  t.innerHTML = `${n.app && N.apps[n.app] ? N.appIcon(n.app, 28) : N.appIcon('settings', 28)}<span><b>${esc(n.title)}</b>${n.body ? `<small>${esc(n.body)}</small>` : ''}</span><button aria-label="Fermer">${N.ic('x', 14)}</button>`;
  t.addEventListener('click', e => { if (!e.target.closest('button') && n.app && N.apps[n.app] && N.isEnabled(n.app)) N.launch(n.app, n.args); t.remove(); });
  box.appendChild(t); setTimeout(() => t.remove(), 5200);
  while (box.children.length > 3) box.firstElementChild.remove();
}

/* ---------- démarrage, verrouillage, redémarrage ---------- */
function overlay(html, cls) { const o = q('nvOver'); o.className = 'nv-over ' + cls; o.innerHTML = html; o.hidden = false; return o; }
function bootAnim(ms = 1500) {
  if (S.bootScreen) return S.bootScreen(ms, overlay);
  return new Promise(res => {
    if (!N.settings.get('look.anim') || R.reduced) ms = 250;
    overlay(`<div class="nv-boot">${R.osLogo(N.os, 84)}<b>${esc(N.os.name)}</b><i class="nv-spin"></i><small>Démarrage de la simulation…</small></div>`, 'boot');
    setTimeout(() => { q('nvOver').hidden = true; N.sound.play('startup'); res(); }, ms);
  });
}
function lock() {
  N.wm.wins.forEach(w => N.wm.minimize(w));
  const o = overlay(`<div class="nv-lock" tabindex="0"><div id="nvLockT"></div><div class="nv-lu"><i style="background:${N.settings.get('sys.avatar') || 'var(--acc)'}">${esc(N.settings.get('sys.user').slice(0, 1).toUpperCase())}</i><b>${esc(N.settings.get('sys.user'))}</b><button class="nv-btn pri" data-unlock>Ouvrir la session</button><small>Appuie sur Entrée ou clique pour ouvrir ta session.</small></div></div>`, 'lockscr');
  o.style.background = S.wallCSS(N.settings.get('look.wall')); tick();
  const un = () => { o.hidden = true; o.style.background = ''; N.wm.wins.forEach(w => N.wm.restore(w)); N.sound.play('startup'); };
  o.querySelector('[data-unlock]').onclick = un; o.querySelector('[data-unlock]').focus();
}
S.reboot = async (fresh) => {
  N.wm.closeAll(); closeMenus(); closePop(); q('nvStart').classList.remove('on');
  if (fresh) { N.storage.clear(); N.settings.load(N.defaultsFor(N.os)); N.vfs.reset(N.os); POS = {}; notifs = []; thumbs = {}; }
  overlay(`<div class="nv-boot"><i class="nv-spin"></i><small>Redémarrage…</small></div>`, 'boot');
  await new Promise(r => setTimeout(r, R.reduced ? 200 : 900));
  applyTheme(); layout(); await bootAnim(1100);
};

/* ---------- ouverture / fermeture de la simulation ---------- */
R.openOS = os => {
  if (N.os) R.closeOS();
  N.os = os; N.storage.ns = 'nova.' + os.id; N.storage.loadPersistFlag();
  N.settings.load(N.defaultsFor(os)); N.vfs.load(os); POS = N.storage.get('desk', {}); notifs = []; thumbs = {};
  osx = q('osx'); osx.className = 'osx on'; osx.setAttribute('aria-label', 'Simulation de ' + os.name);
  osx.innerHTML = `<div class="nv-screen" id="nvScreen"><div class="nv-wall" id="nvWall"></div><div class="nv-desk" id="nvDesk" aria-label="Bureau"></div><div id="nvWins"></div><div class="nv-snap" id="nvSnap"></div>
    <nav class="nv-dock" id="nvDock" aria-label="Dock" hidden></nav><nav class="nv-bar" id="nvBar" aria-label="Barre des tâches"></nav><div class="nv-start" id="nvStart" role="menu" aria-label="Menu démarrer"></div><div class="nv-pop" id="nvPop"></div><div class="nv-toasts" id="nvToasts" aria-live="polite"></div>
    <div class="nv-banner" id="nvBanner" ${os.noBanner ? 'hidden' : ''}><span>Simulation de ${esc(os.name)} dans le navigateur — pas un vrai système</span><button class="nv-btn sm" id="nvMini" aria-label="Réduire le bandeau">–</button><button class="nv-btn sm pri" id="nvQuit">Quitter la démo</button></div>
    <div class="nv-bright" id="nvBright"></div><div class="nv-over" id="nvOver" hidden></div></div>`;
  scr = q('nvScreen'); document.body.style.overflow = 'hidden';
  applyTheme(); layout(); wireDesk(); wireBar(); wireStart(); wirePop();
  q('nvQuit').onclick = R.closeOS; q('nvMini').onclick = () => q('nvBanner').classList.toggle('mini');
  scr.addEventListener('pointerdown', e => { if (!e.target.closest('.nv-ctx')) closeMenus(); if (!e.target.closest('#nvStart,#nvBar,#nvDock')) toggleStart(false); if (!e.target.closest('#nvPop,#nvBar,#nvDock')) closePop(); });
  scr.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea,[data-ctx-native]')) e.preventDefault(); });
  osx.onkeydown = e => { if (e.key === 'Escape') { closeMenus(); closePop(); toggleStart(false); } };
  offs = [
    N.on('settings', ({ path }) => { applyTheme(); if (path === '*' || /^(display|bar|look\.icon|look\.anim)/.test(path)) layout(); else renderBar(); if (q('nvPop').classList.contains('on') && !/sound\.vol/.test(path)) drawPop(); }),
    N.on('vfs', ({ dirs, all }) => { if (all || (dirs || []).some(d => d === '/Bureau' || d === N.vfs.TRASH)) renderDesk(); }),
    N.on('wm', () => { renderBar(); const bn = q('nvBanner'); if (bn) bn.classList.toggle('auto', N.wm.wins.some(w => w.max && !w.min)); }), N.on('apps', () => { renderBar(); if (q('nvStart').classList.contains('on')) { q('nvStart').innerHTML = startHTML(''); wireSearch(); } }),
    N.on('notify', n => { const it = Object.assign({ t: Date.now(), read: false }, n); notifs.unshift(it); notifs = notifs.slice(0, 30); if (!N.settings.get('sound.dnd')) { toast(it); N.sound.play('notify'); } renderBar(); }),
    N.on('storage:full', () => N.notify({ title: 'Stockage local plein', body: 'Les dernières modifications sont conservées uniquement pour cette session.' }))
  ];
  ro = new ResizeObserver(() => layout()); ro.observe(osx);
  clockT = setInterval(tick, 1000);
  bootAnim().then(() => { if (N.afterBoot) return N.afterBoot(); if (!N.storage.get('welcomed', false)) { N.storage.set('welcomed', true); N.notify({ title: 'Bienvenue sur ' + os.name, body: 'Clic droit sur le bureau pour le personnaliser. Installez YouTube, Instagram et TikTok depuis la Boutique.', app: 'store' }); } });
  if (!os.noBanner) q('nvQuit').focus();
};
R.closeOS = () => {
  if (!N.os) return; try { N.wm.closeAll(); } catch (e) {}
  offs.forEach(f => f()); offs = []; clearInterval(clockT); if (ro) ro.disconnect();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  osx.className = 'osx'; osx.innerHTML = ''; document.body.style.overflow = ''; N.os = null;
  const b = document.getElementById('testOS'); if (b) b.focus();
};
S.fullscreen = () => { try { const p = document.fullscreenElement ? document.exitFullscreen() : osx.requestFullscreen(); Promise.resolve(p).catch(() => N.notify({ title: 'Plein écran indisponible', body: 'Votre navigateur ou cette page n’autorise pas le plein écran.' })); } catch (e) { N.notify({ title: 'Plein écran indisponible', body: 'Votre navigateur ou cette page n’autorise pas le plein écran.' }); } };
S.powerItems = () => { const base = [{ l: 'Verrouiller', ic: 'lock', f: () => { toggleStart(false); lock(); } }, { l: 'Redémarrer', ic: 'reload', f: () => { toggleStart(false); S.reboot(); } }, { l: 'Éteindre', ic: 'power', f: () => { toggleStart(false); S.shutdown(); } }]; return N.powerExtra ? N.powerExtra(base, () => toggleStart(false)) : base; };
S.overlay = overlay; S.lock = lock; S.toggleStart = toggleStart; S.renderBar = renderBar; S.closeMenus = closeMenus; S.bootAnim = bootAnim;
S.renderDesk = renderDesk; S.layout = layout; S.resetPos = () => { POS = {}; savePos(); renderDesk(); };
}
