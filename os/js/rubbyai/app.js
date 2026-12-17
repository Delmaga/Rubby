/* ==========================================================================
   RUBBY — l'appli (PC, PC en ligne, casque VR) : une discussion avec elle.
   Outils : ouvrir une appli / un dossier / un fichier / un site, chercher un
   fichier ou sur le web, lire un fichier (pour le résumer), calculs, rappels,
   notes, sécurité, musique, infos PC, verrouiller.
   Avec confirmation : éteindre, redémarrer, fermer une fenêtre, créer un fichier.
   Ce qu'elle peut faire dépend du compte (le staff n'a pas le PC).
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}, WEB = !window.rubbyNative; if (!N || !window.RubbyBrain) return;
  if (N.secondary) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = RubbyBrain.norm;
  const A = () => N.account || {};
  const role = () => (A().profile && A().profile.role) || 'guest';
  /* administrateur : champ pour brancher la clé du cerveau en ligne directement dans la carte */
  const keyForm = (card, cloud) => { if (role() !== 'admin' || !cloud || !cloud.setKey) return;
    const f = document.createElement('div'); f.style.cssText = 'display:flex;gap:6px;margin-top:8px;flex-wrap:wrap';
    f.innerHTML = '<input type="password" autocomplete="off" placeholder="Clé Google Gemini (aistudio.google.com/apikey)" style="flex:1;min-width:180px;padding:7px 10px;border-radius:8px;border:1px solid #ffffff33;background:#0005;color:#fff"><button class="nv-btn">Brancher</button><small style="width:100%;opacity:.7"></small>';
    const [inp, btn, msg] = [f.querySelector('input'), f.querySelector('button'), f.querySelector('small')];
    btn.onclick = async () => { const k = inp.value.trim(); if (!k) return; msg.textContent = 'Je teste la clé…';
      try { await cloud.setKey('gemini', k); card.innerHTML = '<b>✨ Mon cerveau en ligne est branché !</b><br>On peut parler de tout, 24 h/24, sur le PC et sur le téléphone.'; setTimeout(() => card.remove(), 8000); }
      catch (e) { msg.textContent = '😕 ' + (/double authentification/i.test(e.message) ? 'Reconnecte-toi avec la double authentification, puis réessaie (ou passe par Rubby Staff › Admin).' : e.message); } };
    card.insertBefore(f, card.querySelector('button.nv-btn:last-child')); };
  const TEAMPC = () => ['moderator', 'staff', 'admin'].includes(role());
  const hasPC = () => !WEB && !TEAMPC() && !!RN.fs;
  const allowed = id => { try { return A().allowed ? A().allowed(id) : true; } catch (e) { return true; } };
  const uidKey = () => (A().profile && A().profile.id) || 'invite';
  const store = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem('rubbyai.' + uidKey() + '.' + k)); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('rubbyai.' + uidKey() + '.' + k, JSON.stringify(v)); } catch (e) {} } };
