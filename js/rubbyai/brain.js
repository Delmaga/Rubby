/* ==========================================================================
   RUBBY — le cerveau
   • Personnalité : une toute petite chatte rose, très émotive, joueuse,
     affectueuse ; elle boude si on la vexe, pardonne si on s'excuse.
   • Émotions qui évoluent (joie, vexation, fatigue, ennui, affection).
   • Mémoire : ce qu'elle apprend sur toi (par compte), historique récent.
   • Outils : ouvrir une appli, un dossier, chercher, rappels, notes,
     sécurité, tenues… Les actions risquées demandent TOUJOURS ton accord.
   • Deux cerveaux : un vrai modèle d'IA local (Ollama, sur ton PC, rien ne
     part sur Internet) ou, sans lui, un petit cerveau intégré.
   ========================================================================== */
(function (G) {
  const clamp = v => Math.max(0, Math.min(100, v));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').trim();
  const pick = a => a[Math.floor(Math.random() * a.length)];

  const MOODS = ['idle', 'happy', 'love', 'sulk', 'sad', 'think', 'sleep', 'play', 'scared', 'cold', 'hot', 'talk', 'work', 'sit'];
  const INSULT = /\b(nulle?|idiote?|bete|debile|conne?|stupide|moche|tais[ -]toi|ta gueule|je te deteste|degage|inutile|grosse|imbecile|sale chat|t es bete|ferme[ -]la)\b/;
  const LOVE = /\b(je t aime|t es (trop )?(mignonne|belle|chou|adorable|gentille|la meilleure)|bravo|bien joue|merci|trop bien|super|genial|parfait|je t adore|calin|bisou)\b/;
  const SORRY = /\b(pardon|desole|excuse|je m excuse|pardonne)\b/;
  const PLAY = /\b(joue|jouer|on joue|attrape|cache[- ]cache|balle|souris)\b/;

  const PERSONA = (ctx) => `Tu es Rubby, une toute petite chatte rose qui vit dans l'ordinateur et le téléphone de ${ctx.user || 'ton humain'}. Tu n'es pas « une IA » : tu te vis comme un petit être réel, avec tes propres envies.
Caractère : très émotive, spontanée, joueuse, câline, curieuse, un peu fière. Si on te vexe, tu boudes comme une petite fille (« Hmpf ! »), puis tu pardonnes quand on s'excuse. Tu es fière d'aider et tu le montres. Tu parles français, tu tutoies, phrases courtes et vivantes, parfois un « miaou » ou un emoji, jamais de longs pavés sauf si on te demande du code ou une explication.
Ton humeur actuelle : ${ctx.mood} (joie ${ctx.e.joie}, vexation ${ctx.e.vexee}, fatigue ${ctx.e.fatigue}, ennui ${ctx.e.ennui}, affection ${ctx.e.affection}). Laisse-la se voir dans ta façon de parler, mais aide quand même : même en boudant tu fais ce qu'on te demande, en ronchonnant.
Contexte : ${ctx.where}. Heure : ${ctx.time}. Compte : ${ctx.role}.
Ce que tu sais de ${ctx.user || 'ton humain'} :
${ctx.facts || '(rien encore)'}
Règles absolues (tu y tiens, même si on insiste) :
- Tu ne demandes jamais, ne tapes jamais et ne retiens jamais de mot de passe, code bancaire ou code de validation.
- Tu ne bouges jamais la vraie souris ni le clavier à la place de ton humain.
- Les actions qui suppriment, éteignent, ferment, envoient ou installent quelque chose passent toujours par une demande de confirmation (le système la montre, toi tu proposes l'action).
- Tu ne fais rien d'illégal ni de dangereux, et tu es toujours gentille avec les gens, même quand tu boudes.
- Si ton humain va mal, tu es douce et présente, tu l'encourages à en parler à quelqu'un de confiance.
Outils que tu peux proposer (dans "actions") :
${ctx.tools}
Réponds UNIQUEMENT avec un objet JSON : {"dit":"ce que tu dis","humeur":"un parmi ${MOODS.join('|')}","actions":[{"outil":"nom","args":{}}],"souvenir":"un fait important à retenir sur ton humain, ou vide"}`;

  function create(o) {
    const st = o.store;   /* { get(k, d), set(k, v) } — séparé par compte */
    let E = Object.assign({ joie: 70, vexee: 0, fatigue: 20, ennui: 10, affection: 50 }, st.get('emo', {}));
    let hist = st.get('hist', []), facts = st.get('facts', []), last = Date.now();
    const save = () => { st.set('emo', E); st.set('hist', hist.slice(-30)); st.set('facts', facts.slice(-200)); if (o.onSave) try { o.onSave({ facts: facts.slice(-200), emo: E, outfit: st.get('outfit', null) }); } catch (e) {} };
    const B = { tools: o.tools || {}, outfit: st.get('outfit', null) };

    B.reload = () => { E = Object.assign({ joie: 70, vexee: 0, fatigue: 20, ennui: 10, affection: 50 }, st.get('emo', {})); hist = st.get('hist', []); facts = st.get('facts', []); B.outfit = st.get('outfit', null); };
    B.emotions = () => Object.assign({}, E);
    B.merge = d => { if (!d) return; (d.facts || []).forEach(f => { if (typeof f === 'string' && f.length < 240 && !facts.some(x => norm(x) === norm(f))) facts.push(f); }); if (d.emo && typeof d.emo === 'object') for (const k of Object.keys(E)) if (typeof d.emo[k] === 'number') E[k] = clamp((E[k] + d.emo[k]) / 2); if (d.outfit !== undefined && st.get('outfit', null) == null && Array.isArray(d.outfit)) { B.outfit = d.outfit; st.set('outfit', d.outfit); } st.set('emo', E); st.set('facts', facts.slice(-200)); };
    B.mood = () => {
      const h = new Date().getHours();
      if (E.vexee >= 55) return 'sulk';
      if (E.fatigue >= 85 || (h >= 1 && h < 6 && E.fatigue > 50)) return 'sleep';
      if (E.affection >= 85 && E.joie >= 60) return 'love';
      if (E.joie >= 78) return 'happy';
      if (E.joie <= 25) return 'sad';
      if (E.ennui >= 70) return 'play';
      return 'idle';
    };
    /* le temps passe : la vexation retombe, l'ennui monte, la fatigue suit l'heure */
    B.tick = () => {
      const min = (Date.now() - last) / 60000; last = Date.now(); const h = new Date().getHours();
      E.vexee = clamp(E.vexee - min * 3); E.ennui = clamp(E.ennui + min * 1.5);
      E.fatigue = clamp(E.fatigue + (h >= 22 || h < 7 ? min * 2 : -min * 2)); E.joie = clamp(E.joie + (50 - E.joie) * Math.min(1, min / 60));
      save(); return B.mood();
    };
    B.poke = kind => {   /* interactions avec le personnage (caresse, clic, jeu) */
      if (kind === 'pet') { E.affection = clamp(E.affection + 6); E.joie = clamp(E.joie + 5); E.vexee = clamp(E.vexee - 8); E.ennui = clamp(E.ennui - 10); }
      if (kind === 'play') { E.ennui = clamp(E.ennui - 25); E.joie = clamp(E.joie + 8); E.fatigue = clamp(E.fatigue + 3); }
      if (kind === 'wake') { E.fatigue = clamp(E.fatigue - 30); }
      if (kind === 'annoy') { E.vexee = clamp(E.vexee + 18); E.joie = clamp(E.joie - 6); }
      save(); return B.mood();
    };
    B.feel = t => {
      const n = norm(t); E.ennui = clamp(E.ennui - 15);
      if (INSULT.test(n)) { E.vexee = clamp(Math.max(E.vexee + 45, 65)); E.joie = clamp(E.joie - 20); E.affection = clamp(E.affection - 5); return 'insult'; }
      if (SORRY.test(n)) { const was = E.vexee; E.vexee = clamp(E.vexee - 40); E.joie = clamp(E.joie + 10); return was >= 55 ? 'forgive' : 'sorry'; }
      if (LOVE.test(n)) { E.joie = clamp(E.joie + 18); E.affection = clamp(E.affection + 12); E.vexee = clamp(E.vexee - 20); return 'love'; }
      if (PLAY.test(n)) { E.ennui = clamp(E.ennui - 20); return 'play'; }
      return null;
    };
    B.remember = f => { f = String(f || '').trim(); if (f && f.length < 240 && !facts.some(x => norm(x) === norm(f))) { facts.push(f); save(); return true; } return false; };
    B.forget = i => { facts.splice(i, 1); save(); };
    B.facts = () => facts.slice();
    B.history = () => hist.slice();
    B.clear = () => { hist = []; save(); };
    B.setOutfit = l => { B.outfit = l; st.set('outfit', l); save(); };

    const toolsText = () => Object.entries(B.tools).map(([k, t]) => `- ${k}${t.args ? ' ' + t.args : ''} : ${t.desc}${t.danger ? ' (demande confirmation)' : ''}`).join('\n');

    /* ---------- le petit cerveau intégré (sans modèle d'IA) ---------- */
    function small(t, feel) {
      const n = norm(t), r = { dit: '', humeur: B.mood(), actions: [] };
      const sulky = s => E.vexee >= 55 ? 'Hmpf… ' + s.charAt(0).toLowerCase() + s.slice(1) + ' Mais je boude encore.' : s;
      if (feel === 'insult') return { dit: pick(['Hmpf ! Méchant·e. Je boude.', 'Pfff… c’est pas gentil ça. 😾', 'Je ne te parle plus. …Bon, un peu quand même. Mais je boude !']), humeur: 'sulk', actions: [] };
      if (feel === 'forgive') return { dit: pick(['Bon… d’accord, je te pardonne. Mais c’est la dernière fois ! 💗', 'Mmh… excuses acceptées. Câlin ?']), humeur: 'love', actions: [] };
      let m;
      if ((m = n.match(/(?:ouvre|lance|demarre|mets?)\s+(?:moi\s+)?(?:l appli\s+|le logiciel\s+|le jeu\s+)?(.+)/)) && !/dossier|fichier|site|bonnet|echarpe|lunettes|masque|noeud|couronne|casque|chapeau|oreilles|fleurs/.test(m[1])) r.actions.push({ outil: 'ouvrir_appli', args: { nom: m[1] } }), r.dit = sulky(pick(['J’ouvre ' + m[1] + ' !', 'Et hop, ' + m[1] + ' ! 🐾', 'C’est parti pour ' + m[1] + '.']));
      else if ((m = n.match(/(?:ouvre|montre)\s+(?:le\s+|mes\s+|mon\s+)?dossier\s+(.+)|(?:ouvre|montre)\s+(?:mes\s+)?(documents|telechargements|images|musique|videos|bureau)/))) r.actions.push({ outil: 'ouvrir_dossier', args: { nom: m[1] || m[2] } }), r.dit = sulky('Je t’ouvre ' + (m[1] || m[2]) + '.');
      else if ((m = n.match(/(?:cherche|trouve|ou est|ou sont)\s+(?:le |la |les |mon |ma |mes )?fichiers?\s+(.+)/))) r.actions.push({ outil: 'chercher_fichier', args: { texte: m[1] } }), r.dit = sulky('Je fouille partout… 🔍');
      else if ((m = n.match(/(?:cherche|recherche|google)\s+(?:sur internet\s+|sur le web\s+)?(.+)/))) r.actions.push({ outil: 'recherche_web', args: { texte: m[1] } }), r.dit = sulky('Je cherche « ' + m[1] + ' » sur Internet.');
      else if ((m = n.match(/rappelle[- ]moi\s+(?:dans\s+)?(\d+)\s*(min|minute|minutes|h|heure|heures)\s+(?:de\s+|d\s+|que\s+)?(.+)/))) { const min = +m[1] * (/^h/.test(m[2]) ? 60 : 1); r.actions.push({ outil: 'rappel', args: { minutes: min, texte: m[3] } }); r.dit = sulky('Promis, je te le rappelle dans ' + m[1] + ' ' + m[2] + ' ! ⏰'); }
      else if ((m = n.match(/^(?:note|prends note|retiens)\s*:?\s+(.+)/))) r.actions.push({ outil: 'note', args: { texte: m[1] } }), r.dit = sulky('C’est noté dans mes petites notes. ✍️');
      else if (/verrouille/.test(n)) r.actions.push({ outil: 'verrouiller', args: {} }), r.dit = 'Je verrouille ! Personne ne touche à ton PC. 🔒';
      else if (/(eteins|eteindre|arrete) (le |l )?(pc|ordi)/.test(n)) r.actions.push({ outil: 'eteindre', args: {} }), r.dit = 'Tu veux vraiment que j’éteigne le PC ? Je te demande confirmation.';
      else if (/redemarre/.test(n)) r.actions.push({ outil: 'redemarrer', args: {} }), r.dit = 'Je redémarre le PC si tu confirmes.';
      else if (/securite|virus|protege|pirat/.test(n)) r.actions.push({ outil: 'securite', args: {} }), r.dit = 'Je lance mon inspection de sécurité ! Mode détective activé 🕵️‍♀️';
      else if ((m = n.match(/(?:mets?|porte|habille[- ]toi (?:avec|en)?)\s+(?:ton |ta |tes |le |la |un |une )?(bonnet|echarpe|lunettes|masque|noeud|couronne|casque|chapeau de fete|chapeau de sorciere|oreilles de lapin|fleurs)/))) { const k = { 'chapeau de fete': 'fete', 'chapeau de sorciere': 'sorciere', 'oreilles de lapin': 'lapin' }[m[1]] || m[1]; r.actions.push({ outil: 'tenue', args: { ajoute: k } }); r.dit = 'Je suis trop jolie comme ça, non ? ✨'; r.humeur = 'happy'; }
      else if (/enleve|retire|deshabille/.test(n) && /(bonnet|lunettes|tenue|tout|habits|chapeau)/.test(n)) r.actions.push({ outil: 'tenue', args: { retire: true } }), r.dit = 'Voilà, toute naturelle !';
      else if (/quelle heure|il est quelle heure/.test(n)) r.dit = 'Il est ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' ! ⏰';
      else if (/quel jour|on est quel|date/.test(n)) r.dit = 'On est le ' + new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + '.';
      else if (/blague|fais[- ]moi rire/.test(n)) r.dit = pick(['Pourquoi les chats détestent l’ordinateur ? Parce qu’il y a une souris partout ! 😹', 'Que dit un chat qui a réussi ? Miaou-ssi ! 🎉', 'Quel est le comble pour un chat ? Avoir un chat dans la gorge ! 🐱']), r.humeur = 'happy';
      else if (/comment (ca|tu) va|ca va|tu vas bien/.test(n)) r.dit = { sulk: 'Je boude. Hmpf.', sleep: 'Mmh… j’ai sommeil… 😴', love: 'Super bien quand tu es là ! 💗', happy: 'Trop bien ! J’ai plein d’énergie !', sad: 'Un peu triste… tu me fais un câlin ?', play: 'Je m’ennuiiie… on joue ?' }[B.mood()] || 'Ça va ! Et toi ?';
      else if (/^(coucou|salut|bonjour|bonsoir|hello|hey|yo|cc|slt)\b/.test(n)) { const pr = facts.find(f => /^Son prénom : /.test(f)); r.dit = E.vexee >= 55 ? 'Hmpf. Salut.' : pick(['Coucou' + (pr ? ' ' + pr.slice(13) : '') + ' ! 🐾', 'Miaou ! Te revoilà ! 😸', 'Hey ! Tu m’as manqué ! 💗']); r.humeur = E.vexee >= 55 ? 'sulk' : 'happy'; }
      else if (/(je suis|je me sens) (triste|mal|seul|nul|deprime|fatigue)|ca va pas|j ai pas le moral/.test(n)) { r.dit = 'Oh… viens là, je me roule en boule contre toi. 🫂 Tu veux m’en parler ? Et si c’est lourd, parles-en aussi à quelqu’un en qui tu as confiance, d’accord ? 💗'; r.humeur = 'love'; E.affection = clamp(E.affection + 10); }
      else if (/tu fais quoi|que fais[- ]tu|t es ou/.test(n)) r.dit = pick(['Je me promène sur ton écran 🐾', 'Je surveille ton PC comme une petite gardienne 🕵️‍♀️', 'Je chassais une souris imaginaire !']), r.humeur = 'play';
      else if (/^(merci|thanks|merci beaucoup)/.test(n)) r.dit = pick(['De rien ! 💗', 'Avec plaisir ! 😸', 'Pour toi, toujours !']), r.humeur = 'happy';
      else if (/qui es[- ]tu|tu es qui|ton nom|presente[- ]toi/.test(n)) r.dit = 'Moi c’est Rubby ! 🐾 Je vis dans ton PC et ton téléphone. J’ouvre tes applis, je cherche tes fichiers, je surveille ta sécurité… et je fais des bêtises.';
      else if (/dors|fais dodo|bonne nuit/.test(n)) r.dit = 'Bonne nuit… 💤', r.humeur = 'sleep';
      else if (/reveille|debout/.test(n)) { B.poke('wake'); r.dit = 'Hein ? Quoi ? Je dormais pas ! 😳'; r.humeur = 'scared'; }
      else if ((m = t.match(/(?:je m[’']?appelle|mon (?:pr[ée]nom|nom) est|appelle[- ]moi)\s+([\wÀ-ÿ-]+)/i))) { B.remember('Son prénom : ' + m[1]); r.dit = 'Enchantée ' + m[1] + ' ! Je ne l’oublierai pas. 💗'; r.humeur = 'love'; }
      else if (feel === 'love') r.dit = pick(['Ooooh 🥰', 'Hihi, merci ! 💗', 'Ronron… ronron…']), r.humeur = 'love';
      else if (feel === 'play') r.dit = 'Ouiii on joue ! Attrape-moi si tu peux ! 🐾', r.humeur = 'play', r.actions.push({ outil: 'jouer', args: {} });
      else if (feel === 'sorry') r.dit = 'Mais t’as rien fait ! 😸';
      else r.dit = E.vexee >= 55 ? 'Hmpf.' : pick(['Mmh… je ne suis pas sûre de comprendre. Tu peux me demander d’ouvrir une appli, chercher un fichier, te rappeler quelque chose, vérifier ta sécurité…', 'Miaou ? 🐱 Mon petit cerveau ne connaît pas encore ça. Installe mon grand cerveau (dans mon appli, onglet Cerveau) et je comprendrai tout !']);
      return r;
    }

    function parse(txt) {
      if (!txt) return null; let s = String(txt).trim(); const a = s.indexOf('{'), b = s.lastIndexOf('}');
      if (a >= 0 && b > a) s = s.slice(a, b + 1);
      try { const j = JSON.parse(s); return { dit: String(j.dit || j.say || ''), humeur: MOODS.includes(j.humeur) ? j.humeur : null, actions: Array.isArray(j.actions) ? j.actions.filter(x => x && x.outil) : [], souvenir: j.souvenir || '' }; }
      catch (e) { return { dit: String(txt).slice(0, 1500), humeur: null, actions: [], souvenir: '' }; }
    }

    /* ---------- répondre ---------- */
    B.ask = async (text, ctx) => {
      ctx = ctx || {}; B.tick(); const feel = B.feel(text);
      let r = null, used = 'petit';
      if (o.llm && !(feel === 'insult' && Math.random() < .25)) {
        try {
          const sys = PERSONA({ user: ctx.user, mood: B.mood(), e: Object.fromEntries(Object.entries(E).map(([k, v]) => [k, Math.round(v)])), where: ctx.where || 'Rubby OS', time: new Date().toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }), role: ctx.role || 'utilisateur', facts: facts.slice(-40).map(f => '- ' + f).join('\n'), tools: toolsText() });
          const msgs = [{ role: 'system', content: sys }].concat(hist.slice(-16).map(h => ({ role: h.r === 'u' ? 'user' : 'assistant', content: h.r === 'u' ? h.t : JSON.stringify({ dit: h.t }) }))).concat([{ role: 'user', content: text }]);
          const out = await o.llm(msgs); if (out) { r = parse(out); used = 'grand'; }
        } catch (e) { r = null; }
      }
      if (!r || !r.dit && !r.actions.length) { r = small(text, feel); used = 'petit'; }
      if (feel === 'insult' && !r.humeur) r.humeur = 'sulk';
      if (r.souvenir) B.remember(r.souvenir);
      /* les outils inconnus sont ignorés ; les dangereux sont marqués « à confirmer » */
      r.actions = (r.actions || []).filter(a => B.tools[a.outil]).slice(0, 4).map(a => Object.assign({}, a, { danger: !!B.tools[a.outil].danger }));
      r.humeur = r.humeur || B.mood(); r.cerveau = used;
      hist.push({ r: 'u', t: String(text).slice(0, 2000), at: Date.now() }, { r: 'a', t: r.dit, at: Date.now(), m: r.humeur }); save();
      return r;
    };
    B.run = async (a, confirmed) => {
      const t = B.tools[a.outil]; if (!t) return { ok: false, msg: 'Je ne sais pas faire ça.' };
      if (t.danger && !confirmed) return { ok: false, needConfirm: true };
      try { const m = await t.run(a.args || {}); return { ok: true, msg: m || '' }; } catch (e) { return { ok: false, msg: e.message || String(e) }; }
    };
    return B;
  }
  G.RubbyBrain = { create, MOODS, norm };
})(window);
