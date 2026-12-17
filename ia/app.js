/* Rubby — l'appli de discussion (téléphone) */
(function () {
  const C = window.RUBBY_CLOUD || {}, LS = localStorage, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = t => esc(t).replace(/```(\w*)\n?([\s\S]*?)```/g, (m, l, c) => '<pre>' + c + '</pre>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const CALL = { on: false };   /* appel vocal en cours */
  /* la vraie Rubby en 3D, en haut de la discussion (touche son rond « R » pour la cacher ou la montrer) */
  let STAGE = null;
  const stageOn = () => !document.getElementById('stage').classList.contains('off');
  async function showStage() { const el = document.getElementById('stage'); if (STAGE || !stageOn()) return;
    for (let i = 0; i < 50 && !window.RubbyAvatar3D; i++) await new Promise(r => setTimeout(r, 100));
    try { STAGE = window.RubbyAvatar3D ? await RubbyAvatar3D.best(el, { width: Math.min(420, innerWidth), height: 190, url: (location.pathname.startsWith('/harness') ? '/vr/assets/rubby.glb' : '../vr/assets/rubby.glb'), dist: 1.35, lower: .16 }) : RubbyAvatar.create(el, { size: 150 }); STAGE.setMood(brain ? brain.mood() : 'joyeuse'); setTimeout(() => { try { const f = brain && brain.fache ? brain.fache() : 0; STAGE.gesture && STAGE.gesture(f >= 3 ? 'dos' : f === 2 ? 'boude' : 'salut'); } catch (e) {} }, 600); } catch (e) { el.classList.add('off'); } }   /* elle te dit coucou en arrivant (ou te tourne le dos si elle boude encore) */
  const pick2 = a => a[Math.floor(Math.random() * a.length)];
  document.addEventListener('rubbytouch', e => { const k = e.detail && e.detail.n || 0; const say = k >= 6 ? pick2(['Hé ! Arrête de me tapoter ! 😤', 'STOP les chatouilles !! 😤💢', 'Grrr… j’suis pas un bouton ! 😾']) : k === 4 ? pick2(['Euh… tu fais quoi, là ? 🤨', 'Hihi… ça chatouille 😳']) : k === 1 && Math.random() < .25 ? pick2(['Hihi ! 😳', 'Coucou toi 👋', 'Oui ? 😊']) : ''; if (say) { const d = document.createElement('div'); d.className = 'm a'; d.textContent = say; const L0 = document.getElementById('log'); if (L0) { L0.appendChild(d); L0.scrollTop = 1e9; } } });
  const stageMood = m => { try { STAGE && STAGE.setMood(m); } catch (e) {} };
  const uid = LS.getItem('rubby.m.active');
  const sb = uid && window.supabase && C.url ? window.supabase.createClient(C.url, C.anon, { auth: { persistSession: true, storageKey: 'rubby-m-sb-' + uid, autoRefreshToken: true } }) : null;
  const DEVICE = /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /OculusBrowser|Quest/i.test(navigator.userAgent) ? 'casque VR' : /Android/.test(navigator.userAgent) ? 'téléphone Android' : 'téléphone';
  let me = null;
  const store = { get: (k, d) => { try { const v = JSON.parse(LS.getItem('rubbyai.' + (uid || 'invite') + '.' + k)); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { LS.setItem('rubbyai.' + (uid || 'invite') + '.' + k, JSON.stringify(v)); } catch (e) {} } };
  const cloud = RubbyCloud.create({ sb: () => sb, uid: () => me && me.id, url: C.url, anon: C.anon });
  /* un lien à toucher (les téléphones bloquent les fenêtres ouvertes toutes seules) */
  function linkMsg(label, url) { const d = document.createElement('div'); d.className = 'm a'; const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = label; a.style.cssText = 'color:#ff9cc6;font-weight:600'; d.appendChild(a); document.getElementById('log').appendChild(d); document.getElementById('log').scrollTop = 1e9; }
  const reminders = () => store.get('rappels', []);
  /* rappels : gardés avec leur heure exacte ; vérifiés toutes les 20 s et dès que l'appli revient (iPhone met l'appli en pause en arrière-plan) */
  function fireDue() { const now = Date.now(), L = reminders(), due = L.filter(r => r.at <= now); if (!due.length) return; store.set('rappels', L.filter(r => r.at > now));
    due.forEach(r => { const late = now - r.at > 120000; try { if (document.hidden && window.Notification && Notification.permission === 'granted') new Notification('⏰ Rubby te rappelle', { body: r.texte, icon: 'icon-180.png' }); } catch (e) {} add('a', '⏰ ' + (late ? 'Je devais te rappeler à ' + new Date(r.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' : ' : 'N’oublie pas : ') + r.texte); }); }
  let armed = false; function arm() { fireDue(); if (armed) return; armed = true; setInterval(fireDue, 20000); document.addEventListener('visibilitychange', () => { if (!document.hidden) fireDue(); }); }
  const TOOLS = {
    recherche_web: { args: '{"texte"}', desc: 'ouvre une recherche sur Internet', run: async a => { linkMsg('🔍 Rechercher « ' + String(a.texte || '').slice(0, 80) + ' »', 'https://www.google.com/search?q=' + encodeURIComponent(a.texte || '')); return 'Lien de recherche affiché.'; } },
    ouvrir_site: { args: '{"url"}', desc: 'ouvre un site', run: async a => { let u = String(a.url || ''); if (!/^https?:\/\//.test(u)) u = 'https://' + u; linkMsg('🌐 Ouvrir ' + u.replace(/^https?:\/\//, '').slice(0, 60), u); return u; } },
    calcul: { args: '{"expression"}', desc: 'calcule', run: async a => { const v = RubbyBrain.calc(a.expression); if (v == null) throw new Error('Calcul impossible.'); return v; } },
    rappel: { args: '{"minutes","texte"}', desc: 'rappel à une heure précise (jusqu’à 31 jours)', run: async a => { try { if (window.Notification && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {} const m = Math.max(1, Math.min(31 * 24 * 60, +a.minutes || 10)); const L = reminders(); L.push({ id: Date.now(), at: Date.now() + m * 60000, texte: String(a.texte || 'Rappel').slice(0, 200) }); store.set('rappels', L); arm(); return 'Rappel le ' + new Date(Date.now() + m * 60000).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) + '.'; } },
    note: { args: '{"texte"}', desc: 'note quelque chose', run: async a => { const L = store.get('notes', []); L.unshift({ t: String(a.texte || ''), at: Date.now() }); store.set('notes', L.slice(0, 300)); return 'Noté.'; } },
    lire_notes: { desc: 'relit les notes', run: async () => store.get('notes', []).slice(0, 30).map(n => n.t) },
    mails_non_lus: { desc: 'Rubby Mail : messages non lus', run: async () => { const { data: ppl } = await sb.rpc('mail_people'); const who = id => { const p = (ppl || []).find(x => x.id === id); return p ? p.display_name : 'inconnu'; }; const { data } = await sb.from('mail_box').select('created_at, mail:mails(sender, subject, body)').eq('folder', 'inbox').eq('seen', false).order('created_at', { ascending: false }).limit(10); return (data || []).filter(r => r.mail).map(r => ({ de: who(r.mail.sender), objet: r.mail.subject, extrait: String(r.mail.body || '').slice(0, 500) })); } },
    annuaire: { desc: 'Rubby Mail : personnes et adresses', run: async () => { const { data } = await sb.rpc('mail_people'); return (data || []).map(p => ({ nom: p.display_name, adresse: p.mail_id + '@rubby' })); } },
    envoyer_mail: { danger: 1, args: '{"a":["nom ou adresse"],"objet","texte"}', desc: 'envoie un message Rubby Mail', run: async a => { const { data: ppl } = await sb.rpc('mail_people'); const L = Array.isArray(a.a) ? a.a : String(a.a || '').split(/[,;]+/); const to = L.map(x => String(x).trim()).filter(Boolean).map(x => { if (/@/.test(x)) return x; const n = RubbyBrain.norm(x); const p = (ppl || []).find(q => RubbyBrain.norm(q.display_name) === n) || (ppl || []).find(q => RubbyBrain.norm(q.display_name).includes(n)); return p ? p.mail_id + '@rubby' : null; }); if (!to.length || to.some(x => !x)) throw new Error('Destinataire introuvable.'); const { error } = await sb.rpc('send_mail', { p_to: to, p_cc: [], p_subject: String(a.objet || ''), p_body: String(a.texte || ''), p_attachments: [] }); if (error) throw error; return 'Envoyé à ' + to.join(', '); } },
    prise_en_main: { desc: 'ouvre la prise en main du PC', run: async () => { setTimeout(() => { location.href = '../#controle'; }, 900); return 'OK'; } },
    pc_allume: { desc: 'dit si le PC est allumé', run: async () => { if (!sb || !uid) throw new Error('Connecte-toi d’abord.'); const { data } = await sb.from('devices').select('pc_name,last_seen').eq('user_id', uid); const L = (data || []).filter(d => d.pc_name); if (!L.length) return 'Je ne vois aucun PC relié à ton compte.'; return L.map(d => { const on = d.last_seen && Date.now() - new Date(d.last_seen) < 3 * 60000; return (on ? '🟢 ' : '⚫ ') + d.pc_name + (on ? ' est allumé' : ' est éteint ou en veille'); }).join('\n'); } },
    allumer_pc: { desc: 'allume le PC à distance (page ⚡ Allumer mon PC)', run: async () => { setTimeout(() => { location.href = '../#allumer'; }, 900); return 'OK'; } },
    pc_en_ligne: { desc: 'ouvre le PC Rubby en ligne', run: async () => { location.href = '../os/'; return 'OK'; } }
  };
  const brain = RubbyBrain.create({ store, tools: TOOLS, onSave: d => me && cloud.push(d), llm: msgs => cloud.brain(msgs), know: q => cloud.know(q), meteo: v => cloud.meteo(v) });
  const MOODTXT = { neutre: 'en ligne', joyeuse: 'de très bonne humeur 😊', tendre: 'toute douce 💗', vexee: 'vexée 😤', boude: 'boude 😤', colere: 'en colère 😡', timide: 'toute timide 😳', amusee: 'morte de rire 😆', surprise: 'surprise 😮', triste: 'un peu triste', fatiguee: 'fatiguée 😴', enthousiaste: 'surexcitée ✨', concentree: 'concentrée', inquiete: 'inquiète pour toi' };
  const log = $('log'), inp = $('in');
  function add(w, t, extra) { const d = document.createElement('div'); d.className = 'm ' + w; d.innerHTML = md(t) + (extra ? `<small>${esc(extra)}</small>` : ''); log.appendChild(d); log.scrollTop = 1e9; }
  function typing(on) { try { STAGE && STAGE.thinking(on); } catch (e) {} let t = log.querySelector('.typing'); if (on && !t) { t = document.createElement('div'); t.className = 'typing'; t.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(t); } if (!on && t) t.remove(); log.scrollTop = 1e9; }
  let onl = false; const st = (pc) => { $('st').textContent = (MOODTXT[brain.mood()] || 'en ligne') + (pc ? ' · via ' + pc : ''); };
/* voix de Rubby : une voix féminine française (la plus naturelle disponible) */
  const FEM = /denise|eloise|vivienne|hortense|julie|amélie|amelie|audrey|marie|aurélie|aurelie|léa|lea\b|celine|céline|chantal|sylvie|female|femme|google fran/i, MALE = /paul|henri|thomas|claude|remi|rémi|antoine|guillaume|\bmale\b|homme/i;
  let rbVoice = null; const pickRbVoice = () => { try { const vs = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)), score = v => (FEM.test(v.name) ? 10 : 0) - (MALE.test(v.name) ? 20 : 0) + (/natural|online|neural|premium|enhanced/i.test(v.name) ? 5 : 0) + (/fr-FR/i.test(v.lang) ? 2 : 0); rbVoice = vs.sort((a, b) => score(b) - score(a))[0] || null; } catch (e) {} };
  try { pickRbVoice(); speechSynthesis.addEventListener('voiceschanged', pickRbVoice); } catch (e) {}
  function speak(t) { if (CALL.on) return; stageMood(brain.mood()); if (!store.get('voice', false)) return; try { const u = new SpeechSynthesisUtterance(String(t).replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '').replace(/```[\s\S]*?```/g, '')); u.lang = 'fr-FR'; if (rbVoice) u.voice = rbVoice; u.pitch = 1.15; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
  function confirmCard(a) { const d = document.createElement('div'); d.className = 'm a'; d.innerHTML = `<b>Rubby demande ton accord :</b> ${esc(TOOLS[a.outil].desc)}<br><small>${esc(JSON.stringify(a.args || {})).slice(0, 300)}</small><div style="margin-top:8px;display:flex;gap:8px"><button class="btn" data-y>Oui, vas-y</button><button class="btn" data-n>Non</button></div>`; log.appendChild(d); log.scrollTop = 1e9;
    d.onclick = async e => { if (e.target.closest('[data-y]')) { d.remove(); const res = await brain.run(a, true); add('a', res.ok ? '✅ ' + (res.msg || 'C’est fait') : '😕 ' + res.msg); } if (e.target.closest('[data-n]')) { d.remove(); add('a', 'D’accord, je ne fais rien.'); } }; }
  let spont = 0, nextGap = (3 + Math.random() * 4) * 60000, openedAt = Date.now();
  async function send(t) {
    t = t.trim(); if (!t) return; const t0 = Date.now(); spont = 0; inp.value = ''; inp.style.height = ''; add('u', t); typing(true);
    let rep = null; const forPc = cloud.wantsPc(t); if (forPc) { try {   /* elle a son propre cerveau ici : le PC n'est sollicité que pour les demandes qui le concernent */ rep = await cloud.ask(t, DEVICE, 30000, forPc); } catch (e) {} }
    if (rep && rep.dit) { typing(false); add('a', rep.dit + (rep.results && rep.results.length ? '\n\n' + rep.results.join('\n') : ''), 'depuis ' + (rep.pc || 'ton PC')); (rep.pending || []).filter(a => TOOLS[a.outil]).forEach(confirmCard); speak(rep.dit); cloud.pull().then(d => d && brain.merge(d)).catch(() => {}); st(rep.pc); return { dit: rep.dit, humeur: rep.humeur }; }
    const r = await brain.ask(t, { user: me && me.display_name, where: 'appli Rubby sur le ' + DEVICE + ' (le PC est éteint ou hors ligne : pas d’accès au PC)', role: 'utilisateur' }, { maxSteps: 4, exec: async a => { const res = await brain.run(a); return res.ok ? res.msg : { erreur: res.msg }; } });
    if (!CALL.on) { const wait = Math.min(2600, 450 + String(r.dit || '').length * 16) - (Date.now() - t0); if (wait > 0) await new Promise(z => setTimeout(z, wait)); }   /* elle « tape » sa réponse, comme une vraie personne (pas pendant un appel vocal) */
    typing(false); try { if (STAGE) { STAGE.setMood(r.humeur || brain.mood()); if (r.geste && STAGE.gesture) STAGE.gesture(r.geste); else if (STAGE.react) STAGE.react(r.dit, r.humeur); } } catch (e) {}
    if (r.silence || !r.dit) { const d = document.createElement('div'); d.className = 'm sys'; d.style.cssText = 'align-self:center;opacity:.6;font-size:12px;font-style:italic;background:none'; d.textContent = pick2(['Rubby boude et ne te répond pas… 😶', 'Rubby te tourne le dos. 😤', 'Rubby fait semblant de ne pas t’entendre. 🙉']); log.appendChild(d); log.scrollTop = 1e9; st(); chips(); return { dit: '', humeur: r.humeur }; }
    /* comme une vraie personne, il lui arrive (rarement) de faire une faute de frappe… et de se corriger */
    let shown = r.dit, fix = null; try { if (!CALL.on && Math.random() < .05 && ['joyeuse', 'enthousiaste', 'amusee', 'neutre'].includes(r.humeur) && String(r.dit).length > 30 && !/\d|\n|https?:/.test(r.dit)) { const W = String(r.dit).split(' '), idx = W.map((w, i) => [w, i]).filter(([w]) => /^[a-zà-ÿ]{5,}$/i.test(w)); if (idx.length) { const [w, i] = idx[Math.floor(Math.random() * idx.length)], k = 1 + Math.floor(Math.random() * (w.length - 2)); if (w[k] !== w[k + 1]) { W[i] = w.slice(0, k) + w[k + 1] + w[k] + w.slice(k + 2); shown = W.join(' '); fix = '*' + w; } } } } catch (e) {}
    /* parfois elle envoie sa réponse en deux bulles, comme quand on tape vite sur son téléphone */
    let part2 = null; if (!fix && !CALL.on && Math.random() < .3 && String(shown).length > 90 && !/\n/.test(shown)) { const m2 = String(shown).match(/^(.{25,}?[.!?…](?:\s*[\u{1F300}-\u{1FAFF}☀-➿]+)?)\s+(\S.{15,})$/u); if (m2) { shown = m2[1]; part2 = m2[2]; } }
    add('a', shown); if (fix) setTimeout(() => add('a', fix), 1100); if (part2) { typing(true); setTimeout(() => { typing(false); add('a', part2); }, 700 + Math.min(1500, part2.length * 12)); } speak(r.dit); try { if (!store.get('voice', false) && STAGE && STAGE.talk) STAGE.talk(String(r.dit).length * 45); } catch (e) {} const out = { dit: r.dit, humeur: r.humeur, lang: r.contexte && r.contexte.lang };
    for (const a of r.actions) { if (a.danger) { if (TOOLS[a.outil]) confirmCard(a); else add('a', '🔒 Ça, il faut le faire devant le PC.'); continue; } const res = await brain.run(a); if (!res.ok && res.msg) add('a', '😕 ' + res.msg); else if (Array.isArray(res.msg) && a.outil === 'mails_non_lus') add('a', res.msg.length ? '📬 ' + res.msg.map(m => m.de + ' — ' + m.objet).join('\n') : 'Aucun message non lu 📭'); else if (res.ok && typeof res.msg === 'string' && res.msg && res.msg !== 'OK' && a.outil === 'pc_allume') add('a', res.msg); }
    st(); chips(); return out;
  }
  /* suggestions à toucher : répondre en un geste, et découvrir ce qu'elle sait faire */
  const IDEES = [['😂 Une blague', 'raconte une blague'], ['🎮 On joue ?', 'on joue ?'], ['📚 Quiz', 'fais-moi réviser'], ['🌤️ Météo', 'quel temps il fait ?'], ['🧠 Tu sais faire quoi ?', 'tu sais faire quoi ?'], ['🎲 Pile ou face', 'pile ou face'], ['✊ Chifoumi', 'on joue à pierre feuille ciseaux'], ['🙈 Cache-cache', 'on joue à cache-cache'], ['🎯 Pendu', 'on joue au pendu'], ['🎬 Devine en emojis', 'devine avec des emojis'], ['😈 Action ou vérité', 'action ou vérité'], ['🐾 Devine l’animal', 'devine l animal'], ['💡 Un fait étonnant', 'dis-moi un fun fact'], ['🎓 Lui apprendre', 'qu’est-ce que je t’ai appris ?']];
  function chips() { const C = $('chips'); if (!C) return; const m = store.get('mind', {}) || {}, last = (brain.history().slice().reverse().find(h => h.r === 'a') || {}).t || '';
    let L; if (m.game && m.game.type === 'quiz') L = [['⏹️ Stop', 'stop']]; else if (m.game) L = [['🤷 Je donne ma langue', 'je sais pas'], ['⏹️ Stop', 'stop']];
    else if (m.offer || /(je continue|une autre|tu en veux un autre|je cherche pour toi|tu veux que je cherche|je t’en dis plus|on en refait une|tu veux un rappel)\s*\?/i.test(last)) L = [['👍 Oui', 'oui'], ['👎 Non merci', 'non merci']];
    else { const I = IDEES.slice().sort(() => Math.random() - .5); L = [['⚡ Mon PC', 'mon pc est allumé ?']].concat(I.slice(0, 3)); }
    C.innerHTML = L.map(([l, v]) => `<button type="button" data-say="${esc(v)}">${esc(l)}</button>`).join(''); }
  $('chips') && ($('chips').onclick = e => { const b = e.target.closest('[data-say]'); if (b) send(b.dataset.say); });
  $('f').onsubmit = e => { e.preventDefault(); send(inp.value); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !/iPhone|Android/.test(navigator.userAgent)) { e.preventDefault(); send(inp.value); } });
  let lt = 0; inp.addEventListener('input', () => { inp.style.height = 'auto'; inp.style.height = Math.min(140, inp.scrollHeight) + 'px'; try { STAGE && STAGE.listening(true); clearTimeout(lt); lt = setTimeout(() => { try { STAGE && STAGE.listening(false); } catch (e) {} }, 1600); } catch (e) {} });   /* elle t'écoute pendant que tu écris */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, mic = $('mic');
  if (!SR) mic.style.display = 'none'; else mic.onclick = () => { const r = new SR(); r.lang = 'fr-FR'; mic.classList.add('on'); r.onresult = e => send(e.results[0][0].transcript); r.onend = r.onerror = () => mic.classList.remove('on'); r.start(); };
  $('menu').onclick = sheet;
  /* ---------- appel vocal avec Rubby (mains libres, tu peux lui couper la parole) ---------- */
  $('call').onclick = () => CALL.on ? hangUp() : callRubby();
  function callRubby() {
    if (!window.RubbyVoice || !RubbyVoice.supported()) return add('a', '😕 Ton téléphone ne permet pas l’appel vocal ici (reconnaissance vocale indisponible). Essaie avec Chrome sur Android ou Safari sur iPhone.');
    const V = $('callv'); V.innerHTML = '<div class="cv-av"></div><div class="cv-st">Je t’écoute…</div><div class="cv-cap"></div><div class="cv-bt"><button data-mute aria-label="Couper le micro">🎙️</button><button data-stop aria-label="Lui couper la parole">✋</button><button data-hang class="hang" aria-label="Raccrocher">📞</button></div>';
    V.classList.add('on'); CALL.on = true;
    const stg = document.getElementById('stage'); stg.style.visibility = 'hidden';
    const av = RubbyAvatar.create(V.querySelector('.cv-av'), { size: 10 }); av.el.style.display = 'none';   /* l'avatar 2D attend que la 3D soit prête */
    const holder = { a: av }; if (window.RubbyAvatar3D) RubbyAvatar3D.best(V.querySelector('.cv-av'), { width: Math.min(360, innerWidth * .9), height: Math.min(420, innerHeight * .5), url: (location.pathname.startsWith('/harness') ? '/vr/assets/rubby.glb' : '../vr/assets/rubby.glb') }).then(a3 => { if (!CALL.on) return a3.destroy(); av.destroy(); holder.a = a3; a3.setMood(brain.mood()); a3.wave && a3.wave(); }).catch(() => { av.el.style.display = ''; });
    else av.el.style.display = '';
    const stEl = V.querySelector('.cv-st'), cap = V.querySelector('.cv-cap'), ST = { ecoute: 'Je t’écoute…', parle: 'Rubby parle…', muet: 'Micro coupé', reflechit: 'Rubby réfléchit…' };
    let busy = false;
    const voice = RubbyVoice.create({
      onState: s => { if (ST[s]) stEl.textContent = ST[s]; holder.a.listening(s === 'ecoute'); },
      onSpeak: on => holder.a.speaking(on), onWord: () => holder.a.word(),
      onInterim: t => { cap.textContent = '« ' + t + ' »'; }, onInterrupt: () => { stEl.textContent = 'Je t’écoute…'; },
      onError: m => { stEl.textContent = m; },
      onFinal: async t => { if (busy) return; busy = true; cap.textContent = '« ' + t + ' »'; stEl.textContent = ST.reflechit; holder.a.thinking(true);
        let r = null; try { r = await send(t); } catch (e) {} holder.a.thinking(false); busy = false;
        if (!CALL.on || !r || !r.dit) return; holder.a.setMood(r.humeur || brain.mood()); if (r.lang) voice.setLang(r.lang); cap.textContent = r.dit.length > 160 ? r.dit.slice(0, 157) + '…' : r.dit; voice.say(r.dit, r.humeur); } });
    CALL.voice = voice; CALL.holder = holder;
    V.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.matches('[data-hang]')) hangUp(); if (b.matches('[data-stop]')) voice.hush(); if (b.matches('[data-mute]')) { CALL.muted = !CALL.muted; voice.mute(CALL.muted); b.textContent = CALL.muted ? '🔇' : '🎙️'; } };
    try { voice.start(); } catch (e) { stEl.textContent = e.message; }
    const hello = brain.history().length ? 'Allô ? Je t’écoute 😊' : 'Allô ! C’est Rubby. Vas-y, je t’écoute !'; voice.say(hello, 'joyeuse');
  }
  function hangUp() { CALL.on = false; try { CALL.voice && CALL.voice.stop(); } catch (e) {} try { CALL.holder && CALL.holder.a.destroy(); } catch (e) {} $('callv').classList.remove('on'); $('callv').innerHTML = ''; document.getElementById('stage').style.visibility = ''; }
  /* plusieurs discussions : Rubby garde une seule mémoire de toi pour toutes */
  const when = t => { const d = new Date(t || Date.now()), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
  function showConv() { log.innerHTML = ''; const H = brain.history(); H.slice(-60).forEach(h => add(h.r === 'u' ? 'u' : 'a', h.t)); if (!H.length) add('a', pick(['Nouvelle discussion ! On parle de quoi ? 😊', 'Je t’écoute ! Qu’est-ce qui se passe ?', 'Allez, raconte-moi tout ✨'])); }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  $('newc').onclick = () => { brain.newConv(); showConv(); inp.focus(); };
  $('convs').onclick = convList;
  function convList() {
    const S = $('sheet');
    S.innerHTML = `<div style="display:flex;align-items:center;gap:8px"><h2 style="flex:1">Mes discussions</h2><button class="btn" data-new>✎ Nouvelle</button><button class="btn" data-x>Fermer</button></div><p class="mut">Rubby se souvient de toi dans toutes tes discussions.</p>` +
      brain.convs().map(c => `<div class="cv${c.actuelle ? ' on' : ''}" data-open="${esc(c.id)}"><b>${esc(c.titre)}</b><small>${when(c.at)}</small><button class="btn" data-ren="${esc(c.id)}" aria-label="Renommer">✏️</button><button class="btn" data-del="${esc(c.id)}" aria-label="Supprimer">🗑️</button></div>`).join('');
    S.classList.add('on');
    S.onchange = null;
    S.onclick = e => { const b = e.target.closest('button'), row = e.target.closest('[data-open]');
      if (b && b.matches('[data-x]')) return S.classList.remove('on');
      if (b && b.matches('[data-new]')) { brain.newConv(); S.classList.remove('on'); return showConv(); }
      if (b && b.dataset.ren) { const t = prompt('Nouveau nom de la discussion :', (brain.convs().find(c => c.id === b.dataset.ren) || {}).titre || ''); if (t != null) brain.renameConv(b.dataset.ren, t); return convList(); }
      if (b && b.dataset.del) { if (confirm('Supprimer cette discussion ? (Rubby garde quand même ce qu’elle sait de toi)')) { brain.deleteConv(b.dataset.del); showConv(); } return convList(); }
      if (row) { brain.openConv(row.dataset.open); S.classList.remove('on'); showConv(); } };
  }
  $('back').onclick = () => { location.href = '../'; };
  function sheet() {
    const S = $('sheet'), F = brain.facts(), Ns = store.get('notes', []), Rm = reminders();
    S.innerHTML = `<div style="display:flex;align-items:center"><h2 style="flex:1">Rubby</h2><button class="btn" data-x>Fermer</button></div>
      <p class="mut">Rubby vit en ligne : elle te répond partout, même quand ton PC est éteint. Rien n’est installé sur ton téléphone. Quand ton PC est allumé, elle peut en plus y faire des choses pour toi. Même mémoire partout.</p>
      <h3>💬 Liberté</h3><label class="row"><input type="checkbox" data-free ${store.get('quiet', false) ? '' : 'checked'}><span>Rubby peut m’écrire d’elle-même (même appli fermée, en notification)</span></label>
      <h3>🔊 Voix</h3><label class="row"><input type="checkbox" data-voice ${store.get('voice', false) ? 'checked' : ''}><span>Rubby lit ses réponses à voix haute</span></label>
      <h3>💗 Ce qu’elle ressent</h3><p class="mut">${esc(brain.emotionText())}</p>
      <h3>🎛️ Son caractère</h3>${Object.entries(brain.persona().traits()).map(([k, v]) => `<label class="row"><span style="flex:0 0 96px;text-transform:capitalize">${esc(k === 'curiosite' ? 'curiosité' : k === 'spontaneite' ? 'spontanéité' : k)}</span><input type="range" min="0" max="100" value="${v}" data-trait="${k}" style="flex:1"></label>`).join('')}<button class="btn" data-treset>Caractère d’origine</button>
      <h3>🧭 Autonomie</h3><label class="row"><span>Elle prend la parole d’elle-même</span><select data-auto class="btn">${['Jamais', 'Rarement', 'Normalement', 'Souvent'].map((l, i) => `<option value="${i}"${brain.autonomy().level() === i ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <h3>🧠 Sa mémoire de toi</h3><p class="mut">Elle distingue ce qui est sûr de ce qu’elle suppose. Tu peux tout corriger ou effacer.</p>
      <button class="btn" data-madd>➕ Lui apprendre quelque chose</button>
      ${brain.memory().all().slice().reverse().map(m => `<div class="row"><span><small style="opacity:.6">${esc(brain.memory().KINDS[m.kind] || m.kind)}${m.sure ? '' : ' · ❔ supposé'}</small><br>${esc(m.t)}</span>${m.sure ? '' : `<button class="btn" data-msure="${m.id}" title="C’est vrai">✓</button>`}<button class="btn" data-medit="${m.id}" title="Modifier">✏️</button><button class="btn" data-mdel="${m.id}" title="Oublier">🗑️</button></div>`).join('') || '<p class="mut">Rien encore.</p>'}
      ${(() => { const T = brain.mind && brain.mind() ? brain.mind().taught() : { reponses: [], phrases: [] }; return `<h3>🎓 Ce que tu lui as appris</h3><p class="mut">Dis-lui « quand je dis bisou, tu réponds Bisou bisou 😘 » ou « wsh ça veut dire salut ». Elle apprend aussi seule quand tu reformules.</p>`
        + (T.reponses.map((x, i) => `<div class="row"><span>« ${esc(x.q)} » → ${esc(x.a)}</span><button class="btn" data-tr="${i}">Oublier</button></div>`).join('') + T.phrases.map((x, i) => `<div class="row"><span>« ${esc(x.t)} »<br><small style="opacity:.6">${x.auto ? 'appris toute seule' : 'tu le lui as appris'}</small></span><button class="btn" data-tp="${i}">Oublier</button></div>`).join('') || '<p class="mut">Rien pour l’instant.</p>'); })()}
      <h3>⏰ Rappels</h3>${Rm.map(r => `<div class="row"><span>${esc(r.texte)}<br><small style="opacity:.6">${new Date(r.at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span><button class="btn" data-r="${r.id}">Annuler</button></div>`).join('') || '<p class="mut">Aucun.</p>'}
      <h3>📒 Notes</h3>${Ns.slice(0, 50).map((n, i) => `<div class="row"><span>${esc(n.t)}</span><button class="btn" data-n="${i}">Supprimer</button></div>`).join('') || '<p class="mut">Aucune.</p>'}
      <h3>🔒 Sécurité</h3><button class="btn" data-lock>Verrou Face ID / empreinte</button>
      <h3>📔 Son journal</h3><p class="mut">Ce qu’elle a vécu chaque jour, et ce que vous avez partagé.</p><button class="btn" data-journal>Lire son journal</button>
      <h3>💬 Discussions</h3><button class="btn" data-convs>Mes discussions</button> <button class="btn" data-clear>Vider celle-ci</button>`;
    S.classList.add('on');
    S.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.matches('[data-x]')) return S.classList.remove('on');
      const MM = brain.memory();
      if (b.matches('[data-madd]')) { const t = prompt('Qu’est-ce que Rubby doit retenir sur toi ?'); if (t && t.trim()) brain.remember(t.trim(), null, true); }
      if (b.dataset.msure) MM.edit(b.dataset.msure, { sure: true });
      if (b.dataset.medit) { const m = MM.all().find(x => x.id === b.dataset.medit); const t = m && prompt('Corriger ce souvenir :', m.t); if (t != null && t.trim()) MM.edit(m.id, { t: t.trim() }); }
      if (b.dataset.mdel) MM.remove(b.dataset.mdel);
      if (b.matches('[data-treset]')) brain.persona().reset();
      if (b.dataset.tr || b.dataset.tp) { brain.mind().forgetTaught(b.dataset.tr ? 'r' : 'p', b.dataset.tr || b.dataset.tp); cloud.push && cloud.push({ learn: brain.mind().exportLearn() }); }
      if (b.dataset.msure || b.dataset.medit || b.dataset.mdel || b.matches('[data-madd]')) cloud.push && cloud.push({ facts: brain.facts() }); if (b.dataset.r) store.set('rappels', reminders().filter(x => String(x.id) !== b.dataset.r)); if (b.dataset.n) { const L = store.get('notes', []); L.splice(+b.dataset.n, 1); store.set('notes', L); }
      if (b.matches('[data-clear]')) { brain.clear(); log.innerHTML = ''; S.classList.remove('on'); return; }
      if (b.matches('[data-journal]')) { const J = brain.mind ? brain.mind().journal(brain.memory().all(), 21) : [];
        S.innerHTML = `<div style="display:flex;align-items:center"><h2 style="flex:1">📔 Journal de Rubby</h2><button class="btn" data-back>‹ Retour</button></div>` + J.map(d => `<h3 style="text-transform:capitalize">${esc(d.date)}</h3>${d.lignes.map(l => `<p style="margin:4px 0">${esc(l)}</p>`).join('')}`).join('');
        S.onclick = e2 => { if (e2.target.closest('[data-back]')) sheet(); }; return; }
      if (b.matches('[data-convs]')) return convList();
      if (b.matches('[data-lock]')) { S.classList.remove('on'); return window.RubbyLock && RubbyLock.screen(me && me.login); }
      sheet(); };
    S.onchange = e => { if (e.target.dataset.trait) brain.persona().set(e.target.dataset.trait, e.target.value); if (e.target.matches('[data-auto]')) brain.autonomy().setLevel(e.target.value); if (e.target.matches('[data-voice]')) store.set('voice', e.target.checked); if (e.target.matches('[data-free]')) { store.set('quiet', !e.target.checked); if (sb && me) sb.from('ai_memory').update({ spontane: e.target.checked }).eq('owner', me.id).then(() => {}, () => {}); } };
  }

  async function start() {
    if (!sb) { $('login').classList.add('on'); $('app').style.display = 'none'; return; }
    try { const { data: s } = await sb.auth.getSession(); if (!s.session) throw 0; const { data: p } = await sb.from('accounts').select('id, display_name, login, role, active').eq('id', s.session.user.id).maybeSingle(); if (!p || p.role === 'guest' || p.active === false) throw 0; me = p; }
    catch (e) { if (!navigator.onLine && uid) me = { id: uid, display_name: '' }; else { $('login').classList.add('on'); $('app').style.display = 'none'; return; } }
    const d = await Promise.race([cloud.pull().catch(() => null), new Promise(r => setTimeout(() => r(null), 3000))]); if (d) brain.merge(d);
    /* ce que Rubby t'a écrit d'elle-même pendant que l'appli était fermée */
    try { const seen = store.get('spontSeen', []); const { data: ns } = await sb.from('notices').select('id, body, created_at').eq('to_user', me.id).eq('title', 'Rubby 💗').gte('created_at', new Date(Date.now() - 3 * 864e5).toISOString()).order('created_at');
      (ns || []).filter(n => !seen.includes(n.id)).forEach(n => { brain.addAssistant(n.body, Date.parse(n.created_at)); seen.push(n.id); }); store.set('spontSeen', seen.slice(-100)); } catch (e) {}
    brain.history().slice(-30).forEach(h => add(h.r === 'u' ? 'u' : 'a', h.t));
    if (store.get('stage', true) === false) $('stage').classList.add('off'); showStage();
    document.querySelector('header .av').onclick = () => { const el = $('stage'), on = el.classList.toggle('off'); store.set('stage', !on); if (!on) showStage(); else if (STAGE) { STAGE.destroy(); STAGE = null; } };
    if (!brain.history().length) add('a', 'Coucou' + (me.display_name ? ' ' + me.display_name : '') + ' ! C’est Rubby 😊 Je suis là tout le temps, même quand ton PC est éteint. Raconte-moi ta journée, pose-moi une question, ou dis-moi juste salut !');
    arm(); st(); chips();
    const away = Date.now() - brain.lastAt(); if (brain.history().length && away > 3 * 3600e3 && !store.get('quiet', false)) { typing(true); brain.initiative({ user: me.display_name, where: 'appli Rubby sur le ' + DEVICE, role: 'utilisateur' }, 'Ton humain vient d’ouvrir l’appli, après ' + Math.round(away / 3600e3) + ' h sans vous parler. Accueille-le à ta façon.').then(t => { typing(false); if (t) { add('a', t); speak(t); } }).catch(() => typing(false)); }
    cloud.online().then(on => { onl = on; st(); /* elle a son propre cerveau : plus aucun message de clé à brancher */ });
  }
  /* elle prend la parole d'elle-même quand on ne lui écrit plus (au plus 2 fois d'affilée, appli ouverte) */
  /* moteur d'initiative : elle parle d'elle-même seulement quand ça ne dérange pas (heures, silence, niveau d'autonomie) */
  setInterval(async () => { if (!me || document.hidden || store.get('quiet', false) || inp.value || log.querySelector('.typing') || spont >= 3) return;
    if (Date.now() - openedAt < 4 * 60000) return; const d = brain.canInitiate({ open: true }); if (!d.go) return; spont++;
    typing(true); const t = await brain.initiative({ user: me.display_name, where: 'appli Rubby sur le ' + DEVICE, role: 'utilisateur' }, d.why).catch(() => null); typing(false); if (t) { add('a', t); speak(t); } }, 30000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
  start();
})();
