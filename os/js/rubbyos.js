/* ==========================================================================
   RUBBY OS — couche système (version web)
   Définition de l'OS, thèmes complets (Rubby, Système, styles Windows / macOS /
   Linux), écran de démarrage, assistant de première configuration, Rubby
   Update, Exécuter (Alt+R), Gestionnaire des tâches, Bureau à distance,
   animations du dock, quêtes du thème Système.
   ========================================================================== */
{
const R = window.RT, N = window.NOVA, esc = N.esc;
const q = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, R.reduced ? Math.min(ms, 120) : ms));
const skin = () => (N.settings.data && N.settings.data.look.skin) || 'rubby';
const VERSIONS = [
  { v: '0.4.0', name: 'Écarlate', date: '27 novembre 2026', notes: ['Première version de Rubby OS sur le web', 'Thèmes Rubby, Système, Windows, macOS et Linux', 'Assistant de première configuration', 'Exécuter (Alt+R) et Gestionnaire des tâches'] },
  { v: '0.5.0', name: 'Rubis', date: 'Disponible', size: '412 Mo', notes: ['Nouvelles animations d’ouverture et de réduction', 'Dock plus fluide avec effet loupe', 'Centre de notifications revu', 'Corrections de stabilité et de performances'] }
];

/* ---------------- Définition de Rubby OS ---------------- */
const OS = window.RUBBY_OS = {
  id: 'rubby', name: 'Rubby OS', tagline: 'Le système premium, pensé pour jouer et créer', status: 'vente', noBanner: true,
  colors: ['#ff3d6e', '#7c3aed'], dark: true, font: "'Manrope', system-ui, sans-serif",
  theme: { bar: 'bottom-center', radius: 16, glass: true, accent: '#ff3d6e',
    walls: [
      'radial-gradient(1100px 700px at 12% 8%,#ff3d6e66,transparent 60%),radial-gradient(900px 640px at 88% 86%,#7c3aed77,transparent 62%),radial-gradient(600px 400px at 60% 30%,#ff8a3d22,transparent 70%),linear-gradient(160deg,#0d0610,#1b0a1d 48%,#06060b)',
      'radial-gradient(900px 600px at 80% 10%,#38bdf855,transparent 60%),radial-gradient(800px 600px at 10% 90%,#ff3d6e44,transparent 60%),linear-gradient(180deg,#05070f,#0d1024)',
      'conic-gradient(from 210deg at 70% 40%,#ff3d6e,#7c3aed,#1e1b4b,#0b0b12,#ff3d6e)',
      'linear-gradient(135deg,#ffd6e0,#f3d1ff 45%,#c7d2fe)',
      /* 4 : Système */ 'radial-gradient(900px 500px at 50% 0%,#0ea5e944,transparent 70%),repeating-linear-gradient(0deg,#38bdf80d 0 1px,transparent 1px 46px),repeating-linear-gradient(90deg,#38bdf80d 0 1px,transparent 1px 46px),linear-gradient(180deg,#020611,#04122a 60%,#020611)',
      /* 5 : style Windows */ 'radial-gradient(700px 520px at 50% 62%,#7dd3fc 0,#2563eb 30%,#1e3a8a 55%,#0b1437 80%)',
      /* 6 : style macOS */ 'radial-gradient(900px 700px at 20% 100%,#f97316,transparent 60%),radial-gradient(900px 700px at 80% 0%,#a855f7,transparent 60%),linear-gradient(135deg,#7c2d12,#581c87)',
      /* 7 : style Linux */ 'radial-gradient(900px 600px at 75% 25%,#e9541f88,transparent 60%),radial-gradient(700px 500px at 10% 90%,#77216faa,transparent 60%),linear-gradient(150deg,#2c001e,#4b1a3f 55%,#2c001e)'
    ] }
};
const baseDefaults = N.defaultsFor;
N.defaultsFor = os => { const d = baseDefaults(os); d.look.skin = 'rubby'; d.look.font = ''; d.look.splash = true; d.bar.layout = 'flottant'; d.sys.user = 'Utilisateur'; d.sys.host = 'RUBBY-PC';
  d.apps.installed.push('taskmgr', 'run', 'rdp', 'update', 'youtube'); d.apps.pinned = ['files', 'browser', 'rubbylite', 'code', 'store', 'terminal', 'settings']; d.apps.start.splice(4, 0, 'code', 'taskmgr', 'update', 'status', 'rubbylite', 'clock', 'paint', 'games');
  d.upd = { auto: true, gaming: true, from: 1, to: 6 }; return d; };
N.version = '0.4.0'; N.build = 'web';

