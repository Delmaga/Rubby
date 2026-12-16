/* ==========================================================================
   Rubby OS — branchement sur Windows (actif seulement dans l'appli installée)
   - Applis et jeux du PC dans le menu Démarrer, le bureau, la barre et la Boutique
   - Vraies fenêtres ouvertes dans la barre des tâches
   - Explorateur « Ce PC » sur les vrais disques
   - Terminal : vraies commandes Windows (ping, ipconfig, tasklist…)
   - Arrêter / Redémarrer / Veille / Se déconnecter / Windows
   - Réglages « Système Rubby » : remplacer Windows, démarrage, mises à jour
   ========================================================================== */
(() => {
const RN = window.rubbyNative, N = window.NOVA;
if (!RN || !N) return;
N.native = RN;
document.documentElement.classList.add('rb-native');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtB = b => { if (!b) return '0 o'; const u = ['o', 'Ko', 'Mo', 'Go', 'To']; let i = 0; while (b >= 1024 && i < 4) { b /= 1024; i++; } return (i ? b.toFixed(b < 10 ? 1 : 0) : b) + ' ' + u[i]; };
const ICONS = {}; /* id d'appli PC ou chemin d'exe -> dataURL */

/* ---------- icônes images (applis du PC) ---------- */
const baseIcon = N.appIcon;
N.appIcon = (id, size = 0) => {
  const a = N.apps[id];
  if (a && a.pc) { const s = size ? `width:${size}px;height:${size}px;` : ''; const img = ICONS[id];
    return `<i class="nv-ai rb-pcicon${img ? '' : ' load'}" style="${s}--c:${a.color}" aria-hidden="true">${img ? `<img src="${img}" alt="" draggable="false">` : `<b>${esc(a.name.slice(0, 1))}</b>`}</i>`; }
  return baseIcon(id, size);
};

/* ---------- applis et jeux du PC ---------- */
const SRC = { steam: 'Steam', epic: 'Epic Games', riot: 'Riot Games', store: 'Microsoft Store', start: 'Menu Démarrer de Windows', desktop: 'Bureau de Windows' };
function register(list) {
  list.forEach(p => N.app({ id: p.id, name: p.name, icon: 'apps', color: p.kind === 'game' ? '#1e1b4b' : '#1f2937', cat: p.kind === 'game' ? 'Jeux PC' : 'Applications PC', system: true, pc: p, single: false, size: '—', desc: `${p.kind === 'game' ? 'Jeu' : 'Application'} installé(e) sur ce PC · ${SRC[p.src] || p.src}${p.folder ? ' · ' + p.folder : ''}` }));
}
let PCAPPS = [];
setTimeout(() => { N.reloadPcApps = f => loadApps(f); }, 0);
async function loadApps(force) {
  try { const cached = JSON.parse(localStorage.getItem('rubby.native.apps') || '[]'); if (cached.length && !force) { register(cached); PCAPPS = cached; } } catch (e) {}
  const list = await RN.apps.list(!!force); PCAPPS = list; register(list);
  try { localStorage.setItem('rubby.native.apps', JSON.stringify(list)); } catch (e) {}
  /* icônes en tâche de fond, 6 à la fois */
  let i = 0; const next = async () => { while (i < list.length) { const p = list[i++]; if (ICONS[p.id]) continue; try { const d = await RN.apps.icon(p.id); if (d) ICONS[p.id] = d; } catch (e) {} } };
  await Promise.all(Array.from({ length: 6 }, next));
  N.emit('apps'); try { N.shell.renderBar(); } catch (e) {} refreshDesktop();
  seed(list); return list;
}
const refreshDesktop = () => { try { N.vfs.changed('/Bureau'); } catch (e) {} };

/* ---------- le bureau de Windows (dossiers, fichiers, raccourcis) affiché sur le bureau de Rubby ---------- */
const WD = { items: [], sig: '', ico: {} };
async function loadWinDesk() {
  try {
    const sp = await RN.fs.special(); const dirs = N.secondary ? [await RN.desk.folder()] : [sp.desktop, sp.publicDesktop].filter(Boolean); let all = [];
    for (const d of dirs) { try { all = all.concat(await RN.fs.list(d)); } catch (e) {} }
    all = all.filter(f => !f.hidden && !/^desktop\.ini$/i.test(f.name)).sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, 'fr'));
    const seen = new Set(); all = all.filter(f => { const k = f.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    const sig = all.map(f => f.path + f.mtime).join('|'); if (sig === WD.sig) return; WD.sig = sig; WD.items = all;
    refreshDesktop();
    for (const f of all) if (!f.dir && WD.ico[f.path] === undefined) { WD.ico[f.path] = null; try { const d = await RN.fs.icon(f.path); if (d) { WD.ico[f.path] = d; refreshDesktop(); } } catch (e) {} }
  } catch (e) {}
}
/* comptes staff/admin : rien du PC (ni fichiers Windows, ni logiciels) ; utilisateurs : le bureau Rubby EST leur bureau Windows */
N.shell.extraDesk = () => window.RUBBY_NO_PC ? [] : WD.items.map(f => ({ name: f.dir ? f.name : f.name.replace(/\.(lnk|url)$/i, ''), path: 'win:' + f.path, node: { t: f.dir ? 'd' : 'f', k: 'win', ico: WD.ico[f.path] || null, m: f.mtime } }));
N.shell.openWin = p => { const f = WD.items.find(x => x.path === p); if (f && f.dir) N.launch('pcfiles', { path: p }); else if (N.visio && N.visio.can(p) && N.apps.visio) N.launch('visio', { path: p }); else RN.fs.open(p).catch(er => N.notify({ title: 'Ouverture impossible', body: String(er.message || er) })); };
N.shell.winIsDir = p => { const f = WD.items.find(x => x.path === p); return !!(f && f.dir); };
/* glisser-déposer sur le bureau : fichiers/dossiers Windows dans un dossier, raccourcis d'applis dans un dossier, ou à la corbeille */
/* changement de compte / de rôle : le bureau se recharge (un compte staff voit ses propres fichiers, pas ceux du PC) */
N.on && N.on('account', () => setTimeout(() => { try { WD.sig = ''; WD.items = []; loadWinDesk(); } catch (e) {} }, 400));
N.shell.dropWin = async (src, dst) => {
  const name = s => s.split(/[\\/]/).pop(), sep = d => d.includes('\\') ? '\\' : '/';
  try {
    if (dst === N.vfs.TRASH) { if (src.startsWith('win:')) await N.shell.trashWin(src.slice(4)); else N.vfs.remove(src); return; }
    let dir;
    if (dst.startsWith('win:')) dir = dst.slice(4);
    else { /* dossier Rubby du bureau : il devient un vrai dossier Windows, puis on y range l'élément */
      if (window.RUBBY_NO_PC) return N.notify({ title: 'Bureau', body: 'Ce compte n’a pas accès aux fichiers du PC.' });
      dir = await N.shell.realize(dst); if (!dir) return; }
    if (src.startsWith('win:')) { const a = src.slice(4); if (a === dir || dir.startsWith(a + sep(a))) return; await RN.fs.move(a, dir + sep(dir) + name(a)); }
    else { const n = N.vfs.node(src); const id = n && n.k === 'lnk' ? n.c : null;
      if (id && N.apps[id] && N.apps[id].pc) { await RN.desk.addApp(id, dir); N.vfs.purge(src); }
      else if (id && N.apps[id]) { await RN.desk.addRubbyApp(id, N.apps[id].name, dir); N.vfs.purge(src); }
      else if (n && n.t === 'd') { const p = await N.shell.realize(src); if (p) await RN.fs.move(p, dir + sep(dir) + name(p)); }
      else if (n && n.t === 'f' && typeof n.c === 'string') { await RN.fs.writeText(dir + sep(dir) + N.vfs.basename(src).replace(/\.lnk$/, ''), n.c); N.vfs.remove(src); }
      else return N.notify({ title: 'Bureau', body: 'Cet élément ne peut pas aller dans un dossier Windows.' }); }
    WD.sig = ''; loadWinDesk(); N.emit('winfs:changed', dir); N.notify({ title: 'Rangé', body: 'Déplacé dans « ' + name(dir) + ' ».' });
  } catch (er) { N.notify({ title: 'Déplacement impossible', body: String(er.message || er).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); }
};
/* un dossier Rubby (virtuel) du bureau devient un vrai dossier Windows avec tout son contenu ; rien n'est supprimé si un élément ne peut pas suivre */
N.shell.realize = async vp => {
  const n = N.vfs.node(vp); if (!n || n.t !== 'd') return null;
  const sp = await RN.fs.special(); const base = sp.desktop; if (!base) return null; const sep = base.includes('\\') ? '\\' : '/';
  const names = new Set(WD.items.map(f => f.name.toLowerCase())); let nm = N.vfs.basename(vp).replace(/[\\/:*?"<>|]/g, '_'), i = 2; const b0 = nm; while (names.has(nm.toLowerCase())) nm = b0 + ' (' + (i++) + ')';
  let lost = 0;
  const copy = async (node, real) => { await RN.fs.mkdir(real);
    for (const [k, c] of Object.entries(node.ch || {})) {
      try { if (c.t === 'd') await copy(c, real + sep + k.replace(/[\\/:*?"<>|]/g, '_'));
        else if (c.k === 'lnk' && N.apps[c.c] && N.apps[c.c].pc) await RN.desk.addApp(c.c, real);
        else if (c.k === 'lnk' && N.apps[c.c]) await RN.desk.addRubbyApp(c.c, N.apps[c.c].name, real);
        else if (typeof c.c === 'string') await RN.fs.writeText(real + sep + k.replace(/[\\/:*?"<>|]/g, '_'), c.c);
        else lost++; } catch (e) { lost++; } } };
  const real = base + sep + nm; await copy(n, real);
  if (!lost) N.vfs.purge(vp); else N.notify({ title: 'Dossier copié', body: lost + ' élément(s) n’ont pas pu passer dans le dossier Windows : l’ancien dossier Rubby est conservé.' });
  WD.sig = ''; await loadWinDesk(); return real;
};
N.shell.trashWin = async p => { if (!await N.ui.confirm('Corbeille', 'Mettre « ' + p.split(/[\\/]/).pop() + ' » dans la corbeille de Windows ?', 'Mettre à la corbeille')) return; try { await RN.fs.trash(p); WD.sig = ''; loadWinDesk(); } catch (er) { N.notify({ title: 'Impossible', body: String(er.message || er) }); } };
N.shell.winMenu = p => [{ l: 'Ouvrir', ic: 'ext', f: () => N.shell.openWin(p) }, { l: 'Afficher dans l’Explorateur', ic: 'folder', f: () => N.launch('pcfiles', { path: p.replace(/[\\/][^\\/]+$/, '') }) },
  RN.link && RN.link.sendFile ? { l: 'Envoyer au téléphone', ic: 'desktop', f: () => RN.link.sendFile(p).then(() => N.notify({ title: 'Envoyé au téléphone', body: p.split(/[\\/]/).pop(), app: 'rubbylink' })).catch(er => N.notify({ title: 'Envoi impossible', body: String(er.message || er).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') })) } : null,
  { l: 'Copier le chemin', ic: 'copy', f: () => navigator.clipboard.writeText(p) }, '-', { l: 'Mettre à la corbeille', ic: 'trash', f: () => N.shell.trashWin(p) }].filter(Boolean);
/* écrans reliés : la fenêtre Rubby couvre tous les écrans */
if (RN.screens && RN.screens.layout && !N.secondary) {
  const setSpan = l => { N.span = l && l.rects && l.rects.length > 1 ? l : null; try { N.shell.layout(); } catch (e) {} };
  RN.screens.onLayout(setSpan); RN.screens.layout().then(setSpan).catch(() => {});
  addEventListener('resize', () => { if (N.span) setTimeout(() => { try { N.shell.layout(); } catch (e) {} }, 50); });
}
/* une appli envoyée depuis l'autre écran s'ouvre ici */
if (RN.screens && RN.screens.onOpen) RN.screens.onOpen((id, args) => { try { N.launch(id, args || undefined); } catch (e) {} });
/* les applis Rubby de base sur le bureau (une fois) */
function seedDesk() {
  if (localStorage.getItem('rubby.desk.v3')) return; localStorage.setItem('rubby.desk.v3', '1');
  ['store', 'files', 'browser', 'settings', 'rubbylite', 'mail', 'library', 'rubbylink', 'support'].forEach(id => { try { if (N.apps[id] && !N.shell.hasShortcut(id)) N.shell.toggleShortcut(id); } catch (e) {} });
}
N.on('booted', () => { setTimeout(() => { if (!N.secondary) seedDesk(); loadWinDesk(); }, 1500); setInterval(() => { if (!document.hidden) loadWinDesk(); }, 5000); });
N.pcApps = () => PCAPPS;
N.pcFind = name => { const k = String(name).toLowerCase().replace(/[^a-z0-9]+/g, ''); return PCAPPS.find(p => p.name.toLowerCase().replace(/[^a-z0-9]+/g, '') === k) || PCAPPS.find(p => { const q = p.name.toLowerCase().replace(/[^a-z0-9]+/g, ''); return q.length > 3 && (q.includes(k) || k.includes(q)); }); };
/* premier lancement : les jeux arrivent sur le bureau et les 4 premiers dans la barre */
function seed(list) {
  if (localStorage.getItem('rubby.native.seeded')) return; localStorage.setItem('rubby.native.seeded', '1');
  const games = list.filter(p => p.kind === 'game').slice(0, 14), fav = /valorant|rocket league|fortnite|steam|discord|epic games|riot client/i;
  games.forEach(g => { try { if (!N.shell.hasShortcut(g.id)) N.shell.toggleShortcut(g.id); } catch (e) {} });
  const pins = N.settings.get('apps.pinned') || []; const add = list.filter(p => fav.test(p.name)).slice(0, 5).map(p => p.id).filter(id => !pins.includes(id));
  if (add.length) N.settings.set('apps.pinned', pins.concat(add));
  N.notify({ title: 'Rubby a trouvé tes applis', body: `${list.filter(p => p.kind === 'game').length} jeux et ${list.filter(p => p.kind !== 'game').length} applications sont dans le menu Démarrer.` });
}
/* lancer une appli du PC au lieu d'ouvrir une fenêtre Rubby */
const baseLaunch = N.launch;
N.launch = (id, args) => {
  const a = N.apps[id];
  if (a && a.pc) {
    N.notify({ title: 'Lancement…', body: a.name, app: id });
    RN.apps.launch(id).catch(e => N.notify({ title: 'Impossible de lancer ' + a.name, body: e.message }));
    try { const r = JSON.parse(localStorage.getItem('rubby.native.recent') || '[]').filter(x => x !== id); r.unshift(id); localStorage.setItem('rubby.native.recent', JSON.stringify(r.slice(0, 12))); } catch (e) {}
    try { N.shell.toggleStart(false); } catch (e) {}
    const b = document.querySelector(`.nv-tb[data-app="${CSS.escape(id)}"]`); if (b) { b.classList.remove('rb-launching'); void b.offsetWidth; b.classList.add('rb-launching'); setTimeout(() => b.classList.remove('rb-launching'), 2200); }
    return null;
  }
  if (behind && a && !a.pcLaunch) wantFront();
  if (id === 'files' && !(args && args.rubby)) return baseLaunch('pcfiles', args);
  return baseLaunch(id, args);
};

/* ---------- vraies fenêtres dans la barre des tâches ---------- */
let WINS = [];
const winIcon = w => ICONS[w.exe] || '';
async function onWins(list) {
  WINS = list || [];
  const need = [...new Set(WINS.map(w => w.exe).filter(e => e && !ICONS[e]))];
  for (const e of need) { try { const d = await RN.win.icon(e); if (d) ICONS[e] = d; } catch (x) {} }
  try { N.shell.renderBar(); } catch (e) {}
}
/* une fenêtre ouverte dont l'appli est déjà épinglée (Discord, Steam…) ne crée PAS une 2e icône :
   l'icône épinglée s'allume (point en dessous) et sert à afficher / réduire la fenêtre */
const nrm = x => String(x || '').toLowerCase().replace(/\.exe$/, '').replace(/[^a-z0-9]/g, '');
const baseN = f => nrm(String(f || '').split(/[\\/]/).pop());
function appOfWin(w, ids) {
  const ex = baseN(w.exe); if (!ex) return null;
  if (ex === 'explorer') return ids.includes('pcfiles') ? 'pcfiles' : ids.includes('files') ? 'files' : null;
  for (const id of ids) { const a = N.apps[id], pc = a && a.pc; if (!pc) { const nm = nrm(a && a.name); if (nm.length > 2 && (ex === nm || ex.startsWith(nm) || nm.startsWith(ex))) return id; continue; }
    const keys = [baseN(pc.exe), baseN(pc.launch && pc.launch.target), nrm(pc.name), ...String((pc.launch && pc.launch.args) || '').match(/[\w.-]+\.exe/gi) || []].map(k => nrm(k)).filter(k => k && k !== 'update' && k !== 'explorer');
    if (keys.includes(ex) || (nrm(pc.name).length > 3 && ex.startsWith(nrm(pc.name)))) return id; }
  return null;
}
let PINMAP = {};
N.barExtra = (lay, isz) => {
  const ids = N.settings.get('apps.pinned') || []; PINMAP = {}; const rest = [];
  WINS.forEach(w => { const id = appOfWin(w, ids); if (id) (PINMAP[id] = PINMAP[id] || []).push(w); else rest.push(w); });
  requestAnimationFrame(() => document.querySelectorAll('#nvBar .nv-app[data-app]').forEach(b => { const ws = PINMAP[b.dataset.app];
    if (!ws) { if (b.dataset.hwnd) { delete b.dataset.hwnd; b.classList.remove('rb-merged'); } return; }
    const w = ws.find(x => x.fg) || ws[0]; b.dataset.hwnd = w.hwnd; b.classList.add('run', 'rb-merged'); b.classList.toggle('foc', !!ws.find(x => x.fg && !x.min)); b.title = w.title; }));
  if (!rest.length) return '';
  const sz = lay === 'dock' ? 40 : (lay === 'mac' || lay === 'gnome') ? 52 : lay === 'ubuntu' ? 44 : isz;
  return `<i class="rb-realsep" aria-hidden="true"></i>` + rest.slice(0, 14).map(w => `<button class="nv-tb nv-app run rb-real${w.fg ? ' foc' : ''}${w.min ? ' min' : ''}" data-hwnd="${w.hwnd}" title="${esc(w.title)}" aria-label="${esc(w.title)}"><i class="nv-ai rb-pcicon" style="width:${sz}px;height:${sz}px">${winIcon(w) ? `<img src="${winIcon(w)}" alt="">` : `<b>${esc((w.title || '?').slice(0, 1))}</b>`}</i></button>`).join('');
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-hwnd]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  const w = WINS.find(x => String(x.hwnd) === b.dataset.hwnd); if (!w) return;
  (w.fg && !w.min ? RN.win.minimize(w.hwnd) : RN.win.focus(w.hwnd)).catch(() => {});
}, true);
document.addEventListener('contextmenu', e => {
  const b = e.target.closest('[data-hwnd]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  const w = WINS.find(x => String(x.hwnd) === b.dataset.hwnd); if (!w) return;
  N.shell.menu(e, [{ h: w.title.slice(0, 40) }, { l: 'Afficher', ic: 'ext', f: () => RN.win.focus(w.hwnd) }, { l: 'Réduire', ic: 'down', f: () => RN.win.minimize(w.hwnd) }, ...(RN.win.toScreen && N.screenCount > 1 ? [{ l: "Envoyer sur l'autre écran", ic: 'ext', f: () => RN.win.toScreen(w.hwnd) }] : []), '-', { l: 'Fermer la fenêtre', ic: 'x', f: () => RN.win.close(w.hwnd) }, { l: 'Forcer l’arrêt', ic: 'trash', f: async () => { if (await N.ui.confirm('Forcer l’arrêt', `Arrêter « ${w.title} » ? Les données non enregistrées seront perdues.`, 'Forcer l’arrêt', true)) RN.proc.kill(w.pid); } }]);
}, true);
RN.win.onChange(onWins);

/* ---------- alimentation ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
async function powerAnim(label) { try { N.wm.closeAll(); N.shell.closeMenus(); N.shell.toggleStart(false); N.shell.overlay(`<div class="rb-boot"><div class="rb-logo">${window.RT && RT.osLogo ? RT.osLogo(N.os, 72) : ''}</div><small>${esc(label)}</small></div>`, 'boot rb-bootover'); } catch (e) {} await wait(1300); }
const doPower = async (act, label) => { try { N.shell.closeMenus(); N.shell.toggleStart(false); } catch (e) {} RN.power(act); }; /* l'animation d'au revoir est jouée par Rubby lui-même, sur tous les écrans */
N.shell.shutdown = () => doPower('shutdown', 'Arrêt…');
const baseReboot = N.shell.reboot;
N.shell.reboot = fresh => fresh ? baseReboot(fresh) : doPower('restart', 'Redémarrage…');
N.powerExtra = (base, close) => [base[0], ...(N.account && N.account.profile ? [{ l: 'Changer de compte Rubby', ic: 'user', f: () => { close(); N.account.signOut(); } }] : []), { l: 'Mettre en veille', ic: 'sun', f: () => { close(); RN.power('sleep'); } }, { l: 'Se déconnecter de Windows', ic: 'user', f: () => { close(); doPower('logoff', 'Déconnexion…'); } }, base[1], base[2], '-', { l: 'Windows', ic: 'monitor', f: () => { close(); backToWindows(); } }];
async function backToWindows() {
  if (!await N.ui.confirm('Revenir à Windows', 'Rubby va se fermer et le bureau Windows normal va s’ouvrir pour cette session. Au prochain démarrage, Rubby revient.', 'Ouvrir Windows')) return;
  RN.power('windows');
}
RN.on('rubby:closeRequest', () => { const fake = { clientX: innerWidth / 2 - 100, clientY: innerHeight / 2 - 80, preventDefault() {}, stopPropagation() {} }; N.shell.menu(fake, [{ h: 'Que veux-tu faire ?' }, ...N.shell.powerItems()]); });
RN.on('rubby:summon', what => {
  if (what && typeof what === 'object' && what.open) return N.launch('pcfiles', { path: what.open });
  if (what === 'cliphist' || what === 'project' || what === 'emoji' || (typeof what === 'string' && (what.startsWith('snap:') || what.startsWith('barapp:')))) return;   /* gérés par pcset.js */
  if (what === 'rec') { if (N.rec) N.rec.toggle(); return; }
  if (what === 'widgets') return;
  if (what === 'desktop') return; if (what === 'files') return N.launch('pcfiles'); if (what === 'settings') return N.launch('settings');
  if (what === 'run') { try { return N.launch('run'); } catch (e) {} }
  if (what === 'taskmgr') { try { return N.launch('taskmgr'); } catch (e) {} }
  if (typeof what === 'string' && what.startsWith('pcset')) { try { return N.launch('pcset', what.includes(':') ? { tab: what.split(':')[1] } : undefined); } catch (e) {} }
  if (what === 'notifs') { const b = document.querySelector('[data-pop="notif"]'); if (b) return b.click(); }
  if (what === 'starttoggle') { const open = document.querySelector('#nvStart.on'); return N.shell.toggleStart(!open); }
  N.shell.toggleStart(true); });
/* quand une autre appli est devant, Rubby ne garde visible que SA barre (et ses menus) par-dessus l'appli :
   on envoie la position exacte de la barre, du menu Démarrer, des menus ouverts… */
let behind = false, lastRects = '';
const KEEP = '#nvBar:not([hidden]), #nvDock:not([hidden]), #nvStart.on, #nvPop.on, .nv-ctx, [class*="menubar"], .nv-toasts > *';
function shapeRects() {
  const out = []; document.querySelectorAll(KEEP).forEach(el => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return; const r = el.getBoundingClientRect(); const x = Math.max(0, Math.floor(r.left) - 2), y = Math.max(0, Math.floor(r.top) - 2), w = Math.min(innerWidth, Math.ceil(r.right) + 2) - x, h = Math.min(innerHeight, Math.ceil(r.bottom) + 2) - y; if (w > 2 && h > 2) out.push({ x, y, width: w, height: h }); });
  if (N.settings.get('bar.autohide')) out.push({ x: 0, y: innerHeight - 6, width: innerWidth, height: 6 });
  return out;
}
/* (ancien découpage de fenêtre supprimé : il recalculait tout 8 fois par seconde) */
/* hauteur de la barre : sert à réserver sa place pour que les fenêtres agrandies ne passent pas dessous */
setInterval(() => { const b = document.querySelector('#nvBar:not([hidden])'); if (!b) return; const r = b.getBoundingClientRect(); const bottomGap = innerHeight - r.top; const top = r.bottom < innerHeight / 2 ? r.bottom : 0; RN.barSpace({ bottom: r.top > innerHeight / 2 ? Math.ceil(bottomGap) + 10 : 0, top: Math.ceil(top) }); }, 3000);
RN.on('rubby:front', front => { behind = !front; document.documentElement.classList.toggle('rb-behind', behind); });
/* clic sur un endroit vide du bureau pendant qu'une appli Windows est ouverte : l'appli reste devant */
document.addEventListener('pointerdown', e => {
  if (!behind || e.button !== 0 || !RN.stayBehind) return;
  const t = e.target; if (!t.closest || !t.closest('#nvDesk') || t.closest('.nv-di')) return;
  RN.stayBehind();
}, true);
/* écran secondaire : un clic sur le bureau vide le renvoie derrière les applis du PC posées sur cet écran */
if (N.secondary) document.addEventListener('pointerup', e => {
  if (e.button !== 0 || !RN.screens || !RN.screens.behind) return; const t = e.target;
  if (!t.closest || t.closest('.nv-di, .nv-win, .nv-ctx, #nvBar, #nvDock, #nvStart, #nvPop, #nvMini, .nv-toasts, button, input, a, [data-act]')) return;
  setTimeout(() => { if (!document.querySelector('.nv-ctx, .nv-di.sel')) RN.screens.behind(); }, 60);
}, true);
N.screenCount = 1; try { RN.screens && RN.screens.count && RN.screens.count().then(n => N.screenCount = n || 1); } catch (e) {}
/* ouvrir une fenêtre Rubby ramène Rubby devant */
{ const baseOpen = N.wm.open.bind(N.wm); N.wm.open = (id, a) => { if (behind) wantFront(); return baseOpen(id, a); }; }
/* Rubby caché derrière une appli ou un jeu : ses animations se mettent en pause (zéro charge inutile) */
document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('rb-hidden', document.hidden));
/* ouvrir une appli Rubby, le bureau… ramène Rubby entièrement devant */
const wantFront = () => { if (behind) RN.wantFront(); };
document.addEventListener('click', e => { if (behind && e.target.closest('[data-act="desktop"], .nv-show')) wantFront(); }, true);
/* les notifications de Rubby s'affichent aussi en haut à droite quand tu es dans une autre appli ou un jeu */
const baseNotify = N.notify;
N.notify = o => { const r = baseNotify.call(N, o); try {
  const nf = { app: (o && o.app && N.apps[o.app] && N.apps[o.app].name) || 'Rubby', title: o && o.title || '', body: o && o.body || '' };
  if (document.documentElement.classList.contains('rb-behind') || !document.hasFocus()) RN.notif.push(nf);
  /* messages, tickets : aussi sur le téléphone même quand tu es devant Rubby */
  else if (o && /^(messages|support|discord)$/i.test(o.app || '') && RN.notif.relay) RN.notif.relay(nf);
} catch (e) {} return r; };

/* ---------- terminal : vraies commandes ---------- */
const REAL = /^(ping|ipconfig|tracert|pathping|nslookup|netstat|getmac|arp|route|netsh|tasklist|taskkill|systeminfo|whoami|hostname|wmic|sc|net|powercfg|winget|driverquery|chkdsk|sfc|dism|mstsc|explorer|notepad|calc|control|msinfo32|dxdiag|regedit|cleanmgr|curl|start)$/i;
N.termNative = async (argv, ctx) => {
  let [c0] = argv; const bang = c0.startsWith('!');
  if (/^(claude|claude-code)$/i.test(c0) && N.apps.pcterm) { N.launch('pcterm', { kind: 'claude' }); return 'Claude Code s’ouvre dans l’Invite de commandes (vrai terminal) ✳'; }
  if (/^(pwsh|powershell\.exe|cmd\.exe|conhost|wt)$/i.test(c0) && N.apps.pcterm) { N.launch('pcterm', { kind: /cmd/i.test(c0) ? 'cmd' : 'powershell' }); return 'Ouverture du vrai terminal…'; }
  if (!bang && !REAL.test(c0) && ctx.known) return undefined;
  if (!bang && !REAL.test(c0) && ctx.mode === 'bash') return undefined;
  const line = argv.map((a, i) => { if (i === 0 && bang) a = a.slice(1); return /\s/.test(a) ? `"${a}"` : a; }).join(' ').trim(); if (!line) return '';
  const id = await RN.term.run(line);
  return new Promise(res => {
    let buf = '', el = null;
    const off1 = RN.term.onOut((rid, chunk) => { if (rid !== id) return; buf += chunk; const lines = buf.split(/\r?\n/); buf = lines.pop(); lines.forEach(l => ctx.print(l)); });
    const off2 = RN.term.onEnd((rid, code) => { if (rid !== id) return; if (buf) ctx.print(buf); off1(); off2(); res(code ? '' : ''); });
  });
};

/* ---------- mises à jour ---------- */
let updNote = null, UPD = { state: 'idle' };
/* Rubby Update : la vraie version installée et les vraies mises à jour (remplace l'écran de démonstration) */
if (N.apps.update) N.apps.update.launch = function (win) {
  const draw = async () => {
    let st = {}; try { st = await RN.updates.state(); } catch (e) {}
    const s = UPD.state !== 'idle' ? UPD : st, cur = st.current || '?';
    const notes = String(UPD.notes || '').split('\n').filter(Boolean).map(l => `<li>${esc(l.replace(/^•\s*/, ''))}</li>`).join('');
    const row = s.state === 'checking' || s.state === 'available' ? `<i class="nv-spin"></i><div><b>${s.state === 'available' ? 'Version ' + esc(s.version) + ' trouvée, téléchargement…' : 'Recherche en cours…'}</b><small>Serveur de mises à jour Rubby</small></div>`
      : s.state === 'downloading' ? `<i class="nv-spin"></i><div style="flex:1"><b>Téléchargement… ${s.percent || 0} %</b><i class="rb-bar"><i style="width:${s.percent || 0}%"></i></i></div>`
      : s.state === 'ready' ? `<span>${N.ic('reload', 22)}</span><div><b>Rubby OS ${esc(s.version)} est prêt</b><small>${s.mandatory ? 'Mise à jour obligatoire' : 'Installation en moins d’une minute, tes données sont conservées'}</small></div><button class="nv-btn pri" data-u="go">Installer maintenant</button>`
      : s.state === 'error' ? `<span>${N.ic('shield', 22)}</span><div><b>Vérification impossible</b><small>${esc(s.err || s.message || '')}</small></div><button class="nv-btn" data-u="check">Réessayer</button>`
      : `<span>${N.ic('shield', 22)}</span><div><b>${s.state === 'none' ? 'Tu es à jour' : 'Rechercher des mises à jour'}</b><small>${st.packaged === false ? 'Version de développement' : 'Les mises à jour se téléchargent toutes seules au démarrage'}</small></div><button class="nv-btn" data-u="check">Vérifier maintenant</button>`;
    win.body.innerHTML = `<div class="rb-updapp"><div class="rb-uh">${window.RT && RT.osLogo ? RT.osLogo(N.os, 52) : ''}<div><h3>Rubby Update</h3><span class="nv-mut">Version installée : <b>${esc(cur)}</b></span></div></div>
      <div class="nv-card rb-ucard"><div class="rb-urow">${row}</div>${notes ? `<ul class="nv-mut" style="margin:10px 0 0">${notes}</ul>` : ''}</div>
      <div class="nv-card"><h4>Comment ça marche</h4><p class="nv-mut">Au lancement, Rubby vérifie s’il existe une nouvelle version et la télécharge. Tu peux la repousser : au bout de 7 jours elle s’installe toute seule au lancement. Les mises à jour de sécurité s’installent tout de suite.</p></div></div>`;
  };
  win.body.addEventListener('click', async e => { const b = e.target.closest('[data-u]'); if (!b) return;
    if (b.dataset.u === 'check') { UPD = { state: 'checking' }; draw(); try { await RN.updates.check(); } catch (x) { UPD = { state: 'error', err: String(x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }; } draw(); }
    if (b.dataset.u === 'go') { await powerAnim('Installation de la mise à jour…'); RN.updates.install(); } });
  const t = setInterval(draw, 1500); win.on('close', () => clearInterval(t)); draw();
};
RN.updates.onStatus(async s => {
  UPD = Object.assign({}, s, { notes: s.notes || UPD.notes });
  if (s.state === 'available') N.notify({ title: 'Rubby Update', body: `La version ${s.version} est disponible. Téléchargement en cours…`, app: 'rbsys' });
  if (s.state === 'downloading') { const el = document.getElementById('rbUpdPct'); if (el) el.textContent = s.percent + ' %'; }
  if (s.state === 'ready') {
    if (updNote === s.version) return; updNote = s.version;
    const notes = String(s.notes || '').split('\n').filter(Boolean).slice(0, 6).map(l => `<li>${esc(l.replace(/^•\s*/, ''))}</li>`).join('');
    const el = document.getElementById('rbUpdState'); if (el) el.textContent = 'Version ' + s.version + ' prête' + (s.forced ? '' : ' · installation automatique dans ' + s.daysLeft + ' jour' + (s.daysLeft > 1 ? 's' : '') + ' au plus tard');
    if (s.forced) {
      /* délai de 7 jours dépassé : installation automatique au lancement */
      let n = 20; const dlg = N.ui.dialog({ title: 'Mise à jour de Rubby OS', html: `<p>La version <b>${esc(s.version)}</b> ${s.mandatory ? 'est une mise à jour obligatoire (sécurité)' : 'attend depuis plus de 7 jours'} : elle s’installe maintenant (moins d’une minute, tes données sont conservées).</p>${notes ? `<ul class="nv-mut">${notes}</ul>` : ''}<p class="nv-mut" id="updCd">Installation dans ${n} s…</p>`, buttons: [{ l: 'Installer maintenant', v: true, pri: true }] });
      const t = setInterval(() => { n--; const c = document.getElementById('updCd'); if (c) c.textContent = 'Installation dans ' + n + ' s…'; if (n <= 0) { clearInterval(t); go(); } }, 1000);
      let done = false; const go = async () => { if (done) return; done = true; clearInterval(t); await powerAnim('Installation de la mise à jour…'); RN.updates.install(); };
      dlg.then(go);
      return;
    }
    const ok = await N.ui.dialog({ title: 'Mise à jour disponible', html: `<p>Rubby OS <b>${esc(s.version)}</b> est prêt à être installé (moins d’une minute, tes données sont conservées).</p>${notes ? `<ul class="nv-mut">${notes}</ul>` : ''}<p class="nv-mut">Tu peux la repousser : elle s’installera toute seule au lancement de Rubby dans <b>${s.daysLeft} jour${s.daysLeft > 1 ? 's' : ''}</b> au plus tard.</p>`, buttons: [{ l: 'Plus tard', v: false }, { l: 'Installer maintenant', v: true, pri: true }] });
    if (ok) { await powerAnim('Installation de la mise à jour…'); RN.updates.install(); } else N.notify({ title: 'Rubby Update', body: `Mise à jour repoussée. Elle te sera reproposée au prochain lancement (installation automatique dans ${s.daysLeft} jour${s.daysLeft > 1 ? 's' : ''} au plus tard).`, app: 'rbsys' });
  }
  if (s.state === 'error' && document.getElementById('rbUpdState')) document.getElementById('rbUpdState').textContent = 'Erreur : ' + s.message;
  if (s.state === 'none' && document.getElementById('rbUpdState')) document.getElementById('rbUpdState').textContent = 'Rubby OS est à jour.';
});

/* ==========================================================================
   EXPLORATEUR « Ce PC »
   ========================================================================== */
const EXT_KIND = [[/\.(png|jpe?g|gif|webp|bmp|svg|ico|heic)$/i, 'Image'], [/\.(mp4|mkv|avi|mov|webm|wmv)$/i, 'Vidéo'], [/\.(mp3|wav|flac|ogg|m4a|aac)$/i, 'Audio'], [/\.(zip|rar|7z|tar|gz)$/i, 'Archive'], [/\.(exe|msi|bat|cmd|lnk|url)$/i, 'Application'], [/\.(pdf)$/i, 'PDF'], [/\.(docx?|odt|rtf)$/i, 'Document'], [/\.(xlsx?|ods|csv)$/i, 'Tableur'], [/\.(pptx?|odp)$/i, 'Présentation'], [/\.(js|ts|jsx|tsx|py|html?|css|json|md|txt|c|cpp|cs|java|rs|go|php|rb|lua|sh|ps1|xml|ya?ml|ini|cfg|log)$/i, 'Texte / code']];
const kindOf = (n, dir) => dir ? 'Dossier' : (EXT_KIND.find(([r]) => r.test(n)) || [0, 'Fichier'])[1];
const CODE = /\.(js|ts|jsx|tsx|py|html?|css|json|md|txt|c|cpp|cs|java|rs|go|php|rb|lua|sh|ps1|xml|ya?ml|ini|cfg|log)$/i;
let CLIP = null; /* { op: 'copy'|'cut', paths: [] } */
/* ouvrir un vrai fichier dans Rubby Code : copie de travail + réécriture à chaque enregistrement */
const CODEMAP = JSON.parse(localStorage.getItem('rubby.native.codemap') || '{}');
N.onCodeSave = (vp, txt) => { const real = CODEMAP[vp]; if (real) RN.fs.writeText(real, txt).then(() => N.notify({ title: 'Enregistré sur le PC', body: real, app: 'code' })).catch(e => N.notify({ title: 'Écriture impossible', body: e.message })); };
N.openInCode = r => openInCode(r);
async function openInCode(real) {
  const txt = await RN.fs.readText(real), V = N.vfs, parts = real.replace(/:/g, '').split(/[\\/]/).filter(Boolean), name = parts.pop();
  let cur = '/'; ['PC', ...parts].forEach(x => { const nx = (cur === '/' ? '' : cur) + '/' + x; if (!V.exists(nx)) V.mkdir(cur, x); cur = nx; });
  const vp = V.write(cur, name, 'txt', txt); CODEMAP[vp] = real; localStorage.setItem('rubby.native.codemap', JSON.stringify(CODEMAP));
  return N.launch('code', { open: vp, root: cur });
}
N.app({ id: 'pcfiles', name: 'Explorateur', icon: 'folder', color: '#f59e0b', cat: 'Système', system: true, single: false, w: 1000, h: 620, desc: 'Tes vrais disques, dossiers et fichiers.',
  async launch(win, args) {
    const clean = m => String((m && m.message) || m || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    const sp = await RN.fs.special().catch(() => ({}));
    const st = { cwd: (args && args.path) || sp.home || 'C:\\', hist: [], fut: [], view: localStorage.getItem('rubby.pcf.view') || 'grid', sort: 'name', dir: 1, q: '', sel: new Set(), hidden: false, items: [], prev: localStorage.getItem('rubby.pcf.prev') === '1' };
    win.body.innerHTML = `<div class="pcf">
      <div class="pcf-tabs" data-tabs></div>
      <div class="pcf-bar"><button class="nv-ib" data-a="back" title="Précédent">${N.ic('back', 17)}</button><button class="nv-ib" data-a="fwd" title="Suivant">${N.ic('fwd', 17)}</button><button class="nv-ib" data-a="up" title="Dossier parent">${N.ic('up', 17)}</button><button class="nv-ib" data-a="reload" title="Actualiser">${N.ic('reload', 16)}</button>
        <div class="pcf-path" data-crumbs></div><label class="pcf-search">${N.ic('search', 14)}<input placeholder="Filtrer (Entrée : chercher partout dedans)" data-q></label></div>
      <div class="pcf-tools"><button class="nv-btn sm" data-a="newdir">${N.ic('plus', 14)} Nouveau dossier</button><button class="nv-btn sm" data-a="newfile">Nouveau fichier texte</button><span class="pcf-sp"></span>
        <button class="nv-btn sm" data-a="cut" title="Couper (Ctrl+X)">${N.ic('cut', 14)}</button><button class="nv-btn sm" data-a="copy" title="Copier (Ctrl+C)">${N.ic('copy', 14)}</button><button class="nv-btn sm" data-a="paste" title="Coller (Ctrl+V)">${N.ic('paste', 14)}</button><button class="nv-btn sm" data-a="rename" title="Renommer (F2)">${N.ic('pen', 14)}</button><button class="nv-btn sm" data-a="del" title="Corbeille (Suppr)">${N.ic('trash', 14)}</button>
        <select class="nv-in" data-sort><option value="name">Nom</option><option value="mtime">Date</option><option value="size">Taille</option><option value="kind">Type</option></select>
        <button class="nv-btn sm" data-a="view">${N.ic('grid', 14)}</button><button class="nv-btn sm" data-a="prev" title="Volet d’aperçu">Aperçu</button><label class="pcf-hid"><input type="checkbox" data-hid> Cachés</label></div>
      <div class="pcf-wrap"><nav class="pcf-side" data-side></nav><main class="pcf-main" data-main tabindex="0"></main><aside class="pcf-prev" data-prev hidden></aside></div>
      <footer class="pcf-status" data-status></footer></div>`;
    const $ = s => win.body.querySelector(s), main = $('[data-main]');
    $('[data-prev]').hidden = !st.prev;
    const PINS = () => { try { return JSON.parse(localStorage.getItem('rubby.pcf.pins') || '[]'); } catch (e) { return []; } }, setPins = L => { localStorage.setItem('rubby.pcf.pins', JSON.stringify(L.slice(0, 15))); side(); };
    const RECENT = () => { try { return JSON.parse(localStorage.getItem('rubby.pcf.recent') || '[]'); } catch (e) { return []; } };
    let sideT = null; const addRecent = p => { const L = RECENT().filter(x => x !== p); L.unshift(p); localStorage.setItem('rubby.pcf.recent', JSON.stringify(L.slice(0, 20))); clearTimeout(sideT); sideT = setTimeout(() => side(), 300); };
    win.body.addEventListener('contextmenu', e => { const b = e.target.closest('.pcf-side .pin'); if (!b) return; e.preventDefault(); e.stopPropagation(); N.shell.menu(e, [{ l: 'Désépingler de l’accès rapide', ic: 'bookmark', f: () => setPins(PINS().filter(x => x !== b.dataset.go)) }]); }, true);
    win.body.addEventListener('click', e => { const r = e.target.closest('[data-rec]'); if (!r) return; const p = r.dataset.rec; addRecent(p); if (N.visio && N.visio.can(p) && N.apps.visio) N.launch('visio', { path: p }); else RN.fs.open(p).catch(er => N.notify({ title: 'Ouverture impossible', body: er.message })); });
    const SIDE = [['Accueil', sp.home, 'home'], ['Bureau', sp.desktop, 'desktop2'], ['Documents', sp.documents, 'note'], ['Téléchargements', sp.downloads, 'upload'], ['Images', sp.pictures, 'image'], ['Musique', sp.music, 'music'], ['Vidéos', sp.videos, 'video']].filter(x => x[1]);
    async function side() { const dr = await RN.fs.drives().catch(() => []);
      $('[data-side]').innerHTML = `<h6>Accès rapide</h6>${SIDE.map(([l, p, ic]) => `<button data-go="${esc(p)}">${N.ic(ic, 16)}<span>${l}</span></button>`).join('')}${PINS().map(p => `<button data-go="${esc(p)}" class="pin" title="${esc(p)}">${N.ic('bookmark', 16)}<span>${esc(p.split(/[\\/]/).filter(Boolean).pop() || p)}</span></button>`).join('')}${RECENT().length ? `<h6>Récents</h6>${RECENT().slice(0, 6).map(p => `<button data-rec="${esc(p)}" title="${esc(p)}">${N.ic('ext', 16)}<span>${esc(p.split(/[\\/]/).pop())}</span></button>`).join('')}` : ''}<h6>Ce PC</h6>${dr.map(d => `<button data-go="${esc(d.path)}" class="drv">${N.ic('server', 16)}<span>Disque ${esc(d.name)}${d.size ? `<small><i style="width:${Math.round((1 - d.free / d.size) * 100)}%"></i></small><em>${fmtB(d.free)} libres sur ${fmtB(d.size)}</em>` : ''}</span></button>`).join('')}${RN.fsx ? `<h6>Autres</h6><button data-a="bin">${N.ic('trash', 16)}<span>Corbeille du PC</span></button>` : ''}`; }
    const parent = p => { const t = p.replace(/[\\/]+$/, ''); const i = Math.max(t.lastIndexOf('\\'), t.lastIndexOf('/')); if (i < 0) return null; const r = t.slice(0, i + 1); return /^[A-Z]:\\?$/i.test(t) ? null : r; };
    const join = (d, n) => d.replace(/[\\/]+$/, '') + (d.includes('/') && !d.includes('\\') ? '/' : '\\') + n;
    /* onglets (comme l’Explorateur de Windows 11) */
    const TB = { list: [{ cwd: st.cwd, hist: [], fut: [] }], cur: 0 };
    const tabName = p => String(p).split(/[\\/]/).filter(Boolean).pop() || p;
    function tabs() { const el = $('[data-tabs]'); if (!el) return; TB.list[TB.cur].cwd = st.cwd; el.innerHTML = TB.list.map((t, i) => `<button class="pcf-tab ${i === TB.cur ? 'on' : ''}" data-tab="${i}" title="${esc(t.cwd)}">${N.ic('folder', 13)}<span>${esc(tabName(t.cwd))}</span>${TB.list.length > 1 ? `<i data-tabx="${i}" title="Fermer l’onglet (Ctrl+W)">✕</i>` : ''}</button>`).join('') + `<button class="pcf-tab add" data-tabnew title="Nouvel onglet (Ctrl+T)">＋</button>`; }
    function tabSwitch(i) { if (i === TB.cur || !TB.list[i]) return; Object.assign(TB.list[TB.cur], { cwd: st.cwd, hist: st.hist.slice(), fut: st.fut.slice() }); TB.cur = i; const t = TB.list[i]; st.hist = t.hist.slice(); st.fut = t.fut.slice(); go(t.cwd, false); }
    function tabNew(p) { if (TB.list.length >= 12) return; Object.assign(TB.list[TB.cur], { cwd: st.cwd, hist: st.hist.slice(), fut: st.fut.slice() }); TB.list.push({ cwd: p || st.cwd, hist: [], fut: [] }); TB.cur = TB.list.length - 1; st.hist = []; st.fut = []; go(p || st.cwd, false); }
    function tabClose(i) { if (TB.list.length < 2) return win.close && win.close(); TB.list.splice(i, 1); if (TB.cur >= TB.list.length || i < TB.cur) TB.cur = Math.max(0, TB.cur - (i <= TB.cur ? 1 : 0)); if (TB.cur >= TB.list.length) TB.cur = TB.list.length - 1; const t = TB.list[TB.cur]; st.hist = t.hist.slice(); st.fut = t.fut.slice(); go(t.cwd, false); }
    win.body.addEventListener('click', e => { const x = e.target.closest('[data-tabx]'); if (x) { e.stopPropagation(); return tabClose(+x.dataset.tabx); } const t = e.target.closest('[data-tab]'); if (t) return tabSwitch(+t.dataset.tab); if (e.target.closest('[data-tabnew]')) tabNew(); });
    win.body.addEventListener('auxclick', e => { if (e.button !== 1) return; const x = e.target.closest('[data-tab]'); if (x) { e.preventDefault(); return tabClose(+x.dataset.tab); } const it = e.target.closest('[data-p]'); const f = it && st.items.find(i => i.path === it.dataset.p); if (f && f.dir) { e.preventDefault(); tabNew(f.path); } });
    win.body.addEventListener('keydown', e => { if (!e.ctrlKey || e.target.closest('input,textarea')) return; const k = e.key.toLowerCase(); if (k === 't') { e.preventDefault(); tabNew(); } else if (k === 'w') { e.preventDefault(); tabClose(TB.cur); } else if (k === 'tab') { e.preventDefault(); tabSwitch((TB.cur + (e.shiftKey ? -1 : 1) + TB.list.length) % TB.list.length); } });
    async function go(p, push = true) {
      try { const items = await RN.fs.list(p); if (push && st.cwd !== p) { st.hist.push(st.cwd); st.fut = []; } st.cwd = p; st.items = items; st.sel.clear(); st.q = ''; $('[data-q]').value = ''; win.setTitle && win.setTitle(p.split(/[\\/]/).filter(Boolean).pop() || p); draw(); tabs(); }
      catch (e) { N.notify({ title: 'Accès impossible', body: (e.message || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); }
    }
    function crumbs() { const parts = st.cwd.split(/[\\/]/).filter(Boolean); let acc = ''; $('[data-crumbs]').innerHTML = parts.map((pt, i) => { acc = i === 0 ? (/^[A-Z]:$/i.test(pt) ? pt + '\\' : '/' + pt) : join(acc, pt); return `<button data-go="${esc(acc)}">${esc(pt)}</button>`; }).join('<i>›</i>') + `<input class="pcf-pathin" value="${esc(st.cwd)}" data-pathin hidden>`; }
    function list() { let l = st.items.filter(i => st.hidden || !i.hidden).filter(i => !st.q || i.name.toLowerCase().includes(st.q.toLowerCase()));
      const k = st.sort; l.sort((a, b) => (b.dir - a.dir) || (k === 'name' ? a.name.localeCompare(b.name, 'fr', { numeric: true }) : k === 'kind' ? kindOf(a.name).localeCompare(kindOf(b.name)) || a.name.localeCompare(b.name) : (a[k] - b[k])) * (k === 'name' || k === 'kind' ? st.dir : -st.dir)); return l; }
    function draw() {
      crumbs(); const l = list(); main.dataset.view = st.view;
      main.innerHTML = !l.length ? `<div class="pcf-empty">${N.ic('folder', 40)}<p>Ce dossier est vide.</p></div>` : st.view === 'grid'
        ? `<div class="pcf-grid">${l.map(i => `<button class="pcf-it${st.sel.has(i.path) ? ' sel' : ''}${CLIP && CLIP.op === 'cut' && CLIP.paths.includes(i.path) ? ' cut' : ''}" data-p="${esc(i.path)}" draggable="true"><i class="pcf-ic" data-ic="${i.dir ? '' : esc(i.path)}">${i.dir ? N.ic('folder', 40) : ''}</i><span>${esc(i.name)}</span></button>`).join('')}</div>`
        : `<table class="pcf-tab"><thead><tr><th>Nom</th><th>Modifié le</th><th>Type</th><th class="r">Taille</th></tr></thead><tbody>${l.map(i => `<tr class="pcf-it${st.sel.has(i.path) ? ' sel' : ''}" data-p="${esc(i.path)}" draggable="true"><td><i class="pcf-ic sm" data-ic="${i.dir ? '' : esc(i.path)}">${i.dir ? N.ic('folder', 18) : ''}</i>${esc(i.name)}</td><td>${i.mtime ? new Date(i.mtime).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : ''}</td><td>${kindOf(i.name, i.dir)}</td><td class="r">${i.dir ? '' : fmtB(i.size)}</td></tr>`).join('')}</tbody></table>`;
      main.dataset.dropDir = 'win:' + st.cwd; main.querySelectorAll('.pcf-it').forEach(el => { const it = st.items.find(i => i.path === el.dataset.p); if (it && it.dir) el.dataset.dropDir = 'win:' + it.path; });
      status(); icons();
    }
    const THUMB = new Map();
    async function icons() { const els = [...main.querySelectorAll('[data-ic]')].filter(e => e.dataset.ic); let nth = 0;
      /* vraies miniatures des photos (les plus légères, en vue grille) */
      for (const el of els) { const p = el.dataset.ic, it = st.items.find(i => i.path === p); if (st.view !== 'grid' || !it || !/\.(png|jpe?g|gif|webp|bmp)$/i.test(p) || it.size > 6e6 || nth++ > 150) continue;
        try { let d = THUMB.get(p); if (!d) { d = await RN.fs.readData(p); THUMB.set(p, d); if (THUMB.size > 300) THUMB.delete(THUMB.keys().next().value); } if (el.isConnected) { el.innerHTML = `<img src="${d}" alt="" class="pcf-th">`; el.dataset.ic = ''; } } catch (e) {} }
      for (const el of els.filter(e => e.dataset.ic)) { const p = el.dataset.ic, ext = (p.match(/\.[^.\\/]+$/) || [''])[0].toLowerCase(); const key = /\.(exe|lnk|ico|url)$/.test(ext) ? p : 'ext:' + ext;
      if (!ICONS[key]) { try { ICONS[key] = await RN.fs.icon(p); } catch (e) {} } if (ICONS[key] && el.isConnected) el.innerHTML = `<img src="${ICONS[key]}" alt="">`; } }
    let prevT = null, prevFor = '';
    async function preview() {
      const box = $('[data-prev]'); if (!box || !st.prev) return; const s1 = [...st.sel]; const it = s1.length === 1 ? st.items.find(i => i.path === s1[0]) : null;
      if (!it) { box.innerHTML = `<div class="pcf-pv-empty">${s1.length > 1 ? s1.length + ' éléments sélectionnés' : 'Sélectionne un fichier pour le voir ici'}</div>`; prevFor = ''; return; }
      if (prevFor === it.path) return; prevFor = it.path; const ext = (it.name.match(/\.([^.]+)$/) || ['', ''])[1].toLowerCase();
      const meta = `<dl class="pcf-pv-m"><dt>Nom</dt><dd>${esc(it.name)}</dd>${it.dir ? '' : `<dt>Taille</dt><dd>${fmtB(it.size)}</dd>`}<dt>Modifié</dt><dd>${new Date(it.mtime).toLocaleString('fr-FR')}</dd></dl>`;
      box.innerHTML = '<div class="pcf-pv-empty">…</div>' + meta;
      try {
        let view = '';
        if (/^(png|jpe?g|gif|webp|bmp|svg|ico)$/.test(ext) && it.size < 25e6) view = `<img src="${await RN.fs.readData(it.path)}" alt="">`;
        else if (/^(mp4|webm|mov|mkv)$/.test(ext) && it.size < 60e6) view = `<video src="${await RN.fs.readData(it.path)}" controls muted></video>`;
        else if (/^(mp3|wav|ogg|m4a|flac)$/.test(ext) && it.size < 60e6) view = `<audio src="${await RN.fs.readData(it.path)}" controls></audio>`;
        else if (/^(txt|md|json|js|ts|css|html?|xml|csv|log|ini|cfg|py|bat|ps1|yml|yaml)$/.test(ext) && it.size < 2e6) view = `<pre>${esc((await RN.fs.readText(it.path)).slice(0, 6000))}</pre>`;
        else view = `<div class="pcf-pv-ic">${it.dir ? N.ic('folder', 64) : (ICONS[/\.(exe|lnk|ico|url)$/i.test(it.path) ? it.path : 'ext:.' + ext] ? `<img src="${ICONS[/\.(exe|lnk|ico|url)$/i.test(it.path) ? it.path : 'ext:.' + ext]}" alt="">` : N.ic('note', 64))}</div>`;
        if (prevFor === it.path) box.innerHTML = `<div class="pcf-pv-v">${view}</div>` + meta;
      } catch (e) { if (prevFor === it.path) box.innerHTML = meta; }
    }
    function status() { clearTimeout(prevT); prevT = setTimeout(preview, 120); const l = list(), s = [...st.sel]; const size = st.items.filter(i => st.sel.has(i.path) && !i.dir).reduce((a, i) => a + i.size, 0); $('[data-status]').textContent = `${l.length} élément(s)` + (s.length ? ` · ${s.length} sélectionné(s)${size ? ' · ' + fmtB(size) : ''}` : ''); }
    const selected = () => [...st.sel];
    async function open(p) { const it = st.items.find(i => i.path === p); if (!it) return; if (it.dir) return go(p); addRecent(p);
      if (CODE.test(p) && N.apps.code) { try { return await openInCode(p); } catch (e) {} }
      if (/\.(epub)$/i.test(p) && N.apps.library) { /* laisse Windows ouvrir */ }
      if (N.visio && N.visio.can(p) && N.apps.visio) return N.launch('visio', { path: p });
      const pref = N.openWith && N.openWith.pref(p); if (pref) { try { return await RN.fs.openWith(pref, p); } catch (e) {} }
      RN.fs.open(p).catch(e => N.notify({ title: 'Ouverture impossible', body: e.message })); }
    async function act(a) {
      const s = selected();
      if (a === 'back' && st.hist.length) { st.fut.push(st.cwd); return go(st.hist.pop(), false); }
      if (a === 'fwd' && st.fut.length) { st.hist.push(st.cwd); return go(st.fut.pop(), false); }
      if (a === 'up') { const p = parent(st.cwd); if (p) return go(p); }
      if (a === 'reload') return go(st.cwd, false);
      if (a === 'prev') { st.prev = !st.prev; localStorage.setItem('rubby.pcf.prev', st.prev ? '1' : '0'); $('[data-prev]').hidden = !st.prev; return preview(); }
      if (a === 'view') { st.view = st.view === 'grid' ? 'list' : 'grid'; localStorage.setItem('rubby.pcf.view', st.view); return draw(); }
      if (a === 'newdir' || a === 'newfile') { const n = await N.ui.prompt(a === 'newdir' ? 'Nouveau dossier' : 'Nouveau fichier', 'Nom', a === 'newdir' ? 'Nouveau dossier' : 'Nouveau document.txt'); if (!n) return;
        try { a === 'newdir' ? await RN.fs.mkdir(join(st.cwd, n)) : await RN.fs.writeText(join(st.cwd, n), ''); go(st.cwd, false); } catch (e) { N.notify({ title: 'Création impossible', body: e.message }); } }
      if ((a === 'copy' || a === 'cut') && s.length) { CLIP = { op: a, paths: s }; draw(); N.notify({ title: a === 'copy' ? 'Copié' : 'Coupé', body: s.length + ' élément(s)' }); }
      if (a === 'paste' && CLIP) { for (const p of CLIP.paths) { const dst = join(st.cwd, p.split(/[\\/]/).pop()); try { CLIP.op === 'copy' ? await RN.fs.copy(p, dst) : await RN.fs.move(p, dst); } catch (e) { N.notify({ title: 'Erreur', body: e.message }); } } if (CLIP.op === 'cut') CLIP = null; go(st.cwd, false); }
      if (a === 'rename' && s.length === 1) { const old = s[0].split(/[\\/]/).pop(); const n = await N.ui.prompt('Renommer', 'Nouveau nom', old); if (!n || n === old) return; try { await RN.fs.rename(s[0], join(st.cwd, n)); go(st.cwd, false); } catch (e) { N.notify({ title: 'Renommage impossible', body: e.message }); } }
      if (a === 'bin') return N.launch('pcbin');
      if (a === 'zip' && s.length) { N.notify({ title: 'Compression…', body: s.length + ' élément(s)' }); try { const d = await RN.fsx.zip(s); await go(st.cwd, false); st.sel = new Set([d]); draw(); N.notify({ title: 'Archive créée', body: d.split(/[\\/]/).pop() }); } catch (e) { N.notify({ title: 'Compression impossible', body: clean(e) }); } return; }
      if (a === 'unzip' && s.length === 1) { N.notify({ title: 'Extraction…', body: s[0].split(/[\\/]/).pop() }); try { const d = await RN.fsx.unzip(s[0]); go(d); } catch (e) { N.notify({ title: 'Extraction impossible', body: clean(e) }); } return; }
      if (a === 'deep') { const t = $('[data-q]').value.trim(); if (!t) return; main.innerHTML = `<div class="pcf-empty"><p>Recherche de « ${esc(t)} » dans ce dossier et ses sous-dossiers…</p></div>`; try { const r = await RN.fsx.search(st.cwd, t); st.items = r; st.q = ''; $('[data-q]').value = ''; win.setTitle && win.setTitle('Résultats : ' + t); draw(); $('[data-status]').textContent = r.length + ' résultat(s) pour « ' + t + ' »' + (r.length >= 300 ? ' (300 premiers)' : ''); } catch (e) { N.notify({ title: 'Recherche impossible', body: clean(e) }); go(st.cwd, false); } return; }
      if (a === 'del' && s.length) { if (!await N.ui.confirm('Mettre à la corbeille', `${s.length} élément(s) iront dans la corbeille du PC.`, 'Supprimer', true)) return; for (const p of s) { try { await RN.fs.trash(p); } catch (e) { N.notify({ title: 'Suppression impossible', body: e.message }); } } go(st.cwd, false); }
    }
    win.body.addEventListener('click', e => {
      const g = e.target.closest('[data-go]'); if (g) return go(g.dataset.go);
      const a = e.target.closest('[data-a]'); if (a) return act(a.dataset.a);
      const it = e.target.closest('.pcf-it'); if (it) { const p = it.dataset.p; if (e.ctrlKey) st.sel.has(p) ? st.sel.delete(p) : st.sel.add(p); else if (e.shiftKey && st.sel.size) { const l = list().map(i => i.path), a0 = l.indexOf([...st.sel].pop()), b0 = l.indexOf(p); l.slice(Math.min(a0, b0), Math.max(a0, b0) + 1).forEach(x => st.sel.add(x)); } else { st.sel.clear(); st.sel.add(p); }
        main.querySelectorAll('.pcf-it').forEach(x => x.classList.toggle('sel', st.sel.has(x.dataset.p))); return status(); }
      if (e.target === main || e.target.closest('.pcf-grid') === e.target) { st.sel.clear(); main.querySelectorAll('.pcf-it.sel').forEach(x => x.classList.remove('sel')); status(); }
    });
    win.body.addEventListener('dblclick', e => { const it = e.target.closest('.pcf-it'); if (it) open(it.dataset.p); if (e.target.closest('[data-crumbs]') && !e.target.closest('button')) { const i = $('[data-pathin]'); i.hidden = false; i.focus(); i.select(); } });
    win.body.addEventListener('keydown', e => {
      if (e.target.matches('[data-pathin]')) { if (e.key === 'Enter') { go(e.target.value.trim()); } if (e.key === 'Escape') e.target.hidden = true; return; }
      if (e.target.matches('[data-q]') && e.key === 'Enter' && RN.fsx) { act('deep'); return; }
      if (e.target.matches('input')) return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey && k === 'c') act('copy'); else if (e.ctrlKey && k === 'x') act('cut'); else if (e.ctrlKey && k === 'v') act('paste'); else if (e.ctrlKey && k === 'a') { list().forEach(i => st.sel.add(i.path)); draw(); e.preventDefault(); }
      else if (k === 'delete') act('del'); else if (k === 'f2') act('rename'); else if (k === 'enter' && st.sel.size === 1) open(selected()[0]); else if (k === 'backspace' || (e.altKey && k === 'arrowleft')) act('back'); else if (e.altKey && k === 'arrowup') act('up'); else if (k === 'f5') act('reload');
    });
    win.body.addEventListener('contextmenu', e => { const dv = e.target.closest('.pcf-side .drv'); if (!dv || !RN.fsx) return; e.preventDefault(); e.stopPropagation(); const d = dv.dataset.go;
      N.shell.menu(e, [{ l: 'Ouvrir', ic: 'ext', f: () => go(d) }, { l: 'Éjecter', ic: 'up', f: async () => { try { await RN.fsx.eject(d); N.notify({ title: 'Tu peux retirer le périphérique', body: d }); side(); } catch (er) { N.notify({ title: 'Éjection impossible', body: clean(er) }); } } }]); }, true);
    win.body.addEventListener('contextmenu', e => {
      const it = e.target.closest('.pcf-it'); if (!it && !e.target.closest('[data-main]')) return; e.preventDefault(); e.stopPropagation();
      if (it && !st.sel.has(it.dataset.p)) { st.sel.clear(); st.sel.add(it.dataset.p); main.querySelectorAll('.pcf-it').forEach(x => x.classList.toggle('sel', st.sel.has(x.dataset.p))); status(); }
      const p = it && it.dataset.p, isCode = p && CODE.test(p), fi = p && st.items.find(x => x.path === p), isDir = !!(fi && fi.dir);
      N.shell.menu(e, it ? [{ l: 'Ouvrir', ic: 'ext', f: () => open(p) }, ...(isDir && N.apps.pcterm ? [{ l: 'Ouvrir dans le terminal', ic: 'term', f: () => N.launch('pcterm', { kind: 'powershell', cwd: p }) }, { l: 'Lancer Claude Code ici', ic: 'term', f: () => N.launch('pcterm', { kind: 'claude', cwd: p }) }] : []), ...(isDir ? [{ l: 'Ouvrir dans un nouvel onglet', ic: 'plus', f: () => tabNew(p) }, PINS().includes(p) ? { l: 'Désépingler de l’accès rapide', ic: 'bookmark', f: () => setPins(PINS().filter(x => x !== p)) } : { l: 'Épingler à l’accès rapide', ic: 'bookmark', f: () => setPins([...PINS(), p]) }] : []), isCode ? { l: 'Ouvrir dans Rubby Code', ic: 'code', f: () => openInCode(p).catch(er => N.notify({ title: 'Ouverture impossible', body: er.message })) } : null, { l: 'Ouvrir avec l’appli par défaut', ic: 'monitor', f: () => RN.fs.open(p) }, ...(it && !isDir && N.openWith ? [{ l: 'Ouvrir avec…', ic: 'apps', f: () => N.openWith.open(p) }] : []), ...(it && !isDir && N.visio && N.visio.can(p) ? [{ l: 'Ouvrir dans la Visionneuse', ic: 'play', f: () => N.launch('visio', { path: p }) }] : []), ...(it && !isDir && /\.(png|jpe?g|webp|bmp|gif)$/i.test(p) && RN.fs.mediaUrl ? [{ l: 'Mettre en fond d’écran', ic: 'palette', f: async () => { try { N.pcWall = await RN.fs.mediaUrl(p); N.settings.set('look.wall', { type: 'pcimg', path: p, t: Date.now() }); } catch (er) {} } }] : []), ...(it && !isDir && RN.fs.print && /\.(pdf|docx?|txt|rtf|odt|xlsx?|png|jpe?g|bmp)$/i.test(p) ? [{ l: 'Imprimer', ic: 'paste', f: () => RN.fs.print(p).then(() => N.notify({ title: 'Impression lancée', body: p.split(/[\\/]/).pop() })).catch(er => N.notify({ title: 'Impression impossible', body: er.message })) }] : []), RN.fsx && /\.zip$/i.test(p) ? { l: 'Extraire ici', ic: 'down', f: () => act('unzip') } : null, RN.fsx ? { l: 'Compresser en .zip', ic: 'box', f: () => act('zip') } : null, '-', { l: 'Couper', ic: 'cut', f: () => act('cut') }, { l: 'Copier', ic: 'copy', f: () => act('copy') }, { l: 'Copier le chemin', ic: 'copy', f: () => navigator.clipboard.writeText(p) }, RN.link && RN.link.sendFile ? { l: 'Envoyer au téléphone', ic: 'desktop', f: () => RN.link.sendFile(p).then(() => N.notify({ title: 'Envoyé au téléphone', body: p.split(/[\\/]/).pop(), app: 'rubbylink' })).catch(er => N.notify({ title: 'Envoi impossible', body: String(er.message || er).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') })) } : null, { l: 'Renommer', ic: 'pen', f: () => act('rename') }, '-', { l: 'Mettre à la corbeille', ic: 'trash', f: () => act('del') }, { l: 'Propriétés', ic: 'info', f: () => props(p) }].filter(Boolean)
        : [...(N.apps.pcterm ? [{ l: 'Ouvrir le terminal ici', ic: 'term', f: () => N.launch('pcterm', { kind: 'powershell', cwd: st.cwd }) }, { l: 'Lancer Claude Code ici', ic: 'term', f: () => N.launch('pcterm', { kind: 'claude', cwd: st.cwd }) }] : []), { l: 'Nouveau dossier', ic: 'plus', f: () => act('newdir') }, { l: 'Nouveau fichier texte', ic: 'note', f: () => act('newfile') }, { l: 'Coller', ic: 'paste', dis: !CLIP, f: () => act('paste') }, '-', { l: 'Actualiser', ic: 'reload', f: () => act('reload') }, { l: 'Ouvrir le terminal ici', ic: 'term', f: () => N.launch('terminal') }]);
    });
    async function props(p) { try { const s = await RN.fs.stat(p); N.ui.dialog({ title: 'Propriétés', html: `<dl class="pcf-props"><dt>Nom</dt><dd>${esc(p.split(/[\\/]/).pop())}</dd><dt>Emplacement</dt><dd>${esc(p)}</dd><dt>Type</dt><dd>${kindOf(p, s.dir)}</dd>${s.dir ? '' : `<dt>Taille</dt><dd>${fmtB(s.size)} (${s.size.toLocaleString('fr-FR')} octets)</dd>`}<dt>Créé le</dt><dd>${new Date(s.ctime).toLocaleString('fr-FR')}</dd><dt>Modifié le</dt><dd>${new Date(s.mtime).toLocaleString('fr-FR')}</dd></dl>` }); } catch (e) {} }
    /* glisser-déposer entre dossiers (Ctrl = copier) */
    win.body.addEventListener('dragstart', e => { const it = e.target.closest('.pcf-it'); if (!it) return; if (!st.sel.has(it.dataset.p)) { st.sel.clear(); st.sel.add(it.dataset.p); } e.dataTransfer.setData('text/x-rubby-paths', JSON.stringify(selected())); e.dataTransfer.effectAllowed = 'copyMove';
      /* comme Windows : on voit ce qu’on déplace (icône, nom, nombre) */
      try { const n = selected().length, g = document.createElement('div'); g.className = 'pcf-ghost'; const ic = it.querySelector('.pcf-ic, i, img'); g.innerHTML = `${ic ? ic.outerHTML : ''}<span>${esc(it.dataset.p.split(/[\\/]/).pop())}</span>${n > 1 ? `<b>${n}</b>` : ''}`; document.body.appendChild(g); e.dataTransfer.setDragImage(g, 20, 20); setTimeout(() => g.remove(), 0); } catch (x) {} });
    const dtip = document.createElement('div'); dtip.className = 'pcf-dtip'; dtip.hidden = true; document.body.appendChild(dtip); win.on && win.on('close', () => dtip.remove());
    const tipHide = () => { dtip.hidden = true; }; win.body.addEventListener('dragend', tipHide); win.body.addEventListener('drop', tipHide, true); win.body.addEventListener('dragleave', e => { if (!win.body.contains(e.relatedTarget)) tipHide(); });
    const offFs = N.on('winfs:changed', () => { if (!win.body.isConnected) return offFs && offFs(); go(st.cwd, false); });
    /* dépôt d'une appli (menu Démarrer) ou de fichiers venant de Windows, dans le dossier ouvert ou sur un dossier */
    win.body.addEventListener('dragover', e => { const ty = [...e.dataTransfer.types]; if (ty.includes('text/x-rubby-appid') || ty.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }, true);
    win.body.addEventListener('drop', async e => { const ty = [...e.dataTransfer.types]; if (!ty.includes('text/x-rubby-appid') && !(ty.includes('Files') && !ty.includes('text/x-rubby-paths'))) return; e.preventDefault(); e.stopPropagation();
      const t = e.target.closest('.pcf-it'); const it = t && st.items.find(i => i.path === t.dataset.p); const dest = it && it.dir ? it.path : st.cwd;
      try { const id = e.dataTransfer.getData('text/x-rubby-appid');
        if (id && N.apps[id]) { N.apps[id].pc ? await RN.desk.addApp(id, dest) : await RN.desk.addRubbyApp(id, N.apps[id].name, dest); N.notify({ title: 'Raccourci créé', body: N.apps[id].name + ' → ' + dest.split(/[\\/]/).pop() }); }
        else for (const f of e.dataTransfer.files) { const src = RN.filePath(f); if (src) await RN.fs.copy(src, join(dest, src.split(/[\\/]/).pop())); }
      } catch (x) { N.notify({ title: 'Impossible', body: String(x.message || x) }); } go(st.cwd, false); }, true);
    win.body.addEventListener('dragover', e => { const t = e.target.closest('.pcf-it,[data-go]') || e.target.closest('[data-view]'); if (t && e.dataTransfer.types.includes('text/x-rubby-paths')) { e.preventDefault(); e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move'; t.classList.add('drop');
        const dest = t.dataset && (t.dataset.go || t.dataset.p) || st.cwd, fi = st.items.find(i => i.path === dest), name = String(t.dataset && t.dataset.p && !(fi && fi.dir) ? st.cwd : dest).split(/[\\/]/).filter(Boolean).pop() || dest;
        dtip.innerHTML = `${e.ctrlKey ? '＋ Copier' : '→ Déplacer'} vers <b>${esc(name)}</b>`; dtip.style.left = (e.clientX + 14) + 'px'; dtip.style.top = (e.clientY + 18) + 'px'; dtip.hidden = false; } else dtip.hidden = true; });
    win.body.addEventListener('dragleave', e => { const t = e.target.closest('.drop'); if (t) t.classList.remove('drop'); });
    win.body.addEventListener('drop', async e => { const t = e.target.closest('.pcf-it,[data-go]') || (e.target.closest('[data-view]') ? { dataset: { go: st.cwd } } : null); win.body.querySelectorAll('.drop').forEach(x => x.classList.remove('drop')); if (!t) return; const raw = e.dataTransfer.getData('text/x-rubby-paths'); if (!raw) return; e.preventDefault();
      const dest = t.dataset.go || t.dataset.p; const it = st.items.find(i => i.path === dest); if (t.dataset.p && !(it && it.dir)) return;
      for (const p of JSON.parse(raw)) { if (p === dest) continue; const dst = join(dest, p.split(/[\\/]/).pop()); try { e.ctrlKey ? await RN.fs.copy(p, dst) : await RN.fs.move(p, dst); } catch (x) { N.notify({ title: 'Erreur', body: x.message }); } } go(st.cwd, false); });
    $('[data-q]').addEventListener('input', e => { st.q = e.target.value; draw(); });
    $('[data-sort]').addEventListener('change', e => { st.sort = e.target.value; draw(); });
    $('[data-hid]').addEventListener('change', e => { st.hidden = e.target.checked; draw(); });
    side(); go(st.cwd, false);
  } });

/* ==========================================================================
   RÉGLAGES « Système Rubby »
   ========================================================================== */
N.app({ id: 'rbsys', name: 'Système Rubby', icon: 'shield', color: '#e11d48', cat: 'Système', system: true, w: 760, h: 620, desc: 'Remplacer Windows, démarrage, mises à jour, applis du PC.',
  async launch(win) {
    const draw = async () => { const i = await RN.info();
      win.body.innerHTML = `<div class="rbs">
        <section class="rbs-hero"><div class="rbs-logo">${window.RT && RT.osLogo ? RT.osLogo(N.os, 46) : ''}</div><div><h2>Rubby OS ${esc(i.version)}</h2><p class="nv-mut">${esc(i.cpu || '')} · ${i.cores} cœurs · ${fmtB(i.mem)} de RAM · Windows ${esc(i.release)}</p></div></section>
        <section class="rbs-card"><div class="rbs-row"><div><b>Remplacer Windows</b><p class="nv-mut">Au démarrage du PC, Rubby s’ouvre à la place du bureau Windows (pour ton compte). Les jeux et applis marchent normalement. Le bouton « Windows » du menu d’arrêt permet de revenir au bureau classique à tout moment.</p></div><label class="nv-tg"><input type="checkbox" data-k="shell" ${i.shellMode ? 'checked' : ''}></label></div>
          <div class="rbs-row"><div><b>Démarrer Rubby avec Windows</b><p class="nv-mut">Rubby se lance automatiquement à l’ouverture de ta session (sans remplacer Windows).</p></div><label class="nv-tg"><input type="checkbox" data-k="auto" ${i.autoStart ? 'checked' : ''} ${i.shellMode ? 'disabled' : ''}></label></div>
          <div class="rbs-row"><div><b>Cacher Windows</b><p class="nv-mut">La barre des tâches de Windows disparaît, la barre Rubby reste en bas de chaque écran, et les cadres des fenêtres prennent les couleurs de Rubby (Windows 11).</p></div><label class="nv-tg"><input type="checkbox" data-k="takeover" ${i.takeover !== false ? 'checked' : ''}></label></div>
          <div class="rbs-row"><div><b>Cadre de mon thème autour des applis</b><p class="nv-mut">La fenêtre active (Discord, un jeu en fenêtré…) est entourée du cadre de ton thème : rose pour Rubby, hologramme pour Système, etc.</p></div><label class="nv-tg"><input type="checkbox" data-k="frames" ${i.frames !== false ? 'checked' : ''}></label></div>
          <div class="rbs-row"><div><b>Dossiers dans l’Explorateur Rubby</b><p class="nv-mut">Quand une appli ouvre un dossier dans l’Explorateur de Windows (Discord, un téléchargement…), il s’ouvre à la place dans l’Explorateur de Rubby.</p></div><label class="nv-tg"><input type="checkbox" data-k="explorer" ${i.explorer !== false ? 'checked' : ''}></label></div>
          <div class="rbs-row"><div><b>Notifications au style Rubby</b><p class="nv-mut">Les notifications de Windows (Discord, Claude, Teams…) s'affichent en haut à droite avec ton thème, à la place des bulles de Windows.</p></div><label class="nv-tg"><input type="checkbox" data-k="notifs" ${i.notifs !== false ? 'checked' : ''}></label></div>
          <div class="rbs-row"><div><b>Touche Windows → Rubby</b><p class="nv-mut">La touche Windows ouvre le menu Rubby. Win+D bureau, Win+E explorateur, Win+I paramètres, Win+R exécuter.</p></div><label class="nv-tg"><input type="checkbox" data-k="winKey" ${i.winKey !== false ? 'checked' : ''}></label></div>
          <div class="rbs-row"><div><b>Lecteur de musique flottant</b><p class="nv-mut">Carte à droite de l'écran quand de la musique joue. Alt+Maj+P pause, Alt+Maj+→ / ← suivant / précédent, Alt+Maj+M afficher ou cacher.</p></div><label class="nv-tg"><input type="checkbox" data-k="music" ${i.music !== false ? 'checked' : ''}></label></div>
          <div class="rbs-row"><div><b>Plein écran</b><p class="nv-mut">Rubby couvre tout l’écran, barre des tâches de Windows comprise (F11 pour basculer).</p></div><label class="nv-tg"><input type="checkbox" data-k="fs" ${i.fullscreen ? 'checked' : ''}></label></div></section>
        <section class="rbs-card"><div class="rbs-row"><div><b>Réglages du PC</b><p class="nv-mut">Wi-Fi, Bluetooth, son, écran, alimentation, imprimantes, installer des applis — sans Windows.</p></div><button class="nv-btn sm pri" data-x="pcset">Ouvrir</button></div></section>
        <section class="rbs-card"><div class="rbs-row"><div><b>Allumer ce PC depuis mon téléphone</b><p class="nv-mut">Prépare le PC une fois, puis allume-le depuis Rubby Mobile (bouton « ⚡ Allumer mon PC »).</p></div><button class="nv-btn sm pri" data-x="wake">Configurer</button></div></section>
        <section class="rbs-card"><div class="rbs-row"><div><b>Rubby Update</b><p class="nv-mut" id="rbUpdState">${i.packaged ? 'Les mises à jour se téléchargent toutes seules. Rubby te les propose au lancement ; repoussées, elles s’installent automatiquement au bout de 7 jours.' : 'Version de développement : mises à jour désactivées.'}</p><small id="rbUpdPct"></small></div><div class="rbs-btns"><label class="nv-tg"><input type="checkbox" data-k="upd" ${i.updates ? 'checked' : ''}></label><button class="nv-btn sm" data-x="check">Vérifier</button></div></div></section>
        <section class="rbs-card"><div class="rbs-row"><div><b>Discord dans Rubby</b><p class="nv-mut">Tes messages privés et mentions arrivent en notification Rubby avec la photo de profil, et pendant un appel un widget en haut de l’écran montre qui est là, la durée, et te laisse couper le micro / le son ou raccrocher. Discord doit être ouvert ; la 1re fois, clique sur « Autoriser » dans Discord.</p></div><div class="rbs-btns"><button class="nv-btn sm" data-x="dreset">Reconnecter</button><label class="nv-tg"><input type="checkbox" data-k="discord" ${i.discord !== false ? 'checked' : ''}></label></div></div></section>
        <section class="rbs-card"><div class="rbs-row"><div><b>Notifications</b><p class="nv-mut">Discord, messages, mails, connexion du téléphone, tickets : envoie une notification de test et vois l’état de chaque source.</p></div><button class="nv-btn sm" data-x="ntest">Tester</button></div><pre class="rbs-ntest" hidden></pre></section>
        <section class="rbs-card"><div class="rbs-row"><div><b>Diagnostic</b><p class="nv-mut">Si quelque chose ne marche pas (cadres, notifications, barre…), ouvre le diagnostic et envoie une capture à Claude.</p></div><button class="nv-btn sm" data-x="diag">Afficher</button></div><pre class="rbs-diag" hidden></pre></section>
        <section class="rbs-card"><div class="rbs-row"><div><b>Applications du PC</b><p class="nv-mut">${PCAPPS.filter(p => p.kind === 'game').length} jeux · ${PCAPPS.filter(p => p.kind !== 'game').length} applications trouvées (Steam, Epic, Riot, Microsoft Store, menu Démarrer, bureau).</p></div><button class="nv-btn sm" data-x="rescan">Rechercher à nouveau</button></div>
          <div class="rbs-row"><div><b>Raccourcis</b><p class="nv-mut">Ctrl+Alt+R ou Win+Espace : revenir à Rubby depuis n’importe quelle appli. Le bouton rose en bas à gauche fait pareil.</p></div></div></section>
        <section class="rbs-card danger"><div class="rbs-row"><div><b>Quitter Rubby</b><p class="nv-mut">Ferme Rubby pour cette session.</p></div><button class="nv-btn sm danger" data-x="quit">Quitter</button></div></section></div>`;
    };
    win.body.addEventListener('change', async e => { const k = e.target.dataset.k; if (!k) return; const v = e.target.checked;
      try {
        if (k === 'shell') { if (v && !await N.ui.confirm('Remplacer Windows', 'Au prochain démarrage de ta session, Rubby s’ouvrira à la place du bureau Windows. Tu pourras revenir à Windows avec le bouton « Windows » du menu d’arrêt, ou en désactivant cette option. Continuer ?', 'Activer')) { e.target.checked = false; return; } await RN.shellMode(v); N.notify({ title: 'Système Rubby', body: v ? 'Activé : Rubby remplacera Windows à la prochaine connexion.' : 'Désactivé : le bureau Windows reviendra à la prochaine connexion.' }); }
        if (k === 'auto') await RN.autoStart(v);
        if (k === 'fs') await RN.setCfg('fullscreen', v);
        if (['frames', 'notifs', 'winKey', 'music', 'explorer', 'discord'].includes(k)) await RN.setCfg(k, v);
        if (k === 'takeover') { await RN.setCfg('takeover', v); N.notify({ title: 'Système Rubby', body: v ? 'Windows est masqué.' : 'La barre de Windows est revenue.' }); }
        if (k === 'upd') await RN.setCfg('updates', v);
      } catch (x) { e.target.checked = !v; N.notify({ title: 'Impossible', body: (x.message || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); }
      draw();
    });
    win.body.addEventListener('click', async e => { const x = e.target.closest('[data-x]'); if (!x) return;
      if (x.dataset.x === 'check') { document.getElementById('rbUpdState').textContent = 'Recherche de mises à jour…'; RN.updates.check().catch(err => document.getElementById('rbUpdState').textContent = (err.message || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
      if (x.dataset.x === 'dreset') { await RN.discordReset(); N.notify({ title: 'Discord', body: 'Reconnexion… accepte la demande dans Discord.', app: 'rbsys' }); }
      if (x.dataset.x === 'ntest') { const pre = win.body.querySelector('.rbs-ntest'); pre.hidden = false; pre.textContent = 'Test en cours…'; try { const r = await RN.notif.test(); pre.textContent = 'Notifications Windows (Discord, jeux…) : ' + r.windows + '\nDiscord : ' + r.discord + '\nMail : ' + r.mail + '\nTéléphone : ' + r.phone; } catch (er) { pre.textContent = String(er.message || er); } }
      if (x.dataset.x === 'diag') { const pre = win.body.querySelector('.rbs-diag'); pre.hidden = false; pre.textContent = 'Lecture…'; try { const g = await RN.diag(); pre.textContent = Object.entries(g).filter(([k]) => k !== 'log').map(([k, v]) => k + ' : ' + (typeof v === 'object' ? JSON.stringify(v) : v)).join('\n') + '\n\n— journal —\n' + (g.log || '(vide)'); } catch (e) { pre.textContent = 'Erreur : ' + e.message; } }
      if (x.dataset.x === 'wake') N.launch('allumage');
      if (x.dataset.x === 'pcset') N.launch('pcset');
      if (x.dataset.x === 'rescan') { x.disabled = true; x.textContent = 'Recherche…'; await loadApps(true); draw(); }
      if (x.dataset.x === 'quit' && await N.ui.confirm('Quitter Rubby', 'Fermer Rubby OS ?', 'Quitter')) RN.quit();
    });
    draw();
  } });

/* ---------- autres écrans : même fond que l'écran principal, même style de barre ---------- */
let lookSig = '';
function sendLook() {
  try {
    const sc = document.getElementById('nvScreen'), wall = document.getElementById('nvWall'); if (!sc || !wall) return;
    const look = { skin: sc.dataset.skin || '', attrs: [...sc.attributes].filter(a => a.name !== 'id').map(a => [a.name, a.value]), wall: wall.outerHTML, defs: (document.getElementById('rbGooDefs') || {}).outerHTML || '',
      rootAttrs: [...document.documentElement.attributes].map(a => [a.name, a.value]), autohide: !!N.settings.get('bar.autohide'), acc: getComputedStyle(sc).getPropertyValue('--acc').trim() };
    const sig = JSON.stringify(look); if (sig === lookSig) return; lookSig = sig; RN.screenLook && RN.screenLook(look);
  } catch (e) {}
}
let lookT = null; const lookSoon = () => { clearTimeout(lookT); lookT = setTimeout(sendLook, 600); };
function watchLook() {
  if (N.secondary) return;
  const sc = document.getElementById('nvScreen'), wall = document.getElementById('nvWall'); if (!sc || !wall) return setTimeout(watchLook, 1500);
  new MutationObserver(lookSoon).observe(sc, { attributes: true }); new MutationObserver(lookSoon).observe(wall, { attributes: true, childList: true, subtree: true });
  N.on('settings', lookSoon); sendLook(); setInterval(sendLook, 15000);
}

/* ---------- icône réseau : Ethernet ou Wi-Fi selon la vraie connexion ---------- */
N.icons.ethernet = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="12" rx="2"/><path d="M8 16v4M16 16v4M12 16v4M8 9v3M11 9v3M14 9v3M17 9v3"/></svg>';
let NET = { kind: 'wifi', name: '', ip: '' };
async function netKind() {
  try { const ifs = await RN.netInfo(); let wifi = null, eth = null;
    for (const [name, list] of Object.entries(ifs || {})) { const v4 = (list || []).find(a => a.family === 'IPv4' && !a.internal); if (!v4 || /^169\.254\./.test(v4.address)) continue;
      if (/virtual|vethernet|vmware|virtualbox|hyper-v|loopback|bluetooth|tailscale|zerotier|radmin|hamachi|vpn|wsl/i.test(name)) continue;
      if (/wi-?fi|wlan|wireless|sans fil/i.test(name)) wifi = wifi || { name, ip: v4.address }; else if (/ethernet|lan|connexion au réseau local|local area/i.test(name)) eth = eth || { name, ip: v4.address }; }
    const k = eth ? { kind: 'ethernet', ...eth } : wifi ? { kind: 'wifi', ...wifi } : { kind: navigator.onLine ? 'wifi' : 'off', name: '', ip: '' };
    if (k.kind !== NET.kind || k.ip !== NET.ip) { NET = k; fixNetIcon(); }
  } catch (e) {}
}
function fixNetIcon() {
  document.querySelectorAll('[data-pop="net"]').forEach(b => { if (b.dataset.k === NET.kind) return; b.dataset.k = NET.kind; const sz = (b.querySelector('svg') || {}).getAttribute ? b.querySelector('svg').getAttribute('width') || 18 : 18; b.innerHTML = N.ic(NET.kind === 'ethernet' ? 'ethernet' : 'wifi', +sz || 18); b.title = NET.kind === 'ethernet' ? 'Ethernet — ' + NET.name : NET.kind === 'wifi' ? 'Wi-Fi' + (NET.name ? ' — ' + NET.name : '') : 'Hors ligne'; });
  document.querySelectorAll('.nv-pop h6').forEach(h => { if (h.textContent === 'Réseau') { const p = h.nextElementSibling; if (p && !p.dataset.real) { p.dataset.real = 1; p.innerHTML = `${N.ic(NET.kind === 'ethernet' ? 'ethernet' : 'wifi', 20)}<span><b>${NET.kind === 'off' ? 'Hors ligne' : 'Connecté en ' + (NET.kind === 'ethernet' ? 'Ethernet' : 'Wi-Fi')}</b><br><small class="nv-mut">${esc(NET.name)}${NET.ip ? ' · ' + esc(NET.ip) : ''}</small></span>`; } } });
}
let netQ = false; new MutationObserver(() => { if (netQ) return; netQ = true; setTimeout(() => { netQ = false; fixNetIcon(); }, 300); }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- le vrai Microsoft Store à la place de la Boutique ---------- */
/* le Store de Rubby reste le Store (il installe vraiment les applis) ; le Microsoft Store est une appli à part */
function useMsStore() { if (N.apps.msstore) return; N.app({ id: 'msstore', name: 'Microsoft Store', icon: 'store', color: '#0067c0', cat: 'Système', system: true, desc: 'Le Microsoft Store de ton PC.', launch() {} }); N.apps.msstore.pcLaunch = () => RN.openExternal('ms-windows-store://home'); }
const launch2 = N.launch;
N.launch = (id, args) => { const a = N.apps[id]; if (a && a.pcLaunch) { a.pcLaunch(); try { N.shell.toggleStart(false); } catch (e) {} return null; } return launch2(id, args); };

/* ---------- démarrage ---------- */
let started = false;
const start = () => { if (started) return; started = true; watchLook(); netKind(); setInterval(netKind, 8000); useMsStore();
  try { if (N.settings.get('browser.engine') === 'ddg' && !localStorage.getItem('rubby.native.google')) { N.settings.set('browser.engine', 'google'); localStorage.setItem('rubby.native.google', '1'); } } catch (e) {}
  loadApps(false).catch(e => console.warn('[rubby] applis', e)); RN.win.list().then(onWins).catch(() => {});
  try { const pins = N.settings.get('apps.pinned') || []; if (!pins.includes('pcfiles')) N.settings.set('apps.pinned', pins.map(x => x === 'files' ? 'pcfiles' : x).concat(pins.includes('files') ? [] : ['pcfiles'])); } catch (e) {}
  try { if (N.apps.files) N.apps.files.name = 'Fichiers Rubby'; } catch (e) {} };
N.on('booted', start); if (document.getElementById('nvScreen') && N.wm) setTimeout(function retry() { if (document.querySelector('.rb-setup, .rb-boot')) return setTimeout(retry, 2000); start(); }, 4000);
/* utilisateurs : « Nouveau dossier / document » sur le bureau = un vrai dossier/fichier sur le bureau Windows */
{ const baseNew = N.shell.newIn;
  N.shell.newIn = (dir, kind, e) => {
    if (dir !== '/Bureau' || window.RUBBY_NO_PC || N.secondary) return baseNew(dir, kind, e);
    (async () => { try { const sp = await RN.fs.special(); const d = sp.desktop; if (!d) return baseNew(dir, kind, e);
      const names = new Set(WD.items.map(f => f.name.toLowerCase())); const base = kind === 'd' ? 'Nouveau dossier' : 'Nouveau document', ext = kind === 'd' ? '' : '.txt';
      let n = base + ext, i = 2; while (names.has(n.toLowerCase())) n = base + ' (' + (i++) + ')' + ext;
      const full = d + (d.includes('\\') ? '\\' : '/') + n; if (kind === 'd') await RN.fs.mkdir(full); else await RN.fs.writeText(full, '');
      WD.sig = ''; await loadWinDesk(); N.shell.renderDesk && N.shell.renderDesk();
    } catch (er) { N.notify({ title: 'Bureau', body: String(er.message || er) }); } })();
  };
}
})();

(() => { const N = window.NOVA, RN = window.rubbyNative; if (!N || !RN) return;
/* glisser une appli du menu Démarrer vers le 2e écran : elle y devient un raccourci */
document.addEventListener('pointerdown', e => { const a = e.target.closest('#nvStart [data-app]'); if (a && N.apps[a.dataset.app] && !window.RUBBY_NO_PC) a.draggable = true; }, true);
document.addEventListener('dragstart', e => { const a = e.target.closest && e.target.closest('#nvStart [data-app]'); if (a && N.apps[a.dataset.app]) e.dataTransfer.setData('text/x-rubby-appid', a.dataset.app); }, true);
document.addEventListener('dragstart', e => { const a = e.target.closest && e.target.closest('#nvStart [data-app]'); if (!a) return; const app = N.apps[a.dataset.app]; if (!app || !app.pc) return; e.dataTransfer.setData('text/x-rubby-app', app.pc.id || a.dataset.app); e.dataTransfer.setData('text/plain', app.name); e.dataTransfer.effectAllowed = 'copy'; }, true);

/* le bureau est prêt : l'écran de démarrage s'efface en fondu */
let rdy = false; const ready = () => { if (rdy) return; rdy = true; try { RN.ready && RN.ready(); } catch (e) {} };
N.on('booted', ready);
(function chk() { if (rdy) return; if (document.getElementById('nvBar') && !document.querySelector('.rb-boot, .nv-over.boot')) return setTimeout(ready, 400); setTimeout(chk, 300); })();

})();
(() => { const RN = window.rubbyNative, N = window.NOVA; if (!RN || !N || !RN.fsx) return; const esc = N.esc;
/* ---------- Corbeille du PC : voir, restaurer, vider ---------- */
N.app({ id: 'pcbin', name: 'Corbeille du PC', icon: 'trash', color: '#64748b', cat: 'Système', system: true, single: true, w: 760, h: 520, desc: 'La vraie corbeille de ton PC.',
  async launch(win) {
    const clean = m => String((m && m.message) || m || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    const draw = async () => { win.body.innerHTML = '<div class="pcs-load" style="padding:30px"><span class="pcs-spin"></span>Chargement de la corbeille…</div>';
      let l = []; try { l = await RN.fsx.binList(); } catch (e) {}
      win.body.innerHTML = `<div class="rbw"><div class="rbs-row"><div><b>${l.length ? l.length + ' élément(s) dans la corbeille' : 'La corbeille est vide'}</b></div>${l.length ? '<button class="nv-btn sm" data-empty>Vider la corbeille</button>' : ''}</div>
        <section class="rbs-card pcs-list">${l.map(x => `<div class="pcs-it"><span class="pcs-ic">🗑️</span><div class="pcs-n"><b>${esc(x.name)}</b><small>${esc(x.from)} · supprimé ${esc(x.when)}</small></div><button class="nv-btn sm" data-res="${esc(x.path)}">Restaurer</button></div>`).join('') || '<p class="nv-mut">Rien ici.</p>'}</section></div>`; };
    win.body.addEventListener('click', async e => { const r = e.target.closest('[data-res]'); if (r) { r.disabled = true; try { await RN.fsx.binRestore(r.dataset.res); N.notify({ title: 'Restauré', body: r.closest('.pcs-it').querySelector('b').textContent }); } catch (er) { N.notify({ title: 'Restauration impossible', body: clean(er) }); } return draw(); }
      if (e.target.closest('[data-empty]')) { if (!await N.ui.confirm('Vider la corbeille', 'Tout ce qui est dans la corbeille sera supprimé définitivement.', 'Vider', true)) return; await RN.fsx.binEmpty().catch(() => {}); draw(); } });
    draw();
  } });
})();
