/* ==========================================================================
   TÉLÉPHONE (Rubby Link) — relier Rubby Mobile à ce PC et gérer l'accès.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative; if (!N || !RN || !RN.link) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MOBILE_URL = 'https://delmaga.github.io/Rubby/';
  const ago = t => { if (!t) return '—'; const s = (Date.now() - t) / 1000; if (s < 60) return 'à l’instant'; if (s < 3600) return 'il y a ' + Math.round(s / 60) + ' min'; if (s < 86400) return 'il y a ' + Math.round(s / 3600) + ' h'; return new Date(t).toLocaleDateString('fr-FR'); };
  const STATUS = { online: ['En ligne', 'ok'], starting: ['Démarrage…', 'wait'], reconnecting: ['Reconnexion…', 'wait'], off: ['Désactivé', 'off'] };

  N.app({
    id: 'rubbylink', name: 'Téléphone', icon: 'desktop', color: '#e11d48', cat: 'Système', system: true, single: true, pin: true, w: 760, h: 640, size: '1 Mo',
    desc: 'Relie Rubby Mobile à ce PC : écran en direct, souris, clavier, jeux et alimentation depuis ton téléphone.',
    launch(win) {
      let st = null, tick = null;
      const qr = text => { try { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch (e) { return ''; } };
      function draw() {
        if (!st) { win.body.innerHTML = '<div class="rl-wrap"><p class="nv-mut">Chargement…</p></div>'; return; }
        const ERR = { network: 'pas d’Internet, nouvel essai…', 'server-error': 'serveur de liaison injoignable, nouvel essai…', 'socket-error': 'liaison coupée, nouvel essai…', 'socket-closed': 'liaison coupée, nouvel essai…', 'unavailable-id': 'reconnexion en cours…' };
        const s = st.agent && st.agent.startsWith('error') ? ['Hors ligne : ' + esc(ERR[st.agent.slice(6)] || st.agent.slice(6)), 'err'] : (STATUS[st.agent] || ['…', 'wait']);
        const left = st.pairing ? Math.max(0, Math.round((st.pairing.until - Date.now()) / 1000)) : 0;
        win.body.innerHTML = `<div class="rl-wrap">
          <header class="rl-head"><div class="rl-ic">${N.ic('desktop', 26) || ''}</div><div><h2>Rubby Link</h2><p class="nv-mut">Ton téléphone voit et pilote ce PC, où que tu sois.</p></div>
            <span class="rl-st ${st.enabled ? s[1] : 'off'}"><i></i>${st.enabled ? s[0] : 'Désactivé'}</span></header>
          ${st.pairing ? `<section class="rl-pair">
              <div class="rl-code">${st.pairing.code.replace(/(\d{3})(\d{3})/, '$1 $2')}</div>
              <div class="rl-qr">${qr(MOBILE_URL + '#code=' + st.pairing.code)}</div>
              <ol><li>Sur ton téléphone, ouvre <b>Rubby</b> (${esc(MOBILE_URL.replace('https://', ''))}).</li><li>Touche <b>Relier mon PC</b> et tape ce code. (Le QR sert à ouvrir Rubby la première fois : ensuite ajoute-le à l’écran d’accueil et tape le code dans l’app.)</li><li>C’est tout : ensuite le téléphone se reconnecte tout seul, même loin de chez toi.</li></ol>
              <p class="nv-mut">Code valable encore ${Math.floor(left / 60)} min ${String(left % 60).padStart(2, '0')} s</p>
              <button class="nv-btn" data-a="pairStop">Annuler</button></section>`
            : `<button class="nv-btn pri rl-big" data-a="pairStart" ${st.enabled ? '' : 'disabled'}>Relier un téléphone</button>`}
          ${st.sessions.length ? `<section class="rl-live"><b>En direct :</b> ${st.sessions.map(x => esc(x.name)).join(', ')} pilote ce PC <button class="nv-btn sm danger" data-a="disconnect">Couper</button></section>` : ''}
          ${st.sessions.length ? `<section class="rl-send"><input class="nv-in" id="rlTxt" placeholder="Texte ou lien à envoyer au téléphone…"><button class="nv-btn pri sm" data-send="1">Envoyer</button></section>` : ''}
          ${st.sessions.length && st.inputOk === false ? `<section class="rl-live" style="background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.4)"><b>Souris et clavier à distance indisponibles pour l’instant</b> — Rubby réessaie tout seul. Si ça dure, ton antivirus bloque peut-être « rubby-input.exe ».</section>` : ''}
          ${st.timer ? `<section class="rl-live" style="background:rgba(99,102,241,.12);border-color:rgba(99,102,241,.4)"><b>${st.timer.a === 'sleep' ? 'Mise en veille' : 'Arrêt'} programmé à ${new Date(st.timer.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</b> depuis le téléphone <button class="nv-btn sm" data-a="timerCancel">Annuler</button></section>` : ''}
          <h3>Téléphones reliés</h3>
          <div class="rl-list">${st.devices.length ? st.devices.map(d => `<div class="rl-dev"><div><b>${esc(d.name)}</b><small>relié ${ago(d.added)} · vu ${ago(d.last)}${d.push ? ' · 🔔 notifications app fermée' + (d.pushErr ? ' (erreur : ' + esc(d.pushErr) + ')' : '') : ''}</small></div><button class="nv-btn sm" data-rm="${esc(d.id)}">Retirer</button></div>`).join('') : '<p class="nv-mut">Aucun téléphone pour l’instant.</p>'}</div>
          ${(st.audit || []).length ? `<h3>Fait depuis le téléphone <button class="nv-btn sm" data-a="clearLog" style="float:right">Effacer l’historique</button></h3><div class="rl-list">${st.audit.map(a => `<div class="rl-dev"><div><b>${esc(a.who)} ${esc(a.txt)}</b><small>${ago(a.at)}</small></div></div>`).join('')}</div>` : ''}
          ${(st.history || []).length ? `<h3>Dernières connexions</h3><div class="rl-list">${st.history.map(h => `<div class="rl-dev"><div><b>${esc(h.name)}</b><small>${new Date(h.start).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${h.end ? Math.max(1, Math.round((h.end - h.start) / 60000)) + ' min' : 'en cours'}</small></div></div>`).join('')}</div>` : ''}
          <h3>Réglages</h3>
          <label class="rl-tg"><input type="checkbox" data-k="enabled" ${st.enabled ? 'checked' : ''}><span><b>Autoriser la prise en main</b><small>Coupe-le pour bloquer tout accès depuis le téléphone.</small></span></label>
          <label class="rl-tg"><input type="checkbox" data-k="stayAwake" ${st.stayAwake ? 'checked' : ''}><span><b>Garder le PC disponible</b><small>Empêche la mise en veille automatique pour que le téléphone puisse toujours le joindre (l’écran peut s’éteindre).</small></span></label>
          ${st.autoStart != null ? `<label class="rl-tg"><input type="checkbox" data-k="autoStart" ${st.autoStart ? 'checked' : ''}><span><b>Démarrer Rubby avec Windows</b><small>Indispensable pour que le téléphone retrouve le PC après un redémarrage.</small></span></label>` : ''}
          <details class="rl-note" ${st.turn ? 'open' : ''}><summary><b>Connexion depuis la 4G / 5G (avancé)</b> — ${st.turn ? 'relais perso actif' : 'relais public par défaut'}</summary>
            <p class="nv-mut">Sur certains réseaux mobiles, le téléphone ne peut pas joindre le PC directement et passe par un « relais ». Rubby en utilise un gratuit et public, pas toujours disponible. Pour une connexion fiable partout, crée un relais TURN gratuit (par ex. sur metered.ca ou expressturn.com) et colle ses infos ici. Le téléphone les reçoit à la prochaine connexion (fais-la une fois en Wi-Fi).</p>
            <input class="nv-in" id="rlTurnU" placeholder="turn:adresse:3478  (plusieurs possibles, séparées par des espaces)" value="${st.turn ? esc(st.turn.urls) : ''}">
            <input class="nv-in" id="rlTurnN" placeholder="Nom d’utilisateur" value="${st.turn ? esc(st.turn.username) : ''}">
            <input class="nv-in" id="rlTurnP" type="password" placeholder="${st.turn ? 'Mot de passe (laisser vide pour garder l’actuel)' : 'Mot de passe'}">
            <div style="display:flex;gap:8px;margin-top:8px"><button class="nv-btn pri sm" data-turn="save">Enregistrer</button>${st.turn ? '<button class="nv-btn sm" data-turn="del">Revenir au relais public</button>' : ''}</div>
          </details>
          <div class="rl-note"><b>À savoir</b><ul>
            <li>Pour couper immédiatement la prise en main depuis le PC : <b>Ctrl + Alt + Fin</b> (ou le bouton Couper de la pastille).</li>
            <li>Pour envoyer un fichier au téléphone connecté : clic droit dessus dans Fichiers › <b>Envoyer au téléphone</b> (25 Mo max).</li>
            <li>Un PC éteint ou en veille ne peut pas être réveillé depuis Internet : laisse-le allumé (ou en « Garder le PC disponible »).</li>
            <li>Si tu le <b>verrouilles</b> à distance, tu ne pourras plus le déverrouiller depuis le téléphone (l’écran de connexion de Windows est protégé).</li>
            <li>Les fenêtres lancées en administrateur (et certains anti-triche de jeux) refusent la souris et le clavier à distance.</li>
            <li>Connexion directe et chiffrée entre le téléphone et le PC ; seul un téléphone relié avec le code peut se connecter.</li></ul></div>
        </div>`;
      }
      win.body.addEventListener('click', async e => {
        const a = e.target.closest('[data-a]'); if (a) { const f = a.dataset.a; st = await RN.link[f](); if (f === 'disconnect') st = await RN.link.get(); draw(); return; }
        if (e.target.closest('[data-send]')) { const i = win.body.querySelector('#rlTxt'); try { if (await RN.link.sendText(i.value)) { i.value = ''; N.notify({ title: 'Envoyé au téléphone', body: 'Il s’affiche sur ton téléphone.', app: 'rubbylink' }); } } catch (x) { N.notify({ title: 'Envoi impossible', body: String(x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); } return; }
        const tb = e.target.closest('[data-turn]');
        if (tb) {
          try {
            if (tb.dataset.turn === 'del') st = await RN.link.set('turn', null);
            else { const q = id => win.body.querySelector(id).value.trim(); st = await RN.link.set('turn', { urls: q('#rlTurnU'), username: q('#rlTurnN'), credential: q('#rlTurnP') || (st.turn ? undefined : '') , keep: !q('#rlTurnP') }); }
            N.notify({ title: 'Rubby Link', body: tb.dataset.turn === 'del' ? 'Retour au relais public.' : 'Relais enregistré : le téléphone le recevra à sa prochaine connexion.', app: 'rubbylink' });
          } catch (x) { alert(String(x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
          draw(); return;
        }
        const r = e.target.closest('[data-rm]'); if (r) { if (!confirm('Retirer ce téléphone ? Il ne pourra plus se connecter.')) return; st = await RN.link.remove(r.dataset.rm); draw(); }
      });
      win.body.addEventListener('change', async e => { const k = e.target.dataset.k; if (k) { st = await RN.link.set(k, e.target.checked); draw(); } });
      const off = RN.link.onState(s => { st = s; draw(); });
      tick = setInterval(() => { if (st && st.pairing) draw(); }, 1000);
      win.on('close', () => { clearInterval(tick); try { off && off(); } catch (e) {} });
      RN.link.get().then(s => { st = s; draw(); }); draw();
    }
  });
})();
