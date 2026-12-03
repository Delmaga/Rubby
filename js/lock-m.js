/* ==========================================================================
   RUBBY MOBILE — VERROUILLAGE ET SÉCURITÉ DU TÉLÉPHONE
   • Verrou Face ID / Touch ID / empreinte (WebAuthn, capteur du téléphone) :
     Rubby se verrouille à l'ouverture et après X minutes en arrière-plan.
     Le contenu est masqué dans le sélecteur d'applis.
   • Checklist de sécurité iPhone / Android (mises à jour, code, Face ID,
     protection en cas de vol, mode Isolement, double authentification…).
   ========================================================================== */
(function () {
  const LS = localStorage, KEY = 'rubby.m.lock', CK = 'rubby.m.secu';
  const J = (k, d) => { try { const v = JSON.parse(LS.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const BIO = IOS ? 'Face ID / Touch ID' : 'empreinte / visage';
  const cfg = () => J(KEY, null);
  const L = window.RubbyLock = {};

  L.available = async () => { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; } };
  L.enable = async (name, delay) => {
    const cred = await navigator.credentials.create({ publicKey: { rp: { name: 'Rubby', id: location.hostname }, user: { id: rnd(16), name: name || 'rubby', displayName: name || 'Rubby' }, challenge: rnd(32),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none' } });
    LS.setItem(KEY, JSON.stringify({ id: b64u(cred.rawId), delay: delay == null ? 1 : delay }));
  };
  L.disable = async () => { if (await verify()) { LS.removeItem(KEY); return true; } return false; };
  async function verify() {
    const c = cfg(); if (!c) return true;
    try { const a = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64u(c.id), transports: ['internal'] }], userVerification: 'required', timeout: 60000, rpId: location.hostname } }); return !!a; } catch (e) { return false; }
  }

  /* ---------- écran de verrouillage ---------- */
  const st = document.createElement('style');
  st.textContent = `#rbLock{position:fixed;inset:0;z-index:99999;background:radial-gradient(120% 80% at 50% 0%,#2a1430,#0e0810 70%);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;font-family:-apple-system,system-ui,sans-serif;text-align:center}
  #rbLock .lg{width:84px;height:84px;border-radius:26px;background:linear-gradient(135deg,#ff8a5b,#ff3d6e 55%,#7c3aed);display:grid;place-items:center;font-size:38px;box-shadow:0 10px 40px rgba(255,61,110,.4)}
  #rbLock h1{margin:6px 0 0;font-size:24px}#rbLock p{margin:0;opacity:.65;font-size:14px;max-width:320px}#rbLock button{width:100%;max-width:320px;padding:16px;border-radius:16px;border:0;background:linear-gradient(135deg,#ff5e7e,#ff3d6e);color:#fff;font:700 16px -apple-system,system-ui,"Segoe UI",sans-serif}
  #rbLock button.lnk{background:none;color:#c4b5fd;text-decoration:underline;font-weight:600;font-size:14px}#rbLock .err{color:#fda4af;font-size:13px;min-height:16px}
  html.rb-hide body>*:not(#rbLock){filter:blur(24px)}
  #rbSecu{position:fixed;inset:0;z-index:2100;background:#0e0810;color:#fff;overflow:auto;padding:max(20px,env(safe-area-inset-top)) 16px max(24px,env(safe-area-inset-bottom));font-family:-apple-system,system-ui,sans-serif}
  #rbSecu h1{font-size:24px;margin:6px 0}#rbSecu .sc{font-size:44px;font-weight:800}#rbSecu .it{display:flex;gap:12px;align-items:flex-start;padding:12px;border-radius:14px;background:rgba(255,255,255,.06);margin-bottom:8px}
  #rbSecu .it input{width:22px;height:22px;margin-top:2px;flex:none;accent-color:#10b981}#rbSecu .it b{display:block}#rbSecu .it small{opacity:.7;line-height:1.4;display:block;margin-top:3px}#rbSecu .it em{font-style:normal;font-size:11px;padding:2px 7px;border-radius:10px;background:#dc2626;margin-left:6px}
  #rbSecu button{width:100%;padding:15px;border-radius:16px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#fff;font:700 15px -apple-system,system-ui,"Segoe UI",sans-serif;margin-top:10px}#rbSecu button.pri{background:linear-gradient(135deg,#10b981,#059669);border:0}
  #rbSecu select{width:100%;padding:12px;border-radius:12px;background:rgba(255,255,255,.07);color:#fff;border:1px solid rgba(255,255,255,.14);font:inherit;margin-top:8px}`;
  document.head.appendChild(st);

  let locked = false, hiddenAt = 0;
  function lock() {
    if (locked || !cfg()) return; locked = true;
    const o = document.createElement('div'); o.id = 'rbLock';
    o.innerHTML = `<div class="lg">🔒</div><h1>Rubby est verrouillé</h1><p>Déverrouille avec ${BIO} pour continuer.</p><button data-u>Déverrouiller</button><div class="err"></div><button class="lnk" data-r>Je n’arrive pas à déverrouiller</button>`;
    document.body.appendChild(o);
    const go = async () => { o.querySelector('.err').textContent = ''; if (await verify()) { locked = false; o.remove(); document.documentElement.classList.remove('rb-hide'); } else o.querySelector('.err').textContent = 'Non reconnu. Réessaie.'; };
    o.querySelector('[data-u]').onclick = go;
    o.querySelector('[data-r]').onclick = () => { if (!confirm('Pour retrouver l’accès sans ' + BIO + ', Rubby va te déconnecter de tous tes comptes sur ce téléphone. Tu devras remettre ton identifiant et ton mot de passe. Continuer ?')) return;
      Object.keys(LS).filter(k => k.startsWith('rubby-m-sb-') || k === 'rubby.m.active' || k === 'rubby.m.accounts' || k === KEY).forEach(k => LS.removeItem(k)); location.reload(); };
    setTimeout(go, 350);   /* iOS / Android : tente directement (le bouton reste là si le système exige un appui) */
  }
  document.addEventListener('visibilitychange', () => {
    const c = cfg(); if (!c) return;
    if (document.hidden) { hiddenAt = Date.now(); document.documentElement.classList.add('rb-hide'); }
    else { if (Date.now() - hiddenAt >= (c.delay || 0) * 60000) lock(); else document.documentElement.classList.remove('rb-hide'); }
  });
  const boot = () => { if (cfg()) lock(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  /* ---------- checklist de sécurité du téléphone ---------- */
  const ITEMS = IOS ? [
    ['maj', 'iOS à jour (mises à jour automatiques)', 'Réglages › Général › Mise à jour logicielle › Mises à jour automatiques : tout activer, y compris « Réponses de sécurité ».', 1],
    ['code', 'Code à 6 chiffres ou plus (pas 4)', 'Réglages › Face ID et code › Modifier le code › Options : code alphanumérique pour le maximum.', 1],
    ['vol', 'Protection en cas de vol de l’appareil', 'Réglages › Face ID et code › Protection en cas de vol : ACTIVÉE. Un voleur qui connaît ton code ne pourra pas changer ton mot de passe Apple.', 1],
    ['a2f', 'Identifiant Apple : double authentification + clé de secours', 'Réglages › [ton nom] › Connexion et sécurité. Ajoute une clé de récupération ou un contact de récupération.', 1],
    ['loc', 'Localiser mon iPhone activé', 'Réglages › [ton nom] › Localiser › Localiser mon iPhone + « Envoyer la dernière position ».', 1],
    ['effacer', 'Effacer les données après 10 codes erronés', 'Réglages › Face ID et code › Effacer les données (garde une sauvegarde iCloud).', 0],
    ['verrou', 'Verrouillage automatique 1 minute', 'Réglages › Luminosité et affichage › Verrouillage auto.', 0],
    ['notif', 'Aperçu des notifications masqué quand verrouillé', 'Réglages › Notifications › Afficher les aperçus › Si déverrouillé. Personne ne lit tes codes de validation sur l’écran verrouillé.', 0],
    ['centre', 'Centre de contrôle bloqué sur l’écran verrouillé', 'Réglages › Face ID et code › Autoriser l’accès en mode verrouillé : désactive Centre de contrôle, Accessoires USB et Wallet.', 0],
    ['sim', 'Code PIN de la carte SIM', 'Réglages › Données cellulaires › PIN de la SIM. Empêche un voleur d’utiliser ta SIM pour recevoir tes codes SMS.', 0],
    ['apps', 'Applis : uniquement depuis l’App Store, permissions vérifiées', 'Réglages › Confidentialité et sécurité : vérifie qui a accès à la position, aux photos, au micro et à la caméra.', 0],
    ['iso', 'Mode Isolement (si tu te sens ciblé)', 'Réglages › Confidentialité et sécurité › Mode Isolement : protection maximale contre les logiciels espions, au prix de quelques fonctions.', 0],
    ['rubby', 'Rubby verrouillé par Face ID', 'Active le verrou juste en dessous.', 1]
  ] : [
    ['maj', 'Android et Google Play à jour', 'Paramètres › Sécurité › Mise à jour de sécurité et Mise à jour du système Google Play.', 1],
    ['code', 'Code PIN 6 chiffres ou mot de passe (pas de schéma)', 'Paramètres › Sécurité › Verrouillage de l’écran.', 1],
    ['vol', 'Protection contre le vol (verrouillage en cas de vol)', 'Paramètres › Google › Tous les services › Protection contre le vol : tout activer.', 1],
    ['a2f', 'Compte Google : validation en deux étapes + clé d’accès', 'myaccount.google.com › Sécurité.', 1],
    ['loc', 'Localiser mon appareil activé', 'Paramètres › Google › Tous les services › Localiser mon appareil.', 1],
    ['protect', 'Play Protect activé', 'Play Store › ton profil › Play Protect : analyse des applis activée.', 1],
    ['sources', 'Installation d’applis inconnues interdite', 'Paramètres › Applications › Accès spécial › Installer des applis inconnues : tout sur « Non autorisé ».', 1],
    ['verrou', 'Verrouillage automatique 1 minute', 'Paramètres › Affichage › Mise en veille de l’écran.', 0],
    ['notif', 'Contenu sensible masqué sur l’écran verrouillé', 'Paramètres › Notifications › Notifications sur l’écran de verrouillage › masquer le contenu sensible.', 0],
    ['sim', 'Code PIN de la carte SIM', 'Paramètres › Sécurité › Plus › Verrouillage SIM.', 0],
    ['perm', 'Permissions des applis vérifiées', 'Paramètres › Sécurité et confidentialité › Gestionnaire d’autorisations.', 0],
    ['adv', 'Protection avancée (Android 16 et plus, si tu te sens ciblé)', 'Paramètres › Sécurité › Protection avancée.', 0],
    ['rubby', 'Rubby verrouillé par empreinte / visage', 'Active le verrou juste en dessous.', 1]
  ];
  L.screen = async (name) => {
    const done = J(CK, {}); if (cfg()) done.rubby = true;
    const o = document.getElementById('rbSecu') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'rbSecu' }));
    const avail = await L.available(), c = cfg();
    const sc = () => { const W = ITEMS.reduce((s, i) => s + (i[3] ? 2 : 1), 0), g = ITEMS.filter(i => done[i[0]]).reduce((s, i) => s + (i[3] ? 2 : 1), 0); return Math.round(g / W * 100); };
    const draw = () => {
      const s = sc(), col = s >= 85 ? '#10b981' : s >= 60 ? '#eab308' : '#ef4444';
      o.innerHTML = `<h1>🛡️ Sécurité du téléphone</h1><div class="sc" style="color:${col}">${s}<small style="font-size:18px">/100</small></div><p style="opacity:.7;font-size:14px">Coche ce que tu as fait (${IOS ? 'iPhone' : 'Android'}). Les points <em style="font-style:normal;background:#dc2626;padding:1px 6px;border-radius:8px;font-size:11px">essentiel</em> sont prioritaires.</p>
        ${ITEMS.map(([k, t, d, ess]) => `<label class="it"><input type="checkbox" data-k="${k}" ${done[k] ? 'checked' : ''} ${k === 'rubby' ? 'disabled' : ''}><span><b>${t}${ess ? '<em>essentiel</em>' : ''}</b><small>${d}</small></span></label>`).join('')}
        <h1 style="font-size:19px;margin-top:20px">🔒 Verrou ${BIO} pour Rubby</h1>
        ${!avail ? `<p style="opacity:.7">Ce téléphone ne propose pas ${BIO} à Rubby. ${IOS ? 'Ajoute Rubby à l’écran d’accueil (Partager › Sur l’écran d’accueil) et active Face ID dans Réglages.' : 'Active une empreinte ou le déverrouillage par visage dans Paramètres › Sécurité.'}</p>`
          : c ? `<p style="opacity:.8">Activé ✅ — Rubby se verrouille à l’ouverture et après :</p><select data-d>${[[0, 'immédiatement'], [1, '1 minute'], [5, '5 minutes'], [15, '15 minutes']].map(([v, l]) => `<option value="${v}" ${c.delay === v ? 'selected' : ''}>${l} en arrière-plan</option>`).join('')}</select><button data-off>Désactiver le verrou</button>`
          : `<p style="opacity:.8">Personne ne pourra ouvrir Rubby (tes comptes, tes PC, Rubby Staff) sans ton visage ou ton empreinte, même avec ton téléphone déverrouillé.</p><button class="pri" data-on>Activer le verrou ${BIO}</button>`}
        <div class="err" style="color:#fda4af;text-align:center;margin-top:8px"></div><button data-x>Fermer</button>`;
    };
    draw();
    o.onchange = e => { const k = e.target.dataset.k; if (k) { done[k] = e.target.checked; LS.setItem(CK, JSON.stringify(done)); draw(); } if (e.target.hasAttribute('data-d')) { const x = cfg(); x.delay = +e.target.value; LS.setItem(KEY, JSON.stringify(x)); } };
    o.onclick = async e => { const b = e.target.closest('button'); if (!b) return; const err = t => { o.querySelector('.err').textContent = t; };
      if (b.hasAttribute('data-x')) return o.remove();
      if (b.hasAttribute('data-on')) { try { await L.enable(name, 1); done.rubby = true; LS.setItem(CK, JSON.stringify(done)); L.screen(name); } catch (x) { err('Activation annulée ou impossible : ' + (x.message || x)); } }
      if (b.hasAttribute('data-off')) { if (await L.disable()) { done.rubby = false; LS.setItem(CK, JSON.stringify(done)); L.screen(name); } else err('Non reconnu : le verrou reste activé.'); }
    };
  };
})();
