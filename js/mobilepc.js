/* ==========================================================================
   MON PC — app Rubby (mobile) : relie le téléphone au PC via Supabase.
   Tout est connecté (fichiers, bibliothèque…) ; la prise en main à distance
   reste pour les jeux et ce qui n'existe que sur le PC.
   Ne s'affiche que quand on n'est PAS dans l'appli de bureau (pas de rubbyNative).
   ========================================================================== */
(function () {
  const N = window.NOVA; if (!N || window.rubbyNative) return; /* sur le PC lui-même : inutile */
  const KEY = 'mpc.cfg';
  const cfg = () => N.storage.get(KEY) || null;
  const save = c => N.storage.set(KEY, c);
  let pc = { online: false }, pollT = null;
  const toast = m => { try { N.notify({ title: 'Mon PC', body: m, app: 'mobilepc' }); } catch (e) {} };

  async function sb(path, opts) {
    const c = cfg(); if (!c) throw new Error('pas relié');
    const r = await fetch(c.url + '/rest/v1/' + path, Object.assign({}, opts, { headers: Object.assign({ apikey: c.key, authorization: 'Bearer ' + c.key, 'content-type': 'application/json', prefer: 'return=representation' }, (opts && opts.headers) || {}) }));
    if (!r.ok) throw new Error('http ' + r.status); return r.status === 204 ? null : r.json();
  }
  const cmd = async (type, payload) => { if (!pc.online) { toast('PC hors ligne'); return; } try { await sb('rc_cmd', { method: 'POST', body: JSON.stringify({ device: cfg().device, type, payload: payload == null ? null : payload }) }); } catch (e) {} };

  N.app({
    id: 'mobilepc', name: 'Mon PC', icon: 'desktop', color: '#2563eb', cat: 'Système', system: true, pin: true, w: 1024, h: 680, size: '—',
    desc: 'Relie ton téléphone à ton PC Rubby : allumer, voir les apps, prendre la main pour les jeux.',
    launch(win) {
      const $ = s => win.body.querySelector(s);
      function render() {
        const c = cfg();
        if (!c) { setup(); return; }
        win.body.innerHTML = `<div class="mpc">
          <header class="mpc-top"><div class="mpc-st"><i class="mpc-dot ${pc.online ? 'on' : ''}"></i><div><b>${esc(c.name || 'Mon PC')}</b><small>${pc.online ? 'En ligne' : 'Hors ligne'}</small></div></div>
            <button class="nv-btn sm" data-forget>Changer de PC</button></header>
          <div class="mpc-power"><button class="mpc-big ${pc.online ? 'on' : 'off'}" data-wake>${N.ic('power', 40) || '⏻'}</button>
            <div class="mpc-pbtns"><button class="nv-btn" data-p="lock">Verrouiller</button><button class="nv-btn" data-p="sleep">Veille</button><button class="nv-btn" data-p="restart">Redémarrer</button><button class="nv-btn danger" data-p="shutdown">Éteindre</button></div>
            <p class="mpc-hint">${pc.online ? 'PC allumé — tout est relié.' : 'Appuie pour allumer le PC à distance.'}</p></div>
          <div class="mpc-grid">
            <button class="mpc-tile" data-open="pcfiles"><span>🗂️</span><b>Explorateur du PC</b><small>tous tes fichiers</small></button>
            <button class="mpc-tile" data-remote><span>🕹️</span><b>Prise en main</b><small>pour les jeux & le reste</small></button>
            <button class="mpc-tile" data-open="son"><span>🔊</span><b>Son</b><small>régler tout le son</small></button>
            <button class="mpc-tile" data-run><span>▶️</span><b>Lancer une appli</b><small>jeux & logiciels</small></button>
          </div></div>`;
        $('[data-forget]').onclick = () => { if (confirm('Oublier ce PC ?')) { save(null); render(); } };
        $('[data-wake]').onclick = () => { if (pc.online) return toast('PC déjà allumé'); cmd('wake'); toast('Réveil du PC…'); };
        win.body.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { if (!pc.online) return toast('PC hors ligne'); if ((b.dataset.p === 'shutdown' || b.dataset.p === 'restart') && !confirm('Confirmer ?')) return; cmd('power', b.dataset.p); });
        win.body.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { try { N.launch(b.dataset.open); } catch (e) { toast('Disponible une fois le PC relié'); } });
        $('[data-remote]').onclick = remote;
        $('[data-run]').onclick = () => toast('Bientôt : la liste de tes jeux et applis');
      }
      function setup() {
        win.body.innerHTML = `<div class="mpc mpc-setup"><div class="mpc-card">
          <h2>Relier à ton PC</h2><p class="nv-mut">Entre l'adresse et la clé de ton serveur (les mêmes que Messages), puis le code à 6 chiffres affiché dans Rubby sur le PC.</p>
          <input class="nv-in" data-u placeholder="Adresse du serveur"><input class="nv-in" data-k placeholder="Clé « anon public »"><input class="nv-in" data-c placeholder="Code à 6 chiffres" inputmode="numeric" maxlength="6">
          <button class="nv-btn pri" data-go>Relier</button></div></div>`;
        $('[data-go]').onclick = () => {
          const u = $('[data-u]').value.trim().replace(/^(https?:\/\/[^/]+).*$/i, '$1'), k = $('[data-k]').value.trim(), co = $('[data-c]').value.trim();
          if (!/^https:\/\//.test(u)) return toast('Adresse incorrecte');
          if (k.length < 20) return toast('Clé incorrecte');
          if (!/^\d{6}$/.test(co)) return toast('Code à 6 chiffres');
          save({ url: u, key: k, code: co, name: 'Mon PC', device: 'phone-' + Math.random().toString(36).slice(2, 8) });
          toast('Relié !'); startPoll(); render();
        };
      }
      function remote() {
        win.body.innerHTML = `<div class="mpc-remote"><div class="mpc-rtop"><button class="nv-btn sm" data-back>‹ Retour</button><b>Prise en main</b><button class="nv-btn sm" data-take>Plein contrôle</button></div>
          <div class="mpc-view" data-view><div class="mpc-off">${pc.online ? 'En attente de l’image du PC…' : 'PC hors ligne'}</div><div class="mpc-cur"></div></div>
          <p class="nv-mut mpc-help">Tape = clic · 2 taps = double-clic · appui long = clic droit · glisse = bouger.</p></div>`;
        $('[data-back]').onclick = render; $('[data-take]').onclick = () => cmd('takeover');
        const v = $('[data-view]'); let down = 0, lastTap = 0, lt = null, moved = false, sx, sy, consumed = false;
        const pt = e => { const r = v.getBoundingClientRect(); return { xp: +Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)).toFixed(4), yp: +Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)).toFixed(4) }; };
        const cur = e => { const c = v.querySelector('.mpc-cur'), r = v.getBoundingClientRect(); c.style.display = 'block'; c.style.left = (e.clientX - r.left) + 'px'; c.style.top = (e.clientY - r.top) + 'px'; };
        const rip = e => { const r = v.getBoundingClientRect(), el = document.createElement('span'); el.className = 'mpc-rip'; el.style.left = (e.clientX - r.left) + 'px'; el.style.top = (e.clientY - r.top) + 'px'; v.appendChild(el); setTimeout(() => el.remove(), 500); };
        v.addEventListener('pointerdown', e => { if (!pc.online) return; v.setPointerCapture(e.pointerId); down++; moved = consumed = false; sx = e.clientX; sy = e.clientY; cur(e); lt = setTimeout(() => { if (!moved) { cmd('rclick', Object.assign(pt(e), { b: 'right' })); rip(e); navigator.vibrate && navigator.vibrate(18); consumed = true; } }, 540); });
        v.addEventListener('pointermove', e => { if (!down) return; cur(e); if (!moved && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 7) { moved = true; clearTimeout(lt); } if (moved) cmd('rmove', pt(e)); });
        v.addEventListener('pointerup', e => { down = Math.max(0, down - 1); clearTimeout(lt); if (consumed || moved) return; const now = Date.now(); rip(e); if (now - lastTap < 300) { cmd('rdbl', pt(e)); lastTap = 0; } else { cmd('rclick', Object.assign(pt(e), { b: 'left' })); lastTap = now; } });
      }
      async function poll() { const c = cfg(); if (!c) return; try { const r = await sb('rc_status?device=eq.' + c.device + '&select=*&order=at.desc&limit=1'); const on = !!(r && r[0] && Date.now() - new Date(r[0].at).getTime() < 15000); if (on !== pc.online) { pc.online = on; if (win.body.querySelector('.mpc') && !win.body.querySelector('.mpc-remote')) render(); } else pc.online = on; } catch (e) { pc.online = false; } }
      function startPoll() { clearInterval(pollT); poll(); pollT = setInterval(poll, 4000); }
      const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      win.onClose = () => clearInterval(pollT);
      startPoll(); render();
    }
  });
  /* premier lancement : épingler Mon PC et ouvrir l'écran de connexion */
  N.on('booted', () => {
    try {
      if (!N.storage.get('mpc.pinned', false)) { N.storage.set('mpc.pinned', true); const a = N.settings.get('apps.pinned') || []; if (!a.includes('mobilepc')) N.settings.set('apps.pinned', ['mobilepc'].concat(a).slice(0, 10)); }
      /* l'ouverture auto est gérée par Rubby Mobile (app Rubby OS) — plus d'auto-launch ici */
    } catch (e) {}
  });
})();