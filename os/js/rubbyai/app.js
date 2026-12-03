/* ==========================================================================
   RUBBY — l'appli (PC, PC en ligne, VR) + ses outils
   Discuter · Garde-robe · Souvenirs · Cerveau · Réglages
   Outils : ouvrir une appli / un dossier / un site, chercher un fichier ou
   sur le web, rappels, notes, sécurité, musique, infos PC, tenue, jeu…
   Les actions risquées (éteindre, fermer, créer un fichier) : confirmation.
   Ce qu'elle peut faire dépend du compte (un compte staff n'a pas le PC).
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}, WEB = !window.rubbyNative; if (!N || !window.RubbyBrain || !window.RubbyCat) return;
  if (N.secondary) return;   /* écran 2 : pas de deuxième cerveau */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = RubbyBrain.norm;
  const A = () => N.account || {};
  const role = () => (A().profile && A().profile.role) || 'guest';
  const TEAMPC = () => ['moderator', 'staff', 'admin'].includes(role());       /* staff : pas les fichiers du PC */
  const hasPC = () => !WEB && !TEAMPC() && !!RN.fs;
  const allowed = id => { try { return A().allowed ? A().allowed(id) : true; } catch (e) { return true; } };
  const uidKey = () => (A().profile && A().profile.id) || 'invite';
  const store = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem('rubbyai.' + uidKey() + '.' + k)); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('rubbyai.' + uidKey() + '.' + k, JSON.stringify(v)); } catch (e) {} } };
  const pet = ev => { try { RN.pet && RN.pet.send(ev); } catch (e) {} };
  const say = (t, mood) => { pet({ type: 'say', text: t, mood }); if (store.get('voice', false)) speak(t); };
  function speak(t) { try { const u = new SpeechSynthesisUtterance(String(t).replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '')); u.lang = 'fr-FR'; u.pitch = 1.6; u.rate = 1.08; const v = speechSynthesis.getVoices().find(v => /fr/i.test(v.lang) && /female|femme|denise|julie|hortense|amelie|audrey/i.test(v.name)) || speechSynthesis.getVoices().find(v => /fr/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }

  /* ---------------- outils ---------------- */
  const SPECIAL = { bureau: 'desktop', documents: 'documents', telechargements: 'downloads', images: 'pictures', photos: 'pictures', musique: 'music', videos: 'videos', 'mes documents': 'documents' };
  async function special(nom) { const sp = await RN.fs.special(); const k = SPECIAL[norm(nom)] || norm(nom); return sp[k] || Object.entries(sp).find(([kk]) => norm(kk) === k)?.[1] || null; }
  function findApp(nom) {
    const n = norm(nom).replace(/^(l |la |le |les )/, ''); let best = null, bs = 0;
    for (const [id, a] of Object.entries(N.apps || {})) { if (!allowed(id) || id === 'rubbyia') continue; const an = norm(a.name); let s = an === n ? 100 : an.startsWith(n) ? 80 : an.includes(n) ? 60 : n.includes(an) && an.length > 3 ? 50 : 0; if (a.pc && s) s += 5; if (s > bs) { bs = s; best = id; } }
    return best;
  }
  async function searchFiles(q, max) {
    const sp = await RN.fs.special(), roots = ['desktop', 'documents', 'downloads', 'pictures', 'music', 'videos'].map(k => sp[k]).filter(Boolean), qn = norm(q), out = [];
    const walk = async (d, depth) => { if (out.length >= max || depth > 4) return; let L = []; try { L = await RN.fs.list(d); } catch (e) { return; } for (const it of L) { if (out.length >= max) return; if (norm(it.name).includes(qn)) out.push(it); if (it.dir && !/^(\.|node_modules|AppData)/.test(it.name)) await walk(it.path, depth + 1); } };
    for (const r of roots) await walk(r, 0); return out;
  }
  const reminders = () => store.get('rappels', []);
  function armReminders() { const L = reminders(), now = Date.now(); L.forEach(r => { if (r.armed) return; r.armed = 1; setTimeout(() => { N.notify({ title: '⏰ Rubby te rappelle', body: r.texte, app: 'rubbyia' }); say('Hé ! N’oublie pas : ' + r.texte + ' ⏰', 'happy'); store.set('rappels', reminders().filter(x => x.id !== r.id)); }, Math.max(1000, r.at - now)); }); }
  const TOOLS = {
    ouvrir_appli: { args: '{"nom"}', desc: 'ouvre une appli Rubby ou un logiciel/jeu du PC', run: async a => { const id = findApp(a.nom || ''); if (!id) throw new Error('Je ne trouve pas « ' + a.nom + ' » (ou ton compte n’y a pas accès).'); N.launch(id); return 'Ouvert : ' + N.apps[id].name; } },
    ouvrir_dossier: { args: '{"nom"}', desc: 'ouvre un dossier (bureau, documents, téléchargements, images, musique, vidéos) dans l’explorateur', run: async a => { if (!hasPC()) throw new Error('Ce compte n’a pas accès aux fichiers du PC.'); const p = await special(a.nom || 'documents'); if (!p) throw new Error('Dossier inconnu.'); N.launch('pcfiles', { path: p }); return p; } },
    chercher_fichier: { args: '{"texte"}', desc: 'cherche un fichier par son nom dans les dossiers personnels', run: async a => { if (!hasPC()) throw new Error('Ce compte n’a pas accès aux fichiers du PC.'); const r = await searchFiles(a.texte || '', 12); return { files: r }; } },
    ouvrir_fichier: { args: '{"chemin"}', desc: 'ouvre un fichier trouvé', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); await RN.fs.open(a.chemin); return 'Ouvert.'; } },
    recherche_web: { args: '{"texte"}', desc: 'recherche sur Internet', run: async a => { const u = 'https://www.google.com/search?q=' + encodeURIComponent(a.texte || ''); allowed('browser') ? N.launch('browser', { url: u }) : (RN.openExternal ? RN.openExternal(u) : window.open(u)); return 'Recherche lancée.'; } },
    ouvrir_site: { args: '{"url"}', desc: 'ouvre un site web', run: async a => { let u = String(a.url || ''); if (!/^https?:\/\//.test(u)) u = 'https://' + u; if (!/^https:\/\/[\w.-]+\.[a-z]{2,}/i.test(u)) throw new Error('Adresse invalide.'); allowed('browser') ? N.launch('browser', { url: u }) : RN.openExternal(u); return u; } },
    rappel: { args: '{"minutes","texte"}', desc: 'programme un rappel', run: async a => { const m = Math.max(1, Math.min(60 * 24 * 7, +a.minutes || 10)); const L = reminders(); L.push({ id: Date.now(), at: Date.now() + m * 60000, texte: String(a.texte || 'Rappel').slice(0, 200) }); store.set('rappels', L); armReminders(); return 'Rappel dans ' + m + ' min.'; } },
    note: { args: '{"texte"}', desc: 'note quelque chose dans le carnet de Rubby', run: async a => { const L = store.get('notes', []); L.unshift({ t: String(a.texte || '').slice(0, 2000), at: Date.now() }); store.set('notes', L.slice(0, 300)); return 'Noté.'; } },
    souvenir: { args: '{"texte"}', desc: 'retient un fait sur ton humain', run: async a => { brain.remember(a.texte); return 'Retenu.'; } },
    verrouiller: { desc: 'verrouille le PC (Windows + L)', run: async () => { if (!RN.sec) throw new Error('Uniquement sur le PC.'); await RN.sec.lockNow(); return 'Verrouillé.'; } },
    eteindre: { danger: 1, desc: 'éteint le PC', run: async () => { if (!hasPC() || !RN.power) throw new Error('Impossible ici.'); RN.power('shutdown'); return 'Extinction…'; } },
    redemarrer: { danger: 1, desc: 'redémarre le PC', run: async () => { if (!hasPC() || !RN.power) throw new Error('Impossible ici.'); RN.power('restart'); return 'Redémarrage…'; } },
    fermer_fenetre: { danger: 1, args: '{"titre"}', desc: 'ferme une fenêtre ouverte', run: async a => { if (!hasPC()) throw new Error('Impossible ici.'); const L = await RN.win.list(), w = L.find(x => norm(x.title).includes(norm(a.titre)) || norm(x.exe || '').includes(norm(a.titre))); if (!w) throw new Error('Fenêtre introuvable.'); await RN.win.close(w.hwnd); return 'Fermée : ' + w.title; } },
    creer_fichier: { danger: 1, args: '{"nom","contenu"}', desc: 'crée un fichier texte/code dans Documents\\Rubby et l’ouvre', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); const sp = await RN.fs.special(), dir = sp.documents + '\\Rubby'; const nom = String(a.nom || 'note.txt').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80); try { await RN.fs.mkdir(dir); } catch (e) {} await RN.fs.writeText(dir + '\\' + nom, String(a.contenu || '')); await RN.fs.open(dir + '\\' + nom); return dir + '\\' + nom; } },
    securite: { desc: 'analyse la sécurité du PC', run: async () => { if (!RN.sec || TEAMPC()) { if (allowed('rubbysecu')) N.launch('rubbysecu'); return 'Ouvre Rubby Sécurité sur ton PC.'; } pet({ type: 'work', on: true, text: 'J’inspecte ton PC… 🕵️‍♀️' }); const r = await RN.sec.audit(true); pet({ type: 'work', on: false }); const bad = r.checks.filter(c => !c.ok); return { secu: r.score, bad: bad.slice(0, 5).map(c => c.l) }; } },
    infos_pc: { desc: 'état du PC (processeur, mémoire, batterie)', run: async () => { if (!RN.stats) throw new Error('Uniquement sur le PC.'); const s = await RN.stats(); return s; } },
    musique: { args: '{"action":"play|pause|next|prev"}', desc: 'contrôle la musique', run: async a => { if (!RN.music) throw new Error('Uniquement sur le PC.'); await RN.music.cmd(a.action || 'play'); return 'OK'; } },
    tenue: { args: '{"ajoute"|"retire"}', desc: 'change ta tenue (' + Object.keys(RubbyCat.OUTFITS).join(', ') + ')', run: async a => { let L = brain.outfit || RubbyCat.seasonal(); if (a.retire) L = a.retire === true ? [] : L.filter(x => x !== a.retire); if (a.ajoute && RubbyCat.OUTFITS[a.ajoute] && !L.includes(a.ajoute)) L = L.concat(a.ajoute); setOutfit(L); return 'Tenue changée.'; } },
    jouer: { desc: 'joue avec ton humain (course après la souris)', run: async () => { pet({ type: 'play' }); brain.poke('play'); return 'On joue !'; } }
  };

  const cloud = window.RubbyCloud ? RubbyCloud.create({ sb: () => A().sb, uid: () => A().profile && A().profile.id }) : null;
  const DEVICE = /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /OculusBrowser|Quest/i.test(navigator.userAgent) ? 'casque VR' : /Android/.test(navigator.userAgent) ? 'téléphone Android' : 'navigateur';
  const brain = RubbyBrain.create({ store, tools: TOOLS, onSave: d => cloud && A().profile && cloud.push(d), llm: RN.ai ? async msgs => { const st = await status(); if (!st.ok || !st.models.length || store.get('small', false)) return null; return RN.ai.chat(msgs); } : null });
  let ST = null, stAt = 0;
  async function status() { if (!RN.ai) return { ok: false, models: [] }; if (ST && Date.now() - stAt < 30000) return ST; ST = await RN.ai.status(); stAt = Date.now(); return ST; }
  function setOutfit(L) { brain.setOutfit(L); pet({ type: 'outfit', list: L }); document.querySelectorAll('.rai-cat').forEach(el => el._c && el._c.outfit(L)); }
  const curOutfit = () => brain.outfit || RubbyCat.seasonal();

  /* ---------------- conversation ---------------- */
  async function handle(text, ui) {
    const ctx = { user: (A().profile && A().profile.display_name) || '', role: { user: 'utilisateur', helper: 'helpeur', moderator: 'modérateur (pas d’accès aux fichiers du PC)', staff: 'staff (pas d’accès aux fichiers du PC)', admin: 'administrateur (pas d’accès aux fichiers du PC)' }[role()] || 'invité', where: WEB ? 'PC Rubby en ligne (téléphone ou casque VR) : pas d’accès au vrai PC' : 'Rubby OS sur le PC' };
    pet({ type: 'work', on: true, text: 'Je réfléchis… 💭' }); ui && ui.thinking(true);
    if (WEB && cloud) { const rep = await cloud.ask(text, DEVICE).catch(() => null); if (rep && rep.dit) { ui && ui.thinking(false); const t = rep.dit + (rep.results && rep.results.length ? '\n' + rep.results.join('\n') : ''); ui && ui.add('a', t, { humeur: rep.humeur }); if (rep.outfit) { brain.setOutfit(rep.outfit); document.querySelectorAll('.rai-cat').forEach(el => el._c && el._c.outfit(rep.outfit)); } if (store.get('voice', false)) speak(rep.dit); return rep; } }
    const r = await brain.ask(text, ctx);
    pet({ type: 'work', on: false }); ui && ui.thinking(false);
    ui && ui.add('a', r.dit, r); say(r.dit, r.humeur); pet({ type: 'mood', mood: brain.mood() });
    for (const a of r.actions) {
      if (a.danger) { ui && ui.confirm(a); continue; }
      const res = await brain.run(a); ui && ui.result(a, res);
      if (!res.ok && res.msg) say(res.msg, 'sad');
    }
    return r;
  }

  /* ---------------- l'appli ---------------- */
  const CSS = `.rai{display:grid;grid-template-columns:250px 1fr;height:100%;min-height:0;background:radial-gradient(120% 90% at 0 0,#3a0f2e55,transparent 60%)}
.rai aside{border-right:1px solid #ffffff14;display:flex;flex-direction:column;align-items:center;padding:16px 10px;gap:8px;overflow:auto}
.rai aside .rai-cat{margin-top:24px;cursor:pointer}.rai .mood{font-weight:700;font-size:15px}.rai .bars{width:100%;display:grid;gap:6px;font-size:12px}.rai .bars div{display:grid;grid-template-columns:70px 1fr;align-items:center;gap:6px}
.rai .bars i{height:6px;border-radius:4px;background:#ffffff1a;overflow:hidden;display:block}.rai .bars i b{display:block;height:100%;background:linear-gradient(90deg,#ff5e9a,#c084fc);border-radius:4px}
.rai nav{display:flex;flex-direction:column;width:100%;gap:2px;margin-top:6px}.rai nav button{background:none;border:0;color:inherit;text-align:left;padding:9px 12px;border-radius:10px;cursor:pointer;font:inherit}.rai nav button.on{background:#ff4d9433;font-weight:600}
.rai main{display:flex;flex-direction:column;min-height:0}.rai .log{flex:1;overflow:auto;padding:16px 18px;display:flex;flex-direction:column;gap:10px}
.rai .m{max-width:78%;padding:10px 14px;border-radius:18px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word}.rai .m.u{align-self:flex-end;background:linear-gradient(135deg,#ff5e9a,#e11d74);color:#fff;border-bottom-right-radius:6px}
.rai .m.a{align-self:flex-start;background:#ffffff12;border-bottom-left-radius:6px}.rai .m.a small{display:block;opacity:.5;font-size:11px;margin-top:4px}.rai .m code,.rai .m pre{font-family:Consolas,monospace;font-size:12.5px}.rai .m pre{background:#0008;padding:10px;border-radius:8px;overflow:auto;white-space:pre}
.rai .card{align-self:flex-start;border:1px solid #ff4d9466;border-radius:14px;padding:10px 12px;background:#ff4d9411;max-width:78%;position:relative}.rai .card.scan:before{content:"ANALYSE";position:absolute;top:-9px;left:12px;font:700 9px monospace;letter-spacing:2px;background:#2a0b1f;padding:0 6px;color:#ff8fbf}
.rai .card button{margin:6px 6px 0 0}.rai .card .f{display:block;width:100%;text-align:left;background:none;border:0;color:inherit;padding:5px 4px;border-radius:6px;cursor:pointer;font:inherit}.rai .card .f:hover{background:#ffffff14}
.rai form{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #ffffff14}.rai form input{flex:1}.rai .think{align-self:flex-start;opacity:.7;font-style:italic}
.rai .pane{padding:18px 22px;overflow:auto}.rai .wd{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin-top:12px}.rai .wd button{background:#ffffff0d;border:2px solid transparent;border-radius:14px;padding:6px;cursor:pointer;color:inherit;font:inherit}.rai .wd button.on{border-color:#ff4d94;background:#ff4d9422}
.rai .chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 8px}.rai .chips button{background:#ffffff10;border:1px solid #ffffff1c;color:inherit;border-radius:20px;padding:6px 11px;cursor:pointer;font:inherit;font-size:12.5px}
.rai .fact{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:#ffffff0a;margin-bottom:6px}.rai .fact span{flex:1}.rai .ok{color:#34d399}.rai .ko{color:#fb7185}
@media (max-width:700px){.rai{grid-template-columns:1fr}.rai aside{flex-direction:row;flex-wrap:wrap;border-right:0;border-bottom:1px solid #ffffff14;padding:8px}.rai aside .rai-cat{margin-top:0}.rai .bars{display:none}.rai nav{flex-direction:row;overflow:auto}}`;
  const MOODTXT = { idle: 'Tranquille 😺', happy: 'Toute contente ! 😸', love: 'Amoureuse 🥰', sulk: 'Elle boude 😾', sad: 'Un peu triste 😿', play: 'Veut jouer 🐾', sleep: 'Elle dort 😴', think: 'Réfléchit 💭', scared: 'Surprise 🙀' };
  const md = t => esc(t).replace(/```(\w*)\n?([\s\S]*?)```/g, (m, l, c) => '<pre>' + c + '</pre>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

  const FACE = '<svg viewBox="0 0 24 24" fill="none"><path d="M4.5 9.5 5 3.5l4.2 3.3M19.5 9.5 19 3.5l-4.2 3.3" fill="#ffd1e3"/><ellipse cx="12" cy="13" rx="8.2" ry="7.2" fill="#ffd1e3"/><ellipse cx="9" cy="12.5" rx="1.5" ry="1.9" fill="#4c0d3a"/><ellipse cx="15" cy="12.5" rx="1.5" ry="1.9" fill="#4c0d3a"/><path d="m11.2 15.2.8.7.8-.7" stroke="#c2185b" stroke-width="1.1" stroke-linecap="round"/></svg>';
  const baseIcon = N.appIcon; N.appIcon = (id, size) => id === 'rubbyia' ? `<i class="nv-ai" style="--c:#ff4d94;background:linear-gradient(135deg,#ff7eb3,#e11d74)${size ? `;width:${size}px;height:${size}px` : ''}" aria-hidden="true">${FACE}</i>` : baseIcon(id, size);
  N.app({ id: 'rubbyia', name: 'Rubby', icon: 'heart', color: '#ff4d94', cat: 'Rubby', system: true, single: true, pin: true, w: 1040, h: 700, size: '1 Mo', desc: 'Rubby, ta petite chatte rose : elle discute, t’aide, ouvre tes applis, cherche tes fichiers, surveille ta sécurité… et a son caractère !',
    launch(win, args) {
      if (!document.getElementById('rai-css')) { const s = document.createElement('style'); s.id = 'rai-css'; s.textContent = CSS; document.head.appendChild(s); }
      const B = win.body; let tab = 'chat';
      B.innerHTML = `<div class="rai"><aside><div class="rai-cat"></div><div class="mood"></div><div class="bars"></div><nav></nav></aside><main></main></div>`;
      const catEl = B.querySelector('.rai-cat'), C = RubbyCat.create(catEl, { size: 200 }); catEl._c = C; C.outfit(curOutfit());
      const moodEl = B.querySelector('.mood'), bars = B.querySelector('.bars'), nav = B.querySelector('nav'), M = B.querySelector('main');
      const drawSide = () => { const m = brain.mood(), e = brain.emotions(); if (!['talk', 'think', 'work'].includes(C.state)) C.set(m); moodEl.textContent = MOODTXT[m] || ''; bars.innerHTML = [['Joie', 'joie'], ['Vexée', 'vexee'], ['Fatigue', 'fatigue'], ['Ennui', 'ennui'], ['Affection', 'affection']].map(([l, k]) => `<div><span>${l}</span><i><b style="width:${Math.round(e[k])}%"></b></i></div>`).join(''); };
      catEl.onclick = () => { const m = brain.poke(C.state === 'sleep' ? 'wake' : 'pet'); C.set('love').say(['Ronron… 💗', 'Hihi !', 'Encore une caresse !'][Math.floor(Math.random() * 3)], 1800); setTimeout(drawSide, 1900); pet({ type: 'mood', mood: m }); };
      const tabs = [['chat', '💬 Discuter'], ['wd', '👗 Garde-robe'], ['mem', '🧠 Souvenirs'], ['notes', '📒 Notes et rappels'], ['brain', '⚙️ Cerveau'], ['set', '🐾 Réglages']];
      const drawNav = () => { nav.innerHTML = tabs.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join(''); };
      nav.onclick = e => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; drawNav(); draw(); } };
      function chat() {
        M.innerHTML = `<div class="log"></div><div class="chips">${['Ouvre Discord', 'Cherche le fichier facture', 'Vérifie ma sécurité', 'Rappelle-moi dans 20 min de boire', 'Raconte une blague', 'On joue ?'].map(c => `<button>${c}</button>`).join('')}</div><form><input class="nv-in" placeholder="Parle à Rubby…" maxlength="2000" autocomplete="off"><button class="nv-btn pri">Envoyer</button></form>`;
        const log = M.querySelector('.log'), f = M.querySelector('form'), inp = f.querySelector('input');
        const ui = {
          add(w, t, r) { const d = document.createElement('div'); d.className = 'm ' + w; d.innerHTML = md(t); log.appendChild(d); log.scrollTop = 1e9; if (w === 'a') { C.set('talk'); setTimeout(() => { C.set(r && r.humeur || brain.mood()); drawSide(); }, Math.min(6000, 900 + t.length * 40)); } },
          thinking(on) { let t = log.querySelector('.think'); if (on && !t) { t = document.createElement('div'); t.className = 'think'; t.textContent = 'Rubby réfléchit…'; log.appendChild(t); C.set('think'); } if (!on && t) t.remove(); log.scrollTop = 1e9; },
          confirm(a) { const d = document.createElement('div'); d.className = 'card'; d.innerHTML = `<b>Rubby veut :</b> ${esc(TOOLS[a.outil].desc)}${a.args && Object.keys(a.args).length ? ' · ' + esc(JSON.stringify(a.args)).slice(0, 160) : ''}<br><button class="nv-btn pri">Oui, vas-y</button><button class="nv-btn">Non</button>`; log.appendChild(d); log.scrollTop = 1e9;
            const [y, n] = d.querySelectorAll('button'); y.onclick = async () => { d.innerHTML = '…'; const res = await brain.run(a, true); ui.result(a, res); d.remove(); }; n.onclick = () => { d.remove(); ui.add('a', 'D’accord, je ne touche à rien ! 🐾', { humeur: 'idle' }); }; },
          result(a, res) {
            if (!res.ok) { if (res.msg) ui.add('a', '😿 ' + res.msg, { humeur: 'sad' }); return; }
            const v = res.msg;
            if (v && v.files) { const d = document.createElement('div'); d.className = 'card scan'; d.innerHTML = v.files.length ? `<b>${v.files.length} trouvé(s) :</b>` + v.files.map(x => `<button class="f" data-p="${esc(x.path)}">${x.dir ? '📁' : '📄'} ${esc(x.name)}<br><small style="opacity:.6">${esc(x.path)}</small></button>`).join('') : 'Rien trouvé… 😿 Essaie un autre mot.'; log.appendChild(d); d.onclick = e => { const b = e.target.closest('[data-p]'); if (b) { const it = v.files.find(x => x.path === b.dataset.p); it && it.dir ? N.launch('pcfiles', { path: it.path }) : RN.fs.open(b.dataset.p); } }; }
            else if (v && v.secu != null) { const d = document.createElement('div'); d.className = 'card scan'; d.innerHTML = `<b>Sécurité : ${v.secu}/100</b>${v.bad.length ? '<br>À améliorer : ' + v.bad.map(esc).join(' · ') : '<br>Tout est au vert ! 🛡️'}<br><button class="nv-btn">Ouvrir Rubby Sécurité</button>`; d.querySelector('button').onclick = () => N.launch('rubbysecu'); log.appendChild(d); say(v.secu >= 85 ? 'Ton PC est bien protégé ! 🛡️' : 'J’ai trouvé ' + v.bad.length + ' point(s) à améliorer. Regarde !', v.secu >= 85 ? 'happy' : 'think'); }
            log.scrollTop = 1e9;
          }
        };
        brain.history().slice(-20).forEach(h => { const d = document.createElement('div'); d.className = 'm ' + (h.r === 'u' ? 'u' : 'a'); d.innerHTML = md(h.t); log.appendChild(d); });
        if (!brain.history().length) ui.add('a', 'Coucou' + (A().profile ? ' ' + A().profile.display_name : '') + ' ! Moi c’est Rubby 🐾 Je vis dans ton ' + (WEB ? 'téléphone' : 'PC') + '. Demande-moi ce que tu veux : ouvrir une appli, chercher un fichier, un rappel, ta sécurité… ou juste discuter !', { humeur: 'happy' });
        log.scrollTop = 1e9;
        const send = async t => { t = t.trim(); if (!t) return; inp.value = ''; ui.add('u', t); inp.disabled = true; try { await handle(t, ui); } finally { inp.disabled = false; inp.focus(); drawSide(); } };
        f.onsubmit = e => { e.preventDefault(); send(inp.value); };
        M.querySelector('.chips').onclick = e => { const b = e.target.closest('button'); if (b) send(b.textContent); };
        setTimeout(() => inp.focus(), 100);
      }
      function wardrobe() {
        const L = curOutfit();
        M.innerHTML = `<div class="pane"><h2 style="margin:0">Garde-robe de Rubby</h2><p class="nv-mut">Clique pour l’habiller. Elle change toute seule selon la saison (bonnet et écharpe en hiver, lunettes en été…) tant que tu ne choisis pas.</p>
          <div class="wd">${Object.entries(RubbyCat.OUTFITS).map(([k, l]) => `<button data-o="${k}" class="${L.includes(k) ? 'on' : ''}"><div class="mini" data-k="${k}"></div>${esc(l)}</button>`).join('')}</div>
          <p style="margin-top:14px"><button class="nv-btn" data-s>🍂 Tenue de saison</button> <button class="nv-btn" data-n>Rien du tout</button></p></div>`;
        M.querySelectorAll('.mini').forEach(el => RubbyCat.create(el, { size: 110 }).outfit([el.dataset.k]).set('sit'));
        M.onclick = e => { const b = e.target.closest('[data-o]'); if (b) { const k = b.dataset.o; let L = curOutfit().slice(); L = L.includes(k) ? L.filter(x => x !== k) : L.concat(k); setOutfit(L); C.outfit(L).set('happy').say('Je suis belle ? ✨', 1600); wardrobe(); }
          if (e.target.closest('[data-s]')) { brain.setOutfit(null); setOutfit(RubbyCat.seasonal()); brain.setOutfit(null); C.outfit(RubbyCat.seasonal()); wardrobe(); }
          if (e.target.closest('[data-n]')) { setOutfit([]); C.outfit([]); wardrobe(); } };
      }
      function memory() {
        const F = brain.facts();
        M.innerHTML = `<div class="pane"><h2 style="margin:0">Ce que Rubby sait de toi</h2><p class="nv-mut">Elle retient ce que tu lui apprends (sur ce compte uniquement). Tu peux tout effacer.</p>
          ${F.map((f, i) => `<div class="fact"><span>${esc(f)}</span><button class="nv-btn" data-d="${i}">Oublier</button></div>`).join('') || '<p>Rien pour l’instant. Dis-lui « je m’appelle… », « j’aime… ».</p>'}
          <form data-add style="padding:12px 0;border:0"><input class="nv-in" placeholder="Apprends-lui quelque chose (ex : je joue à Fortnite le soir)"><button class="nv-btn">Ajouter</button></form>
          <p><button class="nv-btn" data-clear>Effacer la conversation</button></p></div>`;
        M.querySelector('[data-add]').onsubmit = e => { e.preventDefault(); const v = e.target.querySelector('input').value; if (brain.remember(v)) memory(); };
        M.onclick = e => { const d = e.target.closest('[data-d]'); if (d) { brain.forget(+d.dataset.d); memory(); } if (e.target.closest('[data-clear]')) { brain.clear(); N.notify && N.notify({ title: 'Rubby', body: 'Conversation effacée.' }); } };
      }
      function notes() {
        const Ns = store.get('notes', []), R = reminders();
        M.innerHTML = `<div class="pane"><h2 style="margin:0">Notes et rappels</h2><h3>⏰ Rappels</h3>${R.map(r => `<div class="fact"><span>${esc(r.texte)} — ${new Date(r.at).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span><button class="nv-btn" data-r="${r.id}">Annuler</button></div>`).join('') || '<p class="nv-mut">Aucun. Dis « rappelle-moi dans 10 min de… ».</p>'}
          <h3>📒 Notes</h3>${Ns.map((n, i) => `<div class="fact"><span>${esc(n.t)}</span><button class="nv-btn" data-n="${i}">Supprimer</button></div>`).join('') || '<p class="nv-mut">Aucune. Dis « note : … ».</p>'}</div>`;
        M.onclick = e => { const r = e.target.closest('[data-r]'); if (r) { store.set('rappels', reminders().filter(x => String(x.id) !== r.dataset.r)); notes(); } const n = e.target.closest('[data-n]'); if (n) { const L = store.get('notes', []); L.splice(+n.dataset.n, 1); store.set('notes', L); notes(); } };
      }
      async function brainTab() {
        M.innerHTML = '<div class="pane"><h2 style="margin:0">Le cerveau de Rubby</h2><p>Vérification…</p></div>';
        const st = WEB ? { ok: false, models: [] } : await status(); const small = store.get('small', false);
        M.querySelector('.pane').innerHTML = `<h2 style="margin:0">Le cerveau de Rubby</h2>
          ${WEB ? '<p>Sur le téléphone et le casque VR, Rubby utilise le cerveau de ton PC quand il est allumé, sinon son petit cerveau intégré.</p>' :
          st.ok && st.models.length ? `<p class="ok">✅ Grand cerveau installé (Ollama). Tout reste sur ton PC, rien ne part sur Internet.</p><label>Modèle : <select class="nv-in" data-m style="width:auto">${st.models.map(m => `<option ${m.name === st.model ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label><p><label><input type="checkbox" data-small ${small ? 'checked' : ''}> Utiliser seulement le petit cerveau (plus rapide, moins malin)</label></p>`
          : `<p class="ko">Grand cerveau non installé : Rubby utilise son petit cerveau intégré (commandes simples, émotions, blagues).</p>
          <h3>Installer le grand cerveau (gratuit, 100 % sur ton PC)</h3><ol><li>Télécharge et installe <b>Ollama</b> depuis ollama.com.</li><li>Ouvre le Terminal et tape : <code>ollama pull qwen2.5:7b</code> (≈ 5 Go, marche bien sur une RX 6600).</li><li>Reviens ici et clique « Vérifier ». Rubby comprendra tout : questions, code, conseils, conversations.</li></ol><button class="nv-btn pri" data-dl>Ouvrir ollama.com</button> `}
          <button class="nv-btn" data-re>Vérifier</button>`;
        const sel = M.querySelector('[data-m]'); if (sel) sel.onchange = () => { RN.ai.setModel(sel.value); ST = null; };
        const sm = M.querySelector('[data-small]'); if (sm) sm.onchange = () => store.set('small', sm.checked);
        M.onclick = e => { if (e.target.closest('[data-re]')) { ST = null; brainTab(); } if (e.target.closest('[data-dl]')) RN.openExternal('https://ollama.com/download'); };
      }
      async function settings() {
        const ps = RN.pet ? await RN.pet.set('noop') : null;
        M.innerHTML = `<div class="pane"><h2 style="margin:0">Réglages</h2>
          ${RN.pet ? `<p><label><input type="checkbox" data-pet ${ps && ps.on ? 'checked' : ''}> Rubby se promène sur mon écran</label></p>${ps && ps.screens > 1 ? '<p><button class="nv-btn" data-scr>Envoyer Rubby sur l’autre écran</button></p>' : ''}<p class="nv-mut">Pendant un jeu en plein écran, elle part sur un autre écran (ou se cache). Elle ne bouge jamais ta vraie souris.</p>` : ''}
          <p><label><input type="checkbox" data-voice ${store.get('voice', false) ? 'checked' : ''}> Rubby parle à voix haute</label></p>
          <p><label><input type="checkbox" data-pro ${store.get('quiet', false) ? '' : 'checked'}> Rubby peut me parler d’elle-même (bonjour, rappels, quand elle s’ennuie)</label></p>
          <h3>Ce que Rubby peut faire sur ce compte</h3><p class="nv-mut">${hasPC() ? 'Ouvrir tes applis et logiciels autorisés, tes dossiers et fichiers personnels, verrouiller le PC, la sécurité, la musique. Éteindre, fermer une fenêtre ou créer un fichier : toujours avec ta confirmation.' : TEAMPC() ? 'Compte staff : Rubby ouvre les applis Rubby et les logiciels de base autorisés, mais n’a pas accès aux fichiers du PC.' : 'PC Rubby en ligne : applis Rubby, Internet, notes et rappels.'}</p></div>`;
        M.onchange = async e => { const t = e.target; if (t.matches('[data-pet]')) await RN.pet.set('on', t.checked); if (t.matches('[data-voice]')) { store.set('voice', t.checked); if (t.checked) speak('Coucou ! Tu m’entends ?'); } if (t.matches('[data-pro]')) store.set('quiet', !t.checked); };
        M.onclick = e => { if (e.target.closest('[data-scr]')) RN.pet.set('screen'); };
      }
      function draw() { M.onclick = null; M.onchange = null; ({ chat, wd: wardrobe, mem: memory, notes, brain: brainTab, set: settings })[tab](); }
      drawNav(); drawSide(); draw();
      const iv = setInterval(() => { if (!document.body.contains(B)) return clearInterval(iv); drawSide(); }, 20000);
      if (args && args.text) setTimeout(() => { const i = M.querySelector('form input'); if (i) { i.value = args.text; M.querySelector('form').requestSubmit(); } }, 200);
    } });

  /* ---------------- vie de Rubby en arrière-plan ---------------- */
  let booted = false;
  function boot() {
    brain.reload(); if (cloud) cloud.pull().then(d => { if (d) { brain.merge(d); pet({ type: 'outfit', list: curOutfit() }); } }).catch(() => {});
    if (cloud && !WEB) (RN.info ? RN.info().catch(() => ({})) : Promise.resolve({})).then(i => cloud.serve((i && (i.hostname || i.host || i.name)) || 'PC', serveRemote));
    if (booted) return; booted = true; armReminders();
    if (RN.pet && !WEB) { RN.pet.boot(true).then(() => setTimeout(() => { pet({ type: 'outfit', list: curOutfit() }); pet({ type: 'mood', mood: brain.tick() });
      const h = new Date().getHours(), n = A().profile ? A().profile.display_name : '';
      if (!store.get('quiet', false)) say((h < 12 ? 'Bonjour' : h < 18 ? 'Coucou' : 'Bonsoir') + (n ? ' ' + n : '') + ' ! 🐾', 'happy'); }, 2500)); }
    if (RN.ai && RN.ai.onEvent) RN.ai.onEvent(ev => { if (!ev) return; if (ev.type === 'open') N.launch('rubbyia'); if (ev.type === 'poke') pet({ type: 'mood', mood: brain.poke(ev.kind) }); });
    let lastTalk = Date.now();
    setInterval(() => { const m = brain.tick(); pet({ type: 'mood', mood: m }); if (store.get('quiet', false) || Date.now() - lastTalk < 25 * 60000) return;
      if (m === 'play') { say(['Je m’ennuiiie… 🥺', 'Tu joues avec moi ?', 'Psst… je suis là !'][Math.floor(Math.random() * 3)], 'play'); lastTalk = Date.now(); }
      else if (new Date().getHours() === 23 && m !== 'sleep') { say('Il est tard… tu devrais dormir ! 😴', 'sleep'); lastTalk = Date.now(); } }, 60000);
  }
  /* question venue du téléphone ou du casque (même compte) : réponse du cerveau du PC */
  async function serveRemote(text, device) {
    const ctx = { user: (A().profile && A().profile.display_name) || '', role: 'utilisateur', where: 'message envoyé depuis ' + (device || 'le téléphone') + ' : ton humain n’est peut-être pas devant le PC. Les actions risquées (éteindre, fermer, créer un fichier) ne se font pas à distance.' };
    const r = await brain.ask(text, ctx), results = [];
    for (const a of r.actions) {
      if (a.danger) { results.push('🔒 « ' + TOOLS[a.outil].desc + ' » : pour ta sécurité, ça se confirme seulement devant le PC.'); continue; }
      const res = await brain.run(a);
      if (!res.ok) results.push('😿 ' + (res.msg || 'Échec'));
      else if (res.msg && res.msg.files) results.push(res.msg.files.length ? '📁 ' + res.msg.files.slice(0, 8).map(f => f.name).join(', ') : 'Rien trouvé sur le PC.');
      else if (res.msg && res.msg.secu != null) results.push('🛡️ Sécurité du PC : ' + res.msg.secu + '/100' + (res.msg.bad.length ? ' — à améliorer : ' + res.msg.bad.join(', ') : ''));
      else if (typeof res.msg === 'string' && res.msg) results.push('✅ ' + res.msg);
    }
    pet({ type: 'mood', mood: brain.mood() });
    return { dit: r.dit, humeur: r.humeur, results, outfit: curOutfit(), cerveau: r.cerveau };
  }
  N.rubby = { ask: t => handle(t), brain, status, serveRemote };
  N.on && N.on('account', () => { const p = A().profile; if (p && p.role !== 'guest' && p.active !== false) boot(); else if (RN.pet && !WEB) RN.pet.boot(false); });
  setTimeout(() => { const p = A().profile; if (p && p.role !== 'guest') boot(); }, 4000);
})();
