/* ==========================================================================
   RUBBY — ALLUMER CE PC DEPUIS LE TÉLÉPHONE
   • Appli « Allumage à distance » : état du PC, bouton « Tout préparer » (fenêtre Windows de
     confirmation), adresse MAC, réglage du BIOS à faire une fois, conseils selon ta box.
   • La fiche du PC (MAC, adresse, prêt ou pas) est rangée dans ton espace Rubby en ligne :
     Rubby Mobile la lit pour t'afficher le bouton « Allumer mon PC ».
   • Relais : si un autre appareil Rubby OS de ton compte est allumé chez toi, il envoie le signal
     d'allumage sur ton réseau quand tu appuies sur « Allumer » dans Rubby Mobile.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}; if (!N || !RN.wake) return;
  const esc = N.esc || (s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  const clean = m => String((m && m.message) || m || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  N.icons.power = N.icons.power || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v8"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/></svg>';

  /* ---------- fiche du PC dans l'espace en ligne du compte ---------- */
  const A = () => N.account;
  const path = () => A().session.user.id + '/.rubby/allumage.json';
  let lastSig = '';
  async function publish(st) {
    const a = A(); if (!a || !a.sb || !a.session || N.secondary || !st || !st.mac) return;
    const card = { smart: st.smart || null, host: st.host, mac: st.mac, ip: st.ip, prefix: st.prefix, gw: st.gw, wired: st.wired, ready: st.ready, board: st.board, laptop: st.laptop, checks: st.checks.map(c => ({ id: c.id, ok: c.ok })), at: Date.now() };
    const sig = JSON.stringify(Object.assign({}, card, { at: 0 })); if (sig === lastSig) return;
    let all = { pcs: {} };
    try { const { data } = await a.sb.storage.from('perso').download(path()); if (data) { const j = JSON.parse(await data.text()); if (j && j.pcs) all = j; } } catch (e) {}
    all.pcs[st.host] = card; all.ts = Date.now();
    try { await a.sb.storage.from('perso').upload(path(), new Blob([JSON.stringify(all)], { type: 'application/json' }), { upsert: true, cacheControl: '0' }); lastSig = sig; } catch (e) {}
  }
  const refresh = async force => { try { const st = await RN.wake.status(!!force); last = st; publish(st); return st; } catch (e) { return null; } };

  /* ---------- relais : un autre Rubby OS du compte allume le PC demandé ---------- */
  let chan = null, chanUid = null;
  function relay() {
    const a = A(); if (!a || !a.sb || !a.session || N.secondary) return; const uid = a.session.user.id; if (chanUid === uid) return;
    if (chan) { try { a.sb.removeChannel(chan); } catch (e) {} } chanUid = uid;
    chan = a.sb.channel('rubby-wake-' + uid, { config: { broadcast: { self: false } } });
    chan.on('broadcast', { event: 'wake' }, async ({ payload: p }) => {
      if (!p || !p.mac) return; let me = ''; try { me = (await RN.info()).host; } catch (e) {}
      if (p.host && me && p.host.toLowerCase() === me.toLowerCase()) return;   /* c'est moi qu'on veut allumer : je suis déjà allumé */
      try { const n = await RN.wake.send(p.mac, p.ip, p.prefix); chan.send({ type: 'broadcast', event: 'sent', payload: { by: me || 'un PC Rubby', n, id: p.id } }); } catch (e) {}
    }).subscribe();
  }
  /* ---------- veille rallumable : au réveil automatique, le téléphone a-t-il demandé l'allumage ? ---------- */
  const DEM = () => A().session.user.id + '/.rubby/allumage-demande.json';
  if (RN.wake.onCheck) RN.wake.onCheck(async sleptAt => {
    let me = ''; try { me = (last && last.host) || (await RN.info()).host || ''; } catch (e) {}
    const t0 = Date.now();
    while (Date.now() - t0 < 60000) {
      try {
        const a = A(); if (a && a.sb && a.session) {
          const { data, error } = await a.sb.storage.from('perso').download(DEM());
          if (!error) {
            let j = null; try { j = data ? JSON.parse(await data.text()) : null; } catch (e) {}
            const forMe = j && !j.done && j.at >= sleptAt - 5 * 60000 && (!j.host || !me || j.host.toLowerCase() === me.toLowerCase());
            if (forMe) { try { await a.sb.storage.from('perso').upload(DEM(), new Blob([JSON.stringify(Object.assign(j, { done: Date.now() }))], { type: 'application/json' }), { upsert: true, cacheControl: '0' }); } catch (e) {} RN.wake.decide(true); N.notify({ title: 'Rallumé depuis ton téléphone', body: 'Ton PC Rubby est prêt.', app: 'allumage' }); return; }
            RN.wake.decide(false); return;
          }
          if (error && /not.?found|404|Object not found/i.test(String(error.message || error.statusCode || ''))) { RN.wake.decide(false); return; }
        }
      } catch (e) {}
      await new Promise(r => setTimeout(r, 4000));   /* le réseau revient après la veille : on réessaie */
    }
    RN.wake.decide(false);
  });
  let last = null;
  N.on('account', () => { const a = A(); if (a && a.profile && a.profile.active && a.profile.role !== 'guest') { setTimeout(() => refresh(false), 8000); relay(); } });
  setInterval(() => { const a = A(); if (a && a.session) refresh(true); }, 6 * 3600e3);

  /* ---------- appli ---------- */
  const BOX = {
    free: { n: 'Freebox', t: 'Le plus simple : l’application <b>Freebox Connect</b> (ou l’appli Free) sait allumer un appareil éteint, même quand tu n’es pas chez toi : Réseau → ton PC → Wake-on-LAN. Rubby Mobile t’y amène.' },
    bbox: { n: 'Bbox', t: 'Active le <b>Proxy WOL</b> dans l’interface de ta Bbox (Services). Ensuite Rubby Mobile te donne l’adresse MAC à mettre dans une appli « Wake on LAN » (ex. Wake On Lan sur Android).' },
    orange: { n: 'Livebox', t: 'La Livebox « oublie » souvent un PC éteint au bout de quelques minutes : depuis l’extérieur, l’allumage n’est pas fiable. La solution sûre : une <b>prise connectée</b> + le réglage BIOS « rallumer après coupure de courant ».' },
    sfr: { n: 'SFR / RED', t: 'Chez toi (sur le Wi-Fi), une appli « Wake on LAN » avec l’adresse MAC suffit. Depuis l’extérieur, la solution la plus sûre est une <b>prise connectée</b> + le réglage BIOS « rallumer après coupure de courant ».' },
    autre: { n: 'Autre', t: 'Chez toi : appli « Wake on LAN » + adresse MAC. Partout ailleurs : <b>prise connectée</b> + réglage BIOS « rallumer après coupure de courant ».' }
  };
  /* où se trouve le réglage dans le BIOS, selon la marque de la carte mère (noms les plus courants) */
  const BIOS = [
    [/asus|rog/i, 'ASUS : touche <b>Suppr</b> ou <b>F2</b> → Advanced Mode (F7) → Advanced → APM Configuration → <b>Power On By PCI-E</b> : Enabled, <b>ErP Ready</b> : Disabled.'],
    [/micro-star|msi/i, 'MSI : touche <b>Suppr</b> → Settings → Advanced → Wake Up Event Setup → <b>Resume By PCI-E Device</b> : Enabled ; Power Management Setup → <b>ErP Ready</b> : Disabled.'],
    [/gigabyte|aorus/i, 'Gigabyte : touche <b>Suppr</b> → Settings → Platform Power → <b>Wake on LAN</b> : Enabled, <b>ErP</b> : Disabled.'],
    [/asrock/i, 'ASRock : touche <b>F2</b> ou <b>Suppr</b> → Advanced → ACPI Configuration → <b>PCIE Devices Power On</b> : Enabled ; Deep Sleep : Disabled.'],
    [/dell|alienware/i, 'Dell / Alienware : touche <b>F2</b> → Power Management → <b>Wake on LAN</b> : LAN Only ; <b>Deep Sleep Control</b> : Disabled.'],
    [/hewlett|hp\b/i, 'HP : touche <b>F10</b> → Advanced → Power Management Options (ou Built-In Device Options) → <b>S5 Wake on LAN</b> : activé.'],
    [/lenovo/i, 'Lenovo : touche <b>F1</b> ou <b>F2</b> → Power → <b>Wake on LAN</b> : Enabled (Automatic) ; <b>Enhanced Power Saving Mode</b> : Disabled.']
  ];
  /* méthode « prise connectée » : le PC redémarre tout seul quand le courant revient */
  const AC = [
    [/asus|rog/i, 'ASUS : <b>Suppr</b> → Advanced Mode (F7) → Advanced → APM Configuration → <b>Restore AC Power Loss</b> : <b>Power On</b> → F10 pour enregistrer.'],
    [/micro-star|msi/i, 'MSI : <b>Suppr</b> → Settings → Advanced → Power Management Setup → <b>Restore after AC Power Loss</b> : <b>Power On</b>.'],
    [/gigabyte|aorus/i, 'Gigabyte : <b>Suppr</b> → Settings → Platform Power → <b>AC BACK</b> : <b>Always On</b>.'],
    [/asrock/i, 'ASRock : <b>F2</b> → Advanced → Chipset Configuration (ou ACPI) → <b>Restore on AC/Power Loss</b> : <b>Power On</b>.'],
    [/dell|alienware/i, 'Dell : <b>F2</b> → Power Management → <b>AC Recovery</b> (AC Behavior) : <b>Power On</b>.'],
    [/hewlett|hp\b/i, 'HP : <b>F10</b> → Advanced → Boot Options / Power-On Options → <b>After Power Loss</b> : <b>On</b>.'],
    [/lenovo/i, 'Lenovo : <b>F1</b> → Power → <b>After Power Loss</b> : <b>Power On</b>.']
  ];
  const acTip = board => { const b = AC.find(([re]) => re.test(board || '')); return b ? b[1] : '<b>Suppr</b> ou <b>F2</b> à l’allumage → cherche <b>Restore on AC Power Loss</b> / « AC Back » / « After Power Failure » → <b>Power On</b>.'; };
  const biosTip = board => { const b = BIOS.find(([re]) => re.test(board || '')); return b ? b[1] : 'Touche <b>Suppr</b> ou <b>F2</b> à l’allumage → cherche <b>Wake on LAN</b> / « Power On By PCI-E » → <b>Activé</b>, et « ErP » / « Deep Sleep » → <b>Désactivé</b>.'; };
  N.app({ id: 'allumage', name: 'Allumage à distance', icon: 'power', color: '#16a34a', cat: 'Système', system: true, single: true, w: 640, h: 640, desc: 'Allumer ce PC depuis ton téléphone (Rubby Mobile).',
    async launch(win) {
      let st = null, busy = false, box = N.storage.get('wake.box', '');
      const draw = () => {
        const ok = st && st.ready, m = st && st.mac;
        win.body.innerHTML = `<div class="rbw">
          <section class="rbw-hero ${ok ? 'ok' : ''}"><div class="rbw-ic">${N.ic('power', 34)}</div><div><h2>${!st ? 'Vérification…' : ok ? 'Prêt à être allumé depuis ton téléphone' : 'Encore quelques réglages'}</h2>
            <p class="nv-mut">${st ? esc(st.host || '') + (st.board ? ' · ' + esc(st.board) : '') : 'Rubby regarde ta carte réseau…'}</p></div></section>
          ${st ? `<section class="rbs-card">${st.checks.map(c => `<div class="rbw-ck ${c.ok ? 'ok' : 'no'}"><i>${c.ok ? '✓' : '!'}</i><span>${esc(c.t)}</span></div>`).join('')}
            <div class="rbw-ck info"><i>i</i><span><b>Une seule fois dans le BIOS</b> (Windows ne peut pas le faire à ta place). ${biosTip(st.board)}</span></div>
            <div class="rbs-row"><div><b>Tout préparer</b><p class="nv-mut">Windows te demande ton accord. Le réseau se coupe 2 ou 3 secondes pendant le réglage.</p></div><button class="nv-btn sm pri" data-x="prep" ${busy ? 'disabled' : ''}>${busy ? 'Réglage…' : ok ? 'Refaire' : 'Préparer'}</button></div></section>` : ''}
          ${m ? `<section class="rbs-card"><div class="rbs-row"><div><b>Adresse MAC de ce PC</b><p class="nv-mut">C’est l’« identité » que ton téléphone envoie pour l’allumer. Rubby Mobile la connaît déjà.</p></div><code class="rbw-mac">${esc(m)}</code><button class="nv-btn sm" data-x="copy">Copier</button></div></section>` : ''}
          ${st ? `<section class="rbs-card"><div class="rbs-row"><div><b>🔌 Prise connectée · le plus simple</b><p class="nv-mut">${st.laptop ? '⚠️ Ce PC a une batterie (portable) : cette méthode ne marche pas, utilise plutôt la veille rallumable ci-dessous.' : 'Branche le PC sur une prise connectée Wi-Fi (ex. Tapo P110, type E). Depuis ton téléphone : coupe la prise, <b>attends 30 secondes</b>, rallume-la : le PC démarre. Active aussi l’ouverture de session automatique (Réglages du PC › Énergie).'}</p></div></div>
            ${st.laptop ? '' : `<div class="rbw-ck info"><i>i</i><span><b>Une seule fois dans le BIOS</b> ${st.board ? '(carte mère : ' + esc(st.board) + ')' : ''} : ${acTip(st.board)}</span></div>`}</section>` : ''}
          ${st ? `<section class="rbs-card"><div class="rbs-row"><div><b>Veille rallumable · sans box, sans matériel</b><p class="nv-mut">« Éteindre » met le PC en veille. Toutes les ${(st.smart && st.smart.min) || 5} min il se réveille quelques secondes (écran éteint) pour voir si tu as appuyé sur « ⚡ Allumer » sur ton téléphone : oui → il reste allumé, non → il se rendort. Marche en Wi-Fi comme en câble.</p></div>
              <select class="nv-in" data-f="min" style="width:auto">${[3, 5, 10, 15, 30].map(m => `<option value="${m}" ${((st.smart && st.smart.min) || 5) === m ? 'selected' : ''}>toutes les ${m} min</option>`).join('')}</select>
              <button class="nv-btn sm ${st.smart && st.smart.on ? '' : 'pri'}" data-x="smart" ${busy ? 'disabled' : ''}>${st.smart && st.smart.on ? 'Désactiver' : 'Activer'}</button></div>
              ${st.smart && st.smart.on ? `<div class="rbs-row"><div><b>Activée ✓</b><p class="nv-mut">Le bouton Éteindre de Rubby et du téléphone met maintenant le PC en veille rallumable.</p></div><button class="nv-btn sm" data-x="sleepnow">Mettre en veille maintenant</button></div>` : ''}</section>` : ''}
          <section class="rbs-card"><div class="rbs-row"><div><b>Ta box</b><p class="nv-mut">Pour te donner la bonne méthode.</p></div><div class="rbw-box">${Object.entries(BOX).map(([k, b]) => `<button class="nv-btn sm ${box === k ? 'pri' : ''}" data-box="${k}">${b.n}</button>`).join('')}</div></div>
            ${box ? `<p class="rbw-tip">${BOX[box].t}</p>` : ''}</section>
          <section class="rbs-card"><div class="rbs-row"><div><b>Sur ton téléphone</b><p class="nv-mut">Rubby Mobile → bouton « ⚡ Allumer mon PC ». Si un autre appareil Rubby OS est allumé chez toi, c’est lui qui allume celui-ci, sans rien installer de plus.</p></div><button class="nv-btn sm" data-x="re">Revérifier</button></div></section>
        </div>`;
      };
      win.body.addEventListener('click', async e => {
        const b = e.target.closest('[data-box]'); if (b) { box = b.dataset.box; N.storage.set('wake.box', box); return draw(); }
        const x = e.target.closest('[data-x]'); if (!x) return;
        if (x.dataset.x === 'copy' && st && st.mac) { try { await navigator.clipboard.writeText(st.mac); N.notify({ title: 'Copié', body: st.mac, app: 'allumage' }); } catch (er) {} }
        if (x.dataset.x === 're') { st = null; draw(); st = await refresh(true); draw(); }
        if (x.dataset.x === 'smart') { const on = !(st.smart && st.smart.on), min = Number((win.body.querySelector('[data-f="min"]') || {}).value) || 5; busy = true; draw(); try { st.smart = await RN.wake.smart(on, min); publish(st); N.notify({ title: 'Veille rallumable', body: on ? 'Activée : « Éteindre » met le PC en veille rallumable.' : 'Désactivée.', app: 'allumage' }); } catch (er) { N.notify({ title: 'Veille rallumable', body: clean(er), app: 'allumage' }); } busy = false; draw(); }
        if (x.dataset.x === 'sleepnow') RN.wake.sleepNow();
        if (x.dataset.x === 'prep') { busy = true; draw(); try { st = await RN.wake.prepare(); publish(st); N.notify({ title: 'Allumage à distance', body: st.ready ? 'C’est prêt ! Pense au réglage du BIOS (une seule fois).' : 'Réglé en partie : regarde les points restants.', app: 'allumage' }); } catch (er) { N.notify({ title: 'Allumage à distance', body: clean(er), app: 'allumage' }); } busy = false; draw(); }
      });
      draw(); st = await refresh(false); draw();
    } });
  N.wakeRefresh = refresh;
})();
