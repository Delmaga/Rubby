const hEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/* ==========================================================================
   ÉCRAN « BONJOUR » — à chaque allumage du PC
   Bonjour/Bonsoir + nom, météo de la semaine, ce que tu as manqué,
   mises à jour de tes jeux. Disparaît en 10 s ou sur Entrée.
   ========================================================================== */
(function () {
  const N = window.NOVA; if (!N) return;
  const RN = window.rubbyNative;
  const WMAP = { 0: ['Grand soleil', '☀️'], 1: ['Peu nuageux', '🌤️'], 2: ['Nuageux', '⛅'], 3: ['Couvert', '☁️'], 45: ['Brouillard', '🌫️'], 51: ['Bruine', '🌦️'], 61: ['Pluie', '🌧️'], 63: ['Pluie', '🌧️'], 65: ['Grosse pluie', '🌧️'], 71: ['Neige', '❄️'], 73: ['Neige', '❄️'], 80: ['Averses', '🌦️'], 95: ['Orage', '⛈️'] };
  const wmap = c => WMAP[c] || (c < 3 ? WMAP[1] : c < 50 ? WMAP[3] : c < 70 ? WMAP[61] : c < 80 ? WMAP[71] : WMAP[80]);
  const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

  async function weather() {
    try {
      let city = N.storage.get('rubby.city');
      if (!city) return null;
      /* géocodage + météo (open-meteo, gratuit, sans clé) ; sur le PC l'accès marche */
      const g = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=' + encodeURIComponent(city)).then(r => r.json());
      const p = g.results && g.results[0]; if (!p) return null;
      const w = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&daily=weathercode,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=7`).then(r => r.json());
      return { city: p.name, d: w.daily };
    } catch (e) { return null; }
  }

  async function show(opts) {
    opts = opts || {};
    const name = opts.name || N.storage.get('rubby.user') || 'toi';
    const h = new Date().getHours(), hi = h < 18 ? 'Bonjour' : 'Bonsoir';
    const look = (N.settings && N.settings.data && N.settings.data.look) || {};
    const el = document.createElement('div'); el.id = 'rbHello'; el.className = 'rbhello';
    el.dataset.skin = look.skin || 'rubby'; if (look.acc) { el.style.setProperty('--acc', look.acc); el.style.setProperty('--nv-acc', look.acc); }
    el.innerHTML = `
      <div class="rbh-in">
        <header class="rbh-head">
          <div><p class="rbh-hi">${hi},</p><h1>${name}</h1></div>
          <div class="rbh-now"><b data-clock>${String(new Date().getHours()).padStart(2,'0')}:${String(new Date().getMinutes()).padStart(2,'0')}</b><span>${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
        </header>
        <div class="rbh-cards">
          <section class="rbh-weather" data-weather><h3>Météo de la semaine</h3><div class="rbh-week" data-week><p class="rbh-mut">…</p></div></section>
          <div class="rbh-two">
            <section class="rbh-missed" data-missed><h3>Pendant ton absence</h3><div data-missedlist><p class="rbh-mut">Rien de nouveau.</p></div></section>
            <section class="rbh-games" data-games><h3>Mises à jour</h3><div data-gameslist><p class="rbh-mut">Aucune.</p></div></section>
          </div>
        </div>
        <button class="rbh-go" data-go>Entrer sur le bureau <small>Entrée</small></button>
      </div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));

    /* météo */
    const demo = opts.demo;
    weather().then(w => {
      const wk = el.querySelector('[data-week]');
      if (!w && demo) w = { city: 'ta ville', d: { time: [...Array(7)].map((_, i) => i), weathercode: [0, 1, 61, 2, 3, 80, 0], temperature_2m_max: [12, 13, 9, 10, 8, 7, 11], temperature_2m_min: [5, 6, 4, 3, 2, 2, 4] } };
      if (!w) { wk.innerHTML = '<p class="rbh-mut">Ajoute ta ville dans les réglages pour voir la météo.</p>'; return; }
      wk.innerHTML = w.d.time.map((t, i) => { const dd = new Date(); dd.setDate(dd.getDate() + i); const dn = days[dd.getDay()]; const [lab, emo] = wmap(w.d.weathercode[i]);
        return `<div class="rbh-day"><b>${i === 0 ? "Auj." : dn}</b><span class="rbh-emo" title="${lab}">${emo}</span><span class="rbh-tmax">${Math.round(w.d.temperature_2m_max[i])}°</span><span class="rbh-tmin">${Math.round(w.d.temperature_2m_min[i])}°</span></div>`; }).join('');
    });

    /* ce que tu as manqué */
    let missed = []; try { missed = (RN && RN.missed && await RN.missed()) || []; } catch (e) {}
    if (!missed.length && demo) missed = [{ icon: '💬', t: '3 messages de Lucas' }, { icon: '🎮', t: '1 mention sur Discord' }, { icon: '✉️', t: '2 mails non lus' }];
    el.querySelector('[data-missedlist]').innerHTML = missed.length ? missed.map(m => `<div class="rbh-row"><span>${hEsc(m.icon || '•')}</span>${hEsc(m.t)}</div>`).join('') : '<p class="rbh-mut">Rien de nouveau. 🎉</p>';

    /* mises à jour de jeux */
    let games = []; try { games = (RN && RN.gameUpdates && await RN.gameUpdates()) || []; } catch (e) {}
    if (!games.length && demo) games = [{ name: 'VALORANT', v: 'Patch 10.4' }, { name: 'Rocket League', v: 'Nouvelle saison' }];
    el.querySelector('[data-gameslist]').innerHTML = games.length ? games.map(g => `<div class="rbh-row"><b>${hEsc(g.name)}</b><span class="rbh-gv">${hEsc(g.v)}</span></div>`).join('') : '<p class="rbh-mut">Aucune.</p>';

    function close() { el.classList.remove('on'); el.classList.add('out'); clearTimeout(timer); clearInterval(ck); window.removeEventListener('keydown', onKey); setTimeout(() => el.remove(), 500); if (opts.then) opts.then(); }
    el.querySelector('[data-go]').onclick = close;
    const onKey = e => { if (e.key === 'Enter' || e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    const ck = setInterval(() => { const c = el.querySelector('[data-clock]'); if (c) c.textContent = String(new Date().getHours()).padStart(2,'0')+':'+String(new Date().getMinutes()).padStart(2,'0'); }, 15000);
    const timer = setTimeout(close, 10000); /* 10 s */
  }

  N.hello = show;
  if (RN && RN.on) RN.on('rubby:hello', d => show(d || {}));
})();
