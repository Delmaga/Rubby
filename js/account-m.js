/* ==========================================================================
   RUBBY MOBILE — COMPTES
   • Il faut un compte Rubby pour utiliser l'app (sinon : Support seulement).
   • Plusieurs comptes sur le même téléphone ; chacun a son propre espace
     (PC reliés, réglages…). Le dernier compte utilisé reste connecté.
   • Staff / admin : code à 6 chiffres (30 s) + console Rubby Staff.
   ========================================================================== */
(function () {
  const C = window.RUBBY_CLOUD || {}; if (!window.supabase || !C.url || /__/.test(C.url)) return;
  const DOMAIN = 'rubby-os.app', LS = localStorage;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const J = (k, d) => { try { const v = JSON.parse(LS.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const keep = k => k.startsWith('rubby.m.') || k.startsWith('rubby-m-sb-') || k === 'rubby-account-mobile';
  const active = () => LS.getItem('rubby.m.active');
  const saved = () => J('rubby.m.accounts', []);
  const setSaved = l => LS.setItem('rubby.m.accounts', JSON.stringify(l));
  const client = uid => window.supabase.createClient(C.url, C.anon, { auth: { persistSession: true, storageKey: 'rubby-m-sb-' + (uid || 'new'), autoRefreshToken: true } });
  let sb = client(active());
  try { const mp = LS.getItem('rubby.m.push'); if (mp) LS.setItem('rubby.push', mp); } catch (e) {}   /* une seule clé de notification par téléphone */
  const fn = async (action, body, cli) => {
    const { data: s } = await (cli || sb).auth.getSession();
    const r = await fetch(C.url + '/functions/v1/rubby-admin', { method: 'POST', headers: { 'content-type': 'application/json', apikey: C.anon, authorization: 'Bearer ' + ((s.session && s.session.access_token) || C.anon) }, body: JSON.stringify(Object.assign({ action }, body || {})) });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || 'Serveur indisponible'); return j;
  };
  const M = window.RubbyAccount = { profile: null, aal: 'aal1' };
  Object.defineProperty(M, 'sb', { get: () => sb }); M.uid = () => active();
  const isStaff = () => M.profile && ['moderator', 'staff', 'admin'].includes(M.profile.role);
  const isTeam = () => M.profile && ['helper', 'moderator', 'staff', 'admin'].includes(M.profile.role);

  /* ---------- espaces séparés : on range les données du compte actif et on sort celles du suivant ---------- */
  function switchTo(uid) {
    const cur = active();
    if (cur) { const snap = {}; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (!keep(k)) snap[k] = LS.getItem(k); } LS.setItem('rubby.m.space.' + cur, JSON.stringify(snap)); }
    if (cur || LS.getItem('rubby.m.adopted')) { const ks = []; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (!keep(k)) ks.push(k); } ks.forEach(k => LS.removeItem(k)); }
    LS.setItem('rubby.m.adopted', '1');   /* le tout premier compte garde ce qui était déjà sur le téléphone */
    if (uid) { const snap = J('rubby.m.space.' + uid, {}); for (const k in snap) LS.setItem(k, snap[k]); LS.setItem('rubby.m.active', uid); } else LS.removeItem('rubby.m.active');
    location.hash = ''; location.reload();
  }

  /* ---------- interface ---------- */
  const css = document.createElement('style');
  css.textContent = `#rbAcc{position:fixed;inset:0;z-index:2000;background:radial-gradient(120% 80% at 50% 0%,#2a1430,#0e0810 70%);color:#fff;overflow:auto;font-family:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:max(24px,env(safe-area-inset-top)) 18px max(24px,env(safe-area-inset-bottom))}
  #rbAcc .bx{width:100%;max-width:420px}#rbAcc h1{font-size:26px;margin:10px 0 6px;text-align:center}#rbAcc p{color:rgba(255,255,255,.65);font-size:14px;line-height:1.45;text-align:center;margin:0 0 14px}
  #rbAcc .lg{width:72px;height:72px;margin:0 auto;border-radius:22px;background:linear-gradient(135deg,#ff8a5b,#ff3d6e 55%,#7c3aed);display:grid;place-items:center;font:800 30px/1 -apple-system,system-ui,"Segoe UI",sans-serif;box-shadow:0 10px 40px rgba(255,61,110,.4)}
  #rbAcc input{width:100%;box-sizing:border-box;margin:0 0 10px;padding:15px 16px;border-radius:16px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff;font:500 16px -apple-system,system-ui,"Segoe UI",sans-serif;outline:none}
  #rbAcc button{width:100%;margin:0 0 10px;padding:15px;border-radius:16px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#fff;font:700 15.5px -apple-system,system-ui,"Segoe UI",sans-serif}
  #rbAcc button.pri{background:linear-gradient(135deg,#ff5e7e,#ff3d6e);border:0;box-shadow:0 8px 26px rgba(255,61,110,.35)}#rbAcc button.lnk{background:none;border:0;color:#c4b5fd;font-weight:600;text-decoration:underline;font-size:14px}
  #rbAcc .err{color:#fda4af;font-size:13.5px;text-align:center;min-height:18px}#rbAcc .acc{display:flex;align-items:center;gap:12px;text-align:left}#rbAcc .acc i{font-style:normal;width:40px;height:40px;border-radius:50%;background:#7c3aed;display:grid;place-items:center;font-weight:800}
  #rbAcc .acc small{display:block;opacity:.6;font-weight:500;font-size:12.5px}#rbAcc .qr{background:#fff;border-radius:14px;padding:8px;width:190px;margin:0 auto 10px}#rbAcc .qr img{width:100%;display:block}
  #rbAccChip{position:absolute;top:max(12px,env(safe-area-inset-top));left:14px;z-index:5;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.08);color:#fff;border-radius:999px;padding:7px 12px 7px 8px;font:600 13px -apple-system,system-ui,"Segoe UI",sans-serif;display:flex;align-items:center;gap:7px}
  #rbAccChip i{font-style:normal;width:22px;height:22px;border-radius:50%;background:#7c3aed;display:grid;place-items:center;font-size:11px;font-weight:800}
  #rbStaff{position:fixed;inset:0;z-index:1900;background:#0e0810;color:#fff;display:flex;flex-direction:column;font-family:inherit}
  #rbStaff header{display:flex;align-items:center;gap:10px;padding:max(14px,env(safe-area-inset-top)) 14px 10px}#rbStaff header b{flex:1;font-size:18px}#rbStaff header button{border:0;background:rgba(255,255,255,.1);color:#fff;border-radius:12px;padding:8px 12px;font:600 14px -apple-system,system-ui,"Segoe UI",sans-serif}
  #rbStaff nav{display:flex;gap:6px;padding:0 12px 10px;overflow:auto}#rbStaff nav button{flex:0 0 auto;border:0;border-radius:999px;padding:8px 14px;background:rgba(255,255,255,.08);color:#fff;font:600 13.5px -apple-system,system-ui,"Segoe UI",sans-serif}#rbStaff nav button.on{background:#ff3d6e}
  #rbStaff main{flex:1;overflow:auto;padding:4px 14px max(20px,env(safe-area-inset-bottom))}#rbStaff .it{background:rgba(255,255,255,.06);border-radius:16px;padding:12px 14px;margin-bottom:8px}#rbStaff .it b{display:block}#rbStaff .it small{opacity:.6}
  #rbStaff .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#rbStaff .row button,#rbStaff .bt{border:0;border-radius:12px;padding:9px 12px;background:rgba(255,255,255,.1);color:#fff;font:600 13px -apple-system,system-ui,"Segoe UI",sans-serif}#rbStaff .bt.pri,#rbStaff .row button.pri{background:#ff3d6e}
  #rbStaff input,#rbStaff textarea,#rbStaff select{width:100%;box-sizing:border-box;margin:0 0 8px;padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff;font:500 15px -apple-system,system-ui,"Segoe UI",sans-serif}
  #rbStaff .m{border-radius:14px;padding:9px 12px;margin:6px 0;max-width:85%;background:rgba(255,255,255,.08)}#rbStaff .m.s{margin-left:auto;background:rgba(255,61,110,.25)}#rbStaff .m small{display:block;opacity:.55;font-size:11px}
  #rbStaff .ok{color:#86efac}#rbStaff .no{color:#fca5a5}#rbStaff .apps{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:8px;font-size:13.5px}#rbStaff .apps label{display:flex;gap:6px;align-items:center}#rbStaff .apps input{width:auto;margin:0}`;
  document.head.appendChild(css);
  let ov = null;
  const overlay = () => { if (!ov) { ov = document.createElement('div'); ov.id = 'rbAcc'; document.body.appendChild(ov); } return ov; };
  const close = () => { if (ov) { ov.remove(); ov = null; } };
  const err = m => { const e = ov && ov.querySelector('.err'); if (e) e.textContent = m || ''; };

  function drawLogin(msg, prefill) {
    const o = overlay(), list = saved().filter(a => a.uid !== active());
    o.innerHTML = `<div class="bx"><div class="lg">R</div><h1>Connexion à Rubby</h1><p>Entre l’identifiant et le mot de passe donnés par le staff Rubby.</p>
      ${list.length ? `<p style="margin-top:4px">Comptes sur ce téléphone :</p>${list.map(a => `<button class="acc" data-u="${esc(a.uid)}"><i>${esc((a.name || a.login || '?')[0].toUpperCase())}</i><span>${esc(a.name || a.login)}<small>${esc(a.login)}</small></span></button>`).join('')}<p style="margin-top:8px">ou un autre compte :</p>` : ''}
      <input id="aL" placeholder="Identifiant" autocapitalize="off" autocomplete="username" value="${esc(prefill || '')}"><input id="aP" type="password" placeholder="Mot de passe" autocomplete="current-password">
      <button class="pri" data-a="in">Se connecter</button><div class="err">${esc(msg || '')}</div>
      <p style="margin-top:14px">Pas encore de compte ? Demande-le au support : le staff te répond par écrit et crée ton accès.</p>
      <button data-a="sup">Ouvrir le Support</button></div>`;
    o.onclick = async e => {
      const u = e.target.closest('[data-u]'); if (u) return switchTo(u.dataset.u);
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'sup') { location.href = 'support/'; return; }
      if (a.dataset.a === 'in') login(o.querySelector('#aL').value.trim().toLowerCase(), o.querySelector('#aP').value, a);
    };
    o.onkeydown = e => { if (e.key === 'Enter') o.querySelector('[data-a="in"]').click(); };
  }
  async function login(lg, pw, btn) {
    if (!lg || !pw) return err('Identifiant et mot de passe');
    btn.disabled = true; err('');
    try {
      const tmp = client('new'); await tmp.auth.signOut().catch(() => {});
      const { data, error } = await tmp.auth.signInWithPassword({ email: lg + '@' + DOMAIN, password: pw });
      if (error) throw new Error(/invalid/i.test(error.message) ? 'Identifiant ou mot de passe incorrect' : /fetch/i.test(error.message) ? 'Pas de connexion à Internet' : error.message);
      const { data: p } = await tmp.from('accounts').select('*').eq('id', data.user.id).maybeSingle();
      if (!p || !p.active) { await tmp.auth.signOut(); throw new Error('Ce compte est désactivé. Écris au support.'); }
      if (p.role === 'guest') { await tmp.auth.signOut(); throw new Error('Compte invité : utilise le Support.'); }
      /* la session passe dans l'espace de ce compte */
      const raw = LS.getItem('rubby-m-sb-new'); if (raw) { LS.setItem('rubby-m-sb-' + p.id, raw); LS.removeItem('rubby-m-sb-new'); }
      setSaved([{ uid: p.id, login: p.login, name: p.display_name, role: p.role }].concat(saved().filter(a => a.uid !== p.id)).slice(0, 6));
      if (active() === p.id) return location.reload();
      switchTo(p.id);
    } catch (x) { err(x.message || String(x)); btn.disabled = false; }
  }
  async function drawMfa() {
    const o = overlay(); let f = []; try { const { data } = await sb.auth.mfa.listFactors(); f = (data && data.totp || []).filter(x => x.status === 'verified'); } catch (e) {}
    let en = null;
    if (!f.length) { try { const { data: all } = await sb.auth.mfa.listFactors(); for (const x of (all && all.all || []).filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: x.id }); const r = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'Rubby OS', friendlyName: 'Rubby ' + Date.now().toString(36) }); if (r.error) throw r.error; en = r.data; } catch (x) { return drawLogin(x.message); } }
    o.innerHTML = `<div class="bx"><div class="lg">🔐</div><h1>${en ? 'Double authentification' : 'Code de sécurité'}</h1>
      <p>${en ? 'Ton compte staff est protégé par un code à 6 chiffres qui change toutes les 30 s. Ajoute-le dans ton app de codes (Mots de passe › Codes, ou Google Authenticator) avec ce code :' : 'Tape le code à 6 chiffres de ton app de codes.'}</p>
      ${en ? `<div class="qr"><img src="${en.totp.qr_code}" alt=""></div><p style="user-select:all;font-weight:700;word-break:break-all">${esc(en.totp.secret)}</p>` : ''}
      <input id="aC" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" style="text-align:center;font-size:24px;letter-spacing:.3em">
      <button class="pri" data-a="ok">Valider</button><div class="err"></div><button data-a="out">Se déconnecter</button></div>`;
    const inp = o.querySelector('#aC');
    const go = async () => { const r = await sb.auth.mfa.challengeAndVerify({ factorId: en ? en.id : f[0].id, code: inp.value.trim() }); if (r.error) { err('Code incorrect'); inp.value = ''; } else { close(); start(); } };
    inp.oninput = () => { if (/^\d{6}$/.test(inp.value)) go(); };
    o.onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'out') M.logout(); else go(); };
  }
  M.logout = async () => { const cur = active(); try { await M.pushOff(); } catch (e) {} try { await sb.auth.signOut(); } catch (e) {} LS.removeItem('rubby-m-sb-' + cur); setSaved(saved().filter(a => a.uid !== cur)); const next = saved()[0]; switchTo(next ? next.uid : null); };

  /* ---------- démarrage ---------- */
  async function start() {
    const uid = active();
    if (!uid) return drawLogin();
    const { data } = await sb.auth.getSession(); const me = saved().find(a => a.uid === uid) || {};
    if (!data.session) return drawLogin('Ta session a expiré : reconnecte-toi.', me.login);
    let p = null, offline = false;
    try { const r = await sb.from('accounts').select('*').eq('id', uid).maybeSingle(); if (r.error) throw r.error; p = r.data; LS.setItem('rubby.m.prof.' + uid, JSON.stringify(p)); }
    catch (e) { offline = true; p = J('rubby.m.prof.' + uid, null); }
    if (!offline && (!p || !p.active)) { await sb.auth.signOut().catch(() => {}); return drawLogin('Ce compte est désactivé.'); }
    M.profile = p; try { const { data: l } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); M.aal = l.currentLevel; } catch (e) { M.aal = offline ? 'aal2' : 'aal1'; }
    if (isTeam() && M.aal !== 'aal2' && !offline) return drawMfa();
    close(); chip(); listen(); if (LS.getItem('rubby.m.pushon.' + uid)) M.pushOn(false);
  }
  function chip() {
    const home = document.getElementById('s-home'); if (!home || document.getElementById('rbAccChip')) return;
    const b = document.createElement('button'); b.id = 'rbAccChip'; const n = M.profile ? M.profile.display_name : '';
    b.innerHTML = `<i>${esc((n || '?')[0].toUpperCase())}</i>${esc(n)}${isTeam() ? ' · Équipe' : ''}`; b.onclick = menu; home.appendChild(b);
  }
  function menu() {
    const o = overlay(), others = saved().filter(a => a.uid !== active());
    o.innerHTML = `<div class="bx"><div class="lg">${esc((M.profile.display_name || '?')[0].toUpperCase())}</div><h1>${esc(M.profile.display_name)}</h1><p>${esc(M.profile.login)} · ${{ user: 'Utilisateur', helper: 'Helpeur', moderator: 'Modérateur', staff: 'Modérateur', admin: 'Administrateur' }[M.profile.role] || ''}</p>
      ${isTeam() ? '<button class="pri" data-a="staff">' + (isStaff() ? 'Rubby Staff' : 'Support (équipe)') + '</button>' : ''}
      ${others.map(a => `<button class="acc" data-u="${esc(a.uid)}"><i>${esc((a.name || '?')[0].toUpperCase())}</i><span>Passer sur ${esc(a.name || a.login)}<small>${esc(a.login)}</small></span></button>`).join('')}
      <button data-a="secu">🛡️ Sécurité du téléphone et verrou Face ID</button><button data-a="wake">⚡ Allumer mon PC</button><button data-a="mypcs">🔗 Mes PC (relier sans code)</button><button data-a="pcweb">🖥️ Mon PC Rubby en ligne</button><button data-a="push">${LS.getItem('rubby.m.pushon.' + active()) ? '🔕 Couper les notifications' : '🔔 Activer les notifications (app fermée)'}</button><button data-a="add">＋ Ajouter un compte</button><button data-a="sup">Support</button><button data-a="out">Se déconnecter</button><button class="lnk" data-a="x">Fermer</button></div>`;
    o.onclick = e => { const u = e.target.closest('[data-u]'); if (u) return switchTo(u.dataset.u); const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'x') return close(); if (k === 'staff') { close(); return staff(); } if (k === 'add') return drawAdd(); if (k === 'pcweb') { location.href = 'os/'; return; } if (k === 'wake') { close(); return window.RubbyWake && window.RubbyWake.open(); } if (k === 'mypcs') return M.myPcs(); if (k === 'secu') { close(); return window.RubbyLock && window.RubbyLock.screen(M.profile.login); } if (k === 'push') { (LS.getItem('rubby.m.pushon.' + active()) ? M.pushOff().then(() => true) : M.pushOn(true)).then(ok => { if (ok) alert(LS.getItem('rubby.m.pushon.' + active()) ? 'Notifications activées : Rubby Mail, support, staff et demandes arrivent même app fermée.' : 'Notifications coupées pour ce compte.'); menu(); }); return; } if (k === 'sup') { location.href = 'support/'; return; } if (k === 'out') M.logout(); };
  }
  function drawAdd() {
    const o = overlay(); o.innerHTML = `<div class="bx"><div class="lg">＋</div><h1>Ajouter un compte</h1><p>Le compte actuel reste enregistré : tu pourras repasser dessus.</p><input id="aL" placeholder="Identifiant" autocapitalize="off"><input id="aP" type="password" placeholder="Mot de passe"><button class="pri" data-a="in">Se connecter</button><div class="err"></div><button class="lnk" data-a="x">Annuler</button></div>`;
    o.onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'x') return close(); login(o.querySelector('#aL').value.trim().toLowerCase(), o.querySelector('#aP').value, a); };
  }

  /* ---------- mes PC (même compte) : liaison automatique, sans code ---------- */
  M.myPcs = async () => {
    const o = overlay(); o.innerHTML = '<div class="bx"><div class="lg">🖥️</div><h1>Mes PC</h1><p>Chargement…</p></div>';
    const { data, error } = await sb.from('devices').select('*').eq('user_id', active()).order('last_seen', { ascending: false });
    if (error) return drawMsg(error.message);
    const known = (typeof pcsGet === 'function' ? pcsGet() : []).map(p => p.pcId), on = d => Date.now() - new Date(d.last_seen) < 150000;
    o.innerHTML = `<div class="bx"><div class="lg">🖥️</div><h1>Mes PC</h1><p>Les PC où ton compte Rubby est ouvert. Un PC du même compte se relie tout seul, sans code (le PC te prévient par Rubby Mail).</p>
      ${(data || []).map(d => `<button class="acc" data-d="${esc(d.id)}" ${d.link_pc_id ? '' : 'disabled'}><i>${on(d) ? '🟢' : '⚪'}</i><span>${esc(d.pc_name)}<small>${on(d) ? 'en ligne' : 'vu le ' + new Date(d.last_seen).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${known.includes(d.link_pc_id) ? ' · déjà relié' : d.link_pc_id ? '' : ' · Rubby Link désactivé'}</small></span></button>`).join('') || '<p>Aucun PC : ouvre Rubby OS sur ton PC avec ce compte.</p>'}
      <div class="err"></div><button class="lnk" data-a="x">Fermer</button></div>`;
    o.onclick = async e => { if (e.target.closest('[data-a="x"]')) return close(); const b = e.target.closest('[data-d]'); if (!b) return; const d = data.find(x => x.id === b.dataset.d);
      if (known.includes(d.link_pc_id) && typeof pcsGet === 'function') { const c = pcsGet().find(p => p.pcId === d.link_pc_id); if (c && typeof RL !== 'undefined') { RL.use(c); close(); location.reload(); } return; }
      if (!on(d)) return err('Ce PC est éteint ou hors ligne : allume-le et ouvre Rubby OS.');
      b.disabled = true; err('Liaison en cours… (le PC doit être allumé avec Rubby OS ouvert)');
      const name = (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Téléphone') + ' de ' + (M.profile.display_name || '');
      const { data: r, error: e2 } = await sb.from('link_pairs').insert({ owner: active(), device_id: d.id, phone_name: name }).select().single(); if (e2) { b.disabled = false; return err(e2.message); }
      for (let i = 0; i < 30; i++) { await new Promise(z => setTimeout(z, 1000)); const { data: x } = await sb.from('link_pairs').select('*').eq('id', r.id).single(); if (x && x.status === 'done' && x.token) {
          const c = { pcId: x.pc_id, token: x.token, name: x.pc_name || d.pc_name, device: 'link', at: Date.now() };
          await sb.from('link_pairs').update({ status: 'used', token: null }).eq('id', r.id);
          if (typeof pcsAdd === 'function') pcsAdd(c); if (typeof RL !== 'undefined') RL.use(c); close(); alert('Relié à ' + c.name + ' !'); location.reload(); return; }
        if (x && x.status === 'refused') break; }
      b.disabled = false; err('Le PC n’a pas répondu. Vérifie qu’il est allumé, que Rubby OS est ouvert avec ce compte (version 1.7.6 ou plus), puis réessaie.'); };
  };
  const drawMsg = m => { overlay().innerHTML = `<div class="bx"><p>${esc(m)}</p><button data-a="x">Fermer</button></div>`; ov.onclick = () => close(); };

  /* ---------- notifications sur le téléphone, même app fermée (Rubby Mail, support, staff, demandes) ---------- */
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  async function pushKeys() {
    let p = J('rubby.m.push', null) || J('rubby.push', null);
    if (!p) { const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); p = { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), priv: (await crypto.subtle.exportKey('jwk', k.privateKey)).d }; }
    LS.setItem('rubby.m.push', JSON.stringify(p)); LS.setItem('rubby.push', JSON.stringify(p)); return p;   /* une seule clé par téléphone (partagée avec les PC reliés) */
  }
  M.pushOn = async ask => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { if (ask) alert('Sur iPhone : ajoute d’abord Rubby à l’écran d’accueil (Partager › Sur l’écran d’accueil), puis ouvre-la depuis l’icône.'); return false; }
      if (Notification.permission !== 'granted') { if (!ask) return false; if (await Notification.requestPermission() !== 'granted') { alert('Notifications refusées : autorise-les dans les réglages du téléphone.'); return false; } }
      const p = await pushKeys(), reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
      if (sub && sub.options && sub.options.applicationServerKey && b64u(sub.options.applicationServerKey) !== p.pub) { await sub.unsubscribe(); sub = null; }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(p.pub) });
      const j = sub.toJSON(); const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, owner: active(), p256dh: j.keys.p256dh, auth: j.keys.auth, vapid_pub: p.pub, vapid_priv: p.priv, updated_at: new Date().toISOString() });
      if (error) throw error; LS.setItem('rubby.m.pushon.' + active(), '1'); return true;
    } catch (x) { if (ask) alert('Activation impossible : ' + (x.message || x)); return false; }
  };
  M.pushOff = async () => { try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sb.from('push_subs').delete().eq('endpoint', sub.endpoint); } catch (e) {} LS.removeItem('rubby.m.pushon.' + active()); };

  /* ---------- notifications en direct (réponses du support, messages du staff, prise en main) ---------- */
  const tell = (t, b) => { try { if (window.notifyLocal) return window.notifyLocal(t, b); } catch (e) {} try { if (Notification.permission === 'granted' && navigator.serviceWorker) navigator.serviceWorker.ready.then(r => r.showNotification(t, { body: b, icon: 'icon-180.png' })); } catch (e) {} };
  function listen() {
    const me = active();
    sb.channel('m-notices').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notices' }, p => { const n = p.new; if ((!n.to_user || n.to_user === me) && n.from_staff !== me) tell(n.title, n.body); }).subscribe();
    sb.channel('m-msgs').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ticket_messages' }, p => { const m = p.new; if (m.sender === me) return; if (isTeam() && !m.from_staff) tell('Support · nouveau message', m.body.slice(0, 140)); else if (m.from_staff) tell('Réponse du support', m.body.slice(0, 140)); }).subscribe();
    sb.channel('m-mail').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mail_box', filter: 'owner=eq.' + me }, p => { if (p.new.folder === 'inbox') tell('Rubby Mail', 'Nouveau message — ouvre Mon PC Rubby en ligne › Rubby Mail'); }).subscribe();
    /* verrou Rubby : quelqu'un s'est trompé de code devant ton PC */
    const intrus = a => { if (!a || !a.at) return; const k = 'rubby.m.alerte.' + me; if (+LS.getItem(k) >= a.at) return; LS.setItem(k, String(a.at)); const h = new Date(a.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); tell('🚨 Quelqu’un essaie d’ouvrir ton PC', `${a.n} mauvais codes Rubby sur ${a.host || 'ton PC'} à ${h}. Si ce n’est pas toi, prends la main depuis Rubby pour voir l’écran.`); try { if (typeof toast === 'function') toast('🚨 ' + a.n + ' mauvais codes sur ' + (a.host || 'ton PC') + ' à ' + h); } catch (e) {} };
    sb.channel('rubby-alert-' + me, { config: { broadcast: { self: false } } }).on('broadcast', { event: 'intrus' }, ({ payload }) => intrus(payload)).on('broadcast', { event: 'awake' }, ({ payload: p }) => { tell('⚡ ' + ((p && p.host) || 'Ton PC') + ' est allumé', 'Tu peux prendre la main depuis Rubby.'); try { if (typeof toast === 'function') toast('⚡ ' + ((p && p.host) || 'Ton PC') + ' est allumé'); } catch (e) {} }).subscribe();
    sb.storage.from('perso').download(me + '/.rubby/alerte.json').then(async ({ data }) => { if (data && Date.now() - JSON.parse(await data.text()).at < 864e5) intrus(JSON.parse(await data.text())); }).catch(() => {});
    if (isTeam()) sb.channel('m-tk').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tickets' }, p => tell('Nouveau ticket', (p.new.contact_name ? p.new.contact_name + ' : ' : '') + p.new.subject)).subscribe();
  }

  /* ---------- RUBBY STAFF (téléphone) ---------- */
  const APPS = [['*', 'Toutes'], ['pcapps', 'Applis du PC'], ['files', 'Fichiers'], ['browser', 'Navigateur'], ['store', 'Boutique'], ['settings', 'Paramètres'], ['mail', 'Mail'], ['library', 'Bibliothèque'], ['rubbylite', 'Rubby Lite'], ['rubbylink', 'Téléphone'], ['messages', 'Messages'], ['notes', 'Bloc-notes'], ['terminal', 'Terminal'], ['games', 'Jeux']];
  const ROLE = { guest: 'Invité', user: 'Utilisateur', helper: 'Helpeur', moderator: 'Modérateur', staff: 'Modérateur', admin: 'Admin' }, ST = { open: 'Nouveau', answered: 'Répondu', waiting: 'En attente', closed: 'Fermé' };
  const when = t => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const isAdmin = () => M.profile && M.profile.role === 'admin';
  function staff(tab) {
    let el = document.getElementById('rbStaff'); if (!el) { el = document.createElement('div'); el.id = 'rbStaff'; document.body.appendChild(el); }
    const T = isStaff() ? [['tk', 'Tickets'], ['us', 'Comptes'], ['dv', 'En ligne'], ['nt', 'Notifier']].concat(isAdmin() ? [['ia', 'Cerveau de Rubby']] : []) : [['tk', 'Tickets']]; tab = tab || 'tk';
    el.innerHTML = `<header><b>Rubby Staff</b><button data-x="close">Fermer</button></header><nav>${T.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</nav><main><p style="opacity:.6">Chargement…</p></main>`;
    const main = el.querySelector('main');
    el.onclick = e => { const t = e.target.closest('[data-t]'); if (t) return staff(t.dataset.t); if (e.target.closest('[data-x="close"]')) el.remove(); };
    V[tab](main).catch(x => { main.innerHTML = `<p class="no">${esc(x.message || x)}</p>`; });
  }
  const pickApps = cur => `<div class="apps">${APPS.map(([k, l]) => `<label><input type="checkbox" value="${k}" ${(cur || []).includes(k) ? 'checked' : ''}>${l}</label>`).join('')}</div>`;
  const picked = el => [...el.querySelectorAll('.apps input:checked')].map(i => i.value);
  const brainFn = async body => { const { data: s } = await sb.auth.getSession(); const r = await fetch(C.url + '/functions/v1/rubby-brain', { method: 'POST', headers: { 'content-type': 'application/json', apikey: C.anon, authorization: 'Bearer ' + (s.session && s.session.access_token) }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Erreur ' + r.status); return j; };
  const V = {
    /* cerveau en ligne de Rubby : la clé est envoyée au serveur, testée puis gardée côté serveur (jamais renvoyée aux appareils) */
    async ia(m) {
      const st = await brainFn({ action: 'status' });
      m.innerHTML = `<p><b>Cerveau en ligne de Rubby</b> : il permet à Rubby de discuter de tout, 24 h/24, sur tous les appareils (300 messages par jour et par compte).</p>
        <p>Google Gemini (gratuit) : ${st.gemini ? '✅ branché' : '❌ pas encore'}<br>Anthropic Claude (payant, plus confidentiel) : ${st.anthropic ? '✅ branché' : '—'}</p>
        <p style="opacity:.75;font-size:14px">Clé gratuite : va sur <b>aistudio.google.com</b>, connecte-toi avec un compte Google, « Get API key » › « Create API key », copie-la et colle-la ici. En version gratuite, Google peut utiliser les messages pour améliorer ses produits.</p>
        <select id="pv"><option value="gemini">Google Gemini (gratuit)</option><option value="anthropic">Anthropic Claude (payant)</option></select>
        <input id="ky" type="password" placeholder="Colle la clé ici" autocomplete="off" autocapitalize="off" spellcheck="false">
        <button class="bt pri" data-k="save">Tester et enregistrer</button> <button class="bt" data-k="clear">Retirer la clé</button><p id="res"></p>`;
      m.onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; const res = m.querySelector('#res'), k = b.dataset.k;
        const key = k === 'clear' ? '' : m.querySelector('#ky').value.trim(); if (k === 'save' && !key) return; if (k === 'clear' && !confirm('Retirer cette clé ? Rubby n’aura plus ce cerveau en ligne.')) return;
        b.disabled = true; res.textContent = 'Vérification…';
        try { const j = await brainFn({ action: 'setkey', provider: m.querySelector('#pv').value, key }); m.querySelector('#ky').value = ''; res.textContent = key ? '✅ Clé valide et enregistrée' + (j.model ? ' (modèle ' + j.model + ')' : '') + '. Rubby a son cerveau en ligne !' : 'Clé retirée.'; setTimeout(() => V.ia(m), 2500); }
        catch (x) { res.textContent = '❌ ' + (x.message || x); } b.disabled = false; };
    },
    async tk(m, open) {
      if (open) {
        const [{ data: t }, { data: ms }] = await Promise.all([sb.from('tickets').select('*').eq('id', open).single(), sb.from('ticket_messages').select('*').eq('ticket_id', open).order('id')]);
        m.innerHTML = `<button class="bt" data-k="back">‹ Tickets</button><h3>${esc(t.subject)}</h3><small style="opacity:.6">${esc(t.contact_name || '')} ${t.pc_name ? '· ' + esc(t.pc_name) : ''} · ${ST[t.status]}</small>
          ${(ms || []).map(x => `<div class="m ${x.from_staff ? 's' : ''}"><small>${x.from_staff ? 'Staff' : esc(t.contact_name || 'Utilisateur')} · ${when(x.created_at)}</small>${esc(x.body)}</div>`).join('')}
          <textarea rows="3" id="rep" placeholder="Répondre…"></textarea><div class="row"><button class="pri" data-k="send">Envoyer</button><button data-k="conv">Créer son compte</button><button data-k="close">${t.status === 'closed' ? 'Rouvrir' : 'Fermer'}</button></div>`;
        m.onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
          try {
            if (k === 'back') return V.tk(m);
            if (k === 'send') { const body = m.querySelector('#rep').value.trim(); if (!body) return; const { error } = await sb.from('ticket_messages').insert({ ticket_id: open, body, from_staff: true }); if (error) throw error; }
            if (k === 'close') await sb.from('tickets').update({ status: t.status === 'closed' ? 'waiting' : 'closed' }).eq('id', open);
            if (k === 'conv') return V.us(m, { fromGuest: t.owner, name: t.contact_name });
            V.tk(m, open);
          } catch (x) { alert(x.message || x); } };
        return;
      }
      const { data } = await sb.from('tickets').select('*').order('updated_at', { ascending: false }).limit(100);
      m.innerHTML = (data || []).map(t => `<div class="it" data-o="${t.id}"><b>${esc(t.subject)}</b><small>${esc(t.contact_name || '')} · ${ST[t.status]} · ${when(t.updated_at)}</small></div>`).join('') || '<p style="opacity:.6">Aucun ticket.</p>';
      m.onclick = e => { const o = e.target.closest('[data-o]'); if (o) V.tk(m, o.dataset.o); };
    },
    async us(m, create) {
      if (create) {
        m.innerHTML = `<h3>${create.fromGuest ? 'Créer le compte de cette personne' : 'Nouveau compte'}</h3><input id="n" placeholder="Nom affiché" value="${esc(create.name || '')}"><input id="l" placeholder="Identifiant (ex. lucas.m)" autocapitalize="off"><input id="p" placeholder="Mot de passe (vide = généré)">
          <select id="r"><option value="user">Utilisateur</option><option value="helper">Helpeur</option><option value="moderator">Modérateur</option><option value="admin">Administrateur</option></select><div class="apps spec">${[['rh', 'RH'], ['compta', 'Compta'], ['info', 'Informatique'], ['cvc', 'CVC / SAV']].map(([k, l]) => `<label><input type="checkbox" value="${k}">${l}</label>`).join('')}</div>${pickApps(['files', 'browser', 'settings', 'pcapps'])}<div class="row"><button class="pri" data-k="go">Créer</button><button data-k="back">Annuler</button></div>`;
        m.onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; if (b.dataset.k === 'back') return V.us(m);
          try { b.disabled = true; const r = await fn(create.fromGuest ? 'convert' : 'create', { id: create.fromGuest, display_name: m.querySelector('#n').value, login: m.querySelector('#l').value, password: m.querySelector('#p').value || undefined, role: m.querySelector('#r').value, apps: [...m.querySelectorAll('.apps:not(.spec) input:checked')].map(i => i.value), specials: [...m.querySelectorAll('.apps.spec input:checked')].map(i => i.value) });
            m.innerHTML = `<h3>Compte créé</h3><p>Donne ces informations à la personne (affichées une seule fois) :</p><div class="it"><b style="user-select:all">${esc(r.login)}</b><small>identifiant</small></div><div class="it"><b style="user-select:all">${esc(r.password)}</b><small>mot de passe</small></div><button class="bt pri" data-k="back">OK</button>`;
          } catch (x) { b.disabled = false; alert(x.message || x); } };
        return;
      }
      const { data } = await sb.from('accounts').select('*').order('created_at', { ascending: false });
      m.innerHTML = (isAdmin() ? `<button class="bt pri" data-k="new" style="margin-bottom:10px">＋ Nouveau compte</button>` : '') + (data || []).filter(p => p.role !== 'guest').map(p => `<div class="it" data-id="${p.id}"><b>${esc(p.display_name)}</b><small>${esc(p.login)} · ${ROLE[p.role]} · ${p.active ? '<span class="ok">actif</span>' : '<span class="no">désactivé</span>'}</small>
        ${isAdmin() ? `<div class="row"><button data-k="apps">Applis</button><button data-k="pw">Mot de passe</button><button data-k="act">${p.active ? 'Désactiver' : 'Activer'}</button></div>` : ''}</div>`).join('');
      m.onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; if (k === 'new') return V.us(m, {}); const p = data.find(x => x.id === b.closest('[data-id]').dataset.id);
        try {
          if (k === 'pw') { if (!confirm('Générer un nouveau mot de passe pour ' + p.display_name + ' ?')) return; const r = await fn('reset_password', { id: p.id }); prompt('Nouveau mot de passe de ' + p.login + ' :', r.password); }
          if (k === 'act') await fn('update', { id: p.id, active: !p.active });
          if (k === 'apps') { const box = b.closest('.it'); if (box.querySelector('.apps')) { await fn('update', { id: p.id, apps: picked(box) }); } else { box.insertAdjacentHTML('beforeend', pickApps(p.apps)); b.textContent = 'Enregistrer'; return; } }
          V.us(m);
        } catch (x) { alert(x.message || x); } };
    },
    async dv(m) {
      const [{ data: d }, { data: ps }, { data: rq }] = await Promise.all([sb.from('devices').select('*').order('last_seen', { ascending: false }), sb.from('accounts').select('id,display_name,login'), sb.from('remote_requests').select('*').order('created_at', { ascending: false }).limit(40)]);
      const who = id => (ps || []).find(p => p.id === id) || {}, on = x => Date.now() - new Date(x.last_seen).getTime() < 150000;
      m.innerHTML = (d || []).map(x => { const r = (rq || []).find(q => q.device_id === x.id && ['approval', 'pending', 'accepted'].includes(q.status));
        return `<div class="it" data-d="${x.id}"><b>${esc(who(x.user_id).display_name || '?')} — ${esc(x.pc_name)}</b><small>${on(x) ? '<span class="ok">En ligne</span>' : 'Hors ligne · ' + when(x.last_seen)} · ${esc(x.rubby_version || '')}</small>
        <div class="row">${r && r.status === 'accepted' ? `<button class="pri" data-k="join" data-r="${r.id}">Prendre la main</button><button data-k="end" data-r="${r.id}">Terminer</button>` : r && r.status === 'approval' ? (isAdmin() ? `<button class="pri" data-k="appr" data-r="${r.id}">Approuver</button>` : r.staff_id === M.profile.id ? `<button class="pri" data-k="unl" data-r="${r.id}">Entrer le code</button>` : '<small>Attend un admin…</small>') : r ? '<small>En attente de son accord…</small>' : `<button data-k="ask" ${on(x) && x.link_pc_id ? '' : 'disabled'}>Demander la prise en main</button>`}<button data-k="msg">Notifier</button></div></div>`; }).join('') || '<p style="opacity:.6">Aucun PC.</p>';
      m.onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; const dev = d.find(x => x.id === b.closest('[data-d]').dataset.d), k = b.dataset.k;
        try {
          if (k === 'ask') { const { error } = await sb.from('remote_requests').insert({ device_id: dev.id, user_id: dev.user_id, staff_name: M.profile.display_name, status: isAdmin() ? 'pending' : 'approval' }); if (error) throw error; alert(isAdmin() ? 'Demande envoyée : la personne doit accepter sur son PC.' : 'Demande envoyée à un administrateur : il te donnera un code.'); }
          if (k === 'join') { const r = rq.find(q => q.id === b.dataset.r); const j = btoa(unescape(encodeURIComponent(JSON.stringify({ pcId: r.pc_id, token: r.token, name: dev.pc_name + ' (assistance)', exp: Date.now() + 2 * 3600e3 })))); location.hash = 'join=' + encodeURIComponent(j); location.reload(); return; }
          if (k === 'appr') { const { data: c, error } = await sb.rpc('remote_approve', { req: b.dataset.r }); if (error) throw error; alert('Code à donner au modérateur : ' + c); }
          if (k === 'unl') { const c = prompt('Code à 6 chiffres donné par l’admin :'); if (!c) return; const { data: ok, error } = await sb.rpc('remote_unlock', { req: b.dataset.r, code: c.trim() }); if (error) throw error; alert(ok ? 'Code accepté : la personne doit accepter sur son PC.' : 'Code incorrect.'); }
          if (k === 'end') await sb.from('remote_requests').update({ status: 'ended' }).eq('id', b.dataset.r);
          if (k === 'msg') { const t = prompt('Titre de la notification :'); if (!t) return; const bd = prompt('Message :') || ''; const { error } = await sb.from('notices').insert({ to_user: dev.user_id, title: t, body: bd }); if (error) throw error; alert('Envoyée.'); }
          V.dv(m);
        } catch (x) { alert(x.message || x); } };
    },
    async nt(m) {
      m.innerHTML = `<p style="opacity:.7">Notification à tout le monde (PC et téléphones).</p><input id="t" placeholder="Titre" maxlength="120"><textarea id="b" rows="4" placeholder="Message" maxlength="1000"></textarea><button class="bt pri" data-k="go">Envoyer à tous</button>`;
      m.onclick = async e => { if (!e.target.closest('[data-k="go"]')) return; const t = m.querySelector('#t').value.trim(); if (!t) return; const { error } = await sb.from('notices').insert({ title: t, body: m.querySelector('#b').value.trim(), to_user: null }); alert(error ? error.message : 'Envoyée à tous.'); };
    }
  };
  M.staff = staff; M._switch = switchTo; M._sb = () => sb;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
