/* ==========================================================================
   RUBBY OS — Gestionnaire des tâches (façon Windows 11) et
   Connexion Bureau à distance (façon mstsc)
   ========================================================================== */
{
const N = window.NOVA, esc = N.esc, V = N.vfs, R = window.RT;
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- suivi réel : temps d'utilisation des applis, images/seconde ---------- */
const usage = N.storage.get('apphist', {});
setInterval(() => { const f = N.wm && N.wm.focused; if (!f || document.visibilityState !== 'visible') return; const u = usage[f.app.id] = usage[f.app.id] || { t: 0, n: 0 }; u.t += 5; N.storage.set('apphist', usage); }, 5000);
const baseOpen = N.wm.open.bind(N.wm);
N.wm.open = (id, a) => { const w = baseOpen(id, a); if (w) { const u = usage[id] = usage[id] || { t: 0, n: 0 }; u.n++; } return w; };
let fps = 60, frames = 0, last = performance.now();
(function loop(t) { frames++; if (t - last >= 1000) { fps = Math.round(frames * 1000 / (t - last)); frames = 0; last = t; } requestAnimationFrame(loop); })(performance.now());
const GPU = (() => { try { const c = document.createElement('canvas').getContext('webgl'), x = c && c.getExtension('WEBGL_debug_renderer_info'); return x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : c ? c.getParameter(c.RENDERER) : 'Non disponible'; } catch (e) { return 'Non disponible'; } })();

/* ---------- services ---------- */
const SERVICES = [
  { id: 'audio', n: 'Service audio Rubby', d: 'Sons du système', get: () => N.settings.get('sound.sys'), set: v => N.settings.set('sound.sys', v) },
  { id: 'notif', n: 'Centre de notifications', d: 'Affiche les notifications', get: () => !N.settings.get('sound.dnd'), set: v => N.settings.set('sound.dnd', !v) },
  { id: 'anim', n: 'Moteur d’animations', d: 'Animations des fenêtres et du Dock', get: () => N.settings.get('look.anim'), set: v => N.settings.set('look.anim', v) },
  { id: 'blur', n: 'Compositeur (effet de verre)', d: 'Flou et transparence', get: () => N.settings.get('look.blur'), set: v => N.settings.set('look.blur', v) },
  { id: 'hist', n: 'Historique', d: 'Mémorise l’historique du navigateur et de YouTube', get: () => N.settings.get('privacy.history'), set: v => N.settings.set('privacy.history', v) },
  { id: 'upd', n: 'Rubby Update', d: 'Téléchargement automatique des mises à jour', get: () => N.settings.get('upd.auto'), set: v => N.settings.set('upd.auto', v) }
];
const SYS = [['Rubby Shell', 'Bureau et barre des tâches', 38, 1.2, 'desktop2', '#ff3d6e'], ['Gestionnaire de fenêtres', 'Compositeur', 22, .9, 'grid', '#7c3aed'], ['Service audio Rubby', 'Audio', 9, .1, 'vol', '#10b981'], ['Rubby Update', 'Mises à jour', 6, 0, 'reload', '#e11d48'], ['Indexation des fichiers', 'Recherche', 14, .3, 'search', '#f59e0b'], ['Centre de notifications', 'Notifications', 7, 0, 'bell', '#0ea5e9'], ['Hôte des services', 'Services', 18, .2, 'gear', '#64748b']];

/* ================= GESTIONNAIRE DES TÂCHES ================= */
N.app({ id: 'taskmgr', name: 'Gestionnaire des tâches', icon: 'grid', color: '#0f766e', cat: 'Système', system: true, w: 920, h: 600, size: '3 Mo',
  desc: 'Processus, performances réelles, historique, démarrage, utilisateurs, détails et services.',
  launch(win, args) {
    let tab = args.tab === 'perf' ? 'perf' : args.tab || 'proc', sel = null, sort = { k: 'cpu', d: -1 }, q = '', pv = 'cpu';
    const H = { cpu: [], mem: [], gpu: [], net: [], disk: [] }, load = {};
    const rnd = (k, base, spread = .5) => { load[k] = Math.max(0, Math.min(100, (load[k] ?? base) + (Math.random() - .5) * Math.max(.2, base) * spread)); return load[k]; };
    const rows = () => {
      const apps = [...new Set(N.wm.wins.map(w => w.app.id))].map(id => { const ws = N.wm.wins.filter(w => w.app.id === id), active = N.wm.focused && N.wm.focused.app.id === id;
        return { id, n: N.appName(id) + (ws.length > 1 ? ` (${ws.length})` : ''), icon: N.appIcon(id, 20), st: ws.every(w => w.min) ? 'Suspendu' : '', cpu: rnd(id, active ? 4 : 1.2), mem: (parseFloat(N.apps[id].size) || 2) * 16 + ws.length * 28, disk: rnd(id + 'd', .2, 2), net: ['browser', 'youtube', 'rdp', 'rubbylite'].includes(id) ? rnd(id + 'n', .4, 2) : 0, gpu: active ? rnd(id + 'g', 2) : 0, app: true }; });
      const sys = SYS.map(([n, d, m, c, ic, col]) => ({ id: 'sys:' + n, n, icon: `<i class="nv-ai" style="background:${col};width:20px;height:20px">${N.ic(ic)}</i>`, st: '', cpu: rnd(n, c), mem: m, disk: rnd(n + 'd', .05, 2), net: n === 'Rubby Update' ? rnd(n + 'n', .1, 3) : 0, gpu: n.startsWith('Gestionnaire') ? rnd(n + 'g', 1.5) : 0 }));
      return { apps, sys };
    };
    const heat = (v, max) => { const r = v / max; return r > .6 ? 'h3' : r > .3 ? 'h2' : r > .08 ? 'h1' : ''; };
    const spark = (arr, max, col, w = 300, h = 100) => { const pts = arr.map((v, i) => `${(i / 59) * w},${h - Math.min(1, v / max) * (h - 2)}`).join(' '); return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polygon points="0,${h} ${pts} ${(arr.length - 1) / 59 * w},${h}" fill="${col}33"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`; };
    function tick() {
      const { apps, sys } = rows(), all = apps.concat(sys), mem = performance.memory, c = navigator.connection || {};
      H.cpu.push(Math.min(100, all.reduce((s, r) => s + r.cpu, 0))); H.mem.push(mem ? mem.usedJSHeapSize / 1048576 : all.reduce((s, r) => s + r.mem, 0)); H.gpu.push(Math.max(0, Math.min(100, 100 - fps / 1.44 + N.wm.wins.length * 2))); H.net.push(c.downlink ? c.downlink * (.6 + Math.random() * .4) : rnd('net', 2, 1)); H.disk.push(rnd('disk', 1, 2));
      Object.values(H).forEach(a => { while (a.length > 60) a.shift(); });
      draw();
    }
    const NAV = [['proc', 'Processus', 'apps'], ['perf', 'Performances', 'monitor'], ['hist', 'Historique des applications', 'reload'], ['start', 'Applications de démarrage', 'power'], ['users', 'Utilisateurs', 'user'], ['det', 'Détails', 'list'], ['svc', 'Services', 'gear']];
    function draw() {
      const { apps, sys } = rows(), all = apps.concat(sys), tot = k => all.reduce((s, r) => s + r[k], 0);
      const fil = L => L.filter(r => !q || r.n.toLowerCase().includes(q)).sort((a, b) => sort.k === 'n' ? a.n.localeCompare(b.n) * sort.d : (a[sort.k] - b[sort.k]) * sort.d);
      const tr = r => `<tr data-p="${esc(r.id)}" class="${sel === r.id ? 'sel' : ''}"><td>${r.icon}${esc(r.n)}</td><td>${r.st}</td><td class="${heat(r.cpu, 30)}">${r.cpu.toFixed(1)} %</td><td class="${heat(r.mem, 400)}">${r.mem.toFixed(1)} Mo</td><td class="${heat(r.disk, 5)}">${r.disk.toFixed(1)} Mo/s</td><td class="${heat(r.net, 5)}">${r.net.toFixed(1)} Mb/s</td><td class="${heat(r.gpu, 30)}">${r.gpu.toFixed(1)} %</td></tr>`;
      const th = (k, l, big) => `<th data-sort="${k}">${big != null ? `<small>${big}</small>` : ''}${l}${sort.k === k ? (sort.d < 0 ? ' ▾' : ' ▴') : ''}</th>`;
      let body = '', title = NAV.find(x => x[0] === tab)[1], acts = '';
      if (tab === 'proc') {
        acts = `<button class="nv-btn sm" data-a="run">${N.ic('plus', 14)}Exécuter une nouvelle tâche</button><button class="nv-btn sm" data-a="end" ${sel && !sel.startsWith('sys:') ? '' : 'disabled'}>Fin de tâche</button>`;
        body = `<table class="tm-t"><colgroup><col style="width:34%"><col style="width:10%"><col><col><col><col><col></colgroup><thead><tr>${th('n', 'Nom')}<th>Statut</th>${th('cpu', 'Processeur', Math.round(Math.min(100, tot('cpu'))) + ' %')}${th('mem', 'Mémoire', Math.round(tot('mem')) + ' Mo')}${th('disk', 'Disque', tot('disk').toFixed(1))}${th('net', 'Réseau', tot('net').toFixed(1))}${th('gpu', 'GPU', Math.round(Math.min(100, tot('gpu'))) + ' %')}</tr></thead>
          <tbody><tr class="grp"><td colspan="7">Applications (${apps.length})</td></tr>${fil(apps).map(tr).join('') || '<tr><td colspan="7" class="nv-mut">Aucune application ouverte.</td></tr>'}<tr class="grp"><td colspan="7">Processus en arrière-plan (${sys.length})</td></tr>${fil(sys).map(tr).join('')}</tbody></table>`;
      } else if (tab === 'perf') {
        const c = navigator.connection || {}, mem = performance.memory, l = a => a[a.length - 1] || 0;
        const P = { cpu: ['Processeur', `${Math.round(l(H.cpu))} %`, '#0ea5e9', 100, `${navigator.hardwareConcurrency || '?'} threads logiques`], mem: ['Mémoire', `${Math.round(l(H.mem))} Mo`, '#a855f7', Math.max(256, ...H.mem) * 1.2, navigator.deviceMemory ? `≥ ${navigator.deviceMemory} Go installés` : 'Capacité non communiquée'], gpu: ['GPU', `${fps} i/s`, '#22c55e', 100, String(GPU).slice(0, 40)], net: ['Réseau', c.downlink ? `${c.downlink} Mb/s` : (navigator.onLine ? 'Connecté' : 'Hors ligne'), '#f59e0b', Math.max(10, ...H.net) * 1.2, c.effectiveType ? 'Type : ' + c.effectiveType : 'Wi-Fi / Ethernet'], disk: ['Disque (Rubby)', V.fmtSize(N.storage.usage()), '#ef4444', 10, 'Stockage local du navigateur'] };
        const d = P[pv];
        const kv = { cpu: [['Utilisation', d[1]], ['Threads', navigator.hardwareConcurrency || '?'], ['Processus', N.wm.wins.length + SYS.length], ['Fenêtres', N.wm.wins.length], ['Temps d’activité', Math.round((Date.now() - (N.rpg && N.rpg.sessionStart || Date.now())) / 60000) + ' min']],
          mem: [['Utilisée par Rubby OS', mem ? V.fmtSize(mem.usedJSHeapSize) : 'n/d'], ['Réservée', mem ? V.fmtSize(mem.totalJSHeapSize) : 'n/d'], ['Limite', mem ? V.fmtSize(mem.jsHeapSizeLimit) : 'n/d'], ['Installée', navigator.deviceMemory ? '≥ ' + navigator.deviceMemory + ' Go' : 'n/d']],
          gpu: [['Images par seconde', fps + ' i/s'], ['Carte', String(GPU).slice(0, 60)], ['Écran', `${screen.width} × ${screen.height}`], ['Échelle', '×' + (devicePixelRatio || 1).toFixed(2)]],
          net: [['État', navigator.onLine ? 'Connecté' : 'Hors ligne'], ['Débit estimé', c.downlink ? c.downlink + ' Mb/s' : 'n/d'], ['Latence', c.rtt != null ? c.rtt + ' ms' : 'n/d'], ['Économie de données', c.saveData ? 'Oui' : 'Non']],
          disk: [['Utilisé', V.fmtSize(N.storage.usage())], ['Fichiers Rubby', V.fmtSize(V.total())], ['Dossiers de Ce PC', Object.keys(N.pc ? N.pc.mounts : {}).length]] }[pv];
        body = `<div class="tm-perf"><div class="tm-pl">${Object.entries(P).map(([k, x]) => `<button data-pv="${k}" aria-current="${pv === k}">${spark(H[k], x[3], x[2], 64, 40)}<span><b>${x[0]}</b><small>${esc(x[1])}</small></span></button>`).join('')}</div>
          <div class="tm-pd"><h2>${d[0]}</h2><p class="sub">${esc(d[4])}</p><div class="tm-graph">${spark(H[pv], d[3], d[2], 600, 220)}</div><div class="tm-kv">${kv.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(String(v))}</b></div>`).join('')}</div>
          <p class="nv-mut small" style="margin-top:14px">Images/s, threads, GPU, écran, réseau et mémoire viennent de ton appareil (via le navigateur). L’activité du processeur est estimée à partir des fenêtres ouvertes : un navigateur ne donne pas la charge réelle du processeur.</p></div></div>`;
      } else if (tab === 'hist') {
        const L = Object.entries(usage).filter(([id]) => N.apps[id]).sort((a, b) => b[1].t - a[1].t);
        body = `<table class="tm-t"><thead><tr><th>Nom</th><th>Temps au premier plan</th><th>Ouvertures</th></tr></thead><tbody>${L.map(([id, u]) => `<tr><td>${N.appIcon(id, 20)}${esc(N.appName(id))}</td><td>${u.t >= 3600 ? Math.floor(u.t / 3600) + ' h ' : ''}${Math.floor(u.t % 3600 / 60)} min ${u.t % 60} s</td><td>${u.n}</td></tr>`).join('') || '<tr><td colspan="3" class="nv-mut">Utilise quelques applications pour voir l’historique.</td></tr>'}</tbody></table>`;
        acts = '<button class="nv-btn sm" data-a="clearhist">Effacer l’historique</button>';
      } else if (tab === 'start') {
        const on = N.settings.get('startup') || [];
        body = `<table class="tm-t"><thead><tr><th>Nom</th><th>Statut</th><th>Impact</th><th></th></tr></thead><tbody>${Object.keys(N.apps).filter(id => N.isInstalled(id) && !N.apps[id].hidden).map(id => `<tr><td>${N.appIcon(id, 20)}${esc(N.appName(id))}</td><td>${on.includes(id) ? 'Activé' : 'Désactivé'}</td><td>${on.includes(id) ? (parseFloat(N.apps[id].size) > 8 ? 'Moyen' : 'Faible') : 'Non mesuré'}</td><td><button class="nv-btn sm" data-st="${id}">${on.includes(id) ? 'Désactiver' : 'Activer'}</button></td></tr>`).join('')}</tbody></table>`;
        title += ' — les applis activées s’ouvrent au démarrage de Rubby OS';
      } else if (tab === 'users') {
        const u = N.settings.get('sys.user');
        body = `<table class="tm-t"><thead><tr><th>Utilisateur</th><th>Statut</th><th>Processeur</th><th>Mémoire</th></tr></thead><tbody><tr><td><i class="nv-ai" style="background:${N.settings.get('sys.avatar') || 'var(--acc)'};width:20px;height:20px;border-radius:50%;font-style:normal;font-weight:700">${esc(u[0] || '?')}</i>${esc(u)} (${apps.length + sys.length})</td><td>Connecté</td><td>${Math.round(Math.min(100, tot('cpu')))} %</td><td>${Math.round(tot('mem'))} Mo</td></tr></tbody></table>`;
        acts = '<button class="nv-btn sm" data-a="lock">Déconnecter (verrouiller)</button>';
      } else if (tab === 'det') {
        const P = N.wm.wins.map(w => ({ pid: 1000 + w.id, n: w.app.id + '.exe', st: w.min ? 'Suspendu' : 'En cours', u: N.settings.get('sys.user'), mem: (parseFloat(w.app.size) || 2) * 16 + 28, d: w.title })).concat(SYS.map(([n, d, m], i) => ({ pid: [4, 42, 57, 88, 91, 120, 133][i], n: n.toLowerCase().replace(/[^a-z]+/g, '') + '.exe', st: 'En cours', u: 'SYSTÈME', mem: m, d })));
        body = `<table class="tm-t"><thead><tr><th>Nom</th><th>PID</th><th>Statut</th><th>Utilisateur</th><th>Mémoire</th><th>Description</th></tr></thead><tbody>${P.map(x => `<tr><td>${esc(x.n)}</td><td>${x.pid}</td><td>${x.st}</td><td>${esc(x.u)}</td><td>${x.mem.toFixed(0)} Mo</td><td style="text-align:left">${esc(x.d)}</td></tr>`).join('')}</tbody></table>`;
      } else if (tab === 'svc') {
        body = `<table class="tm-t"><thead><tr><th>Nom</th><th>Description</th><th>Statut</th><th></th></tr></thead><tbody>${SERVICES.map(s => `<tr><td>${esc(s.n)}</td><td style="text-align:left">${esc(s.d)}</td><td>${s.get() ? 'En cours d’exécution' : 'Arrêté'}</td><td><button class="nv-btn sm" data-svc="${s.id}">${s.get() ? 'Arrêter' : 'Démarrer'}</button></td></tr>`).join('')}</tbody></table>`;
      }
      const sc = win.body.querySelector('.tm-body'), top = sc ? sc.scrollTop : 0;
      win.body.innerHTML = `<div class="tm"><nav>${NAV.map(([k, l, ic]) => `<button data-tab="${k}" aria-current="${tab === k}">${N.ic(ic)}${l}</button>`).join('')}</nav><div class="tm-main"><div class="tm-top"><h3>${esc(title)}</h3>${tab === 'proc' ? `<input class="nv-in" data-q placeholder="Rechercher un processus" value="${esc(q)}">` : ''}${acts}</div><div class="tm-body">${body}</div></div></div>`;
      const nb = win.body.querySelector('.tm-body'); if (nb) nb.scrollTop = top;
      if (q) { const i = win.body.querySelector('[data-q]'); i.focus(); i.setSelectionRange(q.length, q.length); }
    }
    const endTask = id => { if (!id || id.startsWith('sys:')) return; N.wm.wins.filter(w => w.app.id === id).forEach(w => N.wm.close(w)); sel = null; setTimeout(draw, 220); };
    win.body.addEventListener('click', e => {
      const g = e.target.closest('[data-tab]'); if (g) { tab = g.dataset.tab; sel = null; draw(); return; }
      const s = e.target.closest('[data-sort]'); if (s) { sort = { k: s.dataset.sort, d: sort.k === s.dataset.sort ? -sort.d : -1 }; draw(); return; }
      const r = e.target.closest('[data-p]'); if (r) { sel = r.dataset.p; draw(); return; }
      const v = e.target.closest('[data-pv]'); if (v) { pv = v.dataset.pv; draw(); return; }
      const st = e.target.closest('[data-st]'); if (st) { const on = (N.settings.get('startup') || []).slice(), id = st.dataset.st; N.settings.set('startup', on.includes(id) ? on.filter(x => x !== id) : on.concat(id)); draw(); return; }
      const sv = e.target.closest('[data-svc]'); if (sv) { const x = SERVICES.find(y => y.id === sv.dataset.svc); x.set(!x.get()); draw(); return; }
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'run') N.launch('run'); if (a.dataset.a === 'end') endTask(sel); if (a.dataset.a === 'lock') N.shell.lock();
      if (a.dataset.a === 'clearhist') { Object.keys(usage).forEach(k => delete usage[k]); N.storage.set('apphist', usage); draw(); }
    });
    win.body.addEventListener('dblclick', e => { const r = e.target.closest('[data-p]'); if (r && !r.dataset.p.startsWith('sys:')) { const w = N.wm.wins.find(x => x.app.id === r.dataset.p); if (w) N.wm.restore(w); } });
    win.body.addEventListener('contextmenu', e => { const r = e.target.closest('[data-p]'); if (!r) return; e.preventDefault(); sel = r.dataset.p; draw(); const id = sel, sysP = id.startsWith('sys:'), w = N.wm.wins.find(x => x.app.id === id);
      N.shell.menu(e, [{ l: 'Fin de tâche', ic: 'x', dis: sysP, f: () => endTask(id) }, { l: 'Basculer vers', ic: 'ext', dis: !w, f: () => N.wm.restore(w) }, { l: 'Agrandir', dis: !w, f: () => { N.wm.restore(w); N.wm.toggleMax(w, true); } }, '-', { l: 'Propriétés', ic: 'info', f: () => N.ui.dialog({ title: 'Propriétés', html: `<p><b>${esc(sysP ? id.slice(4) : N.appName(id))}</b></p><p class="nv-mut">${esc(sysP ? 'Processus système de Rubby OS' : N.apps[id].desc)}</p>` }) }]); });
    win.body.addEventListener('input', e => { if (e.target.matches('[data-q]')) { q = e.target.value.toLowerCase(); draw(); } });
    win.on('args', a => { if (a && a.tab) { tab = a.tab; draw(); } });
    const iv = setInterval(() => { if (!win.el.classList.contains('nv-min')) tick(); }, 1000); win.on('close', () => clearInterval(iv));
    for (let i = 0; i < 8; i++) tick();
  } });

