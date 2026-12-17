/* ==========================================================================
   RUBBY SÉCURITÉ — tableau de bord de protection de Windows lui-même.
   Score, contrôles détaillés, corrections en un clic (avec ton accord
   Windows), ports ouverts, programmes au démarrage, verrouillage immédiat,
   conseils anti-piratage. Rien n'est changé sans que tu cliques.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative; if (!N) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SEV = { critique: ['Critique', '#dc2626'], haute: ['Importante', '#ea580c'], moyenne: ['Conseillée', '#ca8a04'] };
  const TIPS = [
    ['🔑', 'Un mot de passe différent par site', 'Utilise un gestionnaire (Bitwarden, 1Password, celui de ton navigateur) : si un site fuit, les autres restent protégés.'],
    ['📱', 'Double authentification partout', 'Compte Microsoft, Google, Apple, banque, Discord, Rubby : active la validation par appli (Authenticator), pas par SMS si possible.'],
    ['🎣', 'Méfie-toi des liens', 'Aucun service sérieux ne te demande ton mot de passe par message. Dans le doute, va sur le site toi-même au lieu de cliquer.'],
    ['💾', 'Sauvegarde 3-2-1', 'Tes fichiers importants : sur le PC, sur Rubby Cloud / OneDrive, et sur un disque débranché. Un rançongiciel ne peut rien contre un disque débranché.'],
    ['⬇️', 'Télécharge seulement depuis les sites officiels', 'Pas de logiciels « crackés » : c’est la première source de virus et de vol de comptes (Discord, navigateurs, jeux).'],
    ['🧑‍💻', 'Utilise un compte standard au quotidien', 'Garde le compte administrateur pour installer des logiciels : un virus lancé depuis un compte standard ne peut presque rien modifier.'],
    ['🔒', 'Verrouille en partant', 'Windows + L (ou le bouton ci-dessus) dès que tu t’éloignes du PC.']
  ];

  N.app({ id: 'rubbysecu', name: 'Rubby Sécurité', icon: 'shield', color: '#059669', cat: 'Système', system: true, single: true, pin: true, w: 1050, h: 720, size: '1 Mo', desc: 'Protège ton Windows : antivirus, pare-feu, chiffrement, verrouillage, ports ouverts… avec corrections en un clic.',
    launch(win) {
      const B = win.body;
      if (!RN || !RN.sec) { B.innerHTML = '<p style="padding:24px">Rubby Sécurité protège le PC sur lequel Rubby OS est installé : ouvre-le depuis ton PC.</p>'; return; }
      let D = null, AV = null, tab = 'checks', busy = '';
      B.innerHTML = '<div class="rsc"><header></header><nav></nav><main></main></div>';
      const H = B.querySelector('header'), NV = B.querySelector('nav'), M = B.querySelector('main');
      const msg = (t, err) => N.toast ? N.toast(t, err ? 'err' : '') : null;
      const color = s => s >= 85 ? '#059669' : s >= 60 ? '#ca8a04' : '#dc2626';
      const head = () => {
        if (!D) { H.innerHTML = `<div class="rsc-g"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="bg"/></svg><b>…</b></div><div class="rsc-h"><h2>Analyse de ton PC en cours…</h2><p>Cela prend quelques secondes.</p></div>`; return; }
        const bad = D.checks.filter(c => !c.ok), fixable = bad.filter(c => c.fix && c.fix !== 'cfa'), c = color(D.score), L = 2 * Math.PI * 52;
        H.innerHTML = `<div class="rsc-g"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" style="stroke:${c};stroke-dasharray:${L * D.score / 100} ${L}"/></svg><b style="color:${c}">${D.score}</b></div>
          <div class="rsc-h"><h2>${D.score >= 85 ? 'Ton PC est bien protégé' : D.score >= 60 ? 'Protection à renforcer' : 'Ton PC est vulnérable'}</h2>
          <p>${bad.length ? bad.length + ' point(s) à améliorer' : 'Tous les contrôles sont au vert'} · ${esc(D.raw.os || 'Windows')} · analysé à ${new Date(D.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
          <div class="rsc-act">${fixable.length ? `<button class="nv-btn pri" data-all ${busy ? 'disabled' : ''}>🛡️ Tout corriger (${fixable.length})</button>` : ''}<button class="nv-btn" data-re ${busy ? 'disabled' : ''}>🔄 Analyser à nouveau</button><button class="nv-btn" data-lock>🔒 Verrouiller maintenant</button><button class="nv-btn" data-scan ${busy ? 'disabled' : ''}>🦠 Analyse antivirus</button></div>
          ${busy ? `<p class="rsc-busy">⏳ ${esc(busy)} — accepte la fenêtre Windows « Contrôle de compte d’utilisateur » si elle apparaît.</p>` : ''}</div>`;
      };
      const nav = () => { NV.innerHTML = [['checks', 'Contrôles'], ['av', 'Antivirus'], ['ports', 'Ports ouverts'], ['startup', 'Démarrage'], ['tips', 'Bons réflexes']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join(''); };
      const body = () => {
        if (!D) { M.innerHTML = ''; return; }
        if (tab === 'checks') {
          const order = { critique: 0, haute: 1, moyenne: 2 }, list = D.checks.slice().sort((a, b) => a.ok - b.ok || order[a.sev] - order[b.sev]);
          M.innerHTML = list.map(c => `<div class="rsc-c ${c.ok ? 'ok' : ''}"><span class="rsc-i">${c.ok ? '✅' : c.sev === 'critique' ? '⛔' : '⚠️'}</span><div><b>${esc(c.l)}</b>${c.ok ? '' : `<small>${esc(c.why)}</small>`}</div>
            ${c.ok ? '' : `<em style="background:${SEV[c.sev][1]}">${SEV[c.sev][0]}</em>`}${c.fix ? `<button class="nv-btn pri" data-fix="${c.fix}" ${busy ? 'disabled' : ''}>Corriger</button>` : ''}${c.open ? `<button class="nv-btn" data-open="${c.open}">Ouvrir le réglage</button>` : ''}${c.app && !c.ok ? `<button class="nv-btn pri" data-app="${c.app}">Régler</button>` : ''}</div>`).join('') +
            `<p class="nv-mut rsc-note">Les corrections ne touchent qu’aux réglages de sécurité de Windows et demandent ton autorisation. Le chiffrement du disque, l’isolation du noyau et Secure Boot se règlent à la main (Rubby ouvre la bonne page) car ils peuvent demander un redémarrage ou une clé de récupération.</p>`;
        } else if (tab === 'av') {
          const A = AV; const t = d => d ? new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'jamais';
          if (!A) { M.innerHTML = '<p class="nv-mut">Lecture de Microsoft Defender…</p>'; if (RN.sec.av) RN.sec.av().then(r => { AV = r; if (tab === 'av') body(); }); return; }
          if (A.err) { M.innerHTML = `<p class="nv-mut">${esc(A.err)}</p>`; return; }
          const row = (ok, l, d) => `<div class="rsc-c ${ok ? 'ok' : ''}"><span class="rsc-i">${ok ? '✅' : '⚠️'}</span><div><b>${l}</b><small>${d}</small></div></div>`;
          const old = A.sig && Date.now() - new Date(A.sig) > 3 * 864e5;
          M.innerHTML = row(A.on, 'Antivirus Microsoft Defender', A.on ? 'Actif' : 'Désactivé (ou remplacé par un autre antivirus)') + row(A.rt, 'Protection en temps réel', A.rt ? 'Chaque fichier est vérifié à l’ouverture' : 'Désactivée : les virus ne sont plus bloqués à l’ouverture') + row(!old, 'Définitions de virus', 'Mises à jour le ' + t(A.sig)) + row(!!A.quick, 'Dernière analyse rapide', t(A.quick)) + row(A.tamper, 'Protection contre les falsifications', A.tamper ? 'Un virus ne peut pas couper l’antivirus' : 'Désactivée')
            + `<div class="rsc-act" style="margin:14px 0"><button class="nv-btn pri" data-avscan ${A.scanning ? 'disabled' : ''}>${A.scanning ? '⏳ Analyse en cours…' : '🔍 Analyse rapide'}</button><button class="nv-btn" data-avup>⬇️ Mettre à jour les définitions</button><button class="nv-btn" data-open="defender">Ouvrir Sécurité Windows</button></div>`
            + `<h3 style="margin:16px 0 8px">Menaces trouvées récemment</h3>` + (A.threats.length ? `<table class="rsc-t"><tr><th>Menace</th><th>Date</th><th>Traitée</th></tr>${A.threats.map(x => `<tr><td>${esc(x.name || '?')}<br><small class="nv-mut">${esc((x.path || '').slice(0, 90))}</small></td><td>${t(x.at)}</td><td>${/true/i.test(x.res) ? '✅' : '⚠️'}</td></tr>`).join('')}</table>` : '<p class="nv-mut">Aucune menace trouvée récemment. 👍</p>');
        } else if (tab === 'ports') {
          const L = D.raw.listen || [];
          M.innerHTML = `<p class="nv-mut">Programmes qui attendent des connexions depuis le réseau. Le pare-feu bloque ceux que tu n’as pas autorisés ; un programme inconnu ici mérite d’être vérifié.</p>` + (L.length ? `<table class="rsc-t"><tr><th>Port</th><th>Programme</th><th></th></tr>${L.map(p => `<tr><td>${p.port}</td><td>${esc(p.proc)}</td><td>${[135, 139, 445, 3389, 5985].includes(+p.port) ? '<em class="w">Port sensible</em>' : ''}</td></tr>`).join('')}</table>` : '<p>Aucun port ouvert vers le réseau. 👍</p>');
        } else if (tab === 'startup') {
          const L = D.raw.startup || [];
          M.innerHTML = `<p class="nv-mut">Programmes lancés automatiquement avec Windows. Un virus se cache souvent ici : si tu ne reconnais pas un nom, désactive-le.</p><button class="nv-btn" data-open="startup">Gérer les applis au démarrage</button>` + `<table class="rsc-t"><tr><th>Nom</th><th>Commande</th></tr>${L.map(s => `<tr><td>${esc(s.n)}</td><td class="cmd">${esc(s.c)}</td></tr>`).join('')}</table>`;
        } else {
          M.innerHTML = `<div class="rsc-tips">${TIPS.map(([i, t, d]) => `<div><span>${i}</span><b>${t}</b><p>${d}</p></div>`).join('')}</div><p class="nv-mut rsc-note">Administrateurs de ce PC : ${esc((D.raw.admins || []).join(', ') || '?')} · Antivirus : ${esc((D.raw.avProducts || []).join(', ') || '?')} · TPM : ${D.raw.tpm ? 'oui' : 'non / inconnu'}</p>`;
        }
      };
      const draw = () => { head(); nav(); body(); };
      const run = async (label, fn) => { if (busy) return; busy = label; draw(); try { D = await fn(); msg('✔ ' + label + ' : terminé'); } catch (e) { msg((e.message || String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); } busy = ''; draw(); };
      const load = async force => { try { D = await RN.sec.audit(force);
          /* contrôles Rubby : verrou avec code, et mot de passe au réveil coupé sans verrou */
          if (D && RN.rlock) { const rl = await RN.rlock.get().catch(() => null), wl = RN.pc && RN.pc.wakeLock ? await RN.pc.wakeLock().catch(() => null) : null; D = Object.assign({}, D, { checks: D.checks.filter(c => !/^rubby-/.test(c.id)).concat([{ id: 'rubby-lock', l: 'Verrou Rubby avec ton code', ok: !!(rl && rl.on), sev: wl && wl.on === false ? 'critique' : 'haute', why: wl && wl.on === false ? 'Windows ne demande plus de mot de passe au réveil : sans code Rubby, n’importe qui devant le PC peut l’utiliser.' : 'Après une veille, Rubby demande ton code devant le PC (ton téléphone passe sans code).', app: 'allumage' }]) }); }
        } catch (e) { M.innerHTML = `<p class="rba-err">${esc(e.message)}</p>`; } draw(); };
      B.addEventListener('click', async e => {
        const ap = e.target.closest('[data-app]'); if (ap) { N.launch(ap.dataset.app); return; }
        if (e.target.closest('[data-avscan]')) { AV = Object.assign({}, AV, { scanning: true }); body(); msg('Analyse rapide lancée : ça prend quelques minutes, tu peux continuer à utiliser le PC.'); try { await RN.sec.avScan(); } catch (er) {} AV = null; if (tab === 'av') body(); return; }
        if (e.target.closest('[data-avup]')) { msg('Mise à jour des définitions…'); try { await RN.sec.avUpdate(); msg('✔ Définitions à jour'); } catch (er) { msg('Mise à jour impossible', true); } AV = null; if (tab === 'av') body(); return; }

        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.t) { tab = t.dataset.t; draw(); }
        else if (t.dataset.fix) run('Correction', () => RN.sec.fix(t.dataset.fix));
        else if (t.hasAttribute('data-all')) run('Corrections', () => RN.sec.fixAll([...new Set(D.checks.filter(c => !c.ok && c.fix && c.fix !== 'cfa').map(c => c.fix))]));
        else if (t.hasAttribute('data-scan')) run('Analyse antivirus', () => RN.sec.fix('scan'));
        else if (t.hasAttribute('data-re')) { D = null; draw(); load(true); }
        else if (t.hasAttribute('data-lock')) RN.sec.lockNow();
        else if (t.dataset.open) RN.sec.open(t.dataset.open);
      });
      draw(); load(false);
    } });
})();