/* ---------------- Thèmes complets ---------------- */
N.themes = {
  rubby: { n: 'Rubby', skin: 'rubby', bar: { layout: 'flottant', pos: 'bottom' }, look: { mode: 'dark', dark: { pri: '#140a14', sec: '#1b111c' }, acc: '#ff3d6e', sec2: '#7c3aed', wall: { type: 'preset', i: 0 }, alpha: .62, blur: true, radius: 16 } },
  systeme: { n: 'Système', skin: 'systeme', font: "'Chakra Petch', sans-serif", bar: { layout: 'flottant', pos: 'bottom' }, look: { mode: 'dark', dark: { pri: '#03101f', sec: '#061428' }, acc: '#38bdf8', sec2: '#a78bfa', wall: { type: 'preset', i: 4 }, alpha: .78, blur: true, radius: 4 } },
  windows: { n: 'Style Windows', skin: 'win', font: "'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif", bar: { layout: 'centre', pos: 'bottom', size: 'm' }, look: { mode: 'dark', dark: { pri: '#1c1c1c', sec: '#202020' }, acc: '#4cc2ff', wall: { type: 'preset', i: 5 }, alpha: .84, blur: true, radius: 8 } },
  mac: { n: 'Style macOS', skin: 'mac', font: "-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',system-ui,sans-serif", bar: { layout: 'mac' }, look: { mode: 'dark', dark: { pri: '#1e1e22', sec: '#28282d' }, acc: '#0a84ff', wall: { type: 'preset', i: 6 }, alpha: .72, blur: true, radius: 12 } },
  linux: { n: 'Style Linux', skin: 'linux', font: "Ubuntu,Cantarell,'Noto Sans',system-ui,sans-serif", bar: { layout: 'ubuntu' }, look: { mode: 'dark', dark: { pri: '#1d1d20', sec: '#2a2a2e' }, acc: '#e95420', wall: { type: 'preset', i: 7 }, alpha: .95, blur: false, radius: 12 } },
  rose: { n: 'Rubby clair', skin: 'rubby', bar: { layout: 'flottant', pos: 'bottom' }, look: { mode: 'light', light: { pri: '#fff5f8', sec: '#ffffff' }, acc: '#e11d48', sec2: '#7c3aed', wall: { type: 'preset', i: 3 }, alpha: .7, blur: true, radius: 16 } },
  minuit: { n: 'Minuit', skin: 'rubby', look: { mode: 'dark', dark: { pri: '#070a16', sec: '#0d1226' }, acc: '#7c9cff', wall: { type: 'preset', i: 1 }, alpha: .7, blur: true, radius: 16 } }
};
const SKINS = [['rubby', 'Rubby', 'Verre dépoli, aurore rubis et barre flottante.'], ['systeme', 'Système', 'Fenêtres holographiques bleues, alertes et quêtes.'], ['windows', 'Style Windows', 'Barre centrée, menu Démarrer, fenêtres à droite.'], ['mac', 'Style macOS', 'Barre de menus, Dock avec effet loupe, boutons à gauche.'], ['linux', 'Style Linux', 'Barre verticale à gauche, Activités, horloge centrée.']];

/* ---------------- Sons premium ---------------- */
const baseSound = N.sound.play.bind(N.sound);
const SEQ = {
  startup: [[392, .5, 'triangle'], [587, .5, 'triangle', .12], [784, .9, 'sine', .24], [1175, 1.1, 'sine', .36]],
  sysnotif: [[1318, .08, 'square'], [1760, .18, 'square', .09]],
  quest: [[784, .12, 'triangle'], [988, .12, 'triangle', .1], [1318, .4, 'triangle', .2]],
  update: [[523, .18, 'sine'], [784, .3, 'sine', .14]]
};
N.sound.play = function (type) {
  if (type === 'notify' && skin() === 'systeme') type = 'sysnotif';
  if (!SEQ[type]) return baseSound(type);
  const s = N.settings.data && N.settings.data.sound; if (!s || s.vol <= 0 || (type === 'sysnotif' ? !s.notif : !s.sys)) return;
  const c = this.ac(); if (!c) return; const t0 = c.currentTime + .02;
  SEQ[type].forEach(([f, d, w = 'sine', at = 0]) => { const o = c.createOscillator(), g = c.createGain(); o.type = w; o.frequency.value = f; const t = t0 + at; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((w === 'square' ? .05 : .13) * s.vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .05); });
};