/* applications au démarrage */
N.on('booted', () => !N.secondary && setTimeout(() => (N.settings.get('startup') || []).forEach(id => N.isEnabled(id) && N.launch(id)), 600));

/* ================= CONNEXION BUREAU À DISTANCE ================= */
const RDPDEF = { host: '', user: '', ask: true, size: 'Plein écran', bpp: '32', bar: true, audio: 'Lire sur cet ordinateur', rec: false, keys: 'Seulement en plein écran', printers: true, clip: true, drives: false, perf: 'Détection automatique', bg: true, font: true, comp: true, drag: true, anim: true, styles: true, cache: true, reco: true, auth: 'M’avertir', gw: 'Détecter automatiquement' };
N.app({ id: 'rdp', name: 'Connexion Bureau à distance', icon: 'monitor', color: '#2563eb', cat: 'Réseau', system: true, single: false, w: 560, h: 520, size: '4 Mo',
  desc: 'Se connecter à un autre ordinateur, comme mstsc : options, enregistrement en .rdp, session.',
  launch(win, args) {
    let c = Object.assign({}, RDPDEF, N.storage.get('rdpLast', {}), args.host ? { host: args.host } : {}), more = !!args.more, tab = 'gen';
    if (args.file) { const txt = V.read(args.file); if (typeof txt === 'string') txt.split('\n').forEach(l => { const m = /^full address:s:(.*)$/.exec(l.trim()); if (m) c.host = m[1]; const u = /^username:s:(.*)$/.exec(l.trim()); if (u) c.user = u[1]; }); }
    const saved = () => N.storage.get('rdpSaved', []);
    const chk = (k, l) => `<label class="nv-tg"><input type="checkbox" data-c="${k}" ${c[k] ? 'checked' : ''}><span>${l}</span></label>`;
    const sel = (k, opts) => `<select class="nv-in" data-c="${k}">${opts.map(o => `<option ${c[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
    const T = {
      gen: () => `<fieldset><legend>Paramètres d’ouverture de session</legend><div class="rdp-row"><label>Ordinateur :</label><input class="nv-in" data-c="host" list="rdpH" value="${esc(c.host)}" placeholder="Ex. : PC-BUREAU ou 192.168.1.20"></div><div class="rdp-row"><label>Nom d’utilisateur :</label><input class="nv-in" data-c="user" value="${esc(c.user)}" placeholder="Aucun spécifié"></div>${chk('ask', 'Toujours demander les informations d’identification')}</fieldset>
        <fieldset><legend>Paramètres de connexion</legend><p class="nv-mut small" style="margin:0 0 8px">Enregistre la configuration dans un fichier .rdp, ou ouvre une connexion enregistrée.</p><div class="nv-row" style="gap:8px;flex-wrap:wrap"><button class="nv-btn sm" data-a="save">Enregistrer</button><button class="nv-btn sm" data-a="saveas">Enregistrer sous…</button><button class="nv-btn sm" data-a="openf">Ouvrir…</button></div></fieldset>`,
      aff: () => `<fieldset><legend>Configuration de l’affichage</legend><div class="rdp-row"><label>Taille :</label>${sel('size', ['800 × 600', '1024 × 768', '1280 × 720', '1366 × 768', '1600 × 900', '1920 × 1080', 'Plein écran'])}</div></fieldset><fieldset><legend>Couleurs</legend>${sel('bpp', ['15', '16', '24', '32']).replace('<select', '<select style="max-width:240px"')} bits</fieldset>${chk('bar', 'Afficher la barre de connexion en plein écran')}`,
      res: () => `<fieldset><legend>Audio de l’ordinateur distant</legend><div class="rdp-row"><label>Lecture :</label>${sel('audio', ['Lire sur cet ordinateur', 'Lire sur l’ordinateur distant', 'Ne pas lire'])}</div>${chk('rec', 'Enregistrement audio depuis cet ordinateur')}</fieldset><fieldset><legend>Clavier</legend><div class="rdp-row"><label>Combinaisons de touches :</label>${sel('keys', ['Sur cet ordinateur', 'Sur l’ordinateur distant', 'Seulement en plein écran'])}</div></fieldset><fieldset><legend>Périphériques et ressources locaux</legend>${chk('printers', 'Imprimantes')} ${chk('clip', 'Presse-papiers')} ${chk('drives', 'Lecteurs et dossiers de cet ordinateur')}</fieldset>`,
      exp: () => `<fieldset><legend>Performances</legend><div class="rdp-row"><label>Vitesse de connexion :</label>${sel('perf', ['Détection automatique', 'Modem (56 kbit/s)', 'Haut débit faible', 'Satellite', 'Haut débit élevé', 'Réseau étendu (WAN)', 'Réseau local (LAN)'])}</div>${chk('bg', 'Arrière-plan du Bureau')}${chk('font', 'Lissage des polices')}${chk('comp', 'Composition du Bureau')}${chk('drag', 'Afficher le contenu de la fenêtre pendant son déplacement')}${chk('anim', 'Animation des menus et des fenêtres')}${chk('styles', 'Styles visuels')}${chk('cache', 'Mise en cache persistante des bitmaps')}</fieldset>${chk('reco', 'Se reconnecter si la connexion est perdue')}`,
      adv: () => `<fieldset><legend>Authentification du serveur</legend><div class="rdp-row"><label>Si l’authentification échoue :</label>${sel('auth', ['Me connecter quand même', 'M’avertir', 'Ne pas me connecter'])}</div></fieldset><fieldset><legend>Se connecter de n’importe où</legend><div class="rdp-row"><label>Passerelle :</label>${sel('gw', ['Détecter automatiquement', 'Utiliser ces paramètres', 'Ne pas utiliser de passerelle'])}</div></fieldset>`
    };
    function draw() {
      const s = saved();
      win.body.innerHTML = `<div class="rdp"><div class="rdp-h">${N.ic('monitor', 40).replace('<svg', '<svg style="width:40px;height:40px"')}<h3>Connexion Bureau<b>à distance</b></h3></div><div class="rdp-b">
        ${more ? `<div class="rdp-tabs">${[['gen', 'Général'], ['aff', 'Affichage'], ['res', 'Ressources locales'], ['exp', 'Expérience'], ['adv', 'Avancé']].map(([k, l]) => `<button data-tab="${k}" aria-current="${tab === k}">${l}</button>`).join('')}</div>${T[tab]()}`
          : `<div class="rdp-row"><label>Ordinateur :</label><input class="nv-in" data-c="host" list="rdpH" value="${esc(c.host)}" placeholder="Ex. : PC-BUREAU ou 192.168.1.20"></div><div class="rdp-row"><label>Nom d’utilisateur :</label><span class="nv-mut">${esc(c.user || 'Aucun spécifié')}</span></div><p class="nv-mut small">Tes informations d’identification te seront demandées lors de la connexion.</p>
            ${s.length ? `<h4 style="margin:14px 0 8px">Connexions récentes</h4><div class="rdp-saved">${s.map((x, i) => `<button data-load="${i}">${N.ic('monitor', 18)}<span><b>${esc(x.host)}</b><small class="nv-mut" style="display:block">${esc(x.user || 'Aucun utilisateur')} · ${esc(x.when || '')}</small></span></button>`).join('')}</div>` : ''}`}
        <datalist id="rdpH">${s.map(x => `<option value="${esc(x.host)}">`).join('')}</datalist></div>
        <div class="rdp-f"><button class="nv-btn sm" data-a="more">${more ? '▲ Masquer les options' : '▼ Afficher les options'}</button><span class="sp"></span><button class="nv-btn pri" data-a="go">Connexion</button><button class="nv-btn" data-a="help">Aide</button></div></div>`;
      win.setTitle('Connexion Bureau à distance');
    }
    const remember = () => { N.storage.set('rdpLast', c); if (!c.host) return; const s = saved().filter(x => x.host !== c.host); s.unshift({ host: c.host, user: c.user, when: new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) }); N.storage.set('rdpSaved', s.slice(0, 8)); };
    const rdpText = () => [`full address:s:${c.host}`, `username:s:${c.user}`, `screen mode id:i:${c.size === 'Plein écran' ? 2 : 1}`, `session bpp:i:${c.bpp}`, `displayconnectionbar:i:${c.bar ? 1 : 0}`, `audiomode:i:${['Lire sur cet ordinateur', 'Lire sur l’ordinateur distant', 'Ne pas lire'].indexOf(c.audio)}`, `audiocapturemode:i:${c.rec ? 1 : 0}`, `redirectprinters:i:${c.printers ? 1 : 0}`, `redirectclipboard:i:${c.clip ? 1 : 0}`, `drivestoredirect:s:${c.drives ? '*' : ''}`, `prompt for credentials:i:${c.ask ? 1 : 0}`, `autoreconnection enabled:i:${c.reco ? 1 : 0}`, `authentication level:i:${['Me connecter quand même', 'Ne pas me connecter', 'M’avertir'].indexOf(c.auth)}`].join('\n');
    async function connect() {
      if (!c.host.trim()) return N.ui.dialog({ title: 'Connexion Bureau à distance', html: '<p>Saisis le nom ou l’adresse de l’ordinateur distant.</p>' });
      remember();
      if (c.ask) { const r = await N.ui.dialog({ title: 'Sécurité de Rubby OS', html: `<p>Entre tes informations d’identification</p><p class="nv-mut small">Elles seront utilisées pour se connecter à ${esc(c.host)}.</p><label class="nv-lbl">Nom d’utilisateur<input class="nv-in" id="rdpU" value="${esc(c.user)}"></label><label class="nv-lbl">Mot de passe<input class="nv-in" id="rdpP" type="password"></label><label class="nv-tg"><input type="checkbox"><span>Mémoriser mes informations</span></label><p class="nv-mut small">Le mot de passe n’est ni enregistré ni envoyé.</p>`, buttons: [{ l: 'Annuler', v: null }, { l: 'OK', pri: true, v: o => o.querySelector('#rdpU').value }] }); if (r == null) return; c.user = r; N.storage.set('rdpLast', c); }
      session();
    }
    async function session() {
      win.setTitle(c.host + ' — Connexion Bureau à distance'); if (c.size === 'Plein écran') N.wm.toggleMax(win, true);
      win.body.innerHTML = `<div class="rdp-sess">${c.bar ? `<div class="rdp-cbar"><b>${N.ic('monitor', 14).replace('<svg', '<svg style="width:14px;height:14px;display:inline;vertical-align:-2px"')} ${esc(c.host)}</b><button data-a="min">–</button><button data-a="max">▢</button><button data-a="close">✕</button></div>` : ''}<div class="rdp-st"><div><i class="nv-spin"></i><p data-s>Initialisation de la connexion à distance…</p></div></div></div>`;
      const s = win.body.querySelector('[data-s]');
      for (const m of ['Initialisation de la connexion à distance…', 'Recherche de ' + c.host + '…', 'Configuration de la session à distance…', 'Ouverture de session…']) { if (!s.isConnected) return; s.textContent = m; await wait(900); }
      if (!s.isConnected) return;
      win.body.querySelector('.rdp-st').innerHTML = `<div>${N.ic('shield', 48).replace('<svg', '<svg style="width:48px;height:48px;margin:0 auto"')}<h3>Impossible de se connecter à ${esc(c.host)} depuis la version web</h3><p>Le protocole RDP passe par une connexion réseau directe (port 3389) qu’aucun navigateur n’a le droit d’ouvrir. Ta configuration est prête : dans la version installable de Rubby OS, cette même application se connectera pour de vrai.</p><p><b>Maintenant, depuis Windows :</b> Exécuter (Win+R) → <code>mstsc /v:${esc(c.host)}</code>, ou enregistre le fichier .rdp et ouvre-le sur ton PC.</p><div class="nv-row" style="justify-content:center;gap:8px;flex-wrap:wrap"><button class="nv-btn" data-a="back">Retour</button><button class="nv-btn" data-a="saveas">Enregistrer le fichier .rdp</button><button class="nv-btn" data-a="copy">Copier la commande</button></div></div>`;
    }
    win.body.addEventListener('input', e => { const k = e.target.dataset.c; if (k) c[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; });
    win.body.addEventListener('change', e => { const k = e.target.dataset.c; if (k) { c[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; N.storage.set('rdpLast', c); } });
    win.body.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.c === 'host') connect(); });
    win.body.addEventListener('click', async e => {
      const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); return; }
      const l = e.target.closest('[data-load]'); if (l) { const x = saved()[+l.dataset.load]; c.host = x.host; c.user = x.user; draw(); return; }
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'more') { more = !more; draw(); }
      if (k === 'go') connect();
      if (k === 'back') { N.wm.toggleMax(win, false); draw(); }
      if (k === 'close') { N.wm.toggleMax(win, false); draw(); }
      if (k === 'min') N.wm.minimize(win); if (k === 'max') N.wm.toggleMax(win);
      if (k === 'help') N.ui.dialog({ title: 'Aide — Bureau à distance', html: '<p>1. Sur le PC distant : Paramètres → Système → Bureau à distance → Activer.</p><p>2. Ici : saisis son nom ou son adresse IP, puis Connexion.</p><p>3. Options : taille de l’écran, son, presse-papiers, imprimantes, performances.</p><p class="nv-mut small">Version web : la connexion réelle arrive avec Rubby OS installable. Le fichier .rdp enregistré s’ouvre déjà sur Windows.</p>' });
      if (k === 'save' || k === 'saveas') { let nm = (c.host || 'Connexion').replace(/[\/\\:*?"<>|]/g, '-') + '.rdp'; if (k === 'saveas') { const r = await N.ui.prompt('Enregistrer sous', 'Nom du fichier (dans Documents)', nm); if (!r) return; nm = r.endsWith('.rdp') ? r : r + '.rdp'; } V.write('/Documents', nm, 'txt', rdpText()); N.notify({ title: 'Connexion enregistrée', body: 'Documents/' + nm, app: 'rdp' }); }
      if (k === 'openf') { const r = await N.ui.pick({ title: 'Ouvrir une connexion .rdp' }); if (!r) return; const txt = V.read(r) || ''; txt.split('\n').forEach(l2 => { const m = /^full address:s:(.*)$/.exec(l2.trim()); if (m) c.host = m[1]; const u = /^username:s:(.*)$/.exec(l2.trim()); if (u) c.user = u[1]; }); draw(); }
      if (k === 'copy') { try { await navigator.clipboard.writeText('mstsc /v:' + c.host); N.notify({ title: 'Commande copiée', body: 'mstsc /v:' + c.host }); } catch (er) { N.notify({ title: 'Copie impossible', body: 'mstsc /v:' + c.host }); } }
    });
    draw();
  } });
}
