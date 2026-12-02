/* ==========================================================================
   RUBBY OS — effets des thèmes
   • Système : progression (niveau, XP, statistiques), fenêtre « Statut »,
     gains d'XP affichés, particules, raccourci dans la barre.
   • Rubby : verre liquide — reflet qui suit le curseur, éclaboussure au clic,
     rebond des icônes.
   ========================================================================== */
{
const N = window.NOVA, esc = N.esc, R = window.RT;
const skin = () => (N.settings.data && N.settings.data.look.skin) || 'rubby';
const scr = () => document.getElementById('nvScreen');

/* ---------------- Progression ---------------- */
const STATS = [['for', 'Force', 'Fichiers créés et déplacés'], ['agi', 'Agilité', 'Raccourcis clavier utilisés'], ['end', 'Endurance', 'Temps passé connecté'], ['int', 'Intelligence', 'Commandes du terminal'], ['per', 'Perception', 'Applications découvertes']];
const TITLES = [[1, 'Nouvel utilisateur'], [3, 'Explorateur du Système'], [6, 'Maître des fenêtres'], [10, 'Architecte'], [15, 'Souverain du bureau'], [25, 'Légende de Rubby OS']];
const def = () => ({ lvl: 1, xp: 0, pts: 0, st: { for: 10, agi: 10, end: 10, int: 10, per: 10 }, seen: [], since: Date.now() });
const get = () => Object.assign(def(), N.storage.get('rpg', {}));
const need = l => 80 + l * 40;
const title = l => TITLES.filter(t => t[0] <= l).pop()[1];
let floatT = 0;
N.rpg = {
  get, need, title,
  gain(xp, why, stat) {
    const r = get(); r.xp += xp; if (stat) r.st[stat] = (r.st[stat] || 10) + (Math.random() < .35 ? 1 : 0);
    let up = 0; while (r.xp >= need(r.lvl)) { r.xp -= need(r.lvl); r.lvl++; r.pts += 3; up++; }
    N.storage.set('rpg', r); N.emit('rpg', r);
    if (skin() !== 'systeme') return;
    floatXP('+' + xp + ' XP' + (why ? ' · ' + why : ''));
    if (up) { N.sound.play('quest'); N.sysPopup && N.sysPopup('NIVEAU SUPÉRIEUR', `<p class="rb-big">Niveau ${r.lvl - up} → <b>${r.lvl}</b></p><p>Titre : <b>${esc(title(r.lvl))}</b></p><p class="rb-lvl">+${up * 3} points de statistique à répartir</p><p class="nv-mut small">Ouvre « Statut » pour les attribuer.</p>`, 'Fermer'); }
  }
};
function floatXP(t) {
  const s = scr(); if (!s || N.settings.get('rpg.quiet')) return;
  const el = document.createElement('div'); el.className = 'rb-xpf'; el.textContent = t; s.appendChild(el);
  clearTimeout(floatT); setTimeout(() => el.remove(), 1800);
}
/* sources d'XP */
N.on('wm', () => {}); // (rafraîchissement géré ailleurs)
const baseLaunch = N.launch;
N.launch = (id, a) => { const r = get(), w = baseLaunch(id, a); if (w && N.apps[id] && !['run'].includes(id)) { if (!r.seen.includes(id)) { r.seen.push(id); N.storage.set('rpg', r); N.rpg.gain(15, 'Nouvelle application', 'per'); } else N.rpg.gain(2, '', 'per'); } return w; };
N.on('vfs', ({ all }) => { if (!all) { clearTimeout(N.rpg._v); N.rpg._v = setTimeout(() => N.rpg.gain(3, 'Fichiers', 'for'), 400); } });
N.on('term', () => N.rpg.gain(2, 'Commande', 'int'));
N.on('shortcut', () => N.rpg.gain(2, 'Raccourci', 'agi'));
setInterval(() => { if (N.os && document.visibilityState === 'visible') N.rpg.gain(5, 'Endurance', 'end'); }, 5 * 60 * 1000);

/* ---------------- Application Statut ---------------- */
N.app({ id: 'status', name: 'Statut', icon: 'user', color: '#0284c7', cat: 'Système', system: true, w: 520, h: 600, size: '1 Mo',
  desc: 'Ta fenêtre de statut : niveau, titre, XP et statistiques gagnées en utilisant Rubby OS.',
  launch(win) {
    let bat = null;
    try { navigator.getBattery && navigator.getBattery().then(b => { bat = b; draw(); b.addEventListener('levelchange', draw); }); } catch (e) {}
    const bar = (l, v, max, cls) => `<div class="rb-sbar ${cls}"><span>${l}</span><i><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i></i><b>${Math.round(v)} / ${max}</b></div>`;
    function draw() {
      const r = get(), u = N.settings.get('sys.user'), mins = Math.round((Date.now() - (N.rpg.sessionStart || Date.now())) / 60000);
      const hp = bat ? Math.round(bat.level * 100) : 100, mp = Math.max(5, 100 - N.wm.wins.length * 9);
      win.body.innerHTML = `<div class="rb-status"><header><b>STATUT</b></header>
        <div class="rb-sid"><div><small>NOM</small><b>${esc(u)}</b></div><div><small>NIVEAU</small><b class="rb-lv">${r.lvl}</b></div><div><small>TITRE</small><b>${esc(title(r.lvl))}</b></div><div><small>CLASSE</small><b>Utilisateur</b></div></div>
        ${bar('PV', hp, 100, 'hp')}${bar('PM', mp, 100, 'mp')}${bar('XP', r.xp, need(r.lvl), 'xp')}
        <p class="rb-sn">PV = batterie${bat ? '' : ' (non communiquée par le navigateur)'} · PM = mémoire libre selon les fenêtres ouvertes · Fatigue : ${mins} min de session</p>
        <div class="rb-stats">${STATS.map(([k, l, d]) => `<div class="rb-st" title="${esc(d)}"><span>${l.toUpperCase()}</span><b>${r.st[k]}</b><button data-pt="${k}" ${r.pts ? '' : 'disabled'} aria-label="Ajouter un point en ${l}">+</button></div>`).join('')}</div>
        <div class="rb-pts">Points disponibles : <b>${r.pts}</b></div>
        <label class="nv-tg rb-quiet"><input type="checkbox" data-quiet ${N.settings.get('rpg.quiet') ? 'checked' : ''}><span>Masquer les gains d’XP à l’écran</span></label></div>`;
    }
    win.body.addEventListener('click', e => { const b = e.target.closest('[data-pt]'); if (!b) return; const r = get(); if (!r.pts) return; r.pts--; r.st[b.dataset.pt]++; N.storage.set('rpg', r); N.sound.play('click'); draw(); });
    win.body.addEventListener('change', e => { if (e.target.matches('[data-quiet]')) N.settings.set('rpg.quiet', e.target.checked); });
    const off = N.on('rpg', draw), t = setInterval(draw, 30000); win.on('close', () => { off(); clearInterval(t); });
    draw();
  } });
N.rpg.sessionStart = Date.now();

/* ---------------- Particules (Système) ---------------- */
function particles() {
  const s = scr(); if (!s) return; let p = s.querySelector('.rb-parts');
  if (skin() !== 'systeme' || !N.settings.get('look.anim') || R.reduced) { if (p) p.remove(); return; }
  if (p) return; p = document.createElement('div'); p.className = 'rb-parts'; p.setAttribute('aria-hidden', 'true');
  p.innerHTML = Array.from({ length: 34 }, () => `<i style="left:${Math.random() * 100}%;animation-delay:-${(Math.random() * 14).toFixed(1)}s;animation-duration:${(9 + Math.random() * 10).toFixed(1)}s;--s:${(1 + Math.random() * 2.5).toFixed(1)}px"></i>`).join('');
  const wall = s.querySelector('#nvWall'); wall.after(p);
}
N.on('settings', () => setTimeout(particles, 30));
N.on('booted', particles);

/* ---------------- Verre liquide (Rubby) ---------------- */
document.addEventListener('pointermove', e => {
  if (skin() !== 'rubby') return; const t = e.target.closest && e.target.closest('.nv-bar,.nv-tt,.nv-start,.nv-pop,.nv-dock');
  if (!t) return; const r = t.getBoundingClientRect(); t.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%'); t.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
}, { passive: true });
document.addEventListener('pointerdown', e => {
  if (!['rubby', 'systeme'].includes(skin()) || !N.settings.get('look.anim') || R.reduced) return;
  const b = e.target.closest && e.target.closest('.nv-tb,.nv-btn,.nv-sg button,.nv-side button,.nv-ctx button,.nv-di'); if (!b || b.disabled) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, k = N.scale || 1;
  const s = document.createElement('i'); s.className = 'rb-splash'; s.style.cssText = `width:${d / k}px;height:${d / k}px;left:${(e.clientX - r.left) / k - d / k / 2}px;top:${(e.clientY - r.top) / k - d / k / 2}px`;
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
  b.classList.add('rb-splashing'); b.appendChild(s); setTimeout(() => { s.remove(); b.classList.remove('rb-splashing'); }, 600);
  const ai = b.querySelector('.nv-ai'); if (ai && skin() === 'rubby') { ai.classList.remove('rb-jelly'); void ai.offsetWidth; ai.classList.add('rb-jelly'); }
}, true);
}