/* ---------------- Écran de démarrage ---------------- */
N.shell = N.shell || {};
const bootHTML = (sub) => skin() === 'systeme'
  ? `<div class="rb-boot sys"><div class="rb-sysb"><b>[ SYSTÈME ]</b><div class="rb-lines">${['Initialisation du noyau…', 'Chargement de l’interface…', 'Synchronisation de l’utilisateur…', 'Système en ligne.'].map((l, i) => `<span style="animation-delay:${.25 + i * .35}s">${l}</span>`).join('')}</div><i class="rb-prog"><i></i></i></div></div>`
  : `<div class="rb-boot"><div class="rb-bsplash">${N.splashSVG ? N.splashSVG('boot') : ''}</div><div class="rb-logo">${R.osLogo(OS, 112)}<i class="rb-shine"></i></div><h1>${'Rubby OS'.split('').map((c, i) => `<span style="animation-delay:${.35 + i * .05}s">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h1><i class="rb-prog"><i></i></i><small>${esc(sub)}</small></div>`;
N.shell.bootScreen = (ms, overlay) => new Promise(async res => {
  if (N.secondary) return res();
  const first = !N.storage.get('setup', false), dur = first ? 3000 : Math.max(1600, ms + 300);
  const o = overlay(bootHTML(first ? 'Premier démarrage' : 'Version ' + N.version), 'boot rb-bootover'); o.style.setProperty('--dur', dur + 'ms');
  await wait(dur); o.classList.add('rb-out'); N.sound.play('startup'); await wait(450); o.hidden = true; o.classList.remove('rb-out'); res();
});

/* ---------------- Fenêtre « Système » (popups) ---------------- */
let sysQ = Promise.resolve();
function sysPopup(title, html, btn = 'OK') { const p = sysQ.then(() => sysPopup1(title, html, btn)); sysQ = p; return p; }
function sysPopup1(title, html, btn) {
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'rb-sysw';
    el.innerHTML = `<div class="rb-syswin" role="alertdialog" aria-label="${esc(title)}"><i class="rb-sysline" aria-hidden="true"></i><header><i>!</i><b>${esc(title)}</b></header><div class="rb-sysbody">${html}</div><button class="rb-sysok">${esc(btn)}</button></div>`;
    q('nvScreen').appendChild(el); N.sound.play('sysnotif');
    const done = () => { el.classList.add('out'); setTimeout(() => { el.remove(); res(); }, 260); };
    el.querySelector('.rb-sysok').onclick = done; el.querySelector('.rb-sysok').focus();
  });
}
N.sysPopup = sysPopup;

/* ---------------- Quêtes (thème Système) ---------------- */
const QUESTS = [['apps', 'Ouvrir 3 applications', 3], ['wall', 'Changer de fond d’écran', 1], ['run', 'Utiliser la fenêtre Exécuter (Alt+R)', 1]];
const qs = () => N.storage.get('quests', { day: new Date().toDateString(), p: {}, lvl: 1, done: [] });
function questHTML() { const s = qs(), lv = N.rpg ? N.rpg.get().lvl : s.lvl, left = new Date(); left.setHours(24, 0, 0, 0); const h = Math.floor((left - Date.now()) / 3600000), m = Math.floor((left - Date.now()) / 60000) % 60; return `<p class="rb-q0">Quêtes du jour — Niveau <b>${lv}</b></p><ul class="rb-ql">${QUESTS.map(([k, l, n]) => { const v = Math.min(n, s.p[k] || 0); return `<li class="${v >= n ? 'ok' : ''}"><span>${esc(l)}</span><b>${v} / ${n}</b></li>`; }).join('')}</ul><p class="rb-warn">⚠ Les quêtes non terminées sont réinitialisées dans ${h} h ${String(m).padStart(2, '0')}.</p>`; }
function questStep(k) {
  let s = qs(); if (s.day !== new Date().toDateString()) s = { day: new Date().toDateString(), p: {}, lvl: s.lvl, done: [] };
  const Q = QUESTS.find(x => x[0] === k); if (!Q || s.done.includes(k)) return;
  s.p[k] = (s.p[k] || 0) + 1;
  if (s.p[k] >= Q[2]) { s.done.push(k); setTimeout(() => N.rpg && N.rpg.gain(40, 'Quête'), 900); if (s.done.length === QUESTS.length) s.lvl++; N.storage.set('quests', s); if (skin() === 'systeme') { N.sound.play('quest'); sysPopup('QUÊTE TERMINÉE', `<p class="rb-big">${esc(Q[1])}</p>${s.done.length === QUESTS.length ? `<p class="rb-lvl">NIVEAU SUPÉRIEUR ! → ${s.lvl}</p>` : ''}${questHTML()}`); } return; }
  N.storage.set('quests', s);
}
N.on('settings', ({ path }) => { if (path === 'look.wall') questStep('wall'); });
const baseOpen = N.wm.open.bind(N.wm);
N.wm.open = (id, a) => { const ex = N.apps[id] && N.apps[id].single && N.wm.wins.find(w => w.app.id === id); const w = baseOpen(id, a); if (w && !ex && !['run'].includes(id)) questStep('apps'); return w; };

/* ---------------- Après le démarrage ---------------- */
N.afterBoot = async () => {
  N.emit('booted');
  if (N.secondary) return;
  /* espace d'accueil (personne de connecté) : pas d'assistant, l'écran de connexion suffit */
  if (!window.rubbyNative && !N.storage.get('setup', false)) N.storage.set('setup', true);   /* PC Rubby en ligne : pas d'assistant */
  if (window.rubbyNative && rubbyNative.acct && !rubbyNative.acct.account) return;
  if (!N.storage.get('setup', false)) return oobe();
  const pend = N.storage.get('justUpdated', null);
  if (pend) { N.storage.set('justUpdated', null); N.notify({ title: 'Rubby OS est à jour', body: `Version ${pend} installée avec succès.`, app: 'update' }); }
  /* le « bon retour » attend que tu sois connecté (pas par-dessus l'écran de connexion) */
  const greet = (n = 0) => { if (document.querySelector('.rba-gate') && n < 120) return setTimeout(() => greet(n + 1), 1000); if (n >= 120) return;
  const pr = N.account && N.account.profile, u = (pr && pr.display_name) || N.settings.get('sys.user');
  if (skin() === 'systeme') sysPopup('NOTIFICATION', `<p class="rb-big">Le Système est en ligne.</p><p>Bon retour, <b>${esc(u)}</b>.</p>${questHTML()}`, 'Accepter');
  else if (!pend) N.notify({ title: `Bon retour, ${u}`, body: window.rubbyNative ? 'Astuce : Win+Espace ramène Rubby devant, depuis n’importe quel jeu ou appli.' : 'Ton PC Rubby, depuis ton téléphone.' }); };
  setTimeout(greet, 800);
};

/* ---------------- Assistant de première configuration ---------------- */
const HELLO = ['Bonjour', 'Hello', 'Hola', 'Ciao', 'Hallo', 'Olá', 'Привет', 'こんにちは', '안녕하세요', 'مرحبا', 'Merhaba', 'Cześć'];
function oobe() {
  const o = N.shell.overlay('', 'oobe'); let step = 0, hi = 0, hiT = 0;
  const d = { user: '', host: '', av: '#ff3d6e', theme: 'rubby', wall: 0, persist: N.storage.persist, sound: true, anim: true };
  const LINKOK = !!(window.rubbyNative && window.rubbyNative.link);
  const STEPS = LINKOK ? ['hello', 'lang', 'prof', 'style', 'wall', 'priv', 'phone', 'done'] : ['hello', 'lang', 'prof', 'style', 'wall', 'priv', 'done'];
  let linkSt = null, linkOff = null, linkDev0 = -1;
  const dots = () => `<div class="rb-dots">${STEPS.slice(1, -1).map((_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('')}</div>`;
  const nav = (next = 'Suivant', ok = true) => `<div class="rb-onav">${step > 1 ? '<button class="nv-btn" data-o="back">Retour</button>' : '<span></span>'}<button class="nv-btn pri" data-o="next" ${ok ? '' : 'disabled'}>${next}</button></div>`;
  const V = {
    hello: () => `<div class="rb-hello"><div class="rb-bsplash">${N.splashSVG ? N.splashSVG('boot') : ''}</div><div class="rb-logo">${R.osLogo(OS, 96)}<i class="rb-shine"></i></div><h1 id="rbHi">${HELLO[0]}</h1><p>Bienvenue dans Rubby OS. On va tout préparer ensemble, en moins d’une minute.</p><button class="nv-btn pri rb-big-btn" data-o="next">Commencer</button></div>`,
    lang: () => `${dots()}<h2>Langue et région</h2><p class="nv-mut">Choisis la langue de Rubby OS et la disposition de ton clavier.</p>
      <div class="rb-list">${[['Français (France)', 'Clavier AZERTY', 1], ['English (United States)', 'QWERTY', 0], ['Español', 'QWERTY', 0], ['Deutsch', 'QWERTZ', 0]].map(([l, k, on]) => `<button class="rb-li${on ? ' sel' : ''}" ${on ? '' : 'disabled'}><b>${l}</b><small>${on ? k : k + ' · bientôt'}</small></button>`).join('')}</div>${nav()}`,
    prof: () => `${dots()}<h2>Qui utilise ce PC ?</h2><p class="nv-mut">Ton prénom s’affichera sur l’écran de verrouillage et dans le menu.</p>
      <div class="rb-prof"><i class="rb-av" style="background:${d.av}">${esc((d.user || '?').slice(0, 1).toUpperCase())}</i><div style="flex:1;display:grid;gap:10px">
      <label class="nv-lbl">Ton prénom<input class="nv-in" id="obUser" maxlength="24" value="${esc(d.user)}" placeholder="Ex. : Alex" autocomplete="off"></label>
      <label class="nv-lbl">Nom de l’ordinateur<input class="nv-in" id="obHost" maxlength="24" value="${esc(d.host)}" placeholder="RUBBY-PC" autocomplete="off"></label>
      <div class="rb-avs">${['#ff3d6e', '#7c3aed', '#38bdf8', '#10b981', '#f59e0b', '#64748b'].map(c => `<button data-av="${c}" style="background:${c}" aria-label="Couleur ${c}" aria-pressed="${d.av === c}"></button>`).join('')}</div></div></div>${nav('Suivant', !!d.user.trim())}`,
    style: () => `${dots()}<h2>Choisis ton style</h2><p class="nv-mut">Tout change : la barre, les fenêtres, les menus et les animations. Tu pourras changer à tout moment dans Paramètres.</p>
      <div class="rb-skins">${SKINS.map(([id, n, t]) => `<button class="rb-skin sk-${id}" data-th="${id}" aria-pressed="${d.theme === id}"><i class="rb-prev" style="background:${OS.theme.walls[(N.themes[id].look.wall || {}).i || 0]}"><em class="pw"></em><em class="pb"></em></i><b>${n}</b><small>${t}</small></button>`).join('')}</div>${nav()}`,
    wall: () => `${dots()}<h2>Fond d’écran</h2><p class="nv-mut">Choisis l’ambiance de ton bureau.</p><div class="rb-walls">${OS.theme.walls.map((w, i) => `<button data-wl="${i}" style="background:${w}" aria-label="Fond ${i + 1}" aria-pressed="${d.wall === i}"></button>`).join('')}</div>${nav()}`,
    priv: () => `${dots()}<h2>Confidentialité et confort</h2>
      <div class="rb-tgs">${[['persist', 'Conserver mes données sur cet appareil', 'Fichiers, réglages et applis restent là quand tu reviens.'], ['sound', 'Sons du système', 'Démarrage, notifications, clics.'], ['anim', 'Animations premium', 'Ouverture des fenêtres, effet loupe du Dock, transitions.']].map(([k, l, s]) => `<label class="rb-tg"><span><b>${l}</b><small>${s}</small></span><span class="nv-tg"><input type="checkbox" data-pv="${k}" ${d[k] ? 'checked' : ''}></span></label>`).join('')}</div>
      <p class="nv-mut small">Rubby OS n’envoie aucune donnée : tout reste dans ton navigateur.</p>${nav(LINKOK ? 'Suivant' : 'Terminer')}`,
    phone: () => { const st = linkSt, paired = st && linkDev0 >= 0 && st.devices.length > linkDev0; let qr = ''; try { if (st && st.pairing && window.qrcode) { const q = qrcode(0, 'M'); q.addData('https://delmaga.github.io/Rubby/#code=' + st.pairing.code); q.make(); qr = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } } catch (e) {}
      return `${dots()}<h2>Ton téléphone</h2><p class="nv-mut">Relie Rubby Mobile pour voir et piloter ce PC depuis ton téléphone, où que tu sois. Tu peux aussi le faire plus tard dans l’app Téléphone.</p>
      ${paired ? `<div class="rb-linkok"><b>✓ ${esc(st.devices[st.devices.length - 1].name)} est relié</b><small>Il se reconnectera tout seul.</small></div>` : st && st.pairing ? `<div class="rb-linkpair"><div><div class="rb-linkcode">${st.pairing.code.replace(/(\d{3})(\d{3})/, '$1 $2')}</div><p class="nv-mut">Sur le téléphone : ouvre <b>delmaga.github.io/Rubby</b>, touche <b>Relier mon PC</b> et tape ce code.</p></div><div class="rb-linkqr">${qr}</div></div>` : '<p class="nv-mut">Préparation du code…</p>'}
      ${nav(paired ? 'Terminer' : 'Plus tard')}`; },
    done: () => `<div class="rb-hello"><div class="rb-spin3"><i></i><i></i><i></i></div><h1 id="rbHi">Tout est prêt, ${esc(d.user)} !</h1><p id="rbPrep">On prépare ton bureau…</p></div>`
  };
  const draw = () => {
    clearInterval(hiT); o.innerHTML = `<div class="rb-oobe s-${STEPS[step]}"><div class="rb-ocard">${V[STEPS[step]]()}</div></div>`;
    if (STEPS[step] === 'hello') hiT = setInterval(() => { const h = q('rbHi'); if (!h) return clearInterval(hiT); hi = (hi + 1) % HELLO.length; h.classList.remove('sw'); void h.offsetWidth; h.textContent = HELLO[hi]; h.classList.add('sw'); }, 1500);
    const f = o.querySelector('input.nv-in'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
    if (STEPS[step] === 'done') finish();
    if (STEPS[step] === 'phone' && !linkOff) {
      const RL = window.rubbyNative.link;
      linkOff = RL.onState(st => { linkSt = st; if (STEPS[step] === 'phone') { const c = o.querySelector('.rb-ocard'); if (c) c.innerHTML = V.phone(); } });
      RL.get().then(st => { linkDev0 = st.devices.length; return RL.pairStart(); }).then(st => { linkSt = st; if (STEPS[step] === 'phone') { const c = o.querySelector('.rb-ocard'); if (c) c.innerHTML = V.phone(); } }).catch(() => {});
    }
    if (STEPS[step] !== 'phone' && linkOff) { try { linkOff(); } catch (e) {} linkOff = null; if (linkSt && linkSt.pairing) window.rubbyNative.link.pairStop().catch(() => {}); linkSt = null; }
  };
  const go = n => { step = Math.max(0, Math.min(STEPS.length - 1, n)); N.sound.play('click'); draw(); };
  o.oninput = e => {
    if (e.target.id === 'obUser') { d.user = e.target.value; o.querySelector('.rb-av').textContent = (d.user.trim() || '?').slice(0, 1).toUpperCase(); o.querySelector('[data-o="next"]').disabled = !d.user.trim(); }
    if (e.target.id === 'obHost') d.host = e.target.value;
  };
  o.onchange = e => { const k = e.target.dataset.pv; if (k) d[k] = e.target.checked; };
  o.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const b = o.querySelector('[data-o="next"]'); if (b && !b.disabled) b.click(); } };
  o.onclick = e => {
    const b = e.target.closest('[data-o]'); if (b) { if (b.dataset.o === 'back') return go(step - 1); if (STEPS[step] === 'priv') applyPriv(); return go(step + 1); }
    const a = e.target.closest('[data-av]'); if (a) { d.av = a.dataset.av; o.querySelector('.rb-av').style.background = d.av; o.querySelectorAll('[data-av]').forEach(x => x.setAttribute('aria-pressed', x === a)); return; }
    const t = e.target.closest('[data-th]'); if (t) { d.theme = t.dataset.th; N.applyTheme(d.theme); d.wall = (N.themes[d.theme].look.wall || {}).i || 0; N.sound.play('click'); draw(); return; }
    const w = e.target.closest('[data-wl]'); if (w) { d.wall = +w.dataset.wl; N.settings.set('look.wall', { type: 'preset', i: d.wall }); o.querySelectorAll('[data-wl]').forEach(x => x.setAttribute('aria-pressed', x === w)); }
  };
  const applyPriv = () => { N.storage.setPersist(d.persist); N.settings.set('sound.sys', d.sound); N.settings.set('look.anim', d.anim); };
  async function finish() {
    const user = d.user.trim() || 'Utilisateur', host = (d.host.trim() || 'RUBBY-PC').toUpperCase().replace(/\s+/g, '-');
    N.settings.patch({ sys: { user, host, avatar: d.av } });
    for (const m of ['On installe tes applications…', 'On règle les dernières finitions…', 'Bienvenue dans Rubby OS.']) { await wait(1100); const p = q('rbPrep'); if (p) p.textContent = m; }
    await wait(900); N.storage.set('setup', true); o.classList.add('rb-out'); N.sound.play('startup'); await wait(500); o.hidden = true; o.className = 'nv-over'; o.onclick = o.oninput = o.onchange = o.onkeydown = null;
    if (skin() === 'systeme') sysPopup('NOTIFICATION', `<p class="rb-big">Inscription terminée.</p><p>Bienvenue, <b>${esc(user)}</b>. Le Système t’a attribué tes premières quêtes.</p>${questHTML()}`, 'Accepter');
    else N.notify({ title: `Bienvenue, ${user} !`, body: 'Clic droit sur le logo Rubby pour Exécuter et le Gestionnaire des tâches. Alt+R ouvre Exécuter.' });
  }
  draw();
}

/* ---------------- Mise à jour (écran plein) ---------------- */
N.updateScreen = target => updateScreen(target);
async function updateScreen(target) {
  N.wm.closeAll(); N.shell.closeMenus(); N.shell.toggleStart(false);
  const o = N.shell.overlay(`<div class="rb-upd"><div class="rb-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle class="v" cx="60" cy="60" r="52" pathLength="100"/></svg><b id="rbUp">0 %</b></div><h2 id="rbUpT">Mise à jour de Rubby OS</h2><p id="rbUpS">Préparation…</p><small>Ne pas éteindre ton ordinateur. Il redémarrera plusieurs fois.</small></div>`, 'boot rb-updover');
  const phases = [[0, 'Préparation des fichiers…'], [18, 'Installation des composants système…'], [52, 'Mise à jour des applications…'], [78, 'Optimisation des performances…'], [94, 'Finalisation…']];
  for (let p = 0; p <= 100; p++) {
    await wait(p < 50 ? 55 : 40);
    const ph = phases.filter(x => x[0] <= p).pop(); q('rbUp').textContent = p + ' %'; q('rbUpS').textContent = ph[1];
    o.querySelector('circle.v').style.strokeDasharray = `${p} 100`;
  }
  q('rbUpT').textContent = 'Redémarrage…'; q('rbUpS').textContent = 'Rubby OS ' + target.v + ' « ' + target.name + ' »'; N.sound.play('update'); await wait(1300);
  N.storage.set('ver', target.v); N.storage.set('justUpdated', target.v); N.version = target.v;
  o.hidden = true; await N.shell.bootAnim(1200); N.afterBoot();
}
const curVer = () => N.storage.get('ver', '0.4.0');

/* ---------------- Applications système ---------------- */
N.app({ id: 'update', name: 'Rubby Update', icon: 'reload', color: '#e11d48', cat: 'Système', system: true, w: 640, h: 540, size: '3 Mo',
  desc: 'Mises à jour de Rubby OS, historique et réglages.',
  launch(win) {
    let st = 'idle', prog = 0, timer = 0;
    const next = () => VERSIONS.find(v => v.v > curVer() && v.size);
    const draw = () => {
      const n = next(), cur = VERSIONS.find(v => v.v === curVer()) || VERSIONS[0];
      win.body.innerHTML = `<div class="rb-updapp"><div class="rb-uh">${R.osLogo(OS, 52)}<div><h3>Rubby Update</h3><span class="nv-mut">Version installée : <b>${cur.v} « ${esc(cur.name)} »</b></span></div></div>
        <div class="nv-card rb-ucard">${
          st === 'idle' ? `<div class="rb-urow"><span>${N.ic('shield', 22)}</span><div><b>${n ? 'Rechercher des mises à jour' : 'Tu es à jour'}</b><small>Dernière vérification : ${esc(N.storage.get('lastCheck', 'jamais'))}</small></div><button class="nv-btn pri" data-u="check">Rechercher</button></div>`
          : st === 'checking' ? `<div class="rb-urow"><i class="nv-spin"></i><div><b>Recherche en cours…</b><small>Connexion au serveur de mises à jour Rubby</small></div></div>`
          : st === 'found' ? `<div class="rb-urow"><span class="rb-new">NOUVEAU</span><div><b>Rubby OS ${n.v} « ${esc(n.name)} »</b><small>${n.size} · ${esc(n.date)}</small></div><button class="nv-btn pri" data-u="dl">Télécharger et installer</button></div><ul class="rb-notes">${n.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
          : st === 'dl' ? `<div class="rb-urow"><i class="nv-spin"></i><div style="flex:1"><b>Téléchargement de ${n.v}… ${prog} %</b><i class="rb-bar"><i style="width:${prog}%"></i></i><small>${(prog * 4.12).toFixed(0)} Mo sur 412 Mo</small></div></div>`
          : st === 'ready' ? `<div class="rb-urow"><span>${N.ic('reload', 22)}</span><div><b>Prêt à installer</b><small>Le redémarrage prend environ 1 minute.</small></div><button class="nv-btn" data-u="later">Plus tard</button><button class="nv-btn pri" data-u="go">Redémarrer maintenant</button></div>`
          : `<div class="rb-urow"><span>${N.ic('shield', 22)}</span><div><b>Tu es à jour</b><small>Rubby OS ${cur.v} est la dernière version.</small></div><button class="nv-btn" data-u="check">Vérifier à nouveau</button></div>`}
        </div>
        <div class="nv-card"><h4>Réglages</h4>
          ${[['upd.auto', 'Télécharger automatiquement les mises à jour'], ['upd.gaming', 'Ne jamais redémarrer pendant un jeu ou en plein écran']].map(([p, l]) => `<div class="nv-sr"><span>${l}</span><label class="nv-tg"><input type="checkbox" data-up="${p}" ${N.settings.get(p) ? 'checked' : ''}></label></div>`).join('')}
          <div class="nv-sr"><span>Heures d’installation<small>Rubby OS installe seulement pendant cette plage.</small></span><span style="display:flex;gap:6px;align-items:center"><select data-uh="from">${[...Array(24).keys()].map(h => `<option ${N.settings.get('upd.from') === h ? 'selected' : ''} value="${h}">${h} h</option>`).join('')}</select>→<select data-uh="to">${[...Array(24).keys()].map(h => `<option ${N.settings.get('upd.to') === h ? 'selected' : ''} value="${h}">${h} h</option>`).join('')}</select></span></div></div>
        <div class="nv-card"><h4>Historique</h4>${VERSIONS.filter(v => v.v <= curVer()).reverse().map(v => `<div class="nv-sr"><span><b>${v.v} « ${esc(v.name)} »</b><small>${esc(v.notes.join(' · '))}</small></span><span class="nv-mut small">${v.v === '0.4.0' ? esc(v.date) : 'Installée'}</span></div>`).join('')}</div>
        <p class="nv-mut small">Version web : cet écran montre l’expérience de mise à jour prévue. Dans la version installable, Rubby Update installera de vraies images système, avec retour en arrière possible.</p></div>`;
    };
    win.body.addEventListener('click', async e => {
      const b = e.target.closest('[data-u]'); if (!b) return; const a = b.dataset.u;
      if (a === 'check') { st = 'checking'; draw(); await wait(1400); N.storage.set('lastCheck', new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })); st = next() ? 'found' : 'uptodate'; draw(); }
      if (a === 'dl') { st = 'dl'; prog = 0; draw(); timer = setInterval(() => { prog = Math.min(100, prog + 3 + Math.round(Math.random() * 5)); if (prog >= 100) { clearInterval(timer); st = 'ready'; N.notify({ title: 'Mise à jour prête', body: 'Redémarre pour installer Rubby OS ' + next().v + '.', app: 'update' }); } draw(); }, 160); }
      if (a === 'later') { st = 'idle'; draw(); }
      if (a === 'go') updateScreen(next());
    });
    win.body.addEventListener('change', e => { const p = e.target.dataset.up; if (p) N.settings.set(p, e.target.checked); const h = e.target.dataset.uh; if (h) N.settings.set('upd.' + h, +e.target.value); });
    win.on('close', () => clearInterval(timer));
    draw();
  } });

/* Exécuter */
const RUN = {
  cmd: ['terminal'], powershell: ['terminal'], pwsh: ['terminal'], wt: ['terminal'], terminal: ['terminal'], bash: ['terminal'],
  notepad: ['notes'], 'notepad.exe': ['notes'], write: ['notes'], calc: ['calc'], 'calc.exe': ['calc'],
  explorer: ['files'], 'explorer.exe': ['files'], taskmgr: ['taskmgr'], 'taskmgr.exe': ['taskmgr'], mstsc: ['rdp'], 'mstsc.exe': ['rdp'],
  control: ['settings', { cat: 'perso' }], 'ms-settings:': ['settings'], 'ms-settings:display': ['settings', { cat: 'display' }], 'ms-settings:sound': ['settings', { cat: 'sound' }], 'ms-settings:apps': ['settings', { cat: 'apps' }], 'ms-settings:privacy': ['settings', { cat: 'privacy' }], 'ms-settings:windowsupdate': ['update'], 'desk.cpl': ['settings', { cat: 'display' }], 'mmsys.cpl': ['settings', { cat: 'sound' }], 'appwiz.cpl': ['settings', { cat: 'apps' }], 'sysdm.cpl': ['settings', { cat: 'system' }],
  winver: ['about'], msinfo32: ['taskmgr', { tab: 'perf' }], dxdiag: ['taskmgr', { tab: 'perf' }], resmon: ['taskmgr', { tab: 'perf' }], perfmon: ['taskmgr', { tab: 'perf' }],
  store: ['store'], 'ms-windows-store:': ['store'], msedge: ['browser'], chrome: ['browser'], firefox: ['browser'], iexplore: ['browser'], mspaint: ['gallery'], wmplayer: ['media'], update: ['update'],
  '%userprofile%': ['files', { path: '/' }], documents: ['files', { path: '/Documents' }], downloads: ['files', { path: '/Téléchargements' }], shell_startup: ['files']
};
function runCmd(raw) {
  const v = raw.trim(), l = v.toLowerCase(); if (!v) return true;
  questStep('run');
  const h = N.storage.get('runHist', []).filter(x => x !== v); h.unshift(v); N.storage.set('runHist', h.slice(0, 12));
  if (/^shutdown\b/.test(l)) { if (/\/r/.test(l)) N.shell.reboot(); else if (/\/l/.test(l)) N.shell.lock(); else N.shell.shutdown(); return true; }
  if (l === 'lock' || l === 'rundll32.exe user32.dll,lockworkstation') { N.shell.lock(); return true; }
  if (/^(https?:\/\/|www\.)/.test(l) || /^[\w-]+\.(com|fr|net|org|io|dev|gg|tv)(\/.*)?$/.test(l)) { N.launch('browser', { url: /^https?:/.test(l) ? v : 'https://' + v }); return true; }
  if (l.startsWith('/') && N.vfs.exists(v)) { N.openPath(v); return true; }
  if (/^mstsc\s+\/v:/.test(l)) { N.launch('rdp', { host: v.split(/\/v:/i)[1].trim() }); return true; }
  const k = RUN[l] || RUN[l.split(/\s+/)[0]]; if (k) { N.launch(k[0], k[1]); return true; }
  const app = Object.keys(N.apps).find(id => id === l || N.apps[id].name.toLowerCase() === l); if (app) { N.launch(app); return true; }
  N.ui.dialog({ title: v, html: `<p>Rubby OS ne trouve pas « ${esc(v)} ». Vérifie que le nom est correct, puis réessaie.</p><p class="nv-mut small">Exemples : cmd, notepad, calc, explorer, taskmgr, mstsc, control, ms-settings:display, winver, dxdiag, https://…</p>` });
  N.sound.play('error'); return false;
}
N.app({ id: 'run', name: 'Exécuter', icon: 'term', color: '#334155', cat: 'Système', system: true, hidden: true, w: 440, h: 214, size: '1 Mo',
  desc: 'Ouvre un programme, un dossier, un réglage ou une adresse Internet.',
  launch(win) {
    const A = N.wm.area(); Object.assign(win.el.style, { left: A.x + 12 + 'px', top: A.y + A.h - 248 + 'px' });
    const hist = N.storage.get('runHist', []);
    win.body.innerHTML = `<form class="rb-run"><div class="rb-runh">${N.appIcon('run', 40)}<p>Tape le nom d’un programme, d’un dossier, d’un réglage ou d’une adresse Internet, et Rubby OS l’ouvrira.</p></div>
      <label class="rb-runl"><span>Ouvrir :</span><input class="nv-in" list="rbRunL" value="${esc(hist[0] || '')}" autocomplete="off" spellcheck="false" aria-label="Commande"><datalist id="rbRunL">${hist.concat(Object.keys(RUN).slice(0, 20)).map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
      <div class="rb-runb"><button type="submit" class="nv-btn pri">OK</button><button type="button" class="nv-btn" data-x>Annuler</button><button type="button" class="nv-btn" data-br>Parcourir…</button></div></form>`;
    const f = win.body.querySelector('form'), i = f.querySelector('input'); setTimeout(() => { i.focus(); i.select(); }, 30);
    f.onsubmit = e => { e.preventDefault(); if (runCmd(i.value)) win.close(); };
    f.querySelector('[data-x]').onclick = () => win.close();
    f.querySelector('[data-br]').onclick = async () => { const r = await N.ui.pick({ title: 'Parcourir' }); if (r) i.value = r; };
    f.addEventListener('keydown', e => { if (e.key === 'Escape') win.close(); });
  } });

/* Gestionnaire des tâches et Bureau à distance : js/sysapps.js */

/* ---------------- Raccourcis clavier ---------------- */
document.addEventListener('keydown', e => {
  if (!N.os || !q('nvScreen') || !N.storage.get('setup', false)) return;
  const k = e.key.toLowerCase(); if (e.altKey || e.ctrlKey || e.metaKey) N.emit('shortcut');
  if ((e.altKey || e.metaKey) && !e.ctrlKey && k === 'r') { e.preventDefault(); N.launch('run'); }
  else if (e.ctrlKey && e.shiftKey && e.key === 'Escape') { e.preventDefault(); N.launch('taskmgr'); }
  else if (e.altKey && k === 'e') { e.preventDefault(); N.launch('files'); }
  else if (e.altKey && k === 'i') { e.preventDefault(); N.launch('settings'); }
  else if (e.altKey && k === 'l') { e.preventDefault(); N.shell.lock(); }
  else if (e.altKey && k === 'd') { e.preventDefault(); N.wm.showDesktop(); }
  else if ((e.ctrlKey || e.altKey) && e.code === 'Space') { e.preventDefault(); N.shell.toggleStart(true, true); }
}, true);
const SHORTCUTS = [['Alt + R', 'Exécuter'], ['Ctrl + Maj + Échap', 'Gestionnaire des tâches'], ['Alt + E', 'Fichiers'], ['Alt + I', 'Paramètres'], ['Alt + L', 'Verrouiller'], ['Alt + D', 'Afficher le bureau'], ['Ctrl + Espace', 'Rechercher'], ['Clic droit sur le logo', 'Outils système']];

/* ---------------- Menu « outils » (clic droit sur le logo) ---------------- */
document.addEventListener('contextmenu', e => {
  const b = e.target.closest && e.target.closest('#nvStartBtn'); if (!b || !N.os) return;
  e.preventDefault(); e.stopPropagation();
  N.shell.menu(e, [{ h: 'Rubby OS' }, { l: 'Exécuter', ic: 'term', f: () => N.launch('run') }, { l: 'Gestionnaire des tâches', ic: 'grid', f: () => N.launch('taskmgr') }, { l: 'Terminal', ic: 'term', f: () => N.launch('terminal') }, { l: 'Fichiers', ic: 'folder', f: () => N.launch('files') }, { l: 'Paramètres', ic: 'gear', f: () => N.launch('settings') }, { l: 'Rubby Update', ic: 'reload', f: () => N.launch('update') }, '-', { l: 'Bureau', ic: 'desktop2', f: () => N.wm.showDesktop() }, ...N.shell.powerItems()]);
}, true);

/* ---------------- Barre de menus (style macOS) ---------------- */
N.shell.menuBar = (e, m) => {
  const w = N.wm.focused, A = w && w.app;
  const M = {
    Fichier: [{ l: 'Nouvelle fenêtre', ic: 'plus', dis: !A || A.single, f: () => N.wm.open(A.id) }, { l: 'Ouvrir Fichiers', ic: 'folder', f: () => N.launch('files') }, '-', { l: 'Fermer la fenêtre', ic: 'x', dis: !w, f: () => N.wm.close(w) }],
    'Édition': [{ l: 'Annuler', dis: true }, '-', { l: 'Couper', ic: 'cut', dis: true }, { l: 'Copier', ic: 'copy', dis: true }, { l: 'Coller', ic: 'paste', dis: true }, '-', { l: 'Rechercher…', ic: 'search', f: () => N.shell.toggleStart(true, true) }],
    Affichage: [{ l: 'Plein écran', ic: 'monitor', f: () => N.shell.fullscreen() }, { l: w && w.max ? 'Restaurer' : 'Agrandir', dis: !w, f: () => N.wm.toggleMax(w) }, '-', { l: 'Paramètres d’affichage', ic: 'gear', f: () => N.launch('settings', { cat: 'display' }) }],
    'Fenêtre': [{ l: 'Réduire', dis: !w, f: () => N.wm.minimize(w) }, { l: 'Afficher le bureau', ic: 'desktop2', f: () => N.wm.showDesktop() }, '-'].concat(N.wm.wins.map(x => ({ l: x.title, chk: x === w, f: () => N.wm.restore(x) }))),
    Aide: [{ l: 'Raccourcis clavier', ic: 'info', f: showKeys }, { l: 'À propos de Rubby OS', ic: 'info', f: () => N.launch('about') }, { l: 'Rechercher des mises à jour', ic: 'reload', f: () => N.launch('update') }]
  };
  N.shell.menu(e, M[m] || []);
};
function showKeys() { N.ui.dialog({ title: 'Raccourcis clavier', html: `<table class="nv-kv"><tbody>${SHORTCUTS.map(([k, l]) => `<tr><th><kbd>${k}</kbd></th><td>${l}</td></tr>`).join('')}</tbody></table><p class="nv-mut small">Certaines touches (Windows + R, Ctrl + Alt + Suppr) sont réservées par ton vrai système : Rubby OS web utilise Alt à la place.</p>` }); }

/* ---------------- Éteindre ---------------- */
N.shell.shutdown = async () => {
  N.wm.closeAll(); const o = N.shell.overlay(`<div class="rb-boot"><div class="rb-logo">${R.osLogo(OS, 72)}</div><small>Arrêt de Rubby OS…</small></div>`, 'boot rb-bootover'); await wait(1400);
  o.innerHTML = `<div class="rb-off"><button class="rb-pw" aria-label="Allumer">${N.ic('power', 34)}</button><small>Appuie pour allumer</small></div>`;
  o.querySelector('.rb-pw').onclick = async () => { o.hidden = true; await N.shell.bootAnim(1400); N.afterBoot(); };
};

/* ---------------- Effet loupe du Dock ---------------- */
document.addEventListener('pointermove', e => {
  const d = q('nvDock'); if (!d || !d.classList.contains('hz') || !N.settings.get('look.anim') || R.reduced) return;
  const r = d.getBoundingClientRect(), over = e.clientY > r.top - 40 && e.clientY < r.bottom + 10 && e.clientX > r.left - 40 && e.clientX < r.right + 40;
  d.querySelectorAll('.nv-tb').forEach(b => { if (!over) { b.style.removeProperty('--mag'); return; } const br = b.getBoundingClientRect(), dist = Math.abs(e.clientX - (br.left + br.width / 2)) / N.scale; b.style.setProperty('--mag', (1 + .55 * Math.max(0, 1 - dist / 130) ** 1.4).toFixed(3)); });
  d.classList.toggle('mag', over);
}, { passive: true });

/* ---------------- Démarrage ---------------- */
N.version = curVer();
const start = () => R.openOS(OS);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
}
