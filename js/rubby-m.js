/* ==========================================================================
   RUBBY MOBILE — Rubby, ta petite chatte rose, sur le téléphone
   • Bulle flottante (le chat) → discussion plein écran.
   • Si ton PC est allumé avec le même compte : c'est son cerveau qui
     répond, et Rubby peut ouvrir une appli ou chercher un fichier sur le PC.
   • Sinon : petit cerveau intégré au téléphone. Même mémoire partout.
   • Micro (dictée) et voix si le téléphone le permet.
   ========================================================================== */
(function () {
  if (!window.RubbyBrain || !window.RubbyCat) return;
  const M = () => window.RubbyAccount || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uidKey = () => (M().profile && M().profile.id) || 'invite';
  const store = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem('rubbyai.' + uidKey() + '.' + k)); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('rubbyai.' + uidKey() + '.' + k, JSON.stringify(v)); } catch (e) {} } };
  const DEVICE = /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'téléphone Android' : 'téléphone';
  const cloud = RubbyCloud.create({ sb: () => M()._sb && M()._sb(), uid: () => M().profile && M().profile.id });
  let curCat = null, mini = null;
  const reminders = () => store.get('rappels', []);
  function arm() { reminders().forEach(r => { if (r.armed) return; r.armed = 1; setTimeout(() => { try { new Notification('⏰ Rubby te rappelle', { body: r.texte }); } catch (e) { alert('⏰ ' + r.texte); } store.set('rappels', reminders().filter(x => x.id !== r.id)); }, Math.max(1000, r.at - Date.now())); }); }
  const TOOLS = {
    recherche_web: { args: '{"texte"}', desc: 'recherche sur Internet', run: async a => { window.open('https://www.google.com/search?q=' + encodeURIComponent(a.texte || ''), '_blank'); return 'Recherche ouverte.'; } },
    ouvrir_site: { args: '{"url"}', desc: 'ouvre un site', run: async a => { let u = String(a.url || ''); if (!/^https?:\/\//.test(u)) u = 'https://' + u; window.open(u, '_blank'); return u; } },
    rappel: { args: '{"minutes","texte"}', desc: 'rappel (pendant que Rubby est ouverte)', run: async a => { try { if (window.Notification && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {} const m = Math.max(1, Math.min(600, +a.minutes || 10)); const L = reminders(); L.push({ id: Date.now(), at: Date.now() + m * 60000, texte: String(a.texte || 'Rappel').slice(0, 200) }); store.set('rappels', L); arm(); return 'Rappel dans ' + m + ' min.'; } },
    note: { args: '{"texte"}', desc: 'note quelque chose', run: async a => { const L = store.get('notes', []); L.unshift({ t: String(a.texte || ''), at: Date.now() }); store.set('notes', L.slice(0, 300)); return 'Noté.'; } },
    souvenir: { args: '{"texte"}', desc: 'retient un fait', run: async a => { brain.remember(a.texte); return 'Retenu.'; } },
    tenue: { args: '{"ajoute"|"retire"}', desc: 'change ta tenue', run: async a => { let L = brain.outfit || RubbyCat.seasonal(); if (a.retire) L = a.retire === true ? [] : L.filter(x => x !== a.retire); if (a.ajoute && RubbyCat.OUTFITS[a.ajoute] && !L.includes(a.ajoute)) L = L.concat(a.ajoute); brain.setOutfit(L); curCat && curCat.outfit(L); mini && mini.outfit(L); return 'Tenue changée.'; } },
    jouer: { desc: 'jouer', run: async () => { brain.poke('play'); curCat && curCat.set('play'); return 'On joue !'; } },
    pc_en_ligne: { desc: 'ouvre le PC Rubby en ligne', run: async () => { location.href = 'os/'; return 'OK'; } }
  };
  const brain = RubbyBrain.create({ store, tools: TOOLS, onSave: d => M().profile && cloud.push(d) });
  function speak(t) { try { const u = new SpeechSynthesisUtterance(String(t).replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '')); u.lang = 'fr-FR'; u.pitch = 1.6; u.rate = 1.05; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }

  const css = document.createElement('style');
  css.textContent = `#rbPetBtn{position:fixed;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:1500;width:96px;height:70px;border:0;background:none;padding:0;filter:drop-shadow(0 6px 14px rgba(0,0,0,.4))}
#rbAI{position:fixed;inset:0;z-index:2050;background:radial-gradient(120% 70% at 50% 0%,#3a0f2e,#0e0810 70%);color:#fff;display:flex;flex-direction:column;font-family:-apple-system,system-ui,sans-serif;padding-top:env(safe-area-inset-top)}
#rbAI header{display:flex;align-items:center;gap:10px;padding:10px 14px}#rbAI header .c{width:120px;height:88px}#rbAI header b{font-size:20px;display:block}#rbAI header small{opacity:.7}#rbAI header button{margin-left:auto;background:#ffffff14;border:0;color:#fff;border-radius:12px;padding:9px 12px;font:600 14px -apple-system,system-ui,sans-serif}
#rbAI .log{flex:1;overflow:auto;padding:8px 14px;display:flex;flex-direction:column;gap:8px;-webkit-overflow-scrolling:touch}#rbAI .m{max-width:84%;padding:10px 13px;border-radius:18px;line-height:1.4;font-size:15.5px;white-space:pre-wrap;word-wrap:break-word}
#rbAI .m.u{align-self:flex-end;background:linear-gradient(135deg,#ff5e9a,#e11d74);border-bottom-right-radius:6px}#rbAI .m.a{align-self:flex-start;background:#ffffff14;border-bottom-left-radius:6px}#rbAI .m small{display:block;opacity:.55;font-size:11.5px;margin-top:4px}
#rbAI .chips{display:flex;gap:6px;overflow:auto;padding:6px 14px}#rbAI .chips button{flex:none;background:#ffffff12;border:1px solid #ffffff22;color:#fff;border-radius:18px;padding:7px 12px;font:500 13.5px -apple-system,system-ui,sans-serif}
#rbAI form{display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));border-top:1px solid #ffffff14}#rbAI input{flex:1;min-width:0;padding:13px 14px;border-radius:22px;border:1px solid #ffffff22;background:#ffffff10;color:#fff;font:400 16px -apple-system,system-ui,sans-serif;outline:none}
#rbAI form button{width:46px;height:46px;border-radius:50%;border:0;background:linear-gradient(135deg,#ff5e9a,#e11d74);color:#fff;font-size:19px}#rbAI form button.mic{background:#ffffff18}#rbAI form button.mic.on{background:#ef4444}
#rbAI .wd{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px 14px;overflow:auto}#rbAI .wd button{background:#ffffff0e;border:2px solid transparent;border-radius:14px;color:#fff;font:500 12px -apple-system,system-ui,sans-serif;padding:4px}#rbAI .wd button.on{border-color:#ff4d94}`;
  document.head.appendChild(css);

  function open() {
    if (document.getElementById('rbAI')) return; brain.reload(); brain.tick();
    const o = document.createElement('div'); o.id = 'rbAI';
    o.innerHTML = `<header><div class="c"></div><div><b>Rubby</b><small class="md"></small></div><button data-wd>👗</button><button data-x>Fermer</button></header><div class="log"></div>
      <div class="chips">${['Ça va ?', 'Ouvre Discord sur mon PC', 'Vérifie la sécurité de mon PC', 'Rappelle-moi dans 10 min de…', 'Raconte une blague', 'On joue ?'].map(c => `<button>${c}</button>`).join('')}</div>
      <form><button type="button" class="mic" title="Dicter">🎤</button><input placeholder="Parle à Rubby…" maxlength="2000" enterkeyhint="send"><button>➤</button></form>`;
    document.body.appendChild(o);
    const C = curCat = RubbyCat.create(o.querySelector('.c'), { size: 120 }); C.outfit(brain.outfit || RubbyCat.seasonal()).set(brain.mood());
    const log = o.querySelector('.log'), inp = o.querySelector('input'), md = o.querySelector('.md');
    const MT = { idle: 'Tranquille 😺', happy: 'Toute contente 😸', love: 'Amoureuse 🥰', sulk: 'Elle boude 😾', sad: 'Un peu triste 😿', play: 'Veut jouer 🐾', sleep: 'Elle dort 😴' };
    const side = () => { md.textContent = MT[brain.mood()] || ''; };
    const add = (w, t, extra) => { const d = document.createElement('div'); d.className = 'm ' + w; d.innerHTML = esc(t) + (extra ? `<small>${esc(extra)}</small>` : ''); log.appendChild(d); log.scrollTop = 1e9; };
    brain.history().slice(-20).forEach(h => add(h.r === 'u' ? 'u' : 'a', h.t));
    if (!brain.history().length) add('a', 'Coucou' + (M().profile ? ' ' + M().profile.display_name : '') + ' ! C’est moi, Rubby 🐾 Je suis aussi sur ton PC : si il est allumé, je peux y ouvrir des choses pour toi !');
    side();
    const send = async t => {
      t = t.trim(); if (!t) return; inp.value = ''; add('u', t); C.set('think');
      const th = document.createElement('div'); th.className = 'm a'; th.style.opacity = .6; th.textContent = 'Rubby réfléchit…'; log.appendChild(th); log.scrollTop = 1e9;
      let rep = null; try { rep = await cloud.ask(t, DEVICE, 25000); } catch (e) {}
      th.remove();
      if (rep && rep.dit) { add('a', rep.dit + (rep.results && rep.results.length ? '\n' + rep.results.join('\n') : ''), 'depuis ' + (rep.pc || 'ton PC')); if (rep.outfit) { brain.setOutfit(rep.outfit); C.outfit(rep.outfit); } C.set('talk'); setTimeout(() => C.set(rep.humeur || 'idle'), 1800); if (store.get('voice', false)) speak(rep.dit); cloud.pull().then(d => d && brain.merge(d)); side(); return; }
      const r = await brain.ask(t, { user: M().profile && M().profile.display_name, where: 'Rubby Mobile sur le ' + DEVICE + ' (le PC est éteint ou hors ligne)', role: 'utilisateur' });
      add('a', r.dit); C.set('talk'); setTimeout(() => C.set(r.humeur || brain.mood()), 1800); if (store.get('voice', false)) speak(r.dit);
      for (const a of r.actions) { if (a.danger) { add('a', '🔒 Ça, il faut le faire devant le PC.'); continue; } const res = await brain.run(a); if (!res.ok && res.msg) add('a', '😿 ' + res.msg); }
      side();
    };
    o.querySelector('form').onsubmit = e => { e.preventDefault(); send(inp.value); };
    o.querySelector('.chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (/…$/.test(b.textContent)) { inp.value = b.textContent.replace('…', ''); inp.focus(); } else send(b.textContent); };
    o.querySelector('[data-x]').onclick = () => { o.remove(); curCat = null; };
    C.el.onclick = () => { brain.poke('pet'); C.set('love').say('Ronron… 💗', 1500); setTimeout(side, 1600); };
    /* garde-robe */
    o.querySelector('[data-wd]').onclick = () => {
      const L = brain.outfit || RubbyCat.seasonal(); let p = o.querySelector('.wd'); if (p) { p.remove(); return; }
      p = document.createElement('div'); p.className = 'wd'; p.innerHTML = Object.entries(RubbyCat.OUTFITS).map(([k, l]) => `<button data-o="${k}" class="${L.includes(k) ? 'on' : ''}"><div data-k="${k}" style="height:60px"></div>${esc(l)}</button>`).join('') + `<button data-v>${store.get('voice', false) ? '🔊 Voix activée' : '🔈 Voix coupée'}</button>`;
      log.before(p); p.querySelectorAll('[data-k]').forEach(el => RubbyCat.create(el, { size: 80 }).outfit([el.dataset.k]).set('sit'));
      p.onclick = e => { const b = e.target.closest('[data-o]'); if (b) { let L = (brain.outfit || RubbyCat.seasonal()).slice(); const k = b.dataset.o; L = L.includes(k) ? L.filter(x => x !== k) : L.concat(k); brain.setOutfit(L); C.outfit(L); mini && mini.outfit(L); b.classList.toggle('on'); }
        if (e.target.closest('[data-v]')) { store.set('voice', !store.get('voice', false)); e.target.closest('[data-v]').textContent = store.get('voice', false) ? '🔊 Voix activée' : '🔈 Voix coupée'; if (store.get('voice', false)) speak('Coucou !'); } };
    };
    /* dictée */
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition, mic = o.querySelector('.mic');
    if (!SR) mic.style.display = 'none';
    else mic.onclick = () => { const r = new SR(); r.lang = 'fr-FR'; r.interimResults = false; mic.classList.add('on'); C.set('listen'); r.onresult = e => { const t = e.results[0][0].transcript; send(t); }; r.onend = () => { mic.classList.remove('on'); }; r.onerror = () => mic.classList.remove('on'); r.start(); };
  }

  /* bulle flottante quand un compte est connecté */
  function bubble() {
    const p = M().profile, home = document.getElementById('s-home');
    let b = document.getElementById('rbPetBtn');
    if (!p || p.role === 'guest' || !home) { if (b) b.remove(); return; }
    if (b) return;
    brain.reload(); cloud.pull().then(d => { if (d) { brain.merge(d); mini && mini.outfit(brain.outfit || RubbyCat.seasonal()); } }).catch(() => {}); arm();
    b = document.createElement('button'); b.id = 'rbPetBtn'; b.setAttribute('aria-label', 'Parler à Rubby'); home.appendChild(b);
    mini = RubbyCat.create(b, { size: 96 }); mini.outfit(brain.outfit || RubbyCat.seasonal()).set(brain.mood() === 'sleep' ? 'sleep' : 'sit');
    b.onclick = open;
    setInterval(() => { if (!mini) return; const m = brain.tick(); if (!document.getElementById('rbAI')) mini.set(m === 'idle' ? (Math.random() < .5 ? 'sit' : 'idle') : m); }, 30000);
  }
  setInterval(bubble, 2000); setTimeout(bubble, 600);
  window.RubbyMobileAI = { open };
})();
