/* ==========================================================================
   SON — mélangeur de tout le son du PC (par appli, par jeu, par personne Discord)
   L'interface marche partout ; le réglage réel passe par rubbyNative.audio (PC).
   Rubby retient le volume de chaque appli et de chaque personne.
   ========================================================================== */
(function () {
  const N = window.NOVA; if (!N) return;
  const KEY = 'son.mem';
  const mem = () => N.storage.get(KEY) || { apps: {}, people: {}, master: 70, mic: 80 };
  const save = m => N.storage.set(KEY, m);

  /* pont natif : vrai son sur le PC, sinon démo pour voir l'interface */
  const RN = window.rubbyNative;
  const AUDIO = (RN && RN.audio) ? RN.audio : {
    demo: true,
    sessions: async () => ([
      { id: 'valorant', name: 'VALORANT', vol: 85, mute: false, icon: null, game: true },
      { id: 'discord', name: 'Discord', vol: 60, mute: false, icon: null },
      { id: 'deezer', name: 'Deezer', vol: 45, mute: false, icon: null },
      { id: 'chrome', name: 'Opera GX', vol: 70, mute: false, icon: null },
      { id: 'system', name: 'Sons du système', vol: 50, mute: false, icon: null }
    ]),
    people: async () => ([
      { id: '1', name: 'Lucas', vol: 100, mute: false, speaking: true, avatar: '' },
      { id: '2', name: 'Sarah', vol: 80, mute: false, avatar: '' },
      { id: '3', name: 'Théo', vol: 100, mute: true, avatar: '' }
    ]),
    devices: async () => ([
      { id: 'casque', name: 'Casque (AJAZZ)', cur: true }, { id: 'hp', name: 'Haut-parleurs écran' }
    ]),
    setVol: async () => {}, setMute: async () => {}, setDevice: async () => {},
    setPersonVol: async () => {}, setPersonMute: async () => {}, setMic: async () => {}, micLevel: async () => Math.random() * 0.6
  };

  const ICON = { valorant: '🎯', discord: '🎮', deezer: '🎵', chrome: '🌐', system: '🔔', obs: '🎬', spotify: '🎵' };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const volIcon = v => v == 0 ? 'M11 5 6 9H2v6h4l5 4z' : v < 50 ? 'M11 5 6 9H2v6h4l5 4V5zM15 9a4 4 0 0 1 0 6' : 'M11 5 6 9H2v6h4l5 4V5zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12';

  N.app({
    id: 'son', name: 'Son', icon: 'volume', color: '#6d28d9', cat: 'Système', system: true, w: 560, h: 720, size: '—',
    desc: 'Règle tout le son du PC : chaque appli, chaque jeu, et chaque personne en vocal Discord. Rubby retient tes réglages.',
    launch(win) {
      const m = mem();
      win.body.innerHTML = `<div class="son">
        <header class="son-top">
          <div class="son-master">
            <div class="son-mrow">
              <button class="son-mute" data-mmute title="Couper tout">${svg(70)}</button>
              <div class="son-mmeta"><b>Volume général</b><input type="range" min="0" max="100" value="${m.master}" data-master></div>
              <span class="son-val" data-mval>${m.master}</span>
            </div>
            <label class="son-dev">${N.ic('volume', 14)}<select class="nv-in" data-dev></select></label>
          </div>
        </header>
        <main class="son-main">
          <section><h3>Applications & jeux</h3><div class="son-list" data-apps><p class="nv-mut son-empty">Recherche des sons…</p></div></section>
          <section data-voicewrap hidden><h3>En vocal Discord <small class="nv-mut" data-vn></small></h3><div class="son-list" data-people></div></section>
          <section><h3>Micro</h3>
            <div class="son-item"><button class="son-ic" data-micmute>${N.ic('mic', 18) || '🎤'}</button>
              <div class="son-imeta"><b>Microphone</b><div class="son-mic"><input type="range" min="0" max="100" value="${m.mic}" data-mic><div class="son-meter"><i data-miclvl></i></div></div></div>
              <span class="son-val" data-micval>${m.mic}</span></div>
          </section>
        </main>
        <footer class="son-foot">${AUDIO.demo ? '<span class="nv-mut">Aperçu — le réglage réel du son marchera sur ton PC.</span>' : '<span class="nv-mut">Rubby retient le volume de chaque appli et de chaque personne.</span>'}</footer>
      </div>`;
      function svg(v) { return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${volIcon(v)}"/></svg>`; }
      const $ = s => win.body.querySelector(s), apps = $('[data-apps]'), ppl = $('[data-people]');

      /* --- général --- */
      const master = $('[data-master]');
      master.oninput = () => { m.master = +master.value; $('[data-mval]').textContent = m.master; $('[data-mmute]').innerHTML = svg(m.master); save(m); AUDIO.setVol && AUDIO.setVol('__master', m.master); };
      $('[data-mmute]').onclick = () => { m.muted = !m.muted; AUDIO.setMute && AUDIO.setMute('__master', m.muted); $('[data-mmute]').classList.toggle('off', m.muted); };

      /* --- sortie --- */
      AUDIO.devices().then(ds => { $('[data-dev]').innerHTML = ds.map(d => `<option value="${d.id}" ${d.cur ? 'selected' : ''}>${esc(d.name)}</option>`).join(''); });
      $('[data-dev]').onchange = e => AUDIO.setDevice && AUDIO.setDevice(e.target.value);

      /* --- applis & jeux --- */
      function appRow(a) {
        const v = a.id in m.apps ? m.apps[a.id] : a.vol;
        return `<div class="son-item${a.game ? ' game' : ''}" data-app="${esc(a.id)}">
          <button class="son-ic" data-mute>${a.icon ? `<img src="${a.icon}" alt="">` : `<span class="son-emoji">${ICON[a.id] || '🔊'}</span>`}</button>
          <div class="son-imeta"><b>${esc(a.name)}${a.game ? ' <span class="son-tag">jeu</span>' : ''}</b><input type="range" min="0" max="100" value="${v}" data-vol></div>
          <span class="son-val" data-v>${v}</span></div>`;
      }
      AUDIO.sessions().then(list => {
        apps.innerHTML = list.length ? list.map(appRow).join('') : '<p class="nv-mut son-empty">Aucun son en cours.</p>';
        apps.querySelectorAll('[data-app]').forEach(row => {
          const id = row.dataset.app, r = row.querySelector('[data-vol]');
          r.oninput = () => { m.apps[id] = +r.value; row.querySelector('[data-v]').textContent = r.value; save(m); AUDIO.setVol && AUDIO.setVol(id, +r.value); };
          row.querySelector('[data-mute]').onclick = () => { row.classList.toggle('off'); AUDIO.setMute && AUDIO.setMute(id, row.classList.contains('off')); };
        });
      });

      /* --- vocal Discord : volume PAR personne --- */
      function personRow(p) {
        const v = p.id in m.people ? m.people[p.id] : p.vol;
        return `<div class="son-item${p.mute ? ' off' : ''}${p.speaking ? ' sp' : ''}" data-person="${esc(p.id)}">
          <button class="son-ic av" data-mute>${p.avatar ? `<img src="${p.avatar}" alt="">` : `<span class="son-emoji">${esc((p.name || '?')[0])}</span>`}</button>
          <div class="son-imeta"><b>${esc(p.name)}</b><input type="range" min="0" max="200" value="${v}" data-vol></div>
          <span class="son-val" data-v>${v}%</span></div>`;
      }
      AUDIO.people().then(list => {
        if (!list.length) return; $('[data-voicewrap]').hidden = false; $('[data-vn]').textContent = '· ' + list.length + ' en ligne';
        ppl.innerHTML = list.map(personRow).join('');
        ppl.querySelectorAll('[data-person]').forEach(row => {
          const id = row.dataset.person, r = row.querySelector('[data-vol]');
          r.oninput = () => { m.people[id] = +r.value; row.querySelector('[data-v]').textContent = r.value + '%'; save(m); AUDIO.setPersonVol && AUDIO.setPersonVol(id, +r.value); };
          row.querySelector('[data-mute]').onclick = () => { row.classList.toggle('off'); AUDIO.setPersonMute && AUDIO.setPersonMute(id, row.classList.contains('off')); };
        });
      });

      /* --- micro + vumètre --- */
      const mic = $('[data-mic]');
      mic.oninput = () => { m.mic = +mic.value; $('[data-micval]').textContent = m.mic; save(m); AUDIO.setMic && AUDIO.setMic(m.mic); };
      $('[data-micmute]').onclick = () => { $('[data-micmute]').classList.toggle('off'); AUDIO.setMic && AUDIO.setMic($('[data-micmute]').classList.contains('off') ? 0 : m.mic); };
      let timer = setInterval(async () => { try { const l = await (AUDIO.micLevel ? AUDIO.micLevel() : 0); const el = $('[data-miclvl]'); if (el) el.style.width = Math.min(100, l * 100) + '%'; } catch (e) {} }, 120);
      win.onClose = () => clearInterval(timer);
    }
  });
})();
