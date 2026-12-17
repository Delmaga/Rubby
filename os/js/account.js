/* ==========================================================================
   RUBBY — COMPTES, SUPPORT, RUBBY STAFF
   • Sans compte : seul le Support est accessible (ticket « je veux un compte »).
   • Les comptes sont créés par le staff (Rubby Staff) avec les applis autorisées.
   • Staff et admin : double authentification obligatoire (code à 6 chiffres
     qui change toutes les 30 s, dans l'app Codes / Mots de passe du téléphone).
   • Prise en main par le staff : la personne accepte à chaque fois.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}, WEB = !window.rubbyNative; if (!N || !window.supabase) return;  /* WEB = « PC Rubby en ligne » (navigateur / téléphone) */
  const CLOUD = window.RUBBY_CLOUD || {};
  if (!CLOUD.url || !CLOUD.anon || /__/.test(CLOUD.url)) {   /* pas encore de serveur : Rubby reste ouvert comme avant, le Support annonce sa mise en service */
    N.app({ id: 'support', name: 'Support', icon: 'box', color: '#db2777', cat: 'Système', system: true, single: true, pin: true, w: 620, h: 420, size: '1 Mo', desc: 'Demander un compte, un accès ou de l’aide au staff Rubby.',
      launch(win) { win.body.innerHTML = '<div style="padding:28px;line-height:1.6"><h2 style="margin:0 0 10px">Support Rubby</h2><p>Le support (tickets, comptes, staff) est en cours de mise en service. Il s’activera tout seul avec une prochaine mise à jour de Rubby OS.</p></div>'; } });
    return;
  }
  const esc = N.esc || (s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  /* la session est gardée par Rubby (chiffrée, partagée entre l'accueil et l'espace du compte) */
  const STORE = RN.ses ? { getItem: k => RN.ses.get(k), setItem: (k, v) => RN.ses.set(k, v), removeItem: k => RN.ses.del(k) } : undefined;
  const SKEY = (() => { try { const a = WEB && localStorage.getItem('rubby.m.active'); return a ? 'rubby-m-sb-' + a : 'rubby-account'; } catch (e) { return 'rubby-account'; } })();
  /* écrans secondaires : ils ne renouvellent JAMAIS eux-mêmes la session (sinon deux écrans utilisent le même
     jeton de renouvellement → le serveur coupe la session → Rubby redémarrait en boucle et redemandait le mot de passe).
     Ils attendent que l'écran principal l'ait renouvelée et reprennent la nouvelle. */
  const SECFETCH = N.secondary && RN.ses ? async (url, opt) => {
    if (/\/auth\/v1\/token\?grant_type=refresh_token/.test(String(url))) {
      let old = ''; try { old = JSON.parse(opt.body).refresh_token; } catch (e) {}
      for (let i = 0; i < 60; i++) {
        try { const raw = await RN.ses.get(SKEY), ss = raw && JSON.parse(raw); if (ss && ss.refresh_token && ss.refresh_token !== old && ss.expires_at * 1000 - Date.now() > 95000) return new Response(JSON.stringify(ss), { status: 200, headers: { 'content-type': 'application/json' } }); } catch (e) {}
        await new Promise(r => setTimeout(r, 500));
      }
      throw new TypeError('Failed to fetch');
    }
    return fetch(url, opt);
  } : undefined;
  const SECSTORE = N.secondary && STORE ? { getItem: STORE.getItem, setItem: () => {}, removeItem: () => {} } : STORE;
  const sb = window.supabase.createClient(CLOUD.url, CLOUD.anon, Object.assign({ auth: { persistSession: true, storageKey: SKEY, autoRefreshToken: !N.secondary, storage: SECSTORE } }, SECFETCH ? { global: { fetch: SECFETCH } } : {}));
  const DOMAIN = 'rubby-os.app';
  const fn = async (action, body) => {
    const { data: s } = await sb.auth.getSession();
    const r = await fetch(CLOUD.url + '/functions/v1/rubby-admin', { method: 'POST', headers: { 'content-type': 'application/json', apikey: CLOUD.anon, authorization: 'Bearer ' + ((s.session && s.session.access_token) || CLOUD.anon) }, body: JSON.stringify(Object.assign({ action }, body || {})) });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || 'Serveur indisponible'); return j;
  };
  N.icons.help = N.icons.help || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.7-.9 1.2M12 14.5v.01"/></svg>';
  const A = { session: null, profile: null, aal: 'aal1', next: 'aal1', ready: false };
  N.account = A; A.sb = sb;
  /* hiérarchie : Utilisateur < Helpeur < Modérateur < Administrateur ; rôles spéciaux cumulables (RH, Compta, Informatique, CVC/SAV) */
  const TEAM = ['helper', 'moderator', 'staff', 'admin'];
  const isTeam = () => A.profile && TEAM.includes(A.profile.role);
  const isStaff = () => A.profile && ['moderator', 'staff', 'admin'].includes(A.profile.role);
  const fullStaff = () => isStaff() && A.aal === 'aal2';
  const isAdmin = () => A.profile && A.profile.role === 'admin' && A.aal === 'aal2';
  const ROLE = { guest: 'Invité', user: 'Utilisateur', helper: 'Helpeur', moderator: 'Modérateur', staff: 'Modérateur', admin: 'Administrateur' };
  const SPECIAL = { rh: 'RH', compta: 'Compta', info: 'Informatique', cvc: 'CVC / SAV' };
  const SPECIAL_APP = { rh: 'rubbyrh', compta: 'rubbycompta', info: 'rubbyinfo', cvc: 'rubbycvc' };
  A.isTeam = isTeam; A.isStaff = isStaff; A.ROLE = ROLE; A.SPECIAL = SPECIAL;
  /* applis toujours permises (le Support est la seule porte d'entrée sans compte) */
  const ALWAYS = ['support', 'about', 'update', 'allumage', 'pcset', 'pcbin', 'nouveautes'];
  const PC_ONLY = ['pcfiles', 'rbsys', 'taskmgr', 'rec', 'pcterm'];
  /* modérateur, staff, admin : un bureau Rubby sans les fichiers ni les logiciels du PC, sauf les logiciels de base */
  const NOPC = ['moderator', 'staff', 'admin'];
  const BASE_PC = /discord|claude|chrome|edge|firefox|brave|opera|spotify|teams|zoom|slack|whatsapp|telegram|signal/i;
  A.basePc = BASE_PC;
  A.allowed = id => {
    if (ALWAYS.includes(id)) return true;
    const p = A.profile; if (!p || p.role === 'guest' || !p.active) return false;
    if (TEAM.includes(p.role) && A.aal !== 'aal2') return false;
    /* retirés : Rubby Cloud et Messages ; Mon espace seulement pour l’équipe ou un rôle d’employé */
    if (id === 'rubbycloud' || id === 'messages') return false;
    if (id === 'rubbymoi') return TEAM.includes(p.role) || (p.specials || []).length > 0;
    if (id === 'rubbymail') return true;
    if (id === 'rubbyia') return true;
    if (id === 'rubbysecu') return !WEB && !NOPC.includes(p.role);
    if (id === 'rubbystaff') return isStaff();
    const app = N.apps[id];
    /* applis métier : selon les rôles spéciaux (l'admin a tout) */
    const sp = Object.entries(SPECIAL_APP).find(([, a]) => a === id); if (sp) return p.role === 'admin' || (p.specials || []).includes(sp[0]);
    const apps = p.apps || [];
    /* modérateur, staff, admin : pas de fichiers du PC ; seulement les logiciels de base (Discord, Claude, navigateurs…) */
    if (NOPC.includes(p.role)) { if (id === 'pcfiles') return !WEB; /* ses propres vrais fichiers (espace séparé, pas ceux du PC) */ if (PC_ONLY.includes(id) || ['terminal', 'run', 'code', 'rdp', 'mail'].includes(id)) return false; if (app && app.pc) return BASE_PC.test(app.name || '') || apps.includes('pc:' + id); if (p.role === 'admin') return true; }
    /* utilisateur et helpeur : tout leur PC (bureau Windows, explorateur, tous les logiciels et jeux) */
    if (app && app.pc) return true;
    if (PC_ONLY.includes(id)) return !WEB;
    if (p.role === 'admin') return true;
    if (apps.includes('*')) return true;
    return apps.includes(id);
  };
  /* les applis non autorisées disparaissent des menus, du bureau et de la recherche */
  { const baseEn = N.isEnabled; N.isEnabled = id => baseEn(id) && (!A.ready || A.allowed(id)); }
  /* PC en ligne (téléphone, casque) : un bouton toujours visible pour revenir à Rubby Mobile */
  if (WEB && !document.getElementById('rbWebBack')) { const b = document.createElement('button'); b.id = 'rbWebBack'; b.textContent = '‹ Rubby Mobile'; b.setAttribute('aria-label', 'Retour à Rubby Mobile');
    b.style.cssText = 'position:fixed;left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));z-index:2147483000;background:rgba(20,10,22,.78);color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:14px;padding:8px 12px;font:600 13px -apple-system,system-ui,sans-serif;backdrop-filter:blur(8px)';
    b.onclick = () => { location.href = '../'; }; document.body.appendChild(b); }
  N.on('account', () => { try { if (!N.secondary && RN.acct && RN.acct.role) RN.acct.role(A.profile && A.profile.active ? A.profile.role : null); } catch (e) {} window.RUBBY_NO_PC = !A.profile;   /* staff : bureau et explorateur sur ses propres fichiers (le cœur de Rubby OS les isole de ceux du PC) */ try { N.emit('apps'); N.shell.renderBar(); N.shell.renderDesk(); } catch (e) {} });

  const ACC = RN.acct ? RN.acct.account : null;   /* espace de compte ouvert sur ce PC (null = accueil) */
  A.space = ACC;
  async function refresh() {
    const { data } = await sb.auth.getSession(); A.session = data.session; A.profile = null; A.offline = false;
    if (A.session) {
      const { data: p, error } = await sb.from('accounts').select('*').eq('id', A.session.user.id).maybeSingle();
      if (error) { A.offline = true; try { A.profile = JSON.parse(localStorage.getItem('rubby.acct.profile') || 'null'); } catch (e) {} if (A.profile && A.profile.id !== A.session.user.id) A.profile = null; }
      else { A.profile = p || null; try { localStorage.setItem('rubby.acct.profile', JSON.stringify(p || null)); } catch (e) {} }
      try { const { data: l } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); A.aal = l.currentLevel; A.next = l.nextLevel; } catch (e) { A.aal = 'aal1'; }
      if (A.offline && A.profile) A.aal = 'aal2';
      const ok = A.profile && A.profile.active && A.profile.role !== 'guest' && (!isTeam() || A.aal === 'aal2');
      if (!N.secondary && RN.acct) {
        /* compte désactivé/supprimé (réponse sûre du serveur) : déconnexion */
        if (!error && (!p || !p.active)) { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); if (ACC) { RN.acct.leave(); } A.session = null; A.profile = null; }
        /* connecté et vérifié, mais pas dans son espace : Rubby redémarre dans l'espace de ce compte */
        else if (ok && ACC !== A.session.user.id) {
          try { if (gateEl) gateEl.innerHTML = '<div class="rba-card"><div class="rba-logo">R</div><h2>Ouverture de ton espace…</h2><p>Rubby redémarre avec ton compte.</p></div>'; } catch (e) {}
          if (await RN.acct.enter(A.session.user.id)) return;
        }
      }
    } /* session perdue dans son espace : on reste dans l'espace et on redemande la connexion ICI (plus de redémarrage) */
    A.ready = true; N.emit('account', A); gate();
  }
  A.refresh = refresh;
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' || ev === 'SIGNED_IN' || ev === 'MFA_CHALLENGE_VERIFIED') setTimeout(refresh, 50); });

  /* ---------- verrou des applis ---------- */
  const baseLaunch = N.launch;
  N.launch = (id, args) => {
    if (!A.ready || A.allowed(id)) return baseLaunch(id, args);
    N.notify({ title: 'Accès refusé', body: A.profile && A.profile.role !== 'guest' ? `Ton compte n’a pas accès à « ${N.appName ? N.appName(id) : id} ». Demande-le au support.` : 'Connecte-toi avec le compte que le staff Rubby t’a donné. Sans compte, seul le Support est ouvert.', app: 'support' });
  };

  /* ---------- écran d'accueil (verrou) ---------- */
  let gateEl = null;
  function gateNeeded() {
    if (!A.ready) return true;
    if (!A.profile || !A.profile.active) return true;
    if (A.profile.role === 'guest') return true;
    if (isTeam() && A.aal !== 'aal2') return true;
    return false;
  }
  function gate() {
    const need = gateNeeded();
    if (!need) { if (gateEl) { gateEl.remove(); gateEl = null; } return; }
    const host = document.getElementById('nvScreen') || document.body;
    if (!gateEl) { gateEl = document.createElement('div'); gateEl.className = 'rba-gate'; host.appendChild(gateEl); }
    if (N.secondary) { gateEl.innerHTML = `<div class="rba-card"><div class="rba-logo">R</div><h2>Rubby OS</h2><p>Connecte-toi sur l’écran principal.</p></div>`; return; }
    const mode = A.session && A.profile && isTeam() && A.aal !== 'aal2' ? 'mfa:' + A.profile.id : A.session && A.profile && A.profile.role === 'guest' ? 'guest:' + A.profile.id : 'login';
    if (gateEl.dataset.mode === mode || (/^(recover|admin)$/.test(gateEl.dataset.mode || '') && mode === 'login')) return; gateEl.dataset.mode = mode;
    if (mode.startsWith('mfa')) return drawMfa();
    if (mode.startsWith('guest')) return drawGuest();
    drawLogin();
  }
  const quitBtn = WEB ? '<button class="nv-btn sm rba-quit" data-a="quit">Retour à Rubby Mobile</button>' : '<button class="nv-btn sm rba-quit" data-a="quit">Quitter Rubby OS</button>';
  async function drawLogin(msg, mode) {
    const first = false; /* le lien « premier démarrage » est ajusté après coup : l'écran s'affiche tout de suite, sans attendre le serveur */
    const boot = mode === 'admin', rec = mode === 'recover';
    let lastLogin = ''; try { lastLogin = localStorage.getItem('rubby.acct.lastLogin') || ''; } catch (e) {}
    let lastName = ''; try { const pr = JSON.parse(localStorage.getItem('rubby.acct.profile') || 'null'); if (pr && pr.login === lastLogin) lastName = pr.display_name || ''; } catch (e) {}
    if (boot || rec) gateEl.dataset.mode = mode;
    gateEl.innerHTML = `<div class="rba-card">
      <div class="rba-logo">R</div><h2>${boot ? 'Créer le compte administrateur' : rec ? 'Récupérer le compte administrateur' : 'Connexion à Rubby OS'}</h2>
      ${boot ? `<p>Il faut le <b>code d’installation admin</b>. Le compte est en ligne : il n’est lié à aucun PC.</p>
        <input class="nv-in" data-f="setup" placeholder="Code d’installation (XXXX-XXXX-XXXX-XXXX)" autocomplete="off">
        <input class="nv-in" data-f="name" placeholder="Ton nom" autocomplete="name">
        <input class="nv-in" data-f="login" placeholder="Identifiant (ex. delmaga)" autocomplete="username" autocapitalize="off">
        <input class="nv-in" data-f="pw" type="password" placeholder="Mot de passe (10 caractères min., lettres + chiffres)" autocomplete="new-password">
        <input class="nv-in" data-f="pw2" type="password" placeholder="Confirme le mot de passe" autocomplete="new-password">
        <button class="nv-btn pri" data-a="boot">Créer le compte administrateur</button><button class="nv-btn" data-a="back">Retour</button>`
      : rec ? `<p>Avec le <b>code d’installation admin</b>, tu choisis un nouveau mot de passe. Ton identifiant s’affichera et tu relieras de nouveau ton app de codes.</p>
        <input class="nv-in" data-f="setup" placeholder="Code d’installation (XXXX-XXXX-XXXX-XXXX)" autocomplete="off">
        <input class="nv-in" data-f="pw" type="password" placeholder="Nouveau mot de passe" autocomplete="new-password">
        <input class="nv-in" data-f="pw2" type="password" placeholder="Confirme le mot de passe" autocomplete="new-password">
        <button class="nv-btn pri" data-a="recover">Valider</button><button class="nv-btn" data-a="back">Retour</button>`
      : `<p>${lastName ? 'Bon retour, <b>' + esc(lastName) + '</b> !' : 'Entre l’identifiant et le mot de passe donnés par le staff Rubby.'}</p>
        <input class="nv-in" data-f="login" placeholder="Identifiant" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(lastLogin)}">
        <div class="rba-pw"><input class="nv-in" data-f="pw" type="password" placeholder="Mot de passe" autocomplete="current-password"><button type="button" class="rba-eye" data-a="eye" aria-label="Afficher le mot de passe" title="Afficher / cacher">👁</button></div>
        <p class="rba-caps" hidden>Majuscules activées (Verr. Maj)</p>
        <button class="nv-btn pri" data-a="login">Se connecter</button>
        <div class="rba-or">pas encore de compte ?</div>
        <button class="nv-btn" data-a="support">Ouvrir le Support</button>
        <p class="rba-small">Écris au support pour demander un compte : le staff te répond ici et crée ton accès.</p>
        ${first ? '<button class="nv-btn sm rba-link" data-a="admin">Premier démarrage : créer le compte administrateur</button>' : '<button class="nv-btn sm rba-link" data-a="recov">Compte administrateur : mot de passe oublié</button>'}`}
      <p class="rba-err" ${msg ? '' : 'hidden'}>${esc(msg || '')}</p>${quitBtn}</div>`;
    { const clk = document.createElement('div'); clk.className = 'rba-clock'; gateEl.prepend(clk); const tick = () => { if (!clk.isConnected) return clearInterval(tk); const d = new Date(); clk.innerHTML = `<b>${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</b><span>${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>`; }; const tk = setInterval(tick, 1000); tick(); }
    setTimeout(() => { const i = gateEl.querySelector(lastLogin ? '[data-f="pw"]' : '[data-f="login"],[data-f="setup"]'); try { i && i.focus(); } catch (e) {} }, 60);
    { const pw = gateEl.querySelector('[data-f="pw"]'), caps = gateEl.querySelector('.rba-caps'); if (pw && caps) { const c = e => { try { caps.hidden = !e.getModifierState('CapsLock'); } catch (x) {} }; pw.addEventListener('keyup', c); pw.addEventListener('keydown', c); } }
    if (!boot && !rec) fn('has_admin').then(r => { if (r && !r.has) { const l = gateEl.querySelector('[data-a="recov"]'); if (l) { l.dataset.a = 'admin'; l.textContent = 'Premier démarrage : créer le compte administrateur'; } } }).catch(() => {});
    const f = k => (gateEl.querySelector(`[data-f="${k}"]`) || {}).value || '';
    gateEl.onkeydown = e => { if (e.key === 'Enter') { const b = gateEl.querySelector('[data-a="login"],[data-a="boot"],[data-a="recover"]'); b && b.click(); } };
    gateEl.onclick = async e => {
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a; const err = m => { const p = gateEl.querySelector('.rba-err'); p.hidden = !m; p.textContent = m || ''; };
      if (k === 'quit') return WEB ? (location.href = '../') : RN.quit ? RN.quit() : window.close();
      if (k === 'admin') return drawLogin('', 'admin');
      if (k === 'recov') return drawLogin('', 'recover');
      if (k === 'back') { gateEl.dataset.mode = 'login'; return drawLogin(); }
      if (k === 'eye') { const pw = gateEl.querySelector('[data-f="pw"]'); if (pw) { pw.type = pw.type === 'password' ? 'text' : 'password'; pw.focus(); } return; }
      a.disabled = true;
      try {
        if (k === 'boot') { if (f('pw') !== f('pw2')) throw new Error('Les deux mots de passe sont différents'); await fn('bootstrap', { setup: f('setup'), login: f('login').toLowerCase(), display_name: f('name'), password: f('pw') }); gateEl.dataset.mode = ''; const { error } = await sb.auth.signInWithPassword({ email: f('login').toLowerCase().trim() + '@' + DOMAIN, password: f('pw') }); if (error) throw error; }
        if (k === 'recover') { if (f('pw') !== f('pw2')) throw new Error('Les deux mots de passe sont différents'); const r = await fn('recover', { setup: f('setup'), password: f('pw') }); await N.ui.dialog({ title: 'Compte récupéré', html: `<p>Ton identifiant est : <b style="font-size:18px;user-select:all">${esc(r.login)}</b></p><p class="nv-mut">Note-le. Ensuite : supprime l’ancienne entrée « Rubby OS » de ton app de codes et scanne le nouveau QR code.</p>` }); gateEl.dataset.mode = ''; const { error } = await sb.auth.signInWithPassword({ email: r.email, password: f('pw') }); if (error) throw error; }
        if (k === 'login') { const login = f('login').trim().toLowerCase(); a.textContent = 'Connexion…'; if (!login || !f('pw')) throw new Error('Identifiant et mot de passe'); const { error } = await sb.auth.signInWithPassword({ email: login + '@' + DOMAIN, password: f('pw') }); if (error) throw new Error(/invalid/i.test(error.message) ? 'Identifiant ou mot de passe incorrect' : /fetch/i.test(error.message) ? 'Pas de connexion à Internet' : error.message); try { localStorage.setItem('rubby.acct.lastLogin', login); } catch (x) {} }
        if (k === 'support') { const name = await N.ui.prompt('Support', 'Ton prénom (pour que le staff sache qui tu es)', ''); if (name == null) return; const g = await fn('guest', { name }); const { error } = await sb.auth.signInWithPassword({ email: g.email, password: g.password }); if (error) throw error; }
      } catch (x) { err(String(x.message || x)); } finally { a.disabled = false; if (k === 'login' && a.isConnected) a.textContent = 'Se connecter'; }
    };
  }
  function drawGuest() {
    gateEl.innerHTML = `<div class="rba-wide"><header><div class="rba-logo sm">R</div><b>Support Rubby</b><span>Tu n’as pas encore de compte : explique ta demande, le staff te répond ici.</span><button class="nv-btn sm" data-a="out">J’ai un compte</button>${quitBtn}</header><div class="rba-sup"></div></div>`;
    renderSupport(gateEl.querySelector('.rba-sup'));
    gateEl.onclick = async e => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'quit') return RN.quit && RN.quit(); if (a.dataset.a === 'out') { await sb.auth.signOut(); } };
  }
  async function drawMfa(msg) {
    let factors = []; try { const { data } = await sb.auth.mfa.listFactors(); factors = (data && data.totp || []).filter(f => f.status === 'verified'); } catch (e) {}
    if (!factors.length) {
      /* première fois : on relie l'app de codes du téléphone */
      let en = null; try { try { const { data: all } = await sb.auth.mfa.listFactors(); for (const x of (all && all.all || []).filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: x.id }); } catch (e) {} const r = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'Rubby OS', friendlyName: 'Rubby ' + Date.now().toString(36) }); if (r.error) throw r.error; en = r.data; } catch (x) { gateEl.innerHTML = `<div class="rba-card"><p class="rba-err">${esc(x.message || x)}</p><button class="nv-btn" data-a="out">Se déconnecter</button></div>`; gateEl.onclick = () => A.signOut(); return; }
      gateEl.innerHTML = `<div class="rba-card"><div class="rba-logo">🔐</div><h2>Double authentification</h2>
        <p>Les comptes staff et admin sont protégés par un code à 6 chiffres qui change toutes les 30 secondes.</p>
        <ol class="rba-steps"><li>Sur ton iPhone : ouvre l’app <b>Mots de passe</b> (ou Google Authenticator) › <b>Codes</b> › <b>+</b>, puis scanne ce QR code.</li><li>Tape le code à 6 chiffres affiché.</li></ol>
        <div class="rba-qr">${(() => { try { const q = qrcode(0, 'L'); q.addData(en.totp.uri); q.make(); return q.createSvgTag({ cellSize: 6, margin: 4, scalable: true }); } catch (e) { return en.totp.qr_code ? `<img src="${en.totp.qr_code}" alt="QR code">` : ''; } })()}</div><small class="rba-small">Le QR code ne passe pas ? Dans l’app de codes : <b>Saisir une clé</b>, nom « Rubby », clé : <b style="user-select:all;font-size:15px;letter-spacing:.05em">${esc(en.totp.secret)}</b>, type <b>basé sur l’heure</b></small>
        <input class="nv-in rba-code" data-f="code" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code">
        <button class="nv-btn pri" data-a="ok">Valider</button><button class="nv-btn" data-a="out">Se déconnecter</button><p class="rba-err" ${msg ? '' : 'hidden'}>${esc(msg || '')}</p></div>`;
      gateEl.onclick = async e => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'out') return A.signOut();
        const code = gateEl.querySelector('[data-f="code"]').value.trim(); const r = await sb.auth.mfa.challengeAndVerify({ factorId: en.id, code }); if (r.error) { const p = gateEl.querySelector('.rba-err'); p.hidden = false; p.textContent = 'Code incorrect, réessaie avec le code actuel.'; } else refresh(); };
      return;
    }
    gateEl.innerHTML = `<div class="rba-card"><div class="rba-logo">🔐</div><h2>Code de sécurité</h2><p>Bonjour ${esc(A.profile.display_name)}. Tape le code à 6 chiffres de ton app de codes (il change toutes les 30 s).</p>
      <input class="nv-in rba-code" data-f="code" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code"><button class="nv-btn pri" data-a="ok">Valider</button><button class="nv-btn" data-a="out">Se déconnecter</button><p class="rba-err" ${msg ? '' : 'hidden'}>${esc(msg || '')}</p></div>`;
    const inp = gateEl.querySelector('[data-f="code"]'); setTimeout(() => inp.focus(), 50);
    const go = async () => { const r = await sb.auth.mfa.challengeAndVerify({ factorId: factors[0].id, code: inp.value.trim() }); if (r.error) { const p = gateEl.querySelector('.rba-err'); p.hidden = false; p.textContent = 'Code incorrect.'; inp.value = ''; } else refresh(); };
    inp.oninput = () => { if (/^\d{6}$/.test(inp.value)) go(); };
    gateEl.onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'out') A.signOut(); else go(); };
  }
  A.signOut = async () => { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); try { localStorage.removeItem('rubby.acct.profile'); if (WEB) { N.storage.set('vfs', null); N.storage.set('vfs.ts', 0); } } catch (e) {} if (WEB) return location.reload(); if (ACC) RN.acct.leave(); else refresh(); };

  /* ---------- SUPPORT (tickets + discussion en direct) ---------- */
  const CATS = { compte: 'Demande de compte', acces: 'Accès à une appli', bug: 'Problème / bug', question: 'Question', autre: 'Autre' };
  const ST = { open: 'Nouveau', answered: 'Répondu', waiting: 'En attente du staff', closed: 'Fermé' };
  async function renderSupport(el, staffView) {
    let cur = null, chan = null;
    const list = async () => {
      if (chan) { sb.removeChannel(chan); chan = null; } cur = null;
      const { data } = await sb.from('tickets').select('*').order('updated_at', { ascending: false }).limit(staffView ? 200 : 50);
      el.innerHTML = `<div class="rba-sbar"><b>${staffView ? 'Tous les tickets' : 'Mes demandes'}</b>${staffView ? '' : '<button class="nv-btn pri sm" data-x="new">Nouvelle demande</button>'}</div>
        <div class="rba-tl">${(data || []).length ? data.map(t => `<button class="rba-t" data-t="${t.id}"><b>${esc(t.subject)}</b><small>${esc(CATS[t.category] || t.category)}${staffView && t.contact_name ? ' · ' + esc(t.contact_name) : ''} · ${new Date(t.updated_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small><i class="st-${t.status}">${ST[t.status]}</i></button>`).join('') : `<p class="nv-mut">${staffView ? 'Aucun ticket.' : 'Aucune demande pour l’instant. Clique sur « Nouvelle demande ».'}</p>`}</div>`;
    };
    const open = async id => {
      cur = id; const { data: t } = await sb.from('tickets').select('*').eq('id', id).single(); if (!t) return list();
      const { data: msgs } = await sb.from('ticket_messages').select('*').eq('ticket_id', id).order('id');
      el.innerHTML = `<div class="rba-sbar"><button class="nv-btn sm" data-x="back">‹ Retour</button><b>${esc(t.subject)}</b><i class="st-${t.status}">${ST[t.status]}</i>
          ${staffView ? `${isAdmin() ? `<button class="nv-btn sm" data-x="convert" ${t.status === 'closed' ? 'disabled' : ''}>Créer son compte</button>` : ''}<button class="nv-btn sm" data-x="close">${t.status === 'closed' ? 'Rouvrir' : 'Fermer'}</button>` : (t.status !== 'closed' ? '<button class="nv-btn sm" data-x="close">Fermer la demande</button>' : '')}</div>
        <div class="rba-chat">${(msgs || []).map(m => `<div class="rba-m ${m.from_staff ? 'staff' : 'me'}${(m.sender === A.session.user.id) ? ' mine' : ''}"><small>${m.from_staff ? 'Staff Rubby' : esc(t.contact_name || 'Utilisateur')} · ${new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small><p>${esc(m.body)}</p></div>`).join('')}</div>
        ${t.status === 'closed' && !staffView ? '<p class="nv-mut">Demande fermée.</p>' : `<div class="rba-send"><textarea class="nv-in" rows="2" placeholder="Écris ton message…"></textarea><button class="nv-btn pri" data-x="send">Envoyer</button></div>`}`;
      const box = el.querySelector('.rba-chat'); box.scrollTop = box.scrollHeight;
      if (chan) sb.removeChannel(chan);
      chan = sb.channel('t-' + id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ticket_messages', filter: 'ticket_id=eq.' + id }, () => { if (cur === id) open(id); }).subscribe();
      el._t = t;
    };
    el.onclick = async e => {
      const t = e.target.closest('[data-t]'); if (t) return open(t.dataset.t);
      const x = e.target.closest('[data-x]'); if (!x) return; const k = x.dataset.x;
      if (k === 'back') return list();
      if (k === 'new') {
        el.innerHTML = `<div class="rba-sbar"><button class="nv-btn sm" data-x="back">‹ Retour</button><b>Nouvelle demande</b></div>
          <div class="rba-form"><label class="nv-lbl">Type<select class="nv-in" data-f="cat">${Object.entries(CATS).map(([k, l]) => `<option value="${k}" ${A.profile && A.profile.role === 'guest' && k === 'compte' ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="nv-lbl">Sujet<input class="nv-in" data-f="sub" maxlength="140" placeholder="${A.profile && A.profile.role === 'guest' ? 'Je voudrais un compte Rubby' : 'En quelques mots'}"></label>
          <label class="nv-lbl">Explique ta demande<textarea class="nv-in" data-f="msg" rows="6" maxlength="4000" placeholder="Ce que tu veux faire, ce qui ne marche pas…"></textarea></label>
          <p class="nv-mut">Pas de demande par téléphone : tout se fait ici, par écrit.</p><button class="nv-btn pri" data-x="create">Envoyer au support</button></div>`;
        return;
      }
      if (k === 'create') {
        const g = s => el.querySelector(`[data-f="${s}"]`).value.trim(); const sub = g('sub') || (A.profile && A.profile.role === 'guest' ? 'Je voudrais un compte Rubby' : ''), msg = g('msg');
        if (sub.length < 2 || !msg) return N.notify({ title: 'Support', body: 'Écris un sujet et un message.' });
        let pc = ''; try { pc = (await RN.info()).host; } catch (e) {}
        const { data: t, error } = await sb.from('tickets').insert({ subject: sub, category: g('cat'), contact_name: A.profile ? A.profile.display_name : '', pc_name: pc }).select().single();
        if (error) return N.notify({ title: 'Support', body: error.message });
        await sb.from('ticket_messages').insert({ ticket_id: t.id, body: msg });
        N.notify({ title: 'Support', body: 'Demande envoyée. Le staff te répond ici (tu seras prévenu).', app: 'support' });
        return open(t.id);
      }
      if (k === 'send') { const ta = el.querySelector('textarea'); const body = ta.value.trim(); if (!body) return; x.disabled = true; const { error } = await sb.from('ticket_messages').insert({ ticket_id: cur, body, from_staff: !!staffView }); x.disabled = false; if (error) return N.notify({ title: 'Support', body: error.message }); ta.value = ''; return open(cur); }
      if (k === 'close') { const t0 = el._t; await sb.from('tickets').update({ status: t0.status === 'closed' ? 'waiting' : 'closed' }).eq('id', cur); return open(cur); }
      if (k === 'convert') { const t0 = el._t; return staffNewUser({ fromGuest: t0.owner, name: t0.contact_name, after: () => open(cur) }); }
    };
    list();
  }
  A.renderSupport = renderSupport;

  N.app({ id: 'support', name: 'Support', icon: 'help', color: '#db2777', cat: 'Système', system: true, single: true, pin: true, w: 760, h: 620, size: '1 Mo', desc: 'Demander un compte, un accès ou de l’aide au staff Rubby (par écrit).',
    launch(win) { win.body.innerHTML = '<div class="rba-sup rba-in"></div>'; renderSupport(win.body.firstChild, !!(isTeam() && A.aal === 'aal2')); } });

  /* ==========================================================================
     RUBBY STAFF — console de gestion (staff / admin)
     ========================================================================== */
  const APPS_PICK = [['*', 'Toutes les applis'], ['pcapps', 'Applis et jeux du PC'], ['files', 'Fichiers'], ['pcfiles', 'Explorateur'], ['browser', 'Navigateur'], ['store', 'Boutique'], ['settings', 'Paramètres'], ['mail', 'Mail'], ['messages', 'Messages'], ['library', 'Bibliothèque'], ['rubbylite', 'Rubby Lite'], ['rubbylink', 'Téléphone'], ['notes', 'Bloc-notes'], ['calc', 'Calculatrice'], ['media', 'Lecteur multimédia'], ['gallery', 'Galerie'], ['paint', 'Paint'], ['code', 'Rubby Code'], ['terminal', 'Terminal'], ['taskmgr', 'Gestionnaire des tâches'], ['games', 'Jeux'], ['clock', 'Horloge'], ['youtube', 'YouTube']];
  async function staffNewUser(o) {
    o = o || {};
    const html = `<div class="rba-form">
      <label class="nv-lbl">Nom affiché<input class="nv-in" data-f="name" value="${esc(o.name || '')}"></label>
      <label class="nv-lbl">Identifiant de connexion<input class="nv-in" data-f="login" placeholder="ex. lucas.m" autocapitalize="off"></label>
      <label class="nv-lbl">Mot de passe <small>(vide = généré)</small><input class="nv-in" data-f="pw" placeholder="10 caractères min., lettres + chiffres"></label>
      <label class="nv-lbl">Rôle<select class="nv-in" data-f="role"><option value="user">Utilisateur</option><option value="helper">Helpeur (Support seulement)</option><option value="moderator">Modérateur</option><option value="admin">Administrateur</option></select></label>
      <div class="nv-lbl">Rôles spéciaux</div><div class="rba-apps rba-spec">${Object.entries(SPECIAL).map(([k, l]) => `<label><input type="checkbox" value="${k}"> ${l}</label>`).join('')}</div>
      <div class="nv-lbl">Applis autorisées</div><div class="rba-apps">${APPS_PICK.map(([k, l]) => `<label><input type="checkbox" value="${k}" ${['files', 'browser', 'settings', 'pcapps'].includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div></div>`;
    const r = await N.ui.dialog({ title: o.fromGuest ? 'Créer le compte de cette personne' : 'Nouveau compte', html, wide: true, buttons: [{ l: 'Annuler', v: null }, { l: 'Créer', pri: true, v: el => ({ name: el.querySelector('[data-f="name"]').value, login: el.querySelector('[data-f="login"]').value, pw: el.querySelector('[data-f="pw"]').value, role: el.querySelector('[data-f="role"]').value, apps: [...el.querySelectorAll('.rba-apps:not(.rba-spec) input:checked')].map(i => i.value), specials: [...el.querySelectorAll('.rba-spec input:checked')].map(i => i.value) }) }] });
    if (!r) return;
    try {
      const res = await fn(o.fromGuest ? 'convert' : 'create', { id: o.fromGuest, login: r.login, display_name: r.name, password: r.pw || undefined, role: r.role, apps: r.apps, specials: r.specials });
      await N.ui.dialog({ title: 'Compte créé', html: `<p>Donne ces informations à la personne (elles ne seront plus affichées) :</p><table class="rba-cred"><tr><td>Identifiant</td><td><b style="user-select:all">${esc(res.login)}</b></td></tr><tr><td>Mot de passe</td><td><b style="user-select:all">${esc(res.password)}</b></td></tr></table><p class="nv-mut">Elle se connecte sur l’écran d’accueil de Rubby OS. Conseille-lui de garder ce mot de passe pour elle.</p>`, buttons: [{ l: 'Copier', v: 'c' }, { l: 'OK', v: true, pri: true }] }).then(v => { if (v === 'c') navigator.clipboard.writeText(`Identifiant : ${res.login}\nMot de passe : ${res.password}`); });
      o.after && o.after();
    } catch (x) { N.notify({ title: 'Rubby Staff', body: String(x.message || x) }); }
  }

  const TABS = [['dash', 'Tableau de bord', 'grid'], ['tickets', 'Tickets', 'help'], ['users', 'Utilisateurs', 'user'], ['devices', 'Appareils', 'desktop'], ['notify', 'Notifications', 'bell'], ['staff', 'Staff', 'shield'], ['audit', 'Journal', 'note'], ['admin', 'Admin', 'lock'], ['guide', 'Mode d’emploi', 'info']];
  N.app({ id: 'rubbystaff', name: 'Rubby Staff', icon: 'shield', color: '#7c3aed', cat: 'Système', system: true, single: true, w: 1180, h: 740, size: '2 Mo', desc: 'Console du staff : comptes, accès, tickets, appareils, prise en main, journal.',
    launch(win, args) {
      let tab = (args && args.tab) || 'dash';
      win.body.innerHTML = `<div class="rbs2"><nav>${TABS.map(([k, l, ic]) => `<button data-tab="${k}">${N.ic ? N.ic(ic, 16) : ''}<span>${l}</span></button>`).join('')}<div class="rbs2-me"></div></nav><main></main></div>`;
      const main = win.body.querySelector('main'), nav = win.body.querySelector('nav');
      const go = async k => { tab = k; nav.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === k)); nav.querySelector('[data-tab="admin"]').hidden = !isAdmin(); main.innerHTML = '<p class="nv-mut">Chargement…</p>'; try { await VIEWS[k](main); } catch (x) { main.innerHTML = `<p class="rba-err">${esc(x.message || x)}</p>`; } };
      nav.querySelector('.rbs2-me').innerHTML = A.profile ? `<b>${esc(A.profile.display_name)}</b><small>${ROLE[A.profile.role]} · 🔐 2FA</small><button class="nv-btn sm" data-out>Se déconnecter</button>` : '';
      nav.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); if (e.target.closest('[data-out]')) A.signOut(); });
      if (!fullStaff()) { main.innerHTML = '<p class="nv-mut">Réservé au staff connecté avec la double authentification.</p>'; return; }
      go(tab);
    } });
  const online = d => Date.now() - new Date(d.last_seen).getTime() < 150000;
  const when = t => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const VIEWS = {
    async dash(m) {
      const [u, d, t, a] = await Promise.all([sb.from('accounts').select('id,role,active'), sb.from('devices').select('*'), sb.from('tickets').select('id,status,subject,updated_at').order('updated_at', { ascending: false }), sb.from('audit').select('*').order('id', { ascending: false }).limit(8)]);
      const users = u.data || [], devs = d.data || [], tks = t.data || [];
      const k = (n, l, s) => `<div class="rbs2-k"><b>${n}</b><span>${l}</span>${s ? `<small>${s}</small>` : ''}</div>`;
      m.innerHTML = `<h2>Tableau de bord</h2><div class="rbs2-ks">${k(users.filter(x => x.role !== 'guest').length, 'comptes', users.filter(x => !x.active).length + ' désactivé(s)')}${k(devs.filter(online).length, 'PC en ligne', devs.length + ' PC connus')}${k(tks.filter(x => x.status !== 'closed').length, 'tickets ouverts', tks.filter(x => x.status === 'waiting' || x.status === 'open').length + ' attendent une réponse')}${k(users.filter(x => x.role === 'guest').length, 'invités', 'personnes sans compte')}</div>
        <div class="rbs2-2"><section><h3>Tickets récents</h3>${tks.slice(0, 8).map(x => `<div class="rbs2-row"><b>${esc(x.subject)}</b><i class="st-${x.status}">${ST[x.status]}</i></div>`).join('') || '<p class="nv-mut">—</p>'}</section>
        <section><h3>Activité</h3>${(a.data || []).map(x => `<div class="rbs2-row"><span>${esc(x.action.replace(/_/g, ' '))} ${x.target ? '· ' + esc(x.target) : ''}</span><small>${when(x.at)}</small></div>`).join('') || '<p class="nv-mut">—</p>'}</section></div>`;
    },
    async tickets(m) { m.innerHTML = '<div class="rba-sup rba-in"></div>'; renderSupport(m.firstChild, true); },
    async users(m) {
      const { data } = await sb.from('accounts').select('*').order('created_at', { ascending: false });
      const draw = q => { const l = (data || []).filter(p => !q || (p.login + ' ' + p.display_name).toLowerCase().includes(q));
        m.querySelector('tbody').innerHTML = l.map(p => `<tr data-id="${p.id}"><td><b>${esc(p.display_name)}</b><small>${esc(p.login)}</small></td><td>${ROLE[p.role] || p.role}${(p.specials || []).length ? '<small>' + p.specials.map(x => SPECIAL[x]).join(', ') + '</small>' : ''}</td><td>${p.mail_id ? '<small>' + esc(p.mail_id) + '</small>' : ''}${p.apps.includes('*') ? 'Toutes' : p.apps.length + ' appli(s)'}</td><td>${p.active ? '<i class="ok">Actif</i>' : '<i class="no">Désactivé</i>'}</td><td>${when(p.created_at)}</td><td class="act">${isAdmin() ? '<button class="nv-btn sm" data-u="edit">Modifier</button><button class="nv-btn sm" data-u="pw">Mot de passe</button><button class="nv-btn sm" data-u="2fa">2FA</button><button class="nv-btn sm danger" data-u="del">Supprimer</button>' : ''}</td></tr>`).join(''); };
      m.innerHTML = `<div class="rbs2-head"><h2>Utilisateurs</h2><input class="nv-in" placeholder="Rechercher…" data-q>${isAdmin() ? '<button class="nv-btn pri" data-new>+ Nouveau compte</button>' : ''}</div><table class="rbs2-t"><thead><tr><th>Personne</th><th>Rôle</th><th>Accès</th><th>État</th><th>Créé</th><th></th></tr></thead><tbody></tbody></table>`;
      draw(''); m.querySelector('[data-q]').oninput = e => draw(e.target.value.toLowerCase());
      if (m.querySelector('[data-new]')) m.querySelector('[data-new]').onclick = () => staffNewUser({ after: () => VIEWS.users(m) });
      m.querySelector('tbody').onclick = async e => {
        const b = e.target.closest('[data-u]'); if (!b) return; const p = data.find(x => x.id === b.closest('tr').dataset.id); const k = b.dataset.u;
        try {
          if (k === 'edit') {
            const r = await N.ui.dialog({ title: 'Modifier ' + p.display_name, wide: true, html: `<div class="rba-form"><label class="nv-lbl">Nom affiché<input class="nv-in" data-f="name" value="${esc(p.display_name)}"></label>
              <label class="nv-lbl">Rôle<select class="nv-in" data-f="role">${['user', 'helper', 'moderator', 'admin'].map(r => `<option value="${r}" ${(p.role === 'staff' ? 'moderator' : p.role) === r ? 'selected' : ''}>${ROLE[r]}</option>`).join('')}</select></label>
              <div class="nv-lbl">Rôles spéciaux</div><div class="rba-apps rba-spec">${Object.entries(SPECIAL).map(([k, l]) => `<label><input type="checkbox" value="${k}" ${(p.specials || []).includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
              <label class="nv-lbl"><input type="checkbox" data-f="active" ${p.active ? 'checked' : ''}> Compte actif (décoché = ne peut plus se connecter)</label>
              <div class="nv-lbl">Applis autorisées</div><div class="rba-apps">${APPS_PICK.map(([k, l]) => `<label><input type="checkbox" value="${k}" ${p.apps.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
              <label class="nv-lbl">Note interne<textarea class="nv-in" data-f="note" rows="2">${esc(p.note || '')}</textarea></label></div>`,
              buttons: [{ l: 'Annuler', v: null }, { l: 'Enregistrer', pri: true, v: el => ({ display_name: el.querySelector('[data-f="name"]').value, role: el.querySelector('[data-f="role"]').value, active: el.querySelector('[data-f="active"]').checked, note: el.querySelector('[data-f="note"]').value, apps: [...el.querySelectorAll('.rba-apps:not(.rba-spec) input:checked')].map(i => i.value), specials: [...el.querySelectorAll('.rba-spec input:checked')].map(i => i.value) }) }] });
            if (!r) return; await fn('update', Object.assign({ id: p.id }, r)); N.notify({ title: 'Rubby Staff', body: 'Compte mis à jour.' });
          }
          if (k === 'pw') { if (!await N.ui.confirm('Mot de passe', `Générer un nouveau mot de passe pour ${p.display_name} ? L’ancien ne marchera plus.`, 'Générer')) return; const r = await fn('reset_password', { id: p.id }); await N.ui.dialog({ title: 'Nouveau mot de passe', html: `<p>Pour <b>${esc(p.login)}</b> :</p><p style="font-size:20px"><b style="user-select:all">${esc(r.password)}</b></p>` }); }
          if (k === '2fa') { if (!await N.ui.confirm('Double authentification', `Réinitialiser la 2FA de ${p.display_name} ? Il devra rescanner un QR code à sa prochaine connexion.`, 'Réinitialiser')) return; await fn('reset_2fa', { id: p.id }); }
          if (k === 'del') { if (!await N.ui.confirm('Supprimer', `Supprimer définitivement le compte ${p.login} et ses tickets ?`, 'Supprimer', true)) return; await fn('delete', { id: p.id }); }
          VIEWS.users(m);
        } catch (x) { N.notify({ title: 'Rubby Staff', body: String(x.message || x) }); }
      };
    },
    async devices(m) {
      const [{ data: devs }, { data: profs }, { data: reqs }] = await Promise.all([sb.from('devices').select('*').order('last_seen', { ascending: false }), sb.from('accounts').select('id,display_name,login'), sb.from('remote_requests').select('*').order('created_at', { ascending: false }).limit(50)]);
      const who = id => (profs || []).find(p => p.id === id) || {};
      m.innerHTML = `<div class="rbs2-head"><h2>Appareils</h2><small class="nv-mut">en ligne = vu il y a moins de 2 min</small></div><table class="rbs2-t"><thead><tr><th>PC</th><th>Personne</th><th>Version</th><th>État</th><th></th></tr></thead><tbody>${(devs || []).map(d => { const r = (reqs || []).find(x => x.device_id === d.id && ['approval', 'pending', 'accepted'].includes(x.status));
        return `<tr data-d="${d.id}" data-u="${d.user_id}"><td><b>${esc(d.pc_name)}</b><small>${esc(d.os_info || '')}</small></td><td>${esc(who(d.user_id).display_name || '?')}<small>${esc(who(d.user_id).login || '')}</small></td><td>${esc(d.rubby_version || '')}</td><td>${online(d) ? '<i class="ok">En ligne</i>' : '<i class="no">Hors ligne · ' + when(d.last_seen) + '</i>'}</td>
        <td class="act">${r && r.status === 'accepted' ? `<button class="nv-btn sm pri" data-r="join" data-req="${r.id}">Prendre la main</button><button class="nv-btn sm" data-r="end" data-req="${r.id}">Terminer</button>` : r && r.status === 'approval' ? (isAdmin() ? `<button class="nv-btn sm pri" data-r="approve" data-req="${r.id}">Approuver (${esc(r.staff_name || 'modérateur')})</button>` : r.staff_id === A.profile.id ? `<button class="nv-btn sm pri" data-r="unlock" data-req="${r.id}">Entrer le code de l’admin</button>` : '<i>Attend l’approbation d’un admin…</i>') + `<button class="nv-btn sm" data-r="end" data-req="${r.id}">Annuler</button>` : r ? '<i>En attente de son accord…</i>' : `<button class="nv-btn sm" data-r="ask" ${online(d) && d.link_pc_id ? '' : 'disabled'}>Demander la prise en main</button>`}<button class="nv-btn sm" data-r="msg">Notifier</button></td></tr>`; }).join('') || '<tr><td colspan="5" class="nv-mut">Aucun PC.</td></tr>'}</tbody></table>
        <p class="nv-mut">La personne voit une demande à l’écran et doit accepter. Une pastille reste visible pendant toute la prise en main, avec un bouton Couper. Accès limité à 2 h.</p>`;
      m.querySelector('tbody').onclick = async e => {
        const b = e.target.closest('[data-r]'); if (!b) return; const tr = b.closest('tr'), dev = devs.find(x => x.id === tr.dataset.d);
        try {
          if (b.dataset.r === 'ask') { const { error } = await sb.from('remote_requests').insert({ device_id: dev.id, user_id: dev.user_id, staff_name: A.profile.display_name, status: isAdmin() ? 'pending' : 'approval' }); if (error) throw error; N.notify({ title: 'Rubby Staff', body: isAdmin() ? 'Demande envoyée : la personne doit accepter sur son PC.' : 'Demande envoyée à un administrateur : il te donnera un code à 6 chiffres.' }); }
          if (b.dataset.r === 'approve') { const { data: code, error } = await sb.rpc('remote_approve', { req: b.dataset.req }); if (error) throw error; await N.ui.dialog({ title: 'Code d’approbation', html: `<p>Donne ce code au modérateur :</p><p style="font-size:30px;font-weight:800;letter-spacing:.2em;user-select:all;text-align:center">${esc(code)}</p><p class="nv-mut">Ensuite, la personne devra encore accepter sur son PC.</p>` }); }
          if (b.dataset.r === 'unlock') { const code = await N.ui.prompt('Code de l’admin', 'Tape le code à 6 chiffres donné par l’administrateur', ''); if (!code) return; const { data: ok, error } = await sb.rpc('remote_unlock', { req: b.dataset.req, code: code.trim() }); if (error) throw error; N.notify({ title: 'Rubby Staff', body: ok ? 'Code accepté : la personne doit maintenant accepter sur son PC.' : 'Code incorrect.' }); }
          if (b.dataset.r === 'join') { const r = reqs.find(x => x.id === b.dataset.req); const j = btoa(unescape(encodeURIComponent(JSON.stringify({ pcId: r.pc_id, token: r.token, name: dev.pc_name + ' (assistance)', exp: Date.now() + 2 * 3600e3 })))); (RN.openExternal ? RN.openExternal('https://delmaga.github.io/Rubby/#join=' + encodeURIComponent(j)) : (location.href = '../#join=' + encodeURIComponent(j))); }
          if (b.dataset.r === 'end') { await sb.from('remote_requests').update({ status: 'ended' }).eq('id', b.dataset.req); }
          if (b.dataset.r === 'msg') { return sendNotice(dev.user_id, who(dev.user_id).display_name); }
          setTimeout(() => VIEWS.devices(m), 600);
        } catch (x) { N.notify({ title: 'Rubby Staff', body: String(x.message || x) }); }
      };
    },
    async notify(m) {
      m.innerHTML = `<h2>Notifications</h2><p class="nv-mut">Envoie une notification à une personne (depuis Appareils) ou à tout le monde.</p><div class="rba-form" style="max-width:560px"><label class="nv-lbl">Titre<input class="nv-in" data-f="t" maxlength="120"></label><label class="nv-lbl">Message<textarea class="nv-in" data-f="b" rows="4" maxlength="1000"></textarea></label><button class="nv-btn pri" data-send>Envoyer à tout le monde</button></div>`;
      m.querySelector('[data-send]').onclick = async () => { const t = m.querySelector('[data-f="t"]').value.trim(), b = m.querySelector('[data-f="b"]').value.trim(); if (!t) return; const { error } = await sb.from('notices').insert({ title: t, body: b, to_user: null }); N.notify({ title: 'Rubby Staff', body: error ? error.message : 'Envoyé à tous.' }); };
    },
    async staff(m) {
      const { data } = await sb.from('accounts').select('*').in('role', ['helper', 'moderator', 'staff', 'admin']).order('role');
      m.innerHTML = `<h2>Staff</h2><p class="nv-mut">Les personnes autorisées à gérer Rubby. Helpeurs, modérateurs et administrateurs. Seul l’administrateur en ajoute (Utilisateurs › Nouveau compte).</p><div class="rbs2-cards">${(data || []).map(p => `<div class="rbs2-card"><b>${esc(p.display_name)}</b><small>${esc(p.login)} · ${ROLE[p.role]}</small><i class="${p.active ? 'ok' : 'no'}">${p.active ? 'Actif' : 'Désactivé'}</i></div>`).join('')}</div>`;
    },
    async audit(m) {
      const { data } = await sb.from('audit').select('*').order('id', { ascending: false }).limit(200);
      m.innerHTML = `<h2>Journal</h2><table class="rbs2-t"><thead><tr><th>Quand</th><th>Action</th><th>Cible</th></tr></thead><tbody>${(data || []).map(x => `<tr><td>${when(x.at)}</td><td>${esc(x.action.replace(/_/g, ' '))}</td><td>${esc(x.target || '')}</td></tr>`).join('')}</tbody></table>`;
    },
    async admin(m) {
      if (!isAdmin()) { m.innerHTML = '<p class="nv-mut">Réservé à l’administrateur.</p>'; return; }
      const v = await (RN.vault ? RN.vault.status().catch(() => ({})) : Promise.resolve({}));
      const brainFn = async body => { const { data: s } = await sb.auth.getSession(); const r = await fetch(CLOUD.url + '/functions/v1/rubby-brain', { method: 'POST', headers: { 'content-type': 'application/json', apikey: CLOUD.anon, authorization: 'Bearer ' + (s.session && s.session.access_token) }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Erreur ' + r.status); return j; };
      const bst = await brainFn({ action: 'status' }).catch(() => ({}));
      m.innerHTML = `<h2>Admin</h2><div class="rbs2-cards">
        <div class="rbs2-card big"><b>🧠 Cerveau de Rubby (en ligne)</b><small>Permet à Rubby de discuter de tout, 24 h/24, sur tous les appareils (300 messages par jour et par compte). La clé est testée puis gardée côté serveur, jamais envoyée aux appareils.</small>
          <p class="nv-mut">Google Gemini (gratuit) : ${bst.gemini ? '✅ branché' : '❌ pas encore'} · Anthropic Claude (payant) : ${bst.anthropic ? '✅ branché' : '—'}</p>
          <p class="nv-mut">Clé gratuite : aistudio.google.com › « Get API key » › « Create API key ». En gratuit, Google peut utiliser les messages pour améliorer ses produits.</p>
          <select class="nv-in" data-bp style="width:auto"><option value="gemini">Google Gemini (gratuit)</option><option value="anthropic">Anthropic Claude (payant)</option></select>
          <input class="nv-in" type="password" data-bk placeholder="Colle la clé ici" autocomplete="off" spellcheck="false">
          <button class="nv-btn pri" data-bs>Tester et enregistrer</button> <button class="nv-btn" data-bc>Retirer la clé</button><p class="nv-mut" data-br></p></div>
        <div class="rbs2-card big"><b>📁 Rubby (coffre chiffré)</b><small>Le cœur de Rubby : tout son code, modifiable. Chiffré (AES-256), il ne s’ouvre qu’avec le mot de passe du coffre.</small>
          <p class="nv-mut">${v.exists ? (v.open ? '🔓 Ouvert dans : ' + esc(v.dir) + '\\Rubby' : '🔒 Fermé') : 'Pas encore créé.'}</p>
          ${!v.exists ? '<button class="nv-btn pri" data-v="create">Créer le coffre</button>' : v.open ? '<button class="nv-btn pri" data-v="lock">Refermer le coffre</button>' : '<button class="nv-btn pri" data-v="open">Ouvrir le coffre</button>'}</div>
        <div class="rbs2-card big"><b>📁 Staff</b><small>Toutes les personnes autorisées.</small><button class="nv-btn" data-v="staff">Voir le staff</button></div></div>
        <p class="nv-mut">Ne perds pas le mot de passe du coffre : sans lui, personne (même pas Claude) ne peut le rouvrir.</p>`;
      m.onclick = async e => {
        const bb = e.target.closest('[data-bs],[data-bc]');
        if (bb) { const res = m.querySelector('[data-br]'), clear = bb.matches('[data-bc]'), key = clear ? '' : m.querySelector('[data-bk]').value.trim(); if (!clear && !key) return; if (clear && !await N.ui.confirm('Cerveau de Rubby', 'Retirer cette clé ?', 'Retirer')) return;
          bb.disabled = true; res.textContent = 'Vérification…';
          try { const j = await brainFn({ action: 'setkey', provider: m.querySelector('[data-bp]').value, key }); m.querySelector('[data-bk]').value = ''; res.textContent = key ? '✅ Clé valide et enregistrée' + (j.model ? ' (modèle ' + j.model + ')' : '') : 'Clé retirée.'; } catch (x) { res.textContent = '❌ ' + (x.message || x); } bb.disabled = false; return; }
        const b = e.target.closest('[data-v]'); if (!b) return; const k = b.dataset.v;
        if (k === 'staff') return document.querySelector('.rbs2 [data-tab="staff"]').click();
        const pw = await N.ui.dialog({ title: 'Mot de passe du coffre', html: `<input class="nv-in" type="password" placeholder="${k === 'create' ? 'Nouveau mot de passe (10 caractères min.)' : 'Mot de passe du coffre'}">${k === 'create' ? '<input class="nv-in" type="password" placeholder="Confirme" style="margin-top:8px">' : ''}`, buttons: [{ l: 'Annuler', v: null }, { l: 'OK', pri: true, v: el => { const i = el.querySelectorAll('input'); return k === 'create' && i[0].value !== i[1].value ? '' : i[0].value; } }] });
        if (pw == null) return; if (!pw) return N.notify({ title: 'Coffre', body: 'Les deux mots de passe sont différents.' });
        try { b.disabled = true; if (k === 'create') await RN.vault.create(pw); if (k === 'open') await RN.vault.open(pw); if (k === 'lock') await RN.vault.lock(pw); N.notify({ title: 'Coffre', body: { create: 'Coffre créé et chiffré.', open: 'Coffre ouvert dans l’Explorateur.', lock: 'Coffre refermé et chiffré.' }[k] }); } catch (x) { N.notify({ title: 'Coffre', body: String(x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); }
        VIEWS.admin(m);
      };
    },
    async guide(m) { m.innerHTML = GUIDE; }
  };
  async function sendNotice(uid, name) {
    const r = await N.ui.dialog({ title: 'Notifier ' + (name || ''), html: '<input class="nv-in" data-f="t" placeholder="Titre" maxlength="120"><textarea class="nv-in" data-f="b" rows="3" placeholder="Message" style="margin-top:8px"></textarea>', buttons: [{ l: 'Annuler', v: null }, { l: 'Envoyer', pri: true, v: el => ({ t: el.querySelector('[data-f="t"]').value.trim(), b: el.querySelector('[data-f="b"]').value.trim() }) }] });
    if (!r || !r.t) return; const { error } = await sb.from('notices').insert({ to_user: uid, title: r.t, body: r.b }); N.notify({ title: 'Rubby Staff', body: error ? error.message : 'Notification envoyée.' });
  }
  const GUIDE = `<h2>Mode d’emploi de Rubby Staff</h2><div class="rbs2-guide">
    <h3>1. Les rôles</h3><ul><li><b>Utilisateur</b> : seulement les applis cochées (dont ses logiciels du PC si « Applis du PC » est coché).</li><li><b>Helpeur</b> : le Support uniquement (il voit et répond à tous les tickets).</li><li><b>Modérateur</b> : Rubby Staff en partie (tickets, comptes en lecture, PC en ligne, notifications). Pas de création de compte. Prise en main : il lui faut un <b>code d’approbation</b> d’un admin.</li><li><b>Administrateur</b> : tout.</li><li><b>Rôles spéciaux</b> (cumulables) : RH → Rubby RH, Compta → Rubby Compta, Informatique → Rubby Informatique, CVC/SAV → Rubby CVC/SAV.</li></ul>
    <h3>2. Une nouvelle personne</h3><ol><li>Elle installe Rubby OS ou Rubby Mobile : seul le <b>Support</b> est ouvert.</li><li>Elle écrit une demande. Toute l’équipe est prévenue (PC et téléphone).</li><li>L’admin ouvre le ticket › <b>Créer son compte</b> : identifiant, rôle, rôles spéciaux, applis. Le mot de passe s’affiche une seule fois, son adresse Rubby Mail est créée (ex. lucas.42@rubby).</li><li>Elle se connecte sur PC ou téléphone. Sans PC : <b>Mon PC Rubby en ligne</b> dans Rubby Mobile.</li></ol>
    <h3>3. Gérer les accès</h3><ul><li><b>Utilisateurs</b> › Modifier : rôle, rôles spéciaux, applis, désactivation.</li><li>Mot de passe oublié : bouton <b>Mot de passe</b> (nouveau mot de passe généré). 2FA perdue : bouton <b>2FA</b>.</li></ul>
    <h3>4. Aider à distance</h3><ol><li><b>Appareils</b> › <b>Demander la prise en main</b> (PC en ligne, Rubby Link activé).</li><li>Modérateur : un admin clique <b>Approuver</b> et lui donne le code à 6 chiffres.</li><li>La personne doit <b>accepter</b> sur son PC. Pastille visible, bouton Couper, 2 h maximum.</li></ol>
    <h3>5. Demandes des salariés</h3><p>Chaque compte a <b>Mon espace</b> : congés (→ Rubby RH), notes de frais (→ Rubby Compta), demandes informatiques (→ Rubby Informatique). Le service accepte ou refuse dans « Demandes », la personne reçoit la réponse par Rubby Mail.</p>
    <h3>6. Sécurité</h3><ul><li>Équipe (helpeur, modérateur, admin) : code à 6 chiffres à chaque connexion.</li><li>Comptes staff et admin : rien du PC (ni logiciels, ni fichiers Windows), stockage en ligne + <b>Dossier Staff</b> partagé (Rubby Cloud).</li><li>Personne ne voit les mots de passe. Tout est noté dans le <b>Journal</b>.</li><li>Chaque compte a son propre espace sur le PC ; « Changer de compte Rubby » dans le menu Alimentation.</li></ul>
    <h3>7. Dossier Admin</h3><p>Le coffre <b>Rubby</b> contient tout le code de Rubby, chiffré. Ouvre-le avec son mot de passe, modifie, puis <b>Refermer le coffre</b>.</p></div>`;

  /* ==========================================================================
     SERVICES : présence du PC, notifications, demandes de prise en main
     ========================================================================== */
  let chans = [], beatT = null, myDev = null;
  async function beat() {
    if (!A.profile || A.profile.role === 'guest' || N.secondary) return;
    try { const i = await RN.info(); let pcId = null; try { pcId = (await RN.link.get()).pcId; } catch (e) {}
      const { data } = await sb.from('devices').upsert({ user_id: A.session.user.id, pc_name: i.host, rubby_version: i.version, os_info: 'Windows ' + (i.release || ''), link_pc_id: pcId, last_seen: new Date().toISOString() }, { onConflict: 'user_id,pc_name' }).select().single();
      if (data) myDev = data;
    } catch (e) {}
  }
  const tell = (title, body, app) => { N.notify({ title, body, app: app || 'support' }); try { RN.notif.relay && RN.notif.relay({ app: 'Support Rubby', title, body }); } catch (e) {} };
  function services() {
    chans.forEach(c => sb.removeChannel(c)); chans = []; clearInterval(beatT);
    if (!A.session || N.secondary) return;
    beat(); beatT = setInterval(beat, 60000);
    const me = A.session.user.id;
    /* réponses du support à mes tickets */
    chans.push(sb.channel('my-msgs').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ticket_messages' }, p => { const m = p.new; if (m.sender === me) return; if (isTeam() && A.aal === 'aal2' && !m.from_staff) tell('Support · nouveau message', m.body.slice(0, 140), 'rubbystaff'); else if (m.from_staff) tell('Réponse du support', m.body.slice(0, 140)); }).subscribe());
    if (isTeam() && A.aal === 'aal2') chans.push(sb.channel('new-tickets').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tickets' }, p => tell('Nouveau ticket', (p.new.contact_name ? p.new.contact_name + ' : ' : '') + p.new.subject, 'rubbystaff')).subscribe());
    /* notifications envoyées par le staff */
    chans.push(sb.channel('notices').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notices' }, p => { const n = p.new; if (n.to_user && n.to_user !== me) return; if (n.from_staff === me) return; tell(n.title, n.body, 'support'); }).subscribe());
    /* demandes de prise en main : la personne accepte ou refuse */
    if (A.profile && A.profile.role !== 'guest' && !WEB) {
      chans.push(sb.channel('remote').on('postgres_changes', { event: '*', schema: 'public', table: 'remote_requests', filter: 'user_id=eq.' + me }, p => onRemote(p.new)).subscribe());
      chans.push(sb.channel('pairs').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'link_pairs', filter: 'owner=eq.' + me }, p => onPair(p.new)).subscribe());
      setTimeout(() => sb.from('link_pairs').select('*').eq('status', 'pending').gte('created_at', new Date(Date.now() - 10 * 60e3).toISOString()).then(({ data }) => (data || []).forEach(onPair)), 5000);
      /* une demande arrivée pendant que le PC était éteint (moins de 15 min) est proposée au démarrage */
      sb.from('remote_requests').select('*').eq('user_id', me).eq('status', 'pending').gte('created_at', new Date(Date.now() - 15 * 60e3).toISOString()).then(({ data }) => (data || []).forEach(onRemote)).catch(() => {});
    }
  }
  /* un téléphone connecté à ce même compte demande à piloter ce PC : liaison automatique (même compte = déjà vérifié par le serveur) */
  async function onPair(r) {
    if (!r || r.status !== 'pending' || !myDev || r.device_id !== myDev.id || WEB || N.secondary) return;
    try { const t = await RN.link.accountPair(r.phone_name || 'Téléphone');
      const { error } = await sb.from('link_pairs').update({ status: 'done', pc_id: t.pcId, pc_name: t.pcName, token: t.token }).eq('id', r.id); if (error) throw error;
      N.notify({ title: 'Rubby Link', body: (r.phone_name || 'Ton téléphone') + ' est relié à ce PC (même compte Rubby). Tu peux le retirer dans l’appli Téléphone.', app: 'rubbylink' });
      try { await sb.rpc('send_mail', { p_to: [A.profile.mail_id + '@rubby'], p_cc: [], p_subject: '🔐 Nouveau téléphone relié à ton PC', p_body: `${r.phone_name || 'Un téléphone'} connecté à ton compte vient d’être relié à ${t.pcName} le ${new Date().toLocaleString('fr-FR')}.\n\nSi ce n’est pas toi : retire-le dans l’appli Téléphone du PC et change ton mot de passe.`, p_attachments: [] }); } catch (e) {}
    } catch (x) { try { await sb.from('link_pairs').update({ status: 'refused' }).eq('id', r.id); } catch (e) {} }
  }
  const active = new Map();
  async function onRemote(r) {
    if (!r) return;
    if (r.status === 'pending' && !active.has(r.id)) {
      active.set(r.id, null);
      const ok = await N.ui.dialog({ title: 'Assistance Rubby', html: `<p><b>${esc(r.staff_name || 'Le staff Rubby')}</b> demande à prendre la main sur ce PC pour t’aider.</p><p class="nv-mut">Il verra ton écran et pourra utiliser la souris et le clavier pendant 2 h au maximum. Une pastille reste visible avec un bouton <b>Couper</b>, et Ctrl + Alt + Fin coupe tout de suite.</p>`, buttons: [{ l: 'Refuser', v: false }, { l: 'Accepter', v: true, pri: true }] });
      if (!ok) { await sb.from('remote_requests').update({ status: 'refused', answered_at: new Date().toISOString() }).eq('id', r.id); active.delete(r.id); return; }
      try { const t = await RN.link.tempAccess(r.staff_name || 'Staff', 2); active.set(r.id, t.id); await sb.from('remote_requests').update({ status: 'accepted', pc_id: t.pcId, token: t.token, answered_at: new Date().toISOString() }).eq('id', r.id); }
      catch (x) { N.notify({ title: 'Assistance', body: String(x.message || x) }); }
    }
    if (['ended', 'expired', 'refused'].includes(r.status) && active.has(r.id)) { const id = active.get(r.id); active.delete(r.id); if (id) { try { await RN.link.tempEnd(id); } catch (e) {} N.notify({ title: 'Assistance Rubby', body: 'La prise en main est terminée.' }); } }
  }
  N.on('account', () => { services(); deskForRole(); });

  /* bureau : Support pour tous, Rubby Staff pour le staff */
  function deskForRole() {
    try { if (!N.shell.hasShortcut('support')) N.shell.toggleShortcut('support'); } catch (e) {}
    try { if (A.profile && A.profile.role !== 'guest') for (const id of ['rubbyia', 'rubbymail'].concat(TEAM.includes(A.profile.role) || (A.profile.specials || []).length ? ['rubbymoi'] : []).concat(!WEB && !NOPC.includes(A.profile.role) ? ['rubbysecu'] : [])) if (!N.shell.hasShortcut(id)) N.shell.toggleShortcut(id); } catch (e) {}
    try { if (fullStaff() && !N.shell.hasShortcut('rubbystaff')) N.shell.toggleShortcut('rubbystaff'); } catch (e) {}
  }

  /* ==========================================================================
     RUBBY CLOUD — stockage en ligne : « Mon cloud » (à toi seul) et « Dossier Staff » (partagé par l'équipe)
     ========================================================================== */
  const fmtSize = n => n == null ? '' : n < 1024 ? n + ' o' : n < 1048576 ? (n / 1024).toFixed(0) + ' Ko' : (n / 1048576).toFixed(1) + ' Mo';
  N.app({ id: 'rubbycloud', name: 'Rubby Cloud', icon: 'folder', color: '#0ea5e9', cat: 'Système', system: true, single: false, pin: true, w: 900, h: 600, size: '1 Mo', desc: 'Tes fichiers en ligne et le dossier partagé du staff.',
    launch(win, args) {
      let root = (args && args.root) || 'perso', dir = '';
      const uid = () => A.session && A.session.user.id;
      const bucket = () => root === 'equipe' ? 'equipe' : 'perso';
      const base = () => root === 'equipe' ? '' : uid() + '/';
      const full = n => base() + dir + n;
      win.body.innerHTML = `<div class="rcl"><nav><button data-root="perso">☁️ Mon cloud</button>${isTeam() ? '<button data-root="equipe">👥 Dossier Staff</button>' : ''}<p class="nv-mut">Tout est stocké en ligne, rien sur ce PC.</p></nav><main><div class="rcl-bar"><span class="rcl-path"></span><button class="nv-btn sm" data-a="up">⬆ Envoyer des fichiers</button><button class="nv-btn sm" data-a="mk">＋ Dossier</button><button class="nv-btn sm" data-a="re">↻</button></div><div class="rcl-list"></div><input type="file" multiple hidden></main></div>`;
      const list = win.body.querySelector('.rcl-list'), inp = win.body.querySelector('input[type=file]');
      const draw = async () => {
        win.body.querySelectorAll('[data-root]').forEach(b => b.classList.toggle('on', b.dataset.root === root));
        win.body.querySelector('.rcl-path').innerHTML = `<a data-go="">${root === 'equipe' ? 'Dossier Staff' : 'Mon cloud'}</a>` + dir.split('/').filter(Boolean).map((x, i, a) => ` › <a data-go="${esc(a.slice(0, i + 1).join('/') + '/')}">${esc(x)}</a>`).join('');
        list.innerHTML = '<p class="nv-mut">Chargement…</p>';
        const { data, error } = await sb.storage.from(bucket()).list(base() + dir, { limit: 1000, sortBy: { column: 'name', order: 'asc' } });
        if (error) { list.innerHTML = `<p class="rba-err">${esc(error.message)}</p>`; return; }
        const items = (data || []).filter(x => x.name !== '.dossier' && !(root === 'perso' && !dir && x.name === '.rubby'));
        list.innerHTML = items.length ? items.map(x => { const d = !x.id; return `<div class="rcl-it" data-n="${esc(x.name)}" data-d="${d ? 1 : ''}"><span>${d ? '📁' : '📄'}</span><b>${esc(x.name)}</b><small>${d ? '' : fmtSize(x.metadata && x.metadata.size) + ' · ' + new Date(x.updated_at || x.created_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small><button class="nv-btn sm" data-a="ren">Renommer</button><button class="nv-btn sm danger" data-a="del">Supprimer</button></div>`; }).join('') : '<p class="nv-mut">Dossier vide. Envoie des fichiers ou glisse-les ici.</p>';
      };
      const upload = async files => { for (const f of files) { const { error } = await sb.storage.from(bucket()).upload(full(f.name), f, { upsert: true }); if (error) N.notify({ title: 'Rubby Cloud', body: f.name + ' : ' + error.message }); } draw(); };
      const rmTree = async path => { const { data } = await sb.storage.from(bucket()).list(path, { limit: 1000 }); const files = []; for (const x of data || []) { if (!x.id) await rmTree(path + '/' + x.name); else files.push(path + '/' + x.name); } if (files.length) await sb.storage.from(bucket()).remove(files); };
      inp.onchange = () => { upload([...inp.files]); inp.value = ''; };
      list.ondragover = e => e.preventDefault(); list.ondrop = e => { e.preventDefault(); if (e.dataTransfer.files.length) upload([...e.dataTransfer.files]); };
      win.body.onclick = async e => {
        const r = e.target.closest('[data-root]'); if (r) { root = r.dataset.root; dir = ''; return draw(); }
        const g = e.target.closest('[data-go]'); if (g) { dir = g.dataset.go; return draw(); }
        const a = e.target.closest('[data-a]'), it = e.target.closest('.rcl-it');
        try {
          if (a && a.dataset.a === 'up') return inp.click();
          if (a && a.dataset.a === 're') return draw();
          if (a && a.dataset.a === 'mk') { const n = await N.ui.prompt('Nouveau dossier', 'Nom du dossier', 'Nouveau dossier'); if (!n) return; const { error } = await sb.storage.from(bucket()).upload(full(n.replace(/[\\/]/g, '-') + '/.dossier'), new Blob(['']), { upsert: true }); if (error) throw error; return draw(); }
          if (a && it && a.dataset.a === 'del') { if (!await N.ui.confirm('Supprimer', `Supprimer « ${it.dataset.n} » du cloud ?`, 'Supprimer', true)) return; if (it.dataset.d) await rmTree(full(it.dataset.n)); else await sb.storage.from(bucket()).remove([full(it.dataset.n)]); return draw(); }
          if (a && it && a.dataset.a === 'ren') { if (it.dataset.d) return N.notify({ title: 'Rubby Cloud', body: 'Renomme un fichier à la fois.' }); const n = await N.ui.prompt('Renommer', 'Nouveau nom', it.dataset.n); if (!n || n === it.dataset.n) return; const { error } = await sb.storage.from(bucket()).move(full(it.dataset.n), full(n.replace(/[\\/]/g, '-'))); if (error) throw error; return draw(); }
          if (it && !a) { if (it.dataset.d) { dir += it.dataset.n + '/'; return draw(); }
            const { data, error } = await sb.storage.from(bucket()).createSignedUrl(full(it.dataset.n), 300, { download: it.dataset.n }); if (error) throw error; RN.openExternal ? RN.openExternal(data.signedUrl) : window.open(data.signedUrl); }
        } catch (x) { N.notify({ title: 'Rubby Cloud', body: String(x.message || x) }); }
      };
      draw();
    } });

  /* les fichiers et le bureau Rubby de chaque compte sont aussi sauvegardés en ligne (et restaurés sur un autre PC) */
  let vfsT = null, vfsReady = false;
  const vfsPath = () => A.session.user.id + '/.rubby/bureau.json';
  { const baseSave = N.vfs.save.bind(N.vfs); N.vfs.save = function () { baseSave(); if (!vfsReady || !A.session || !(ACC || WEB) || N.secondary) return; clearTimeout(vfsT); vfsT = setTimeout(async () => { const ts = Date.now(); try { N.storage.set('vfs.ts', ts); await sb.storage.from('perso').upload(vfsPath(), new Blob([JSON.stringify({ ts, root: N.vfs.root })], { type: 'application/json' }), { upsert: true }); } catch (e) {} }, 4000); }; }
  async function vfsRestore() {
    if (vfsReady || !A.session || !(ACC || WEB) || N.secondary) return; 
    try { const { data } = await sb.storage.from('perso').download(vfsPath()); if (data) { const j = JSON.parse(await data.text()); if (j && j.root && (WEB || j.ts > (N.storage.get('vfs.ts', 0) || 0))) { N.vfs.root = j.root; N.storage.set('vfs', j.root); N.storage.set('vfs.ts', j.ts); N.emit('vfs', { all: true }); try { N.shell.renderDesk(); } catch (e) {} } } } catch (e) {}
    vfsReady = true; N.vfs.save();
  }
  /* les réglages du compte (thème, fond d'écran, barre, son, applis épinglées…) suivent aussi le compte sur tous ses appareils */
  const SYNC_KEYS = ['look', 'bar', 'sound', 'apps', 'privacy', 'notif', 'lang'];
  let setT = null, setReady = false;
  const setPath = () => A.session.user.id + '/.rubby/reglages.json';
  const pickSettings = () => { const o = {}; for (const k of SYNC_KEYS) if (N.settings.data && N.settings.data[k] !== undefined) o[k] = N.settings.data[k]; return o; };
  N.on('settings', () => { if (!setReady || !A.session || !(ACC || WEB) || N.secondary) return; clearTimeout(setT); setT = setTimeout(async () => { const ts = Date.now(); try { N.storage.set('settings.ts', ts); await sb.storage.from('perso').upload(setPath(), new Blob([JSON.stringify({ ts, data: pickSettings() })], { type: 'application/json' }), { upsert: true }); } catch (e) {} }, 3000); });
  async function settingsRestore() {
    if (setReady || !A.session || !(ACC || WEB) || N.secondary) return;
    try { const { data } = await sb.storage.from('perso').download(setPath()); if (data) { const j = JSON.parse(await data.text()); if (j && j.data && (WEB || j.ts > (N.storage.get('settings.ts', 0) || 0))) { setReady = false; N.settings.patch(j.data); N.storage.set('settings.ts', j.ts); } } } catch (e) {}
    setReady = true; if (!N.storage.get('settings.ts', 0)) N.emit('settings', { path: '*' });
  }
  N.on('account', () => { if (A.profile && A.profile.role !== 'guest') { vfsRestore(); settingsRestore(); } });

  /* PC en ligne : ?app=… ouvre directement une appli (depuis une notification du téléphone) */
  if (WEB) { const want = new URLSearchParams(location.search).get('app'); if (want) { let done = false; const offA = N.on('account', () => { if (!done && A.profile && A.allowed(want) && !gateNeeded()) { done = true; setTimeout(() => N.launch(want), 400); try { history.replaceState(null, '', location.pathname); } catch (e) {} if (typeof offA === 'function') offA(); } }); } }
  N.on('booted', () => setTimeout(refresh, 300));
  /* applis retirées : plus visibles nulle part (menu, Boutique, recherche) */
  N.on('booted', () => { ['rubbycloud', 'messages'].forEach(id => { if (N.apps[id]) N.apps[id].hidden = true; }); });
  if (N.secondary) setInterval(refresh, 5000);
})();

/* nettoyage : retire du bureau et de la barre les raccourcis des applis supprimées */
(() => { const N = window.NOVA; if (!N) return; N.on && N.on('booted', () => setTimeout(() => { try { const A = N.account, p = A && A.profile;
  const gone = ['rubbycloud', 'messages'].concat(p && (['helper', 'moderator', 'staff', 'admin'].includes(p.role) || (p.specials || []).length) ? [] : ['rubbymoi']);
  gone.forEach(id => { if (N.shell.hasShortcut && N.shell.hasShortcut(id)) N.shell.toggleShortcut(id); const pin = N.settings.get('apps.pinned'); if (Array.isArray(pin) && pin.includes(id)) N.settings.set('apps.pinned', pin.filter(x => x !== id)); }); } catch (e) {} }, 4000)); })();