/* voix de Rubby : une voix féminine française (la plus naturelle disponible) */
  const FEM = /denise|eloise|vivienne|hortense|julie|amélie|amelie|audrey|marie|aurélie|aurelie|léa|lea\b|celine|céline|chantal|sylvie|female|femme|google fran/i, MALE = /paul|henri|thomas|claude|remi|rémi|antoine|guillaume|\bmale\b|homme/i;
  let rbVoice = null; const pickRbVoice = () => { try { const vs = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)), score = v => (FEM.test(v.name) ? 10 : 0) - (MALE.test(v.name) ? 20 : 0) + (/natural|online|neural|premium|enhanced/i.test(v.name) ? 5 : 0) + (/fr-FR/i.test(v.lang) ? 2 : 0); rbVoice = vs.sort((a, b) => score(b) - score(a))[0] || null; } catch (e) {} };
  try { pickRbVoice(); speechSynthesis.addEventListener('voiceschanged', pickRbVoice); } catch (e) {}
  function speak(t) { try { const u = new SpeechSynthesisUtterance(String(t).replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '').replace(/```[\s\S]*?```/g, '')); u.lang = 'fr-FR'; if (rbVoice) u.voice = rbVoice; u.pitch = 1.15; u.rate = 1.05; const vs = speechSynthesis.getVoices(); const v = vs.find(v => /fr/i.test(v.lang) && /denise|julie|hortense|amelie|audrey|female|femme|marie|celine/i.test(v.name)) || vs.find(v => /fr/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }

  /* ---------------- outils ---------------- */
  const SPECIAL = { bureau: 'desktop', documents: 'documents', 'mes documents': 'documents', telechargements: 'downloads', images: 'pictures', photos: 'pictures', musique: 'music', videos: 'videos' };
  async function special(nom) { const sp = await RN.fs.special(); const k = SPECIAL[norm(nom)] || norm(nom); return sp[k] || null; }
  function findApp(nom) {
    const n = norm(nom).replace(/^(l |la |le |les )/, ''); let best = null, bs = 0;
    for (const [id, a] of Object.entries(N.apps || {})) { if (!allowed(id) || id === 'rubbyia') continue; const an = norm(a.name); let s = an === n ? 100 : an.startsWith(n) ? 80 : an.includes(n) ? 60 : n.includes(an) && an.length > 3 ? 50 : 0; if (a.pc && s) s += 5; if (s > bs) { bs = s; best = id; } }
    return best;
  }
  async function searchFiles(q, max) {
    const sp = await RN.fs.special(), roots = ['desktop', 'documents', 'downloads', 'pictures', 'music', 'videos'].map(k => sp[k]).filter(Boolean), qn = norm(q), out = [];
    const walk = async (d, depth) => { if (out.length >= max || depth > 4) return; let L = []; try { L = await RN.fs.list(d); } catch (e) { return; } for (const it of L) { if (out.length >= max) return; if (norm(it.name).includes(qn) && !/^(\.~|~\$|\.)/.test(it.name)) out.push({ name: it.name, path: it.path, dir: !!it.dir }); if (it.dir && !/^(\.|node_modules|AppData|\$)/.test(it.name)) await walk(it.path, depth + 1); } };
    for (const r of roots) await walk(r, 0); return out;
  }
  const reminders = () => store.get('rappels', []);
  const ARMED = new Set();
  function armReminders() { reminders().forEach(r => { if (ARMED.has(r.id)) return; ARMED.add(r.id);
    const fire = () => { const d = r.at - Date.now(); if (d > 2e9) return setTimeout(fire, 2e9); if (d > 1000) return setTimeout(fire, d); if (!reminders().some(x => x.id === r.id)) return; N.notify({ title: '⏰ Rubby te rappelle', body: r.texte, app: 'rubbyia' }); if (store.get('voice', false)) speak('N’oublie pas : ' + r.texte); store.set('rappels', reminders().filter(x => x.id !== r.id)); };
    fire(); }); }
  const TOOLS = {
    ouvrir_appli: { args: '{"nom"}', desc: 'ouvre une appli Rubby ou un logiciel/jeu du PC (nom exact de la liste des applis si possible)', run: async a => { const id = findApp(a.nom || ''); if (!id) throw new Error('Je ne trouve pas « ' + a.nom + ' » (ou ce compte n’y a pas accès).'); N.launch(id); return 'Ouvert : ' + N.apps[id].name; } },
    liste_applis: { desc: 'liste les applis et logiciels que ce compte peut ouvrir', run: async () => Object.entries(N.apps || {}).filter(([id]) => allowed(id) && id !== 'rubbyia').map(([, a]) => a.name).slice(0, 200) },
    ouvrir_dossier: { args: '{"nom"}', desc: 'ouvre un dossier (bureau, documents, téléchargements, images, musique, vidéos)', run: async a => { if (!hasPC()) throw new Error('Ce compte n’a pas accès aux fichiers du PC.'); const p = await special(a.nom || 'documents'); if (!p) throw new Error('Dossier inconnu.'); N.launch('pcfiles', { path: p }); return p; } },
    chercher_fichier: { args: '{"texte"}', desc: 'cherche des fichiers par leur nom dans les dossiers personnels', run: async a => { if (!hasPC()) throw new Error('Ce compte n’a pas accès aux fichiers du PC.'); return { files: await searchFiles(a.texte || '', 15) }; } },
    ouvrir_fichier: { args: '{"chemin"}', desc: 'ouvre un fichier ou un dossier (chemin trouvé avant)', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); const st = await RN.fs.stat(a.chemin).catch(() => null); if (st && st.dir) N.launch('pcfiles', { path: a.chemin }); else await RN.fs.open(a.chemin); return 'Ouvert.'; } },
    lire_fichier: { args: '{"chemin"}', desc: 'lit le texte d’un fichier (txt, md, csv, code…) pour le résumer ou répondre dessus', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); if (!/\.(txt|md|csv|json|log|js|ts|py|html|css|xml|ini|cfg|java|c|cpp|cs|php|rb|go|rs|sql|bat|ps1|yml|yaml)$/i.test(a.chemin || '')) throw new Error('Je ne sais lire que les fichiers texte pour l’instant.'); const t = await RN.fs.readText(a.chemin); return { texte: String(t).slice(0, 8000), tronque: String(t).length > 8000 }; } },
    recherche_web: { args: '{"texte"}', desc: 'ouvre une recherche sur Internet', run: async a => { const u = 'https://www.google.com/search?q=' + encodeURIComponent(a.texte || ''); allowed('browser') ? N.launch('browser', { url: u }) : (RN.openExternal ? RN.openExternal(u) : window.open(u)); return 'Recherche ouverte.'; } },
    ouvrir_site: { args: '{"url"}', desc: 'ouvre un site web', run: async a => { let u = String(a.url || ''); if (!/^https?:\/\//.test(u)) u = 'https://' + u; if (!/^https:\/\/[\w.-]+\.[a-z]{2,}/i.test(u)) throw new Error('Adresse invalide.'); allowed('browser') ? N.launch('browser', { url: u }) : (RN.openExternal ? RN.openExternal(u) : window.open(u)); return u; } },
    calcul: { args: '{"expression"}', desc: 'calcule une expression (+ - * / % parenthèses)', run: async a => { const v = RubbyBrain.calc(a.expression); if (v == null) throw new Error('Calcul impossible.'); return v; } },
    rappel: { args: '{"minutes","texte"}', desc: 'programme un rappel', run: async a => { const m = Math.max(1, Math.min(60 * 24 * 31, +a.minutes || 10)); const L = reminders(); L.push({ id: Date.now(), at: Date.now() + m * 60000, texte: String(a.texte || 'Rappel').slice(0, 200) }); store.set('rappels', L); armReminders(); return 'Rappel dans ' + m + ' min.'; } },
    note: { args: '{"texte"}', desc: 'note quelque chose dans le carnet de Rubby', run: async a => { const L = store.get('notes', []); L.unshift({ t: String(a.texte || '').slice(0, 4000), at: Date.now() }); store.set('notes', L.slice(0, 300)); return 'Noté.'; } },
    lire_notes: { desc: 'relit les notes du carnet', run: async () => store.get('notes', []).slice(0, 30).map(n => n.t) },
    installer_appli: { danger: 1, args: '{"nom"}', desc: 'installe une appli ou un logiciel sur le PC (winget)', run: async a => { if (!RN.pc) throw new Error('Uniquement sur le PC.'); const nom = String(a.nom || '').trim(); const known = Object.entries(N.wingetIds || {}).find(([k]) => norm(k) === norm(nom).replace(/\s+/g, ''));
      let id = known && known[1]; if (!id) { const l = await RN.pc.wgSearch(nom); const best = l.find(x => norm(x.name) === norm(nom)) || l[0]; if (!best) throw new Error('Je ne trouve pas « ' + nom + ' » à installer.'); id = best.id; }
      await RN.pc.wgRun('install', id); return 'Installation de ' + nom + ' lancée (' + id + '). Je te préviens quand c’est fini.'; } },
    sortie_son: { args: '{"nom"}', desc: 'choisit la sortie son (casque, haut-parleurs, écran…)', run: async a => { if (!RN.pc) throw new Error('Uniquement sur le PC.'); const L = (await RN.pc.audio()).out || []; const n = norm(a.nom || '').replace(/^(casque|ecouteurs)$/, 'casque|head|ecouteur|earphone|airpods|buds').split('|');
      const d = L.find(x => n.some(k => norm(x.name).includes(k))) || L.find(x => norm(a.nom || '').split(' ').some(w => w.length > 2 && norm(x.name).includes(w))); if (!d) throw new Error('Je ne trouve pas cette sortie. J’ai : ' + L.map(x => x.name).join(', ')); await RN.pc.audioSet(d.id); return 'Son sur ' + d.name; } },
    bluetooth: { args: '{"etat":"on|off"}', desc: 'allume ou coupe le Bluetooth', run: async a => { if (!RN.pc) throw new Error('Uniquement sur le PC.'); await RN.pc.radio('bt', a.etat !== 'off'); return 'OK'; } },
    wifi: { args: '{"nom"}', desc: 'connecte le PC à un réseau Wi-Fi déjà enregistré', run: async a => { if (!RN.pc) throw new Error('Uniquement sur le PC.'); const w = await RN.pc.wifi(); const net = (w.list || []).find(x => norm(x.ssid) === norm(a.nom || '')) || (w.list || []).find(x => norm(x.ssid).includes(norm(a.nom || '')));
      if (!net) throw new Error('Je ne vois pas ce réseau Wi-Fi.'); if (!net.known && net.secure) { N.launch('pcset', { tab: 'wifi' }); return 'Il faut le mot de passe : j’ai ouvert la page Wi-Fi.'; } await RN.pc.wifiConnect(net.ssid, '', net.known); return 'Connecté à ' + net.ssid; } },
    luminosite: { args: '{"valeur"}', desc: 'règle la luminosité de l’écran (0-100)', run: async a => { if (!RN.pc) throw new Error('Uniquement sur le PC.'); await RN.pc.bright(Math.max(0, Math.min(100, +a.valeur || 50))); return 'OK'; } },
    mode_energie: { args: '{"mode":"perf|eco|equilibre"}', desc: 'change le mode d’alimentation', run: async a => { if (!RN.pc) throw new Error('Uniquement sur le PC.'); const P = (await RN.pc.power()).plans || []; const re = a.mode === 'perf' ? /perf|élev|elev|ultim|high/i : a.mode === 'eco' ? /économ|econom|saver/i : /équil|equil|balanc/i;
      const p = P.find(x => re.test(x.name)); if (!p) throw new Error('Ce mode n’existe pas sur ce PC. Modes : ' + P.map(x => x.name).join(', ')); await RN.pc.powerSet(p.id); return 'Mode « ' + p.name + ' »'; } },
    terminal: { args: '{"type":"claude|powershell|cmd"}', desc: 'ouvre le vrai terminal du PC, ou Claude Code', run: async a => { if (!N.apps.pcterm) throw new Error('Uniquement sur le PC.'); const k = ['claude', 'powershell', 'cmd'].includes(a.type) ? a.type : 'powershell'; setTimeout(() => N.launch('pcterm', { kind: k }), 400); return 'OK'; } },
    widgets: { args: '{}', desc: 'ouvre le panneau des widgets (météo, agenda, PC, bloc-notes)', run: async () => { if (!N.widgets) throw new Error('Indisponible.'); setTimeout(() => N.widgets.open(), 500); return 'OK'; } },
    postit: { args: '{"texte"}', desc: 'colle un post-it sur le bureau', run: async a => { if (!N.postit) throw new Error('Indisponible.'); N.postit.add({ t: String(a.texte || '').slice(0, 1000) }); return 'OK'; } },
    agenda: { args: '{"action":"ajouter|voir","titre","date","heure","jour"}', desc: 'ajoute un événement à l’agenda ou montre celui du jour', run: async a => { if (!N.agenda) throw new Error('Agenda indisponible.');
      if (a.action === 'ajouter') { const e = N.agenda.add({ title: String(a.titre || 'Événement').slice(0, 80), date: /^\d{4}-\d{2}-\d{2}$/.test(a.date || '') ? a.date : new Date().toISOString().slice(0, 10), time: /^\d{2}:\d{2}$/.test(a.heure || '') ? a.heure : '', rep: /anniv/i.test(a.titre || '') ? 'y' : '', rem: /anniv/i.test(a.titre || '') ? 0 : 10 }); setTimeout(() => N.launch('agenda', { date: e.date }), 400); return 'Ajouté.'; }
      const d = new Date(); if (a.jour === 'demain') d.setDate(d.getDate() + 1); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; setTimeout(() => N.launch('agenda', { date: k }), 400); return 'Agenda ouvert.'; } },
    enregistrer_ecran: { args: '{"etat":"on|off"}', desc: 'démarre ou arrête l’enregistrement vidéo de l’écran', run: async a => { if (!N.rec) throw new Error('Uniquement sur le PC.'); if (a.etat === 'off') N.rec.stop(); else setTimeout(() => N.rec.start(), 600); return 'OK'; } },
    nocturne: { args: '{"etat":"on|off"}', desc: 'active ou coupe l’éclairage nocturne de l’écran', run: async a => { if (!RN.night) throw new Error('Uniquement sur le PC.'); await RN.night.set({ on: a.etat !== 'off' }); return 'OK'; } },
    reglages_pc: { args: '{"onglet"}', desc: 'ouvre les réglages du PC (wifi, bt, son, ecran, alim, impr, applis, wu)', run: async a => { if (!N.apps.pcset) throw new Error('Uniquement sur le PC.'); N.launch('pcset', a.onglet ? { tab: a.onglet } : undefined); return 'OK'; } },
    verrouiller: { desc: 'verrouille le PC', run: async () => { if (RN.rlock && (await RN.rlock.get().catch(() => ({}))).on) { await RN.rlock.now(); return 'Verrouillé avec ton code Rubby 🔒'; } if (!RN.sec) throw new Error('Uniquement sur le PC.'); await RN.sec.lockNow(); return 'Verrouillé.'; } },
    veille: { desc: 'met le PC en veille', run: async () => { if (!hasPC() || !RN.power) throw new Error('Impossible ici.'); setTimeout(() => RN.power('sleep'), 1500); return 'Mise en veille…'; } },
    securite: { desc: 'analyse la sécurité du PC (score et points à corriger)', run: async () => { if (!RN.sec || TEAMPC()) throw new Error('La sécurité se vérifie sur le PC, avec un compte utilisateur.'); const r = await RN.sec.audit(true); return { secu: r.score, bad: r.checks.filter(c => !c.ok).slice(0, 6).map(c => c.l) }; } },
    infos_pc: { desc: 'état du PC (processeur, mémoire, batterie…)', run: async () => { if (!RN.stats) throw new Error('Uniquement sur le PC.'); const st = await RN.stats(); try { const b = navigator.getBattery && await navigator.getBattery(); if (b && !(b.level === 1 && b.charging && b.chargingTime === 0)) st.batterie = Math.round(b.level * 100) + ' %' + (b.charging ? ' (en charge)' : ''); else if (b) st.batterie = 'secteur (pas de batterie, ou pleine et branchée)'; } catch (e) {} return st; } },
    etat_allumage: { args: '{}', desc: 'vérifie si le PC est prêt à être rallumé et piloté depuis le téléphone', run: async () => { if (!RN.wake) throw new Error('Uniquement sur le PC.');
      const st = await RN.wake.status(true).catch(() => null), wl = RN.pc && RN.pc.wakeLock ? await RN.pc.wakeLock().catch(() => null) : null, rl = RN.rlock ? await RN.rlock.get().catch(() => null) : null, light = RN.wake.light ? await RN.wake.light().catch(() => false) : false;
      const smart = st && st.smart && st.smart.on, L = [];
      L.push((smart ? '✅' : '⚠️') + ' Veille rallumable ' + (smart ? 'activée (réveil toutes les ' + (st.smart.min || 5) + ' min)' : 'désactivée : active-la dans l’appli Allumage'));
      L.push(light ? '✅ Veille Rubby activée : le PC reste joignable' : wl && wl.on === false ? '✅ Pas de mot de passe Windows au réveil' : '⚠️ Windows demande ton mot de passe au réveil : appli Allumage › « Prise en main après une veille »');
      L.push(rl && rl.on ? '✅ Verrou Rubby avec ton code' : '⚠️ Pas de code Rubby : choisis-en un dans l’appli Allumage');
      const ok = smart && (light || (wl && wl.on === false)) && rl && rl.on; return (ok ? 'Tout est prêt ! 🎉\n' : 'Presque ! Il reste à régler :\n') + L.join('\n'); } },
    capture_ecran: { desc: 'ouvre l’outil de capture d’écran du PC', run: async () => { if (!RN.snip || !RN.snip.start) throw new Error('Uniquement sur le PC.'); await RN.snip.start(); return 'Sélectionne la zone à capturer ✂️'; } },
    prise_en_main: { desc: 'prise en main depuis le téléphone', run: async () => 'Tu es déjà devant ton PC 😄 La prise en main, c’est depuis l’appli Rubby de ton téléphone.' },
    pc_allume: { desc: 'le PC est-il allumé', run: async () => 'Oui ! Tu me parles depuis lui 😄' },
    allumer_pc: { desc: 'allume le PC à distance', run: async () => 'Ton PC est déjà allumé 😄 Tu me parles depuis lui !' },
    bureau: { desc: 'réduit toutes les fenêtres pour montrer le bureau', run: async () => { if (!N.wm || !N.wm.showDesktop) throw new Error('Impossible ici.'); N.wm.showDesktop(); return 'Voilà ton bureau 🖥️'; } },
    wifi_on: { desc: 'allume le Wi-Fi du PC', run: async () => { if (!RN.pc) throw new Error('Uniquement sur le PC.'); await RN.pc.radio('wifi', true); return 'Wi-Fi allumé 📶'; } },
    wifi_off: { danger: 1, desc: 'coupe le Wi-Fi du PC (le téléphone ne pourra plus le joindre s’il n’a pas de câble)', run: async () => { if (!RN.pc) throw new Error('Uniquement sur le PC.'); await RN.pc.radio('wifi', false); return 'Wi-Fi coupé.'; } },
    volume: { args: '{"action":"monter|baisser|muet|son|regler","niveau":0-100}', desc: 'volume du PC', run: async a => { if (!RN.pc || !RN.pc.volSet) throw new Error('Uniquement sur le PC.'); const v = (await RN.pc.vol().catch(() => null)) || {}; const cur = typeof v.master === 'number' ? v.master : .5; const act = a.action || 'regler';
      if (act === 'muet') { await RN.pc.volSet(null, true); return 'Son coupé'; } if (act === 'son') { await RN.pc.volSet(null, false); return 'Son remis'; }
      const nv = act === 'monter' ? Math.min(1, cur + .15) : act === 'baisser' ? Math.max(0, cur - .15) : Math.max(0, Math.min(1, (+a.niveau || 50) / 100)); await RN.pc.volSet(nv, false); return 'Volume à ' + Math.round(nv * 100) + ' %'; } },
    musique: { args: '{"action":"play|pause|next|prev"}', desc: 'contrôle la musique', run: async a => { if (!RN.music) throw new Error('Uniquement sur le PC.'); await RN.music.cmd(a.action || 'play'); return 'OK'; } },
    lister_dossier: { args: '{"chemin"|"nom"}', desc: 'liste le contenu d’un dossier (chemin, ou bureau/documents/téléchargements…)', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); const p = a.chemin || await special(a.nom || 'documents'); if (!p) throw new Error('Dossier inconnu.'); const L = await RN.fs.list(p); return { dossier: p, elements: L.filter(x => !x.hidden && !/^(\.~|~\$|desktop\.ini$)/i.test(x.name)).slice(0, 80).map(x => ({ nom: x.name, dossier: !!x.dir, taille: x.size, modifie: x.mtime ? new Date(x.mtime).toISOString().slice(0, 10) : undefined, chemin: x.path })) }; } },
    fenetres_ouvertes: { desc: 'liste les fenêtres ouvertes sur le PC', run: async () => { if (!hasPC()) throw new Error('Impossible ici.'); return (await RN.win.list()).map(w => ({ titre: w.title, programme: (w.exe || '').split(/[\\/]/).pop() })).slice(0, 40); } },
    processus: { desc: 'programmes qui tournent (les plus gourmands en mémoire)', run: async () => { if (!hasPC() || !RN.proc) throw new Error('Impossible ici.'); const L = await RN.proc.list(); return L.sort((a, b) => (b.mem || 0) - (a.mem || 0)).slice(0, 25).map(p => ({ nom: p.name, pid: p.pid, memoire_mo: Math.round((p.mem || 0) / 1048576) })); } },
    executer_commande: { danger: 1, args: '{"commande"}', desc: 'exécute une commande PowerShell sur le PC (montrée avant d’être lancée)', run: async a => { if (!hasPC() || !RN.term) throw new Error('Impossible ici.'); return await runCmd(String(a.commande || '')); } },
    deplacer_fichier: { danger: 1, args: '{"de","vers"}', desc: 'déplace ou renomme un fichier/dossier', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); await RN.fs.move(a.de, a.vers); return 'Déplacé.'; } },
    mettre_corbeille: { danger: 1, args: '{"chemin"}', desc: 'met un fichier ou dossier à la corbeille de Windows', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); await RN.fs.trash(a.chemin); return 'À la corbeille.'; } },
    mails_non_lus: { desc: 'Rubby Mail : les messages non lus (expéditeur, objet, début du texte)', run: async () => mailUnread(A().sb) },
    annuaire: { desc: 'Rubby Mail : les personnes et leurs adresses', run: async () => mailPeople(A().sb) },
    envoyer_mail: { danger: 1, args: '{"a":["nom ou adresse"],"objet","texte"}', desc: 'envoie un message Rubby Mail (montré avant l’envoi)', run: async a => mailSend(A().sb, a) },
    eteindre: { danger: 1, desc: 'éteint le PC', run: async () => { if (!hasPC() || !RN.power) throw new Error('Impossible ici.'); RN.power('shutdown'); return 'Extinction…'; } },
    redemarrer: { danger: 1, desc: 'redémarre le PC', run: async () => { if (!hasPC() || !RN.power) throw new Error('Impossible ici.'); RN.power('restart'); return 'Redémarrage…'; } },
    fermer_fenetre: { danger: 1, args: '{"titre"}', desc: 'ferme une fenêtre ouverte', run: async a => { if (!hasPC()) throw new Error('Impossible ici.'); const L = await RN.win.list(), w = L.find(x => norm(x.title).includes(norm(a.titre)) || norm(x.exe || '').includes(norm(a.titre))); if (!w) throw new Error('Fenêtre introuvable.'); await RN.win.close(w.hwnd); return 'Fermée : ' + w.title; } },
    programmes_ouverts: { args: '{}', desc: 'liste les programmes qui tournent sur le PC (les plus gourmands en mémoire d’abord)', run: async () => { if (!hasPC() || !RN.proc) throw new Error('Impossible ici.'); const L = await RN.proc.list(); const by = {}; L.forEach(p => { const k = p.name; by[k] = by[k] || { nom: k, pids: [], memoire_mo: 0 }; by[k].pids.push(p.pid); by[k].memoire_mo += Math.round((p.mem || 0) / 1048576); }); return Object.values(by).sort((a, b) => b.memoire_mo - a.memoire_mo).slice(0, 25); } },
    fermer_programme: { danger: 1, args: '{"nom"}', desc: 'arrête un programme (tous ses processus) — toujours demandé avant', run: async a => { if (!hasPC() || !RN.proc) throw new Error('Impossible ici.'); const n = norm(a.nom || ''); if (!n) throw new Error('Quel programme ?'); if (/explorer|winlogon|csrss|lsass|services|svchost|system|rubby|electron|smss|wininit|dwm/.test(n)) throw new Error('Je ne touche pas à ce programme : il est vital pour Windows ou pour Rubby.'); const L = (await RN.proc.list()).filter(p => norm(p.name).replace(/\.exe$/, '') === n.replace(/\.exe$/, '')); if (!L.length) throw new Error('Programme introuvable.'); let k = 0; for (const p of L) if (await RN.proc.kill(p.pid)) k++; return k ? 'Arrêté (' + k + ' processus).' : 'Impossible de l’arrêter.'; } },
    fenetres_ouvertes: { args: '{}', desc: 'liste les fenêtres ouvertes sur le PC', run: async () => { if (!hasPC() || !RN.win) throw new Error('Impossible ici.'); return (await RN.win.list()).slice(0, 30).map(w => ({ titre: w.title, programme: w.exe })); } },
    afficher_fenetre: { args: '{"titre"}', desc: 'met une fenêtre au premier plan', run: async a => { if (!hasPC() || !RN.win) throw new Error('Impossible ici.'); const L = await RN.win.list(), w = L.find(x => norm(x.title).includes(norm(a.titre)) || norm(x.exe || '').includes(norm(a.titre))); if (!w) throw new Error('Fenêtre introuvable.'); await RN.win.focus(w.hwnd); return 'Affichée : ' + w.title; } },
    reduire_fenetre: { args: '{"titre"}', desc: 'réduit une fenêtre', run: async a => { if (!hasPC() || !RN.win) throw new Error('Impossible ici.'); const L = await RN.win.list(), w = L.find(x => norm(x.title).includes(norm(a.titre)) || norm(x.exe || '').includes(norm(a.titre))); if (!w) throw new Error('Fenêtre introuvable.'); await RN.win.minimize(w.hwnd); return 'Réduite : ' + w.title; } },
    securite_pc: { args: '{}', desc: 'analyse la sécurité du PC (antivirus, pare-feu, mises à jour…) et donne le score', run: async () => { if (!hasPC() || !RN.sec) throw new Error('Impossible ici.'); const r = await RN.sec.audit(true); return { score: r.score, problemes: (r.checks || []).filter(c => !c.ok).map(c => ({ id: c.id, quoi: c.l, gravite: c.sev, pourquoi: c.why, corrigeable: !!c.fix })) }; } },
    corriger_securite: { danger: 1, args: '{"id"}', desc: 'corrige un problème de sécurité trouvé par securite_pc (Windows demandera ta confirmation administrateur)', run: async a => { if (!hasPC() || !RN.sec) throw new Error('Impossible ici.'); const r = await RN.sec.fix(String(a.id || '')); return r && r.ok === false ? { erreur: r.error || 'Échec' } : 'Correction lancée.'; } },
    verrouiller_pc: { args: '{}', desc: 'verrouille la session Windows tout de suite', run: async () => { if (!hasPC() || !RN.sec) throw new Error('Impossible ici.'); await RN.sec.lockNow(); return 'PC verrouillé.'; } },
    ecrire_fichier: { danger: 1, args: '{"chemin","contenu"}', desc: 'écrit (ou remplace) le contenu d’un fichier texte ou code — toujours demandé avant', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); if (!a.chemin) throw new Error('Quel fichier ?'); await RN.fs.writeText(a.chemin, String(a.contenu || '')); return 'Fichier écrit : ' + a.chemin; } },
    copier_fichier: { args: '{"source","destination"}', desc: 'copie un fichier ou un dossier', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); await RN.fs.copy(a.source, a.destination); return 'Copié vers ' + a.destination; } },
    creer_fichier: { danger: 1, args: '{"nom","contenu"}', desc: 'crée un fichier texte ou code dans Documents\\Rubby et l’ouvre', run: async a => { if (!hasPC()) throw new Error('Pas d’accès aux fichiers.'); const sp = await RN.fs.special(), sep = sp.documents.includes('\\') ? '\\' : '/', dir = sp.documents + sep + 'Rubby'; const nom = String(a.nom || 'note.txt').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80); try { await RN.fs.mkdir(dir); } catch (e) {} await RN.fs.writeText(dir + sep + nom, String(a.contenu || '')); await RN.fs.open(dir + sep + nom); return dir + sep + nom; } }
  };
  /* Rubby Mail (messagerie interne du compte) */
  async function mailPeople(sb) { if (!sb) throw new Error('Connecte-toi à ton compte.'); const { data, error } = await sb.rpc('mail_people'); if (error) throw error; return (data || []).map(p => ({ nom: p.display_name, adresse: p.mail_id + '@rubby' })); }
  async function mailUnread(sb) { if (!sb) throw new Error('Connecte-toi à ton compte.'); 
    const { data, error } = await sb.from('mail_box').select('created_at, mail:mails(sender, subject, body)').eq('folder', 'inbox').eq('seen', false).order('created_at', { ascending: false }).limit(10); if (error) throw error;
    const { data: ppl } = await sb.rpc('mail_people'); const who = id => { const p = (ppl || []).find(x => x.id === id); return p ? p.display_name + ' (' + p.mail_id + '@rubby)' : 'inconnu'; };
    return (data || []).filter(r => r.mail).map(r => ({ de: who(r.mail.sender), objet: r.mail.subject || '(sans objet)', extrait: String(r.mail.body || '').slice(0, 500), date: new Date(r.created_at).toLocaleString('fr-FR') })); }
  async function mailSend(sb, a) { if (!sb) throw new Error('Connecte-toi à ton compte.'); const { data: ppl } = await sb.rpc('mail_people'); const L = Array.isArray(a.a) ? a.a : String(a.a || '').split(/[,;]+/);
    const to = L.map(x => String(x).trim()).filter(Boolean).map(x => { if (/@/.test(x)) return x; const n = RubbyBrain.norm(x); const p = (ppl || []).find(q => RubbyBrain.norm(q.display_name) === n) || (ppl || []).find(q => RubbyBrain.norm(q.display_name).includes(n) || RubbyBrain.norm(q.mail_id).includes(n)); return p ? p.mail_id + '@rubby' : null; });
    if (!to.length || to.some(x => !x)) throw new Error('Destinataire introuvable dans Rubby Mail.');
    const { error } = await sb.rpc('send_mail', { p_to: to, p_cc: [], p_subject: String(a.objet || '').slice(0, 200), p_body: String(a.texte || '').slice(0, 20000), p_attachments: [] }); if (error) throw error; return 'Envoyé à ' + to.join(', '); }
  /* commande PowerShell : sortie récupérée (60 s max) */
  function runCmd(line) {
    return new Promise(async (res, rej) => { if (!line.trim()) return rej(new Error('Commande vide.')); let out = '', id = null, done = false, o1 = null, o2 = null;
      const fin = code => { if (done) return; done = true; o1 && o1(); o2 && o2(); res({ code, sortie: out.slice(-6000) }); };
      o1 = RN.term.onOut((rid, c) => { if (rid === id) out += c; }); o2 = RN.term.onEnd((rid, code) => { if (rid === id) fin(code); });
      try { const u16 = line.split('').map(ch => ch.charCodeAt(0)).flatMap(c => [c & 255, c >> 8]); const b64 = btoa(String.fromCharCode.apply(null, u16)); id = await RN.term.run(RN.platform === 'win32' ? 'powershell -NoProfile -NonInteractive -EncodedCommand ' + b64 : line); } catch (e) { o1(); o2(); return rej(e); } setTimeout(() => { if (!done) { try { RN.term.kill(id); } catch (e) {} fin('temps dépassé'); } }, 60000); });
  }
  const CL = window.RUBBY_CLOUD || {}, cloud = window.RubbyCloud ? RubbyCloud.create({ sb: () => A().sb, uid: () => A().profile && A().profile.id, url: CL.url, anon: CL.anon }) : null;
  const DEVICE = /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /OculusBrowser|Quest/i.test(navigator.userAgent) ? 'casque VR' : /Android/.test(navigator.userAgent) ? 'téléphone Android' : 'navigateur';
  let ST = null, stAt = 0;
  async function status() { if (!RN.ai) return { ok: false, models: [] }; if (ST && Date.now() - stAt < 30000) return ST; try { ST = await RN.ai.status(); } catch (e) { ST = { ok: false, models: [] }; } stAt = Date.now(); return ST; }
  const brain = RubbyBrain.create({ store, tools: TOOLS, onSave: d => cloud && A().profile && cloud.push(d), llm: async msgs => { if (store.get('small', false)) return null; if (RN.ai) { const st = await status(); if (st.ok && st.models.length) return RN.ai.chat(msgs); } return cloud ? cloud.brain(msgs) : null; }, know: q => cloud ? cloud.know(q) : null, meteo: v => cloud ? cloud.meteo(v) : null });
  /* résultat compact renvoyé au cerveau complet quand il enchaîne les outils */
  const compact = res => !res.ok ? { erreur: res.msg } : res.msg;
  const ctxNow = extra => ({ user: (A().profile && A().profile.display_name) || '', role: { user: 'utilisateur', helper: 'helpeur', moderator: 'modérateur (pas d’accès aux fichiers du PC)', staff: 'staff (pas d’accès aux fichiers du PC)', admin: 'administrateur (pas d’accès aux fichiers du PC)' }[role()] || 'invité', where: WEB ? 'PC Rubby en ligne (' + DEVICE + ') : pas d’accès au vrai PC' : 'Rubby OS sur le PC', extra });

  async function handle(text, ui) {
    ui && ui.thinking(true);
    const t0 = Date.now();
    if (WEB && cloud && cloud.wantsPc(text)) { const rep = await cloud.ask(text, DEVICE, undefined, cloud.wantsPc(text)).catch(() => null); if (rep && rep.dit) { ui && ui.thinking(false); ui && ui.add('a', rep.dit + (rep.results && rep.results.length ? '\n\n' + rep.results.join('\n') : ''), 'depuis ' + (rep.pc || 'ton PC')); (rep.pending || []).filter(a => TOOLS[a.outil]).forEach(a => ui && ui.confirm(Object.assign({ danger: true }, a))); if (store.get('voice', false)) speak(rep.dit); return rep; } }
    const shown = [];
    const r = await brain.ask(text, ctxNow(), { maxSteps: store.get('auto', true) ? 6 : 2, exec: async a => { const res = await brain.run(a); shown.push([a, res]); return compact(res); } });
    if (ui && !ui.fast) { const wait = Math.min(2600, 450 + String(r.dit || '').length * 16) - (Date.now() - t0); if (wait > 0) await new Promise(z => setTimeout(z, wait)); }   /* elle « tape » sa réponse, comme une vraie personne */
    ui && ui.thinking(false);
    try { const S0 = window.__rbStage && window.__rbStage(); if (S0) { S0.setMood(r.humeur || brain.mood()); if (r.geste && S0.gesture) S0.gesture(r.geste); else if (S0.react) S0.react(r.dit, r.humeur); } } catch (e) {}
    if (r.silence || !r.dit) { ui && ui.add('sys', ['Rubby boude et ne te répond pas… 😶', 'Rubby te tourne le dos. 😤', 'Rubby fait semblant de ne pas t’entendre. 🙉'][Math.floor(Math.random() * 3)]); ui && ui.mood(r); return r; }
    ui && ui.add('a', r.dit); if (store.get('voice', false)) speak(r.dit); else try { const S1 = window.__rbStage && window.__rbStage(); S1 && S1.talk && S1.talk(String(r.dit).length * 45); } catch (e) {}
    shown.forEach(([a, res]) => ui && ui.result(a, res));
    for (const a of r.actions) { if (a.danger) { ui && ui.confirm(a); continue; } const res = await brain.run(a); ui && ui.result(a, res); }
    ui && ui.mood(r);
    return r;
  }

  /* ---------------- l'appli : une discussion ---------------- */
  const CSS = `.rai{position:relative}.rai-call{position:absolute;inset:0;z-index:8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:radial-gradient(120% 70% at 50% 25%,#5b1a45,#140a16 75%);text-align:center}.rai-call .cv-st{font-weight:700;font-size:17px}.rai-call .cv-cap{min-height:3em;max-width:520px;opacity:.75}.rai-call .cv-bt{display:flex;gap:16px}.rai-call .cv-bt button{width:56px;height:56px;border-radius:50%;border:0;background:#ffffff1f;color:#fff;font-size:24px;cursor:pointer}.rai-call .cv-bt .hang{background:#e11d48;transform:rotate(135deg)}\n.rai-w{display:flex;height:100%;min-height:0;position:relative}.rai-side{width:240px;flex:none;display:flex;flex-direction:column;gap:6px;padding:12px 10px;border-right:1px solid #ffffff12;background:#0000002e;overflow:hidden}.rai-new{background:linear-gradient(135deg,#ff5e9a,#db2777);border:0;color:#fff;border-radius:12px;padding:10px 12px;font-weight:700;cursor:pointer;text-align:left}.rai-cl{display:flex;flex-direction:column;gap:4px;flex:1;overflow:auto;min-height:0}.rai-me{flex:none;display:flex;justify-content:center;margin:0 -10px -12px;background:radial-gradient(80% 90% at 50% 100%,#3a1430,transparent)}.rai-cv{display:flex;align-items:center;gap:4px;padding:9px 10px;border-radius:10px;cursor:pointer}.rai-cv:hover{background:#ffffff10}.rai-cv.on{background:#ff5e9a26}.rai-cv b{flex:1;min-width:0;font-weight:600;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rai-cv small{opacity:.55;font-size:11px;white-space:nowrap}.rai-cv button{background:none;border:0;cursor:pointer;opacity:0;padding:2px;font-size:13px}.rai-cv:hover button{opacity:.8}.rai-w .rai{flex:1;min-width:0}.rai header [data-side]{display:none}.rai-w.narrow .rai-side{display:none;position:absolute;z-index:5;left:0;top:0;bottom:0;background:#1a0f1df7}.rai-w.narrow.side-on .rai-side{display:flex}.rai-w.narrow .rai header [data-side]{display:block}
.rai{display:flex;flex-direction:column;height:100%;min-height:0;background:radial-gradient(130% 80% at 100% 0,#7c2d5e33,transparent 55%),radial-gradient(120% 80% at 0 100%,#4c1d9533,transparent 55%)}
.rai header{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid #ffffff12}.rai .av{width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,#ff7eb3,#c026d3 60%,#7c3aed);display:grid;place-items:center;font-weight:800;font-size:19px;line-height:1;color:#fff;box-shadow:0 0 0 3px #ff4d9433}
.rai header b{display:block;font-size:16px}.rai header small{opacity:.65;font-size:12.5px}.rai header .sp{flex:1}.rai header button{background:#ffffff10;border:0;color:inherit;border-radius:10px;width:38px;height:38px;cursor:pointer;font-size:18px}
.rai .log{flex:1;overflow:auto;padding:18px 20px;display:flex;flex-direction:column;gap:10px}
.rai-chips{display:flex;gap:6px;flex-wrap:wrap;padding:4px 20px 0}.rai-chips:empty{display:none}.rai-chips button{border:1px solid #ffffff22;background:#ffffff0d;color:inherit;border-radius:16px;padding:6px 12px;font-size:13px;cursor:pointer}.rai-chips button:hover{background:#ffffff1f}
.rai .m{max-width:74%;padding:10px 14px;border-radius:18px;line-height:1.5;white-space:pre-wrap;word-wrap:break-word;font-size:14.5px}.rai .m.u{align-self:flex-end;background:linear-gradient(135deg,#ff5e9a,#db2777);color:#fff;border-bottom-right-radius:6px}
.rai .m.a{align-self:flex-start;background:#ffffff10;border-bottom-left-radius:6px}.rai .m small{display:block;opacity:.5;font-size:11px;margin-top:4px}.rai .m code{font-family:Consolas,monospace;font-size:12.5px;background:#0006;padding:1px 4px;border-radius:4px}.rai .m pre{font-family:Consolas,monospace;font-size:12.5px;background:#0009;padding:10px;border-radius:8px;overflow:auto;white-space:pre;margin:6px 0}
.rai .card{align-self:flex-start;border:1px solid #ff4d9455;border-radius:14px;padding:10px 12px;background:#ff4d9410;max-width:74%}.rai .card button{margin:6px 6px 0 0}.rai .card .f{display:block;width:100%;text-align:left;background:none;border:0;color:inherit;padding:5px 4px;border-radius:6px;cursor:pointer;font:inherit}.rai .card .f:hover{background:#ffffff14}
.rai .typing{align-self:flex-start;display:flex;gap:4px;padding:12px 14px;background:#ffffff10;border-radius:18px}.rai .typing i{width:7px;height:7px;border-radius:50%;background:#fff;opacity:.4;animation:raiDot 1.2s infinite}.rai .typing i:nth-child(2){animation-delay:.2s}.rai .typing i:nth-child(3){animation-delay:.4s}
@keyframes raiDot{50%{opacity:1;transform:translateY(-3px)}}
.rai form{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #ffffff12;align-items:flex-end}.rai form textarea{flex:1;resize:none;max-height:160px;min-height:44px;font:inherit;padding:11px 14px;border-radius:14px}:root body .rai form .nv-btn.nv-btn{min-height:44px;height:44px;padding:0 18px;border-radius:14px!important;flex:none}:root body .rai form .nv-btn.nv-btn.pri::before,:root body .rai form .nv-btn.nv-btn.pri::after{display:none!important}
.rai .sheet{position:absolute;top:0;right:0;bottom:0;width:min(420px,100%);background:#160c16f2;backdrop-filter:blur(14px);border-left:1px solid #ffffff18;overflow:auto;padding:18px;z-index:5}.rai{position:relative}
.rai .sheet h3{margin:16px 0 8px}.rai .fact{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:#ffffff0a;margin-bottom:6px}.rai .fact span{flex:1}.rai .ok{color:#34d399}.rai .ko{color:#fb7185}`;
  const MOODTXT = { neutre: 'en ligne', joyeuse: 'de très bonne humeur 😊', tendre: 'toute douce 💗', vexee: 'vexée 😤', boude: 'boude 😤', colere: 'en colère 😡', timide: 'toute timide 😳', amusee: 'morte de rire 😆', surprise: 'surprise 😮', triste: 'un peu triste', fatiguee: 'fatiguée 😴', enthousiaste: 'surexcitée ✨', concentree: 'concentrée', inquiete: 'inquiète pour toi' };
  const md = t => esc(t).replace(/```(\w*)\n?([\s\S]*?)```/g, (m, l, c) => '<pre>' + c + '</pre>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const baseIcon = N.appIcon; N.appIcon = (id, size) => id === 'rubbyia' ? `<i class="nv-ai" style="--c:#db2777;background:linear-gradient(135deg,#ff7eb3,#c026d3 60%,#7c3aed)${size ? `;width:${size}px;height:${size}px` : ''}" aria-hidden="true"><b style="color:#fff;font-weight:800;font-size:${size ? Math.round(size * .5) : 20}px;line-height:1">R</b></i>` : baseIcon(id, size);

  N.app({ id: 'rubbyia', name: 'Rubby', icon: 'heart', color: '#db2777', cat: 'Rubby', system: true, single: true, pin: true, w: 900, h: 680, size: '1 Mo', desc: 'Rubby : discute avec elle, elle t’aide sur ton PC et ton téléphone.',
    launch(win, args) {
      if (!document.getElementById('rai-css')) { const s = document.createElement('style'); s.id = 'rai-css'; s.textContent = CSS; document.head.appendChild(s); }
      const B = win.body;
      B.innerHTML = `<div class="rai-w"><aside class="rai-side"><button class="rai-new" data-newc>✎ Nouvelle discussion</button><div class="rai-cl"></div><div class="rai-me" title="Rubby"></div></aside><div class="rai"><header><button data-side title="Mes discussions">☰</button><div class="av">R</div><div><b>Rubby</b><small class="st"></small></div><span class="sp"></span><button data-call title="Appeler Rubby (mains libres)">📞</button><button data-newc title="Nouvelle discussion">✎</button><button data-menu title="Options">⋯</button></header><div class="log"></div><div class="rai-chips"></div><form><textarea class="nv-in" rows="1" placeholder="Écris à Rubby…" maxlength="4000"></textarea><button class="nv-btn pri">Envoyer</button></form></div></div>`;
      const W = B.firstChild, R = W.querySelector('.rai'), log = R.querySelector('.log'), f = R.querySelector('form'), inp = f.querySelector('textarea'), stEl = R.querySelector('.st');
      const setSt = async () => { const s = WEB ? { ok: false } : await status(); stEl.textContent = (MOODTXT[brain.mood()] || 'en ligne') + (s.ok && s.models && s.models.length && !store.get('small', false) ? ' · cerveau avancé' : ''); };
      const ui = {
        add(w, t, extra) { const d = document.createElement('div'); d.className = 'm ' + w; if (w === 'sys') d.style.cssText = 'align-self:center;opacity:.6;font-size:12px;font-style:italic;background:none;box-shadow:none'; d.innerHTML = md(t) + (extra ? `<small>${esc(extra)}</small>` : ''); log.appendChild(d); log.scrollTop = 1e9; },
        thinking(on) { let t = log.querySelector('.typing'); if (on && !t) { t = document.createElement('div'); t.className = 'typing'; t.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(t); } if (!on && t) t.remove(); log.scrollTop = 1e9; },
        mood() { setSt(); },
        confirm(a) { const d = document.createElement('div'); d.className = 'card'; d.innerHTML = `<b>Rubby demande ton accord :</b> ${esc(TOOLS[a.outil].desc)}${a.args && Object.keys(a.args).length ? '<br><small>' + esc(JSON.stringify(a.args)).slice(0, 200) + '</small>' : ''}<br><button class="nv-btn pri">Oui, vas-y</button><button class="nv-btn">Non</button>`; log.appendChild(d); log.scrollTop = 1e9;
          const [y, n] = d.querySelectorAll('button'); y.onclick = async () => { d.remove(); const res = await brain.run(a, true); ui.result(a, res); if (res.ok) ui.add('a', 'C’est fait ✅'); }; n.onclick = () => { d.remove(); ui.add('a', 'D’accord, je ne touche à rien.'); }; },
        result(a, res) {
          if (!res.ok) { if (res.msg) ui.add('a', '😕 ' + res.msg); return; }
          const v = res.msg;
          if (v && v.files) { const d = document.createElement('div'); d.className = 'card'; d.innerHTML = v.files.length ? `<b>${v.files.length} résultat(s)</b>` + v.files.map(x => `<button class="f" data-p="${esc(x.path)}" data-d="${x.dir ? 1 : ''}">${x.dir ? '📁' : '📄'} ${esc(x.name)}<br><small style="opacity:.6">${esc(x.path)}</small></button>`).join('') : 'Aucun fichier trouvé avec ce nom.'; log.appendChild(d); d.onclick = e => { const b = e.target.closest('[data-p]'); if (b) b.dataset.d ? N.launch('pcfiles', { path: b.dataset.p }) : RN.fs.open(b.dataset.p); }; }
          else if (v && v.sortie !== undefined) { const d = document.createElement('div'); d.className = 'card'; d.innerHTML = `<b>Résultat de la commande</b>${v.code ? ' <small>(code ' + esc(v.code) + ')</small>' : ''}<pre style="white-space:pre-wrap;max-height:260px;overflow:auto;font-size:12px;margin:6px 0 0">${esc(v.sortie || '(aucune sortie)')}</pre>`; log.appendChild(d); }
          else if (Array.isArray(v) && a.outil === 'mails_non_lus') { const d = document.createElement('div'); d.className = 'card'; d.innerHTML = v.length ? `<b>📬 ${v.length} message(s) non lu(s)</b>` + v.map(m => `<div style="margin-top:6px"><b>${esc(m.de)}</b> — ${esc(m.objet)}<br><small style="opacity:.7">${esc(m.extrait.slice(0, 160))}</small></div>`).join('') + '<br><button class="nv-btn">Ouvrir Rubby Mail</button>' : 'Aucun message non lu. 📭'; const b = d.querySelector('button'); if (b) b.onclick = () => N.launch('rubbymail'); log.appendChild(d); }
          else if (v && v.secu != null) { const d = document.createElement('div'); d.className = 'card'; d.innerHTML = `<b>Sécurité du PC : ${v.secu}/100</b>${v.bad.length ? '<br>À améliorer : ' + v.bad.map(esc).join(' · ') : '<br>Tout est au vert 🛡️'}<br><button class="nv-btn">Ouvrir Rubby Sécurité</button>`; d.querySelector('button').onclick = () => N.launch('rubbysecu'); log.appendChild(d); }
          else if (a.outil === 'infos_pc' && v && v.memTotal) { const go = x => (x / 1073741824).toFixed(1).replace('.', ','), up = Math.round(v.uptime / 60), d = document.createElement('div'); d.className = 'card';
            d.innerHTML = `<b>🖥️ État de ton PC</b><div>Processeur : ${v.cpu} %${v.cpu > 85 ? ' 🔥' : ''}</div><div>Mémoire : ${go(v.memUsed)} / ${go(v.memTotal)} Go${v.memUsed / v.memTotal > .85 ? ' (presque pleine)' : ''}</div>${v.batterie ? `<div>Batterie : ${esc(v.batterie)}</div>` : ''}<div>Allumé depuis : ${up >= 60 ? Math.floor(up / 60) + ' h ' : ''}${up % 60} min</div>`; log.appendChild(d); }
          else if (v != null && v !== '') {   /* tout autre résultat (listes, état du PC, dossiers…) : affiché lisiblement, même sans cerveau avancé */
            const lab = x => typeof x === 'string' || typeof x === 'number' ? String(x) : x && (x.name || x.nom || x.titre || x.title || x.t || x.texte) ? (x.dir ? '📁 ' : x.type === 'fichier' ? '📄 ' : '') + (x.name || x.nom || x.titre || x.title || x.t || x.texte) + (x.mem ? ' — ' + (x.mem > 1e6 ? Math.round(x.mem / 1048576) + ' Mo' : x.mem) : x.memoire ? ' — ' + x.memoire : '') : JSON.stringify(x);
            const d = document.createElement('div'); d.className = 'card';
            if (typeof v === 'string') { d.textContent = v; d.style.whiteSpace = 'pre-line'; }
            else if (Array.isArray(v)) d.innerHTML = v.length ? `<b>${v.length} élément(s)</b><div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px">` + v.slice(0, 60).map(x => `<span style="background:#ffffff12;border-radius:8px;padding:3px 8px">${esc(lab(x))}</span>`).join('') + '</div>' : 'Rien à afficher.';
            else { const E = Object.entries(v), arr = E.find(([, x]) => Array.isArray(x)); d.innerHTML = E.filter(([, x]) => x == null || typeof x !== 'object').map(([k, x]) => `<div><b>${esc(k.replace(/_/g, ' '))}</b> : ${esc(String(x))}</div>`).join('') + (arr ? `<div style="margin-top:6px">${arr[1].slice(0, 60).map(x => `<div>${esc(lab(x))}</div>`).join('') || '<i>(vide)</i>'}</div>` : '') + E.filter(([, x]) => x && typeof x === 'object' && !Array.isArray(x)).map(([k, x]) => `<div><b>${esc(k.replace(/_/g, ' '))}</b> : ${esc(Object.entries(x).map(([a2, b2]) => a2 + ' ' + b2).join(', '))}</div>`).join(''); }
            log.appendChild(d); }
          log.scrollTop = 1e9;
        }
      };
      brain.history().slice(-30).forEach(h => ui.add(h.r === 'u' ? 'u' : 'a', h.t));
      /* ce que Rubby t'a écrit d'elle-même (notifications) rejoint la discussion */
      (async () => { try { const sb = A().sb, me = A().profile; if (!sb || !me) return; const seen = store.get('spontSeen', []); const { data: ns } = await sb.from('notices').select('id, body, created_at').eq('to_user', me.id).eq('title', 'Rubby 💗').gte('created_at', new Date(Date.now() - 3 * 864e5).toISOString()).order('created_at');
        (ns || []).filter(n => !seen.includes(n.id)).forEach(n => { brain.addAssistant(n.body, Date.parse(n.created_at)); ui.add('a', n.body); seen.push(n.id); }); store.set('spontSeen', seen.slice(-100)); } catch (e) {} })();
      /* plusieurs discussions (une seule mémoire de toi pour toutes) */
      const when = t => { const d = new Date(t || Date.now()), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
      const side = W.querySelector('.rai-cl');
      const renderSide = () => { side.innerHTML = brain.convs().map(c => `<div class="rai-cv${c.actuelle ? ' on' : ''}" data-open="${esc(c.id)}" title="${esc(c.titre)}"><b>${esc(c.titre)}</b><small>${when(c.at)}</small><button data-ren="${esc(c.id)}" title="Renommer">✏️</button><button data-del="${esc(c.id)}" title="Supprimer">🗑️</button></div>`).join(''); };
      const showConv = () => { log.innerHTML = ''; const H = brain.history(); H.slice(-60).forEach(h => ui.add(h.r === 'u' ? 'u' : 'a', h.t)); if (!H.length) ui.add('a', ['Nouvelle discussion ! On parle de quoi ? 😊', 'Je t’écoute ! Qu’est-ce qui se passe ?', 'Allez, raconte-moi tout ✨'][Math.floor(Math.random() * 3)]); renderSide(); setSt(); };
      W.addEventListener('click', async e => { const b = e.target.closest('button'), row = e.target.closest('[data-open]');
        if (b && b.matches('[data-newc]')) { brain.newConv(); showConv(); W.classList.remove('side-on'); inp.focus(); return; }
        if (b && b.matches('[data-side]')) { W.classList.toggle('side-on'); return; }
        if (b && b.dataset.ren) { const c = brain.convs().find(x => x.id === b.dataset.ren); const t = N.ui && N.ui.prompt ? await N.ui.prompt('Renommer la discussion', 'Nom de la discussion', c ? c.titre : '') : prompt('Nouveau nom :', c ? c.titre : ''); if (t != null) brain.renameConv(b.dataset.ren, t); return renderSide(); }
        if (b && b.dataset.del) { if (await N.ui.confirm('Supprimer la discussion', 'Supprimer cette discussion ? Rubby garde quand même ce qu’elle sait de toi.', 'Supprimer', true)) { const was = brain.current() === b.dataset.del; brain.deleteConv(b.dataset.del); was ? showConv() : renderSide(); } return; }
        if (row && !b) { brain.openConv(row.dataset.open); W.classList.remove('side-on'); showConv(); } });
      try { new ResizeObserver(() => W.classList.toggle('narrow', W.clientWidth < 720)).observe(W); } catch (e) {}
      renderSide();
      /* la vraie Rubby en 3D (même modèle que Rubby VR), en bas de la colonne */
      const GLB = WEB ? '../vr/assets/rubby.glb' : 'assets/rubby.glb'; let ME = null;
      (async () => { for (let i = 0; i < 50 && !window.RubbyAvatar3D; i++) await new Promise(r => setTimeout(r, 100)); if (!window.RubbyAvatar3D || !B.isConnected) return;
        try { ME = await RubbyAvatar3D.best(W.querySelector('.rai-me'), { width: 220, height: 250, url: GLB, dist: 1.5, lower: .14 }); ME.setMood(brain.mood()); { const f = brain.fache ? brain.fache() : 0; if (f >= 2 && ME.gesture) ME.gesture(f >= 3 ? 'dos' : 'boude'); else ME.wave && ME.wave(); } } catch (e) {} })();
      const meMood = () => { try { ME && ME.setMood(brain.fache && brain.fache() >= 2 ? 'boude' : brain.mood()); } catch (e) {} }; window.__rbStage = () => ME;
      if (!brain.history().length) ui.add('a', 'Coucou' + (A().profile ? ' ' + A().profile.display_name : '') + ' ! Moi c’est Rubby 😊 Je vis dans ton ' + (WEB ? 'téléphone' : 'PC') + ' et je suis là pour toi : parle-moi de tout, ou demande-moi d’ouvrir une appli, de trouver un fichier, de faire un rappel, de vérifier ta sécurité…');
      setSt();
      { const away = Date.now() - brain.lastAt(); if (brain.history().length && away > 3 * 3600e3 && !store.get('quiet', false)) { ui.thinking(true); brain.initiative(ctxNow(), 'Ton humain vient d’ouvrir ta fenêtre, après ' + Math.round(away / 3600e3) + ' h sans vous parler. Accueille-le à ta façon.').then(t => { ui.thinking(false); if (t) ui.add('a', t); }).catch(() => ui.thinking(false)); } }
      /* pas encore de vrai cerveau : Rubby propose de l'installer elle-même */
      async function installCard(force, auto) {
        if (WEB || !hasPC() || !RN.ai || !RN.ai.install) return;   /* elle a son propre cerveau : rien à brancher */
        if (auto) return;   /* le cerveau avancé (optionnel) ne se propose que depuis le menu ⋯ › Cerveau */
        if (!force && cloud && await cloud.online()) return;   /* elle a déjà son cerveau en ligne : on ne propose l'installation que depuis le menu */
        const st = await status(); if (st.ok && st.models.length && !force) return;
        if (log.querySelector('.inst')) return;
        const d = document.createElement('div'); d.className = 'card inst';
        d.innerHTML = `<b>Je peux devenir une vraie IA 🧠</b><br>Pour tout comprendre (questions, conseils, textes, code, résumés…) et agir seule, j’ai besoin de mon cerveau complet. Je m’installe moi-même : gratuit, environ ${'5'} Go, et <b>tout reste sur ton PC</b> (rien ne part sur Internet).<br><button class="nv-btn pri">Installer mon cerveau</button><button class="nv-btn">Plus tard</button><div class="pg" style="margin-top:8px"></div>`;
        log.appendChild(d); log.scrollTop = 1e9; const [go, later] = d.querySelectorAll('button'), pg = d.querySelector('.pg');
        later.onclick = () => d.remove();
        go.onclick = async () => { go.disabled = later.disabled = true; const off = RN.ai.onProgress(p => { pg.innerHTML = `${esc(p.text)}<div style="height:6px;border-radius:4px;background:#ffffff1a;margin-top:6px;overflow:hidden"><div style="height:100%;width:${p.pct || 0}%;background:linear-gradient(90deg,#ff5e9a,#c026d3)"></div></div>`; log.scrollTop = 1e9; });
          try { const r = await RN.ai.install(); off && off(); ST = null; d.remove(); ui.add('a', 'Ça y est, j’ai mon cerveau complet ! 🥰 Je comprends tout maintenant. Demande-moi ce que tu veux !'); setSt(); }
          catch (e) { off && off(); go.disabled = later.disabled = false; pg.innerHTML = '<span class="ko">' + esc(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')) + '</span>'; } };
      }
      installCard(false, true);
      const IDEES = [['😂 Une blague', 'raconte une blague'], ['✊ Chifoumi', 'on joue à pierre feuille ciseaux'], ['🙈 Cache-cache', 'on joue à cache-cache'], ['🎯 Pendu', 'on joue au pendu'], ['🎬 Devine en emojis', 'devine avec des emojis'], ['😈 Action ou vérité', 'action ou vérité'], ['🐾 Devine l’animal', 'devine l animal'], ['🎮 On joue ?', 'on joue ?'], ['📚 Quiz', 'fais-moi réviser'], ['🌤️ Météo', 'quel temps il fait ?'], ['🖥️ État du PC', 'état de mon pc'], ['🛡️ Sécurité', 'vérifie la sécurité'], ['💡 Un fait étonnant', 'dis-moi un fun fact'], ['🎓 Ce que je t’ai appris', 'qu’est-ce que je t’ai appris ?']];
      const chipsEl = R.querySelector('.rai-chips'), chips = () => { if (!chipsEl) return; const m = store.get('mind', {}) || {}, last = (brain.history().slice().reverse().find(h => h.r === 'a') || {}).t || ''; let L;
        if (m.game && m.game.type === 'quiz') L = [['⏹️ Stop', 'stop']]; else if (m.game) L = [['🤷 Je donne ma langue', 'je sais pas'], ['⏹️ Stop', 'stop']];
        else if (m.offer || /(je continue|une autre|tu en veux un autre|je cherche pour toi|tu veux que je cherche|je t’en dis plus|on en refait une|tu veux un rappel)\s*\?/i.test(last)) L = [['👍 Oui', 'oui'], ['👎 Non merci', 'non merci']];
        else L = IDEES.slice().sort(() => Math.random() - .5).slice(0, 5);
        chipsEl.innerHTML = L.map(([l, v]) => `<button type="button" data-say="${esc(v)}">${esc(l)}</button>`).join(''); };
      const send = async t => { t = t.trim(); if (!t) return; inp.value = ''; inp.style.height = ''; ui.add('u', t); inp.disabled = true; try { await handle(t, ui); } catch (e) { ui.thinking(false); ui.add('a', '😕 Oups, j’ai eu un souci : ' + (e.message || e)); } finally { inp.disabled = false; inp.focus(); renderSide(); meMood(); chips(); try { ME && ME.thinking(false); } catch (e) {} } };
      if (chipsEl) { chipsEl.onclick = e => { const b = e.target.closest('[data-say]'); if (b) send(b.dataset.say); }; chips(); }
      f.onsubmit = e => { e.preventDefault(); send(inp.value); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(inp.value); } });
      let lt = 0; inp.addEventListener('input', () => { inp.style.height = 'auto'; inp.style.height = Math.min(160, inp.scrollHeight) + 'px'; try { ME && ME.listening(true); clearTimeout(lt); lt = setTimeout(() => { try { ME && ME.listening(false); } catch (e) {} }, 1600); } catch (e) {} });
      /* options : ce qu'elle sait, notes et rappels, cerveau, voix */
      R.querySelector('[data-menu]').onclick = () => sheet();
      /* appel vocal avec Rubby : avatar animé, écoute continue, tu peux lui couper la parole */
      const CALLD = { on: false };
      R.querySelector('[data-call]').onclick = () => {
        if (CALLD.on) return CALLD.end();
        if (!window.RubbyVoice || !RubbyVoice.supported()) return ui.add('a', '😕 L’appel vocal n’est pas disponible ici (reconnaissance vocale absente).');
        const V = document.createElement('div'); V.className = 'rai-call'; V.innerHTML = '<div class="cv-av"></div><div class="cv-st">Je t’écoute…</div><div class="cv-cap"></div><div class="cv-bt"><button data-mute title="Couper le micro">🎙️</button><button data-stop title="Lui couper la parole">✋</button><button data-hang class="hang" title="Raccrocher">📞</button></div>'; R.appendChild(V); CALLD.on = true;
        const hold = { a: RubbyAvatar.create(V.querySelector('.cv-av'), { size: 10 }) }; hold.a.el.style.display = 'none'; const av = new Proxy({}, { get: (_, k) => (...x) => hold.a[k] && hold.a[k](...x) });
        if (window.RubbyAvatar3D) RubbyAvatar3D.best(V.querySelector('.cv-av'), { width: 360, height: 400, url: GLB }).then(a3 => { if (!CALLD.on) return a3.destroy(); hold.a.destroy(); hold.a = a3; a3.setMood(brain.mood()); a3.wave && a3.wave(); }).catch(() => { hold.a.el.style.display = ''; }); else hold.a.el.style.display = '';
        const stEl = V.querySelector('.cv-st'), cap = V.querySelector('.cv-cap'), ST = { ecoute: 'Je t’écoute…', parle: 'Rubby parle…', muet: 'Micro coupé' }; let busy = false;
        const voice = RubbyVoice.create({ onState: x => { if (ST[x]) stEl.textContent = ST[x]; av.listening(x === 'ecoute'); }, onSpeak: on => av.speaking(on), onWord: () => av.word(), onInterim: t => { cap.textContent = '« ' + t + ' »'; }, onError: m => { stEl.textContent = m; },
          onFinal: async t => { if (busy) return; busy = true; cap.textContent = '« ' + t + ' »'; stEl.textContent = 'Rubby réfléchit…'; av.thinking(true); const n0 = log.querySelectorAll('.m.a').length;
            ui.add('u', t); try { await handle(t, Object.assign(Object.create(ui), { fast: true })); } catch (e) {} av.thinking(false); busy = false; const A = log.querySelectorAll('.m.a'); if (!CALLD.on || A.length <= n0) return;
            const dit = A[A.length - 1].textContent; av.setMood(brain.mood()); cap.textContent = dit.length > 160 ? dit.slice(0, 157) + '…' : dit; voice.say(dit, brain.mood()); } });
        CALLD.end = () => { CALLD.on = false; voice.stop(); av.destroy(); V.remove(); };
        V.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.matches('[data-hang]')) CALLD.end(); if (b.matches('[data-stop]')) voice.hush(); if (b.matches('[data-mute]')) { CALLD.muted = !CALLD.muted; voice.mute(CALLD.muted); b.textContent = CALLD.muted ? '🔇' : '🎙️'; } };
        try { voice.start(); } catch (e) { stEl.textContent = e.message; } voice.say('Allô ? Je t’écoute 😊', 'joyeuse'); };
      async function sheet() {
        let S = R.querySelector('.sheet'); if (S) { S.remove(); return; }
        S = document.createElement('div'); S.className = 'sheet'; R.appendChild(S);
        const st = WEB ? { ok: false, models: [] } : await status(), onl = cloud ? await cloud.online().catch(() => false) : false, F = brain.facts(), Ns = store.get('notes', []), Rm = reminders();
        S.innerHTML = `<div style="display:flex;align-items:center"><h2 style="margin:0;flex:1">Rubby</h2><button class="nv-btn" data-x>Fermer</button></div>
          <h3>🧠 Son cerveau</h3>${onl ? '<p class="ok">Cerveau en ligne branché : elle comprend tout, partout, 24 h/24, même PC éteint.</p>' : '<p class="ko">Cerveau en ligne pas encore branché : elle ne comprend que les demandes simples.</p><p class="nv-mut">Un administrateur colle la clé gratuite Google (aistudio.google.com/apikey) dans la carte qui s’affiche dans la discussion, ou dans Rubby Staff › Admin › Cerveau de Rubby.</p>'}
          ${WEB ? '' : `<details style="margin-top:6px"><summary class="nv-mut" style="cursor:pointer">Option avancée : cerveau installé sur ce PC (Ollama)</summary>${st.ok && st.models.length ? `<p class="ok">Cerveau local installé (Ollama, 100 % sur ton PC).</p><label>Modèle : <select class="nv-in" data-m style="width:auto">${st.models.map(m => `<option ${m.name === st.model ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label><p><label><input type="checkbox" data-small ${store.get('small', false) ? 'checked' : ''}> Cerveau intégré seulement (plus rapide, moins malin)</label></p>`
            : `<p class="nv-mut">Facultatif, pour que Rubby réfléchisse sans Internet : environ 5 Go sur ce PC.</p><button class="nv-btn" data-inst>Installer le cerveau local</button> <button class="nv-btn" data-dl>ollama.com</button> `}<button class="nv-btn" data-re>Vérifier</button></details>`}
          <h3>⚡ Autonomie</h3><label><input type="checkbox" data-auto ${store.get('auto', true) ? 'checked' : ''}> Rubby enchaîne seule les étapes (jusqu’à 6) pour finir ce que tu demandes</label><p class="nv-mut">Les actions risquées (éteindre, supprimer, commande PowerShell…) te sont toujours demandées.</p>
          <h3>💬 Liberté</h3><label><input type="checkbox" data-free ${store.get('quiet', false) ? '' : 'checked'}> Rubby peut m’écrire d’elle-même (questions, remarques, nouvelles)</label>
          <h3>🔊 Voix</h3><label><input type="checkbox" data-voice ${store.get('voice', false) ? 'checked' : ''}> Rubby lit ses réponses à voix haute</label>
          <h3>💗 Ce qu’elle ressent</h3><p class="nv-mut">${esc(brain.emotionText())}</p>
          <h3>🎛️ Son caractère</h3>${Object.entries(brain.persona().traits()).map(([k, v]) => `<label class="fact"><span style="flex:0 0 110px;text-transform:capitalize">${esc(k === 'curiosite' ? 'curiosité' : k === 'spontaneite' ? 'spontanéité' : k)}</span><input type="range" min="0" max="100" value="${v}" data-trait="${k}" style="flex:1;accent-color:#ff5e9a"></label>`).join('')}<button class="nv-btn" data-treset>Caractère d’origine</button>
          <h3>🧭 Autonomie</h3><label class="fact"><span>Elle prend la parole d’elle-même</span><select class="nv-in" data-autonomie style="width:auto">${['Jamais', 'Rarement', 'Normalement', 'Souvent'].map((l, i) => `<option value="${i}"${brain.autonomy().level() === i ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          <h3>🧠 Sa mémoire de toi</h3><p class="nv-mut">Elle distingue ce qui est sûr de ce qu’elle suppose. Tu peux tout corriger ou effacer.</p><button class="nv-btn" data-madd>➕ Lui apprendre quelque chose</button>
          ${brain.memory().all().slice().reverse().map(m => `<div class="fact"><span><small style="opacity:.6">${esc(brain.memory().KINDS[m.kind] || m.kind)}${m.sure ? '' : ' · ❔ supposé'}</small><br>${esc(m.t)}</span>${m.sure ? '' : `<button class="nv-btn" data-msure="${m.id}" title="C’est vrai">✓</button>`}<button class="nv-btn" data-medit="${m.id}" title="Modifier">✏️</button><button class="nv-btn" data-mdel="${m.id}" title="Oublier">🗑️</button></div>`).join('') || '<p class="nv-mut">Rien encore. Parle-lui de toi !</p>'}
          ${(() => { const T = brain.mind && brain.mind() ? brain.mind().taught() : { reponses: [], phrases: [] }; return `<h3>🎓 Ce que tu lui as appris</h3><p class="nv-mut">Dis-lui « quand je dis bisou, tu réponds Bisou bisou 😘 » ou « wsh ça veut dire salut ». Elle apprend aussi seule quand tu reformules.</p>`
            + (T.reponses.map((x, i) => `<div class="fact"><span>« ${esc(x.q)} » → ${esc(x.a)}</span><button class="nv-btn" data-tr="${i}">Oublier</button></div>`).join('') + T.phrases.map((x, i) => `<div class="fact"><span>« ${esc(x.t)} »<br><small style="opacity:.6">${x.auto ? 'appris toute seule' : 'tu le lui as appris'}</small></span><button class="nv-btn" data-tp="${i}">Oublier</button></div>`).join('') || '<p class="nv-mut">Rien pour l’instant.</p>'); })()}
          <h3>⏰ Rappels</h3>${Rm.map(r => `<div class="fact"><span>${esc(r.texte)} — ${new Date(r.at).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span><button class="nv-btn" data-r="${r.id}">Annuler</button></div>`).join('') || '<p class="nv-mut">Aucun.</p>'}
          <h3>📒 Notes</h3>${Ns.slice(0, 50).map((n, i) => `<div class="fact"><span>${esc(n.t)}</span><button class="nv-btn" data-n="${i}">Supprimer</button></div>`).join('') || '<p class="nv-mut">Aucune.</p>'}
          <h3>📔 Son journal</h3><p class="nv-mut">Ce qu’elle a vécu chaque jour, et ce que vous avez partagé.</p><button class="nv-btn" data-journal>Lire son journal</button>
          <h3>🗑️ Conversation</h3><button class="nv-btn" data-clear>Effacer la conversation</button>
          <p class="nv-mut" style="margin-top:14px">${hasPC() ? 'Sur ce compte, Rubby peut ouvrir tes applis, tes dossiers et fichiers, lire tes fichiers texte, vérifier la sécurité, gérer la musique et verrouiller le PC. Éteindre, redémarrer, fermer une fenêtre ou créer un fichier : toujours avec ton accord.' : TEAMPC() ? 'Compte staff : Rubby n’a pas accès aux fichiers du PC.' : 'Ici, Rubby n’a pas accès au vrai PC.'}</p>`;
        S.onclick = async e => { const t = e.target.closest('button'); if (!t) return;
          if (t.matches('[data-x]')) return S.remove();
          if (t.matches('[data-journal]')) { const J = brain.mind ? brain.mind().journal(brain.memory().all(), 21) : [];
            S.innerHTML = `<div style="display:flex;align-items:center"><h2 style="margin:0;flex:1">📔 Journal de Rubby</h2><button class="nv-btn" data-jback>‹ Retour</button></div>` + J.map(d => `<h3 style="text-transform:capitalize">${esc(d.date)}</h3>${d.lignes.map(l => `<p style="margin:4px 0">${esc(l)}</p>`).join('')}`).join(''); return; }
          if (t.matches('[data-jback]')) { S.remove(); return sheet(); }
          if (t.matches('[data-dl]')) return RN.openExternal('https://ollama.com/download');
          if (t.matches('[data-inst]')) { S.remove(); return installCard(true); }
          if (t.matches('[data-re]')) { ST = null; S.remove(); sheet(); setSt(); return; }
          const MM = brain.memory(); let ch = false;
          if (t.matches('[data-madd]')) { const v = await N.ui.prompt('Lui apprendre quelque chose', 'Qu’est-ce que Rubby doit retenir sur toi ?', ''); if (v && v.trim()) { brain.remember(v.trim(), null, true); ch = true; } }
          if (t.dataset.msure) { MM.edit(t.dataset.msure, { sure: true }); ch = true; }
          if (t.dataset.medit) { const m = MM.all().find(x => x.id === t.dataset.medit); const v = m && await N.ui.prompt('Corriger ce souvenir', 'Souvenir', m.t); if (v != null && v.trim()) { MM.edit(m.id, { t: v.trim() }); ch = true; } }
          if (t.dataset.mdel) { MM.remove(t.dataset.mdel); ch = true; }
          if (t.dataset.tr || t.dataset.tp) { brain.mind().forgetTaught(t.dataset.tr ? 'r' : 'p', t.dataset.tr || t.dataset.tp); if (cloud && A().profile) cloud.push({ learn: brain.mind().exportLearn() }); S.remove(); return sheet(); }
          if (t.matches('[data-treset]')) brain.persona().reset();
          if (ch && cloud) cloud.push({ facts: brain.facts() });
          if (ch || t.matches('[data-treset]')) { S.remove(); sheet(); }
          if (t.dataset.r) { store.set('rappels', reminders().filter(x => String(x.id) !== t.dataset.r)); S.remove(); sheet(); }
          if (t.dataset.n) { const L = store.get('notes', []); L.splice(+t.dataset.n, 1); store.set('notes', L); S.remove(); sheet(); }
          if (t.matches('[data-clear]')) { brain.clear(); log.innerHTML = ''; S.remove(); } };
        S.onchange = e => { const t = e.target; if (t.dataset.trait) brain.persona().set(t.dataset.trait, t.value); if (t.matches('[data-autonomie]')) brain.autonomy().setLevel(t.value); if (t.matches('[data-m]')) { RN.ai.setModel(t.value); ST = null; setSt(); } if (t.matches('[data-small]')) { store.set('small', t.checked); setSt(); } if (t.matches('[data-auto]')) store.set('auto', t.checked); if (t.matches('[data-free]')) { store.set('quiet', !t.checked); try { const sb = A().sb, me = A().profile; if (sb && me) sb.from('ai_memory').update({ spontane: t.checked }).eq('owner', me.id).then(() => {}, () => {}); } catch (x) {} } if (t.matches('[data-voice]')) { store.set('voice', t.checked); if (t.checked) speak('Coucou, tu m’entends ?'); } };
      }
      /* elle prend la parole d'elle-même si on ne lui écrit plus (au plus 2 fois d'affilée) */
      let spont = 0, nextGap = (4 + Math.random() * 5) * 60000;
      const ivS = setInterval(async () => { if (!document.body.contains(R)) return clearInterval(ivS); if (store.get('quiet', false) || inp.value || log.querySelector('.typing') || spont >= 2) return;
        if (Date.now() - opened < 4 * 60000) return; const d = brain.canInitiate({ open: true }); if (!d.go) return; spont++;
        ui.thinking(true); const t = await brain.initiative(ctxNow(), d.why).catch(() => null); ui.thinking(false); if (t) { ui.add('a', t); if (store.get('voice', false)) speak(t); } }, 30000);
      const opened = Date.now(); f.addEventListener('submit', () => { spont = 0; }, true);
      setTimeout(() => inp.focus(), 100);
      if (args && args.text) setTimeout(() => send(args.text), 200);
    } });

  /* question venue du téléphone ou du casque (même compte) : le PC répond */
  async function serveRemote(text, device) {
    const results = [];
    const r = await brain.ask(text, Object.assign(ctxNow('Message envoyé depuis ' + (device || 'le téléphone') + ' : ton humain n’est peut-être pas devant le PC. Les actions risquées ne se font pas à distance.'), {}), { maxSteps: 6, exec: async a => { const res = await brain.run(a); if (res.ok && res.msg && res.msg.files) results.push(res.msg.files.length ? '📁 ' + res.msg.files.slice(0, 8).map(f => f.name).join(', ') : 'Aucun fichier trouvé.'); return compact(res); } });
    const pending = [];
    for (const a of r.actions) {
      if (a.outil === 'envoyer_mail') { pending.push({ outil: a.outil, args: a.args }); continue; }   /* le téléphone peut le confirmer lui-même */
      if (a.danger) { results.push('🔒 « ' + TOOLS[a.outil].desc + ' » : pour ta sécurité, ça se confirme seulement devant le PC.'); continue; }
      const res = await brain.run(a);
      if (!res.ok) results.push('😕 ' + (res.msg || 'Échec'));
      else if (res.msg && res.msg.files) results.push(res.msg.files.length ? '📁 ' + res.msg.files.slice(0, 8).map(f => f.name).join(', ') : 'Aucun fichier trouvé sur le PC.');
      else if (res.msg && res.msg.secu != null) results.push('🛡️ Sécurité du PC : ' + res.msg.secu + '/100' + (res.msg.bad.length ? ' — à améliorer : ' + res.msg.bad.join(', ') : ''));
      else if (typeof res.msg === 'string' && res.msg) results.push('✅ ' + res.msg);
    }
    return { dit: r.dit, humeur: r.humeur, results, pending, cerveau: r.cerveau };
  }
  let booted = false;
  function boot() {
    brain.reload(); if (cloud) cloud.pull().then(d => d && brain.merge(d)).catch(() => {});
    if (cloud && !WEB) (RN.info ? RN.info().catch(() => ({})) : Promise.resolve({})).then(i => cloud.serve((i && (i.host || i.hostname)) || 'PC', serveRemote));
    if (booted) return; booted = true; armReminders(); setInterval(() => brain.tick(), 5 * 60000);
    if (!WEB) setInterval(async () => { if (store.get('quiet', false) || Math.random() > .5) return;
      if (document.querySelector('.rai')) return;   /* l'appli est ouverte : elle relance déjà dedans */
      const d = brain.canInitiate({ open: false }); if (!d.go) return;
      const t = await brain.initiative(ctxNow(), d.why + ' Ton humain est sur son PC mais ne t’a pas parlé depuis longtemps ; ton message arrivera en notification.').catch(() => null);
      if (t) N.notify({ title: 'Rubby', body: t, app: 'rubbyia' }); }, 30 * 60000);
  }
  N.rubby = { ask: t => handle(t), brain, status, serveRemote };
  N.on && N.on('account', () => { const p = A().profile; if (p && p.role !== 'guest' && p.active !== false) boot(); else if (cloud) cloud.stop(); });
  setTimeout(() => { const p = A().profile; if (p && p.role !== 'guest') boot(); }, 4000);
})();
