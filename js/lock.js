/* ==========================================================================
   ÉCRAN DE VERROUILLAGE RUBBY
   - s'affiche sur Win+L et après 10 min sans rien toucher
     (mais PAS pendant une vidéo : seulement après 2 vidéos/épisodes enchaînés)
   - déverrouillage par le mot de passe Windows (vérifié par le PC)
   - la musique continue et reste pilotable ; les appels ne coupent pas
   - l'écran s'éteint après 10 min de verrouillage
   ========================================================================== */
(function () {
  const N = window.NOVA; if (!N) return;
  const RN = window.rubbyNative;
  let el = null, clockT = null, offT = null, miscT = null;

  const pad = n => String(n).padStart(2, '0');
  function build() {
    el = document.createElement('div'); el.id = 'rbLock'; el.className = 'rblock';
    const look = (N.settings && N.settings.data && N.settings.data.look) || {};
    el.dataset.skin = look.skin || 'rubby'; if (look.acc) { el.style.setProperty('--acc', look.acc); el.style.setProperty('--nv-acc', look.acc); }
    el.innerHTML = `
      <div class="rbl-bg" data-bg></div><div class="rbl-scrim"></div>
      <div class="rbl-off" data-off hidden></div>
      <div class="rbl-top">
        <div class="rbl-clock"><b data-time>00:00</b><span data-date></span></div>
        <div class="rbl-notifs" data-notifs></div>
      </div>
      <div class="rbl-center">
        <div class="rbl-music" data-music hidden>
          <div class="rbl-cov" data-cov></div>
          <div class="rbl-mi"><b data-mt>—</b><span data-ma></span></div>
          <div class="rbl-ctr"><button data-prev>⏮</button><button data-play>⏯</button><button data-next>⏭</button></div>
        </div>
      </div>
      <form class="rbl-login" data-login>
        <div class="rbl-ava">${N.ic ? (N.ic('user', 30) || '👤') : '👤'}</div>
        <b data-user>Timéo</b>
        <div class="rbl-field"><input type="password" placeholder="Mot de passe Windows" data-pass autocomplete="off"><button type="submit" data-go>→</button></div>
        <p class="rbl-err" data-err hidden></p>
        <p class="rbl-hint">Appuie pour réveiller · le mot de passe est celui de Windows</p>
      </form>`;
    document.body.appendChild(el);
    el.querySelector('[data-login]').addEventListener('submit', submit);
    el.addEventListener('pointerdown', wake, { once: false });
    const m = el.querySelector('[data-music]');
    el.querySelector('[data-prev]').onclick = e => { e.stopPropagation(); media('prev'); };
    el.querySelector('[data-next]').onclick = e => { e.stopPropagation(); media('next'); };
    el.querySelector('[data-play]').onclick = e => { e.stopPropagation(); media('toggle'); };
  }
  const media = a => { try { RN && RN.music && RN.music[a] && RN.music[a](); } catch (e) {} };

  function tick() {
    const d = new Date();
    el.querySelector('[data-time]').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes());
    el.querySelector('[data-date]').textContent = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function refreshMisc() {
    /* musique en cours (si le PC en joue) */
    let np = null; try { np = RN && RN.nowPlaying ? RN.nowPlaying() : (window.__np || null); } catch (e) {}
    if (!np && lockDemo) np = { title: 'Blinding Lights', artist: 'The Weeknd', art: '' };
    const mel = el.querySelector('[data-music]');
    if (np && np.title) { mel.hidden = false; el.querySelector('[data-mt]').textContent = np.title; el.querySelector('[data-ma]').textContent = np.artist || '';
      const cov = el.querySelector('[data-cov]'), bg = el.querySelector('[data-bg]');
      if (np.art) { cov.style.backgroundImage = `url(${np.art})`; bg.style.backgroundImage = `url(${np.art})`; } } else mel.hidden = true;
    /* notifications discrètes (sans le contenu) */
    let ns = []; try { ns = (RN && RN.notifSummary && RN.notifSummary()) || window.__notifs || []; } catch (e) {}
    if (!ns.length && lockDemo) ns = [{ app: 'Discord', n: 2 }, { app: 'Mail', n: 1 }];
    el.querySelector('[data-notifs]').innerHTML = ns.map(x => `<span class="rbl-nt">${x.app} · ${x.n}</span>`).join('');
  }

  let lockDemo = false, screenOff = false;
  function show(opts) {
    opts = opts || {}; lockDemo = !!opts.demo;
    if (!el) build(); el.classList.remove('hide'); el.classList.add('on'); screenOff = false; el.querySelector('[data-off]').hidden = true;
    if (opts.user) el.querySelector('[data-user]').textContent = opts.user;
    tick(); refreshMisc(); clearInterval(clockT); clockT = setInterval(tick, 1000 * 20); clearInterval(miscT); miscT = setInterval(refreshMisc, 3000);
    armOff();
    setTimeout(() => el.querySelector('[data-pass]').focus(), 300);
    document.documentElement.classList.add('rb-locked');
  }
  function armOff() { clearTimeout(offT); offT = setTimeout(() => { screenOff = true; el.querySelector('[data-off]').hidden = false; }, 10 * 60 * 1000); } /* écran éteint après 10 min */
  function wake() { if (screenOff) { screenOff = false; el.querySelector('[data-off]').hidden = true; } armOff(); }
  async function submit(e) {
    e.preventDefault(); const pass = el.querySelector('[data-pass]').value; const err = el.querySelector('[data-err]');
    let ok = false;
    try { ok = RN && RN.checkPassword ? await RN.checkPassword(pass) : (lockDemo && pass.length > 0); } catch (x) { ok = false; }
    if (ok) hide(); else { err.hidden = false; err.textContent = 'Mot de passe incorrect'; el.querySelector('[data-pass]').value = ''; el.querySelector('.rbl-field').classList.add('shake'); setTimeout(() => el.querySelector('.rbl-field').classList.remove('shake'), 500); }
  }
  function hide() {
    if (!el) return; el.classList.add('hide'); el.classList.remove('on'); clearInterval(clockT); clearInterval(miscT); clearTimeout(offT);
    document.documentElement.classList.remove('rb-locked');
    setTimeout(() => { if (el) el.classList.remove('hide'); }, 400);
    const p = el.querySelector('[data-pass]'); if (p) p.value = '';
  }

  N.lock = show; N.unlock = hide;

  /* ---- déclencheurs (quand le PC les envoie) ; sinon inactif en web ---- */
  if (RN && RN.on) {
    RN.on('rubby:lock', () => show());
    RN.on('rubby:unlock', () => hide());
  }
  /* repli web : inactivité de 10 min, en tenant compte des vidéos */
  let lastAct = Date.now(), videosSinceAct = 0;
  function seenActivity() { lastAct = Date.now(); videosSinceAct = 0; }
  ['pointerdown', 'keydown', 'wheel'].forEach(ev => window.addEventListener(ev, seenActivity, { passive: true }));
  document.addEventListener('ended', e => { if (e.target && e.target.tagName === 'VIDEO') videosSinceAct++; }, true);
  setInterval(() => {
    if (document.documentElement.classList.contains('rb-locked')) return;
    const idle = Date.now() - lastAct;
    const playing = !![...document.querySelectorAll('video')].find(v => !v.paused && !v.ended);
    /* une vidéo en cours empêche le verrouillage, sauf si 2 vidéos se sont déjà enchaînées */
    if (idle > 10 * 60 * 1000 && (!playing || videosSinceAct >= 2)) show();
  }, 15000);
})();
