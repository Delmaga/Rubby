/* Rubby — l'appli de discussion (téléphone) */
(function () {
  const C = window.RUBBY_CLOUD || {}, LS = localStorage, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = t => esc(t).replace(/```(\w*)\n?([\s\S]*?)```/g, (m, l, c) => '<pre>' + c + '</pre>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const uid = LS.getItem('rubby.m.active');
  const sb = uid && window.supabase && C.url ? window.supabase.createClient(C.url, C.anon, { auth: { persistSession: true, storageKey: 'rubby-m-sb-' + uid, autoRefreshToken: true } }) : null;
  const DEVICE = /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /OculusBrowser|Quest/i.test(navigator.userAgent) ? 'casque VR' : /Android/.test(navigator.userAgent) ? 'téléphone Android' : 'téléphone';
  let me = null;
  const store = { get: (k, d) => { try { const v = JSON.parse(LS.getItem('rubbyai.' + (uid || 'invite') + '.' + k)); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { LS.setItem('rubbyai.' + (uid || 'invite') + '.' + k, JSON.stringify(v)); } catch (e) {} } };
  const cloud = RubbyCloud.create({ sb: () => sb, uid: () => me && me.id, url: C.url, anon: C.anon });
  const reminders = () => store.get('rappels', []);
  function arm() { reminders().forEach(r => { if (r.armed) return; r.armed = 1; setTimeout(() => { try { new Notification('⏰ Rubby te rappelle', { body: r.texte, icon: 'icon-180.png' }); } catch (e) { add('a', '⏰ N’oublie pas : ' + r.texte); } store.set('rappels', reminders().filter(x => x.id !== r.id)); }, Math.max(1000, r.at - Date.now())); }); }
  const TOOLS = {
    recherche_web: { args: '{"texte"}', desc: 'ouvre une recherche sur Internet', run: async a => { window.open('https://www.google.com/search?q=' + encodeURIComponent(a.texte || ''), '_blank'); return 'Recherche ouverte.'; } },
    ouvrir_site: { args: '{"url"}', desc: 'ouvre un site', run: async a => { let u = String(a.url || ''); if (!/^https?:\/\//.test(u)) u = 'https://' + u; window.open(u, '_blank'); return u; } },
    calcul: { args: '{"expression"}', desc: 'calcule', run: async a => { const v = RubbyBrain.calc(a.expression); if (v == null) throw new Error('Calcul impossible.'); return v; } },
    rappel: { args: '{"minutes","texte"}', desc: 'rappel (tant que l’appli reste ouverte)', run: async a => { try { if (window.Notification && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {} const m = Math.max(1, Math.min(600, +a.minutes || 10)); const L = reminders(); L.push({ id: Date.now(), at: Date.now() + m * 60000, texte: String(a.texte || 'Rappel').slice(0, 200) }); store.set('rappels', L); arm(); return 'Rappel dans ' + m + ' min.'; } },
    note: { args: '{"texte"}', desc: 'note quelque chose', run: async a => { const L = store.get('notes', []); L.unshift({ t: String(a.texte || ''), at: Date.now() }); store.set('notes', L.slice(0, 300)); return 'Noté.'; } },
    lire_notes: { desc: 'relit les notes', run: async () => store.get('notes', []).slice(0, 30).map(n => n.t) },
    mails_non_lus: { desc: 'Rubby Mail : messages non lus', run: async () => { const { data: ppl } = await sb.rpc('mail_people'); const who = id => { const p = (ppl || []).find(x => x.id === id); return p ? p.display_name : 'inconnu'; }; const { data } = await sb.from('mail_box').select('created_at, mail:mails(sender, subject, body)').eq('folder', 'inbox').eq('seen', false).order('created_at', { ascending: false }).limit(10); return (data || []).filter(r => r.mail).map(r => ({ de: who(r.mail.sender), objet: r.mail.subject, extrait: String(r.mail.body || '').slice(0, 500) })); } },
    annuaire: { desc: 'Rubby Mail : personnes et adresses', run: async () => { const { data } = await sb.rpc('mail_people'); return (data || []).map(p => ({ nom: p.display_name, adresse: p.mail_id + '@rubby' })); } },
    envoyer_mail: { danger: 1, args: '{"a":["nom ou adresse"],"objet","texte"}', desc: 'envoie un message Rubby Mail', run: async a => { const { data: ppl } = await sb.rpc('mail_people'); const L = Array.isArray(a.a) ? a.a : String(a.a || '').split(/[,;]+/); const to = L.map(x => String(x).trim()).filter(Boolean).map(x => { if (/@/.test(x)) return x; const n = RubbyBrain.norm(x); const p = (ppl || []).find(q => RubbyBrain.norm(q.display_name) === n) || (ppl || []).find(q => RubbyBrain.norm(q.display_name).includes(n)); return p ? p.mail_id + '@rubby' : null; }); if (!to.length || to.some(x => !x)) throw new Error('Destinataire introuvable.'); const { error } = await sb.rpc('send_mail', { p_to: to, p_cc: [], p_subject: String(a.objet || ''), p_body: String(a.texte || ''), p_attachments: [] }); if (error) throw error; return 'Envoyé à ' + to.join(', '); } },
    pc_en_ligne: { desc: 'ouvre le PC Rubby en ligne', run: async () => { location.href = '../os/'; return 'OK'; } }
  };
  const brain = RubbyBrain.create({ store, tools: TOOLS, onSave: d => me && cloud.push(d), llm: msgs => cloud.brain(msgs), chat: msgs => RubbyLocal.ready() || RubbyLocal.wanted() ? RubbyLocal.chat(msgs) : null });
  const MOODTXT = { neutre: 'en ligne', joyeuse: 'de très bonne humeur 😊', tendre: 'toute douce 💗', vexee: 'vexée 😤', triste: 'un peu triste', fatiguee: 'fatiguée 😴', enthousiaste: 'surexcitée ✨', concentree: 'concentrée', inquiete: 'inquiète pour toi' };
  const log = $('log'), inp = $('in');
  function add(w, t, extra) { const d = document.createElement('div'); d.className = 'm ' + w; d.innerHTML = md(t) + (extra ? `<small>${esc(extra)}</small>` : ''); log.appendChild(d); log.scrollTop = 1e9; }
  function typing(on) { let t = log.querySelector('.typing'); if (on && !t) { t = document.createElement('div'); t.className = 'typing'; t.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(t); } if (!on && t) t.remove(); log.scrollTop = 1e9; }
  let onl = false; const st = (pc) => { $('st').textContent = (MOODTXT[brain.mood()] || 'en ligne') + (pc ? ' · via ' + pc : onl ? ' · cerveau en ligne' : RubbyLocal.ready() ? ' · cerveau du téléphone' : ''); };
  function localCard() {
    if (RubbyLocal.wanted() || document.getElementById('lc')) return;
    const d = document.createElement('div'); d.className = 'm a'; d.id = 'lc';
    d.innerHTML = RubbyLocal.supported() ? `<b>Discute de tout avec moi 💬</b><br>Pour parler de tout, même quand ton PC est éteint, je peux télécharger mon cerveau dans ton téléphone : environ 1 Go, une seule fois, gratuit, et rien ne sort du téléphone. (Mieux en Wi-Fi.)<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-y>Télécharger mon cerveau</button><button class="btn" data-n>Plus tard</button></div><div class="pg" style="margin-top:8px;font-size:13px"></div>`
      : `<b>Mon cerveau ne peut pas encore tourner sur ce téléphone</b> (il faut une version récente d’iOS ou d’Android). Pour discuter de tout : installe mon cerveau sur ton PC (appli Rubby › « Installer mon cerveau ») ; quand ton PC est allumé, je te réponds d’ici avec lui.<div style="margin-top:8px"><button class="btn" data-n>OK</button></div>`;
    log.appendChild(d); log.scrollTop = 1e9; const pg = d.querySelector('.pg');
    d.onclick = async e => { if (e.target.closest('[data-n]')) return d.remove(); if (!e.target.closest('[data-y]')) return; d.querySelectorAll('button').forEach(b => b.disabled = true);
      try { await RubbyLocal.load(p => { pg.innerHTML = esc(p.text.slice(0, 110)) + `<div style="height:6px;border-radius:4px;background:#ffffff1a;margin-top:6px;overflow:hidden"><div style="height:100%;width:${p.pct}%;background:linear-gradient(90deg,#ff5e9a,#c026d3)"></div></div>`; log.scrollTop = 1e9; }); d.remove(); add('a', 'Ça y est, j’ai mon cerveau ! 🥰 Parle-moi de ce que tu veux.'); st(); }
      catch (x) { d.querySelectorAll('button').forEach(b => b.disabled = false); pg.innerHTML = '<span style="color:#fda4af">' + esc(x.message || x) + '</span>'; } };
  }
  function speak(t) { if (!store.get('voice', false)) return; try { const u = new SpeechSynthesisUtterance(String(t).replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '').replace(/```[\s\S]*?```/g, '')); u.lang = 'fr-FR'; u.pitch = 1.15; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
  function confirmCard(a) { const d = document.createElement('div'); d.className = 'm a'; d.innerHTML = `<b>Rubby demande ton accord :</b> ${esc(TOOLS[a.outil].desc)}<br><small>${esc(JSON.stringify(a.args || {})).slice(0, 300)}</small><div style="margin-top:8px;display:flex;gap:8px"><button class="btn" data-y>Oui, vas-y</button><button class="btn" data-n>Non</button></div>`; log.appendChild(d); log.scrollTop = 1e9;
    d.onclick = async e => { if (e.target.closest('[data-y]')) { d.remove(); const res = await brain.run(a, true); add('a', res.ok ? '✅ ' + (res.msg || 'C’est fait') : '😕 ' + res.msg); } if (e.target.closest('[data-n]')) { d.remove(); add('a', 'D’accord, je ne fais rien.'); } }; }
  async function send(t) {
    t = t.trim(); if (!t) return; inp.value = ''; inp.style.height = ''; add('u', t); typing(true);
    let rep = null; if (cloud.wantsPc(t) || !(await cloud.online())) { try { rep = await cloud.ask(t, DEVICE, 30000); } catch (e) {} }
    if (rep && rep.dit) { typing(false); add('a', rep.dit + (rep.results && rep.results.length ? '\n\n' + rep.results.join('\n') : ''), 'depuis ' + (rep.pc || 'ton PC')); (rep.pending || []).filter(a => TOOLS[a.outil]).forEach(confirmCard); speak(rep.dit); cloud.pull().then(d => d && brain.merge(d)).catch(() => {}); st(rep.pc); return; }
    const r = await brain.ask(t, { user: me && me.display_name, where: 'appli Rubby sur le ' + DEVICE + ' (le PC est éteint ou hors ligne : pas d’accès au PC)', role: 'utilisateur' }, { maxSteps: 4, exec: async a => { const res = await brain.run(a); return res.ok ? res.msg : { erreur: res.msg }; } });
    typing(false); add('a', r.dit); speak(r.dit);
    for (const a of r.actions) { if (a.danger) { if (TOOLS[a.outil]) confirmCard(a); else add('a', '🔒 Ça, il faut le faire devant le PC.'); continue; } const res = await brain.run(a); if (!res.ok && res.msg) add('a', '😕 ' + res.msg); else if (Array.isArray(res.msg) && a.outil === 'mails_non_lus') add('a', res.msg.length ? '📬 ' + res.msg.map(m => m.de + ' — ' + m.objet).join('\n') : 'Aucun message non lu 📭'); }
    st();
  }
  $('f').onsubmit = e => { e.preventDefault(); send(inp.value); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !/iPhone|Android/.test(navigator.userAgent)) { e.preventDefault(); send(inp.value); } });
  inp.addEventListener('input', () => { inp.style.height = 'auto'; inp.style.height = Math.min(140, inp.scrollHeight) + 'px'; });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, mic = $('mic');
  if (!SR) mic.style.display = 'none'; else mic.onclick = () => { const r = new SR(); r.lang = 'fr-FR'; mic.classList.add('on'); r.onresult = e => send(e.results[0][0].transcript); r.onend = r.onerror = () => mic.classList.remove('on'); r.start(); };
  $('menu').onclick = sheet;
  $('back').onclick = () => { location.href = '../'; };
  function sheet() {
    const S = $('sheet'), F = brain.facts(), Ns = store.get('notes', []), Rm = reminders();
    S.innerHTML = `<div style="display:flex;align-items:center"><h2 style="flex:1">Rubby</h2><button class="btn" data-x>Fermer</button></div>
      <p class="mut">Quand ton PC est allumé avec ton compte, Rubby utilise son cerveau et peut agir sur le PC. Sinon, elle répond avec son cerveau intégré au téléphone. Même mémoire partout.</p>
      <h3>🧠 Cerveau du téléphone</h3>${RubbyLocal.wanted() ? '<div class="row"><span>Téléchargé (' + esc(RubbyLocal.model() || '') + ')</span><button class="btn" data-lf>Supprimer</button></div>' : '<button class="btn" data-ld>Télécharger mon cerveau (≈ 1 Go)</button>'}
      <h3>🔊 Voix</h3><label class="row"><input type="checkbox" data-voice ${store.get('voice', false) ? 'checked' : ''}><span>Rubby lit ses réponses à voix haute</span></label>
      <h3>💭 Ce qu’elle sait de toi</h3>${F.map((x, i) => `<div class="row"><span>${esc(x)}</span><button class="btn" data-f="${i}">Oublier</button></div>`).join('') || '<p class="mut">Rien encore.</p>'}
      <h3>⏰ Rappels</h3>${Rm.map(r => `<div class="row"><span>${esc(r.texte)}</span><button class="btn" data-r="${r.id}">Annuler</button></div>`).join('') || '<p class="mut">Aucun.</p>'}
      <h3>📒 Notes</h3>${Ns.slice(0, 50).map((n, i) => `<div class="row"><span>${esc(n.t)}</span><button class="btn" data-n="${i}">Supprimer</button></div>`).join('') || '<p class="mut">Aucune.</p>'}
      <h3>🔒 Sécurité</h3><button class="btn" data-lock>Verrou Face ID / empreinte</button>
      <h3>🗑️ Conversation</h3><button class="btn" data-clear>Effacer la conversation</button>
      <p class="mut" style="margin-top:18px">Ajoute Rubby à ton écran d’accueil : ${/iPhone|iPad/.test(navigator.userAgent) ? 'bouton Partager › « Sur l’écran d’accueil »' : 'menu du navigateur › « Ajouter à l’écran d’accueil »'}.</p>`;
    S.classList.add('on');
    S.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.matches('[data-x]')) return S.classList.remove('on');
      if (b.dataset.f) brain.forget(+b.dataset.f); if (b.dataset.r) store.set('rappels', reminders().filter(x => String(x.id) !== b.dataset.r)); if (b.dataset.n) { const L = store.get('notes', []); L.splice(+b.dataset.n, 1); store.set('notes', L); }
      if (b.matches('[data-clear]')) { brain.clear(); log.innerHTML = ''; S.classList.remove('on'); return; }
      if (b.matches('[data-ld]')) { S.classList.remove('on'); return localCard(); }
      if (b.matches('[data-lf]')) { RubbyLocal.forget(); try { caches.keys().then(ks => ks.filter(k => /webllm/i.test(k)).forEach(k => caches.delete(k))); } catch (x) {} }
      if (b.matches('[data-lock]')) { S.classList.remove('on'); return window.RubbyLock && RubbyLock.screen(me && me.login); }
      sheet(); };
    S.onchange = e => { if (e.target.matches('[data-voice]')) store.set('voice', e.target.checked); };
  }
  async function start() {
    if (!sb) { $('login').classList.add('on'); $('app').style.display = 'none'; return; }
    try { const { data: s } = await sb.auth.getSession(); if (!s.session) throw 0; const { data: p } = await sb.from('accounts').select('id, display_name, login, role, active').eq('id', s.session.user.id).maybeSingle(); if (!p || p.role === 'guest' || p.active === false) throw 0; me = p; }
    catch (e) { if (!navigator.onLine && uid) me = { id: uid, display_name: '' }; else { $('login').classList.add('on'); $('app').style.display = 'none'; return; } }
    const d = await Promise.race([cloud.pull().catch(() => null), new Promise(r => setTimeout(() => r(null), 3000))]); if (d) brain.merge(d);
    brain.history().slice(-30).forEach(h => add(h.r === 'u' ? 'u' : 'a', h.t));
    if (!brain.history().length) add('a', 'Coucou' + (me.display_name ? ' ' + me.display_name : '') + ' ! C’est Rubby 😊 Je suis aussi sur ton PC : s’il est allumé, je peux y ouvrir des choses ou y chercher un fichier pour toi. Dis-moi tout !');
    arm(); st();
    if (RubbyLocal.wanted()) RubbyLocal.load().then(() => st()).catch(() => {});
    cloud.online().then(on => { onl = on; st(); if (!on) add('a', 'ℹ️ Mon cerveau en ligne n’est pas encore branché : un administrateur doit ajouter la clé gratuite dans Rubby Staff › Cerveau de Rubby. En attendant, je comprends les demandes simples, et si ton PC est allumé avec mon cerveau, je réponds avec lui.'); });
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
  start();
})();
