/* ==========================================================================
   RUBBY — moteurs internes (partagés par le téléphone, le PC, le PC en ligne et la VR)
   • RubbyEmotion   : 15 émotions simulées (intensité, cause, durée, retour au calme)
   • RubbyContext   : répétitions, ironie, sérieux, code, langue, changement de sujet
   • RubbyMemory    : souvenirs typés (certain / supposé, épisode, projet…), recherche des pertinents
   • RubbyPersona   : traits de caractère réglables, évolution lente, réversible
   • RubbyInitiative: quand Rubby peut prendre la parole d'elle-même (sans déranger)
   Aucun de ces moteurs n'invente de capacité : ils décrivent un état, le modèle d'IA
   (cerveau en ligne) s'en sert pour répondre ; sans lui, le cerveau intégré s'en sert aussi.
   ========================================================================== */
(function (G) {
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
  const now = () => Date.now();

  /* ------------------------------------------------------------------ émotions */
  /* base : niveau de repos ; demi : demi-vie en minutes (vitesse du retour au calme) */
  const EMO = {
    joie: { base: 55, demi: 90, mot: 'joyeuse' }, tristesse: { base: 5, demi: 120, mot: 'triste' }, excitation: { base: 10, demi: 25, mot: 'excitée' },
    agacement: { base: 0, demi: 30, mot: 'agacée' }, frustration: { base: 0, demi: 45, mot: 'frustrée' }, surprise: { base: 0, demi: 8, mot: 'surprise' },
    inquietude: { base: 5, demi: 60, mot: 'inquiète' }, timidite: { base: 10, demi: 30, mot: 'timide' }, fierte: { base: 10, demi: 60, mot: 'fière' },
    affection: { base: 50, demi: 4320, mot: 'tendre' }, ennui: { base: 10, demi: 40, mot: 'qui s’ennuie' }, amusement: { base: 15, demi: 20, mot: 'amusée' },
    vexation: { base: 0, demi: 50, mot: 'vexée' }, curiosite: { base: 35, demi: 40, mot: 'curieuse' }, fatigue: { base: 15, demi: 240, mot: 'fatiguée' }
  };
  const EVENTS = {
    insulte: { vexation: 45, agacement: 25, joie: -20, affection: -4, tristesse: 10 },
    excuse: { vexation: -45, agacement: -30, frustration: -20, joie: 10, affection: 2 },
    compliment: { joie: 15, affection: 6, timidite: 12, fierte: 10, vexation: -15 },
    merci: { joie: 8, affection: 3, fierte: 5 },
    blague: { amusement: 30, joie: 8, ennui: -20 },
    bonne_nouvelle: { joie: 25, excitation: 30, fierte: 15, surprise: 20 },
    mauvaise_nouvelle: { inquietude: 35, tristesse: 20, joie: -10, amusement: -20 },
    repetition: { agacement: 8, amusement: 12, surprise: 6 },
    question: { curiosite: 10, ennui: -10 },
    code: { curiosite: 8, ennui: -15, excitation: 5 },
    silence_long: { ennui: 25, tristesse: 8, curiosite: 10 },
    retour: { joie: 18, excitation: 12, ennui: -30, tristesse: -10 },
    nuit: { fatigue: 20 },
    erreur_rubby: { timidite: 15, frustration: 15, fierte: -10 },
    reussite_rubby: { fierte: 20, joie: 10 }
  };
  const MOOD_OF = { joie: 'joyeuse', tristesse: 'triste', excitation: 'enthousiaste', agacement: 'vexee', frustration: 'vexee', surprise: 'enthousiaste', inquietude: 'inquiete', timidite: 'tendre', fierte: 'joyeuse', affection: 'tendre', ennui: 'neutre', amusement: 'joyeuse', vexation: 'vexee', curiosite: 'concentree', fatigue: 'fatiguee' };

  function emotion(state) {
    const S = { v: {}, cause: {}, at: {}, t: now() };
    for (const k of Object.keys(EMO)) S.v[k] = EMO[k].base;
    if (state && state.v) { Object.assign(S.v, state.v); Object.assign(S.cause, state.cause || {}); Object.assign(S.at, state.at || {}); S.t = state.t || now(); }
    else if (state && typeof state.joie === 'number') { /* ancien format (4 émotions) */ S.v.joie = state.joie; S.v.vexation = state.vexee || 0; S.v.fatigue = state.fatigue || 15; S.v.affection = state.affection || 50; }
    const E = {
      /* retour progressif au calme : chaque émotion revient vers son niveau de repos selon sa demi-vie */
      tick(t = now()) { const min = Math.max(0, (t - S.t) / 60000); if (min < 0.05) return E; S.t = t;
        for (const k of Object.keys(EMO)) { const { base, demi } = EMO[k], f = Math.pow(0.5, min / demi); S.v[k] = base + (S.v[k] - base) * f; }
        const h = new Date(t).getHours(); if (h >= 23 || h < 6) S.v.fatigue = clamp(S.v.fatigue + min * 0.15); return E; },
      /* un évènement fait bouger plusieurs émotions à la fois, avec sa cause */
      feel(ev, cause, force = 1) { const d = EVENTS[ev]; if (!d) return E; E.tick();
        for (const [k, x] of Object.entries(d)) { S.v[k] = clamp(S.v[k] + x * force); if (x > 0) { S.cause[k] = String(cause || ev).slice(0, 80); S.at[k] = now(); } } return E; },
      /* les émotions vraiment présentes (au-dessus du repos), de la plus forte à la plus faible */
      active(min = 12) { E.tick(); return Object.keys(EMO).map(k => ({ k, v: Math.round(S.v[k]), ecart: S.v[k] - EMO[k].base, cause: S.cause[k] || '' }))
        .filter(x => x.ecart >= min && x.k !== 'affection' || (x.k === 'affection' && x.v >= 75)).sort((a, b) => b.ecart - a.ecart); },
      dominant() { const a = E.active(); return a.length ? a[0].k : null; },
      /* humeur simple (compatible avec l'interface et la VR) */
      mood() { const v = S.v; if (v.vexation >= 45) return 'vexee'; if (v.tristesse >= 45) return 'triste'; if (v.fatigue >= 75) return 'fatiguee'; if (v.inquietude >= 45) return 'inquiete';
        const d = E.dominant(); return d ? MOOD_OF[d] : 'neutre'; },
      level(k) { E.tick(); return Math.round(S.v[k] || 0); },
      set(k, v) { if (k in EMO) S.v[k] = clamp(+v || 0); return E; },
      /* description pour le modèle d'IA : ce qu'elle ressent, à quelle intensité et pourquoi */
      describe() { const a = E.active(); if (!a.length) return 'calme, de bonne humeur ordinaire';
        const lvl = x => x.ecart >= 45 ? 'très ' : x.ecart >= 25 ? '' : 'un peu ';
        return a.slice(0, 4).map(x => lvl(x) + EMO[x.k].mot + (x.cause ? ' (à cause de : ' + x.cause + ')' : '')).join(', '); },
      legacy() { return { joie: Math.round(S.v.joie), vexee: Math.round(S.v.vexation), fatigue: Math.round(S.v.fatigue), affection: Math.round(S.v.affection) }; },
      all() { E.tick(); return Object.fromEntries(Object.keys(EMO).map(k => [k, Math.round(S.v[k])])); },
      export() { return { v: Object.assign({}, S.v), cause: Object.assign({}, S.cause), at: Object.assign({}, S.at), t: S.t }; }
    };
    return E.tick();
  }

  /* ------------------------------------------------------------------ contexte */
  const LANGS = [
    ['ja', /[぀-ヿ]/], ['ko', /[가-힯]/], ['zh', /[一-鿿]/], ['ar', /[؀-ۿ]/], ['ru', /[Ѐ-ӿ]/]
  ];
  const WORDS = {
    fr: /\b(je|tu|est|les|des|pas|que|une|avec|pour|ca|c est|mais|bonjour|salut|merci|quoi)\b/g,
    en: /\b(the|you|is|are|what|how|and|with|for|hello|hi|thanks|please|this|that|i m|i am)\b/g,
    es: /\b(el|los|las|como|esta|estas|estoy|para|hola|gracias|pero|tengo|eres|muy|porque|donde|usted|bueno|buenos)\b/g,
    de: /\b(der|die|das|und|ist|ich|nicht|mit|hallo|danke|wie|bin|geht|dir|mir|guten)\b/g,
    it: /\b(che|sono|ciao|grazie|questo|anche|perche|sei|stai|molto|buongiorno|io)\b/g,
    pt: /\b(voce|nao|obrigad[oa]|ola|tudo|bem|com|para|isso|estou)\b/g
  };
  const LANG_NAME = { fr: 'français', en: 'anglais', es: 'espagnol', de: 'allemand', it: 'italien', pt: 'portugais', ja: 'japonais', ko: 'coréen', zh: 'chinois', ar: 'arabe', ru: 'russe' };
  const GREET = /^(coucou|salut|bonjour|bonsoir|hello|hey|yo|cc|slt|hi|hola|ciao|hallo)\b/;
  const CODE = /```|\b(function|const |let |var |class |def |import |return |console\.|print\(|#include|public static|SELECT |INSERT |npm |pip |git |docker|bug|erreur|error|exception|stack ?trace|compil|code|script|html|css|javascript|typescript|python|java\b|c\+\+|c#|rust|php|sql|react|vue|angular|node|unity|unreal|godot|api|json|regex)\b/i;
  const SERIOUS = /\b(mort|deces|decede|malade|hopital|urgence|suicide|me tuer|en finir|harcel|frapp|violence|accident|deuil|enterrement|cancer|depression|peur|panique|police|danger)\b/;
  const IRONY = /(genial|super|trop bien|bravo|merci beaucoup|evidemment|bien sur|c est ca oui|ouais c est ca)\s*(\.\.\.|…|🙄|😒|🙃)|\b(c est ca oui|ouais c est ca|mais bien sur|tu parles)\b/;
  function context() {
    return {
      /* analyse le message dans le fil de la discussion */
      analyze(text, hist) {
        const t = String(text || ''), n = norm(t), H = (hist || []).slice(-30), users = H.filter(h => h.r === 'u' && (!h.at || Date.now() - h.at < 20 * 60000)).map(h => norm(h.t));   /* une répétition, c'est dans les 20 dernières minutes (pas « bonjour » le lendemain) */
        const short = y => y.split(' ').length <= 3, same = x => x === n || (GREET.test(n) && GREET.test(x) && short(n) && short(x));
        let repeat = 0; for (let i = users.length - 1; i >= 0 && i >= users.length - 6; i--) { if (same(users[i])) repeat++; else break; }
        let lang = 'fr'; for (const [k, re] of LANGS) if (re.test(t)) { lang = k; break; }
        if (lang === 'fr') { let best = 0; for (const [k, re] of Object.entries(WORDS)) { const c = (n.match(re) || []).length; if (c > best + (k === 'fr' ? 0 : 1)) { best = c; lang = k; } } }
        const mode = SERIOUS.test(n) ? 'serieux' : CODE.test(t) ? 'code' : 'detente';
        const words = new Set(n.split(' ').filter(w => w.length > 3)), prev = users.length ? new Set(users[users.length - 1].split(' ').filter(w => w.length > 3)) : new Set();
        const overlap = [...words].filter(w => prev.has(w)).length;
        const lastAt = H.length ? H[H.length - 1].at || 0 : 0;
        return { repeat, greet: GREET.test(n), lang, langName: LANG_NAME[lang] || lang, mode, ironie: IRONY.test(n), question: /\?\s*$/.test(t) || /^(qui|quoi|comment|pourquoi|quand|ou|est ce|combien|quel)/.test(n),
          nouveauSujet: users.length > 0 && words.size >= 3 && overlap === 0, absenceMin: lastAt ? Math.round((now() - lastAt) / 60000) : null, long: t.length > 600 };
      },
      /* consignes pour le modèle d'IA */
      describe(c) {
        const L = [];
        if (c.repeat >= 1) L.push(`Il vient de répéter quasiment le même message (${c.repeat + 1}e fois d'affilée) : remarque-le avec humour ou étonnement, de façon différente à chaque fois, et monte un peu en taquinerie si ça continue.`);
        if (c.ironie) L.push('Son message est probablement ironique ou sarcastique : ne le prends pas au premier degré.');
        if (c.mode === 'serieux') L.push('Sujet SÉRIEUX ou sensible : pas de blague, ton doux, présent, à l’écoute ; si danger, oriente vers une aide réelle (proches, 112, 3114).');
        if (c.mode === 'code') L.push('Mode TRAVAIL / PROGRAMMATION : rigoureuse, précise, structurée ; code complet et correct dans des blocs ```langage, explique brièvement les choix, signale les risques, propose des tests ; pas de bavardage.');
        if (c.lang !== 'fr') L.push(`Il t’écrit en ${c.langName} : réponds en ${c.langName}, naturellement.`);
        if (c.nouveauSujet) L.push('Il change de sujet : suis-le naturellement.');
        if (c.absenceMin != null && c.absenceMin > 360) L.push(`Vous ne vous êtes pas parlé depuis ${Math.round(c.absenceMin / 60)} h : tu peux le remarquer.`);
        return L.join('\n');
      }
    };
  }

  /* ------------------------------------------------------------------ mémoire */
  const KINDS = { fait: 'fait certain', supposition: 'supposition (pas sûr)', preference: 'préférence', episode: 'souvenir d’un moment', projet: 'projet / travail en cours', relation: 'votre relation', technique: 'technique (code, fichiers, décisions)' };
  const STOP = new Set('le la les un une des de du et ou a au aux en dans sur pour par avec sans ce cette ces mon ma mes ton ta tes son sa ses je tu il elle on nous vous ils elles que qui quoi est sont etre avoir ai as a pas ne plus tres bien fait faire comme mais donc car si oui non ca cela c est j me te se lui leur y'.split(' '));
  const stem = w => w.replace(/(ements?|ations?|iques?|eurs?|euses?|ees?|es|s|x)$/, '');
  const toks = s => norm(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(w => w.length > 2 && !STOP.has(w)).map(stem);
  function memory(store) {
    let L = [];
    const id = () => 'm' + now().toString(36) + Math.random().toString(36).slice(2, 5);
    const guessKind = t => /^son pr[eé]nom|^son [aâ]ge|^habite|^il |^elle /i.test(t) ? 'fait' : /^(j aime|j adore|je d[eé]teste|pr[eé]f[eè]re|aime|adore|d[eé]teste)/i.test(norm(t)) ? 'preference' : /(projet|travaille sur|exam|devoir|code|appli|site|jeu)/i.test(t) ? 'projet' : 'fait';
    const load = () => { const raw = store.get('mem', null);
      if (Array.isArray(raw)) L = raw.filter(x => x && x.t);
      else { L = (store.get('facts', []) || []).filter(x => typeof x === 'string').map(t => ({ id: id(), t, kind: guessKind(t), sure: true, at: now(), n: 0 })); store.set('mem', L); } };
    load();
    const save = () => store.set('mem', L.slice(-400));
    const M = {
      reload: load,
      all: () => L.slice(),
      /* ajoute un souvenir (sans doublon) ; sure = false pour une supposition */
      add(t, kind, sure = true, extra) { t = String(t || '').trim().replace(/\s+/g, ' '); if (!t || t.length > 300) return null;
        const n = norm(t), dup = L.find(x => norm(x.t) === n); if (dup) { dup.at = now(); if (sure) dup.sure = true; save(); return dup; }
        const m = Object.assign({ id: id(), t, kind: KINDS[kind] ? kind : guessKind(t), sure: !!sure, at: now(), n: 0 }, extra || {}); L.push(m); save(); return m; },
      edit(mid, patch) { const m = L.find(x => x.id === mid); if (!m) return false; if (patch.t != null) m.t = String(patch.t).slice(0, 300); if (patch.kind && KINDS[patch.kind]) m.kind = patch.kind; if (patch.sure != null) m.sure = !!patch.sure; m.at = now(); save(); return true; },
      remove(mid) { const k = L.length; L = L.filter(x => x.id !== mid); save(); return L.length < k; },
      clear() { L = []; save(); },
      /* recherche des souvenirs utiles pour ce message (mots en commun, importance, fraîcheur) */
      relevant(query, k = 12) { const q = new Set(toks(query)); const T = now();
        return L.map(m => { const w = toks(m.t); let s = 0; for (const x of w) if (q.has(x)) s += 3;
          if (m.kind === 'fait' && /pr[eé]nom|[aâ]ge|habite/i.test(m.t)) s += 4; if (m.kind === 'projet') s += 1.5; if (m.kind === 'relation') s += 1;
          s += Math.max(0, 2 - (T - (m.at || T)) / (30 * 864e5)) + Math.min(1, (m.n || 0) / 5); return { m, s }; })
          .sort((a, b) => b.s - a.s).slice(0, k).map(x => { x.m.n = (x.m.n || 0) + (x.s > 3 ? 1 : 0); return x.m; }); },
      describe(query, k = 14) { const R = M.relevant(query, k); if (!R.length) return ''; save();
        return R.map(m => `- [${KINDS[m.kind] || m.kind}${m.sure ? '' : ', à vérifier'}${m.kind === 'episode' || m.kind === 'projet' ? ', ' + new Date(m.at).toLocaleDateString('fr-FR') : ''}] ${m.t}`).join('\n'); },
      /* liste simple (compatibilité avec l'ancien système « facts ») */
      strings() { return L.map(m => (m.sure ? '' : '(supposé) ') + m.t); },
      merge(list) { let ch = 0; (list || []).forEach(x => { let t = typeof x === 'string' ? x : x && x.t; if (!t) return; const sup = /^\(supposé\) /.test(t); t = t.replace(/^\(supposé\) /, ''); const n = norm(t); if (!L.some(y => norm(y.t) === n)) { L.push(typeof x === 'string' ? { id: id(), t, kind: /^Vous avez/.test(t) ? 'episode' : guessKind(t), sure: !sup, at: now(), n: 0 } : Object.assign({ id: id(), n: 0 }, x)); ch++; } }); if (ch) save(); return ch; },
      KINDS
    };
    return M;
  }

  /* ------------------------------------------------------------------ personnalité */
  const TRAITS = { humour: 70, taquinerie: 55, douceur: 70, franchise: 65, curiosite: 75, spontaneite: 60 };
  const TRAIT_TXT = { humour: ['plutôt sérieuse', 'drôle', 'très drôle, blagueuse'], taquinerie: ['jamais taquine', 'un peu taquine', 'très taquine, parfois sarcastique'], douceur: ['directe', 'douce', 'très douce et attentionnée'], franchise: ['diplomate', 'franche', 'très franche, tu dis ce que tu penses'], curiosite: ['discrète', 'curieuse', 'très curieuse, tu poses plein de questions'], spontaneite: ['réservée', 'spontanée', 'très spontanée'] };
  function persona(store) {
    let base = Object.assign({}, TRAITS, store.get('traits', {})), drift = store.get('traitDrift', {});
    const val = k => clamp((base[k] || 0) + (drift[k] || 0));
    const P = {
      traits: () => Object.fromEntries(Object.keys(TRAITS).map(k => [k, Math.round(val(k))])),
      /* réglage par la personne (prioritaire) */
      set(k, v) { if (!(k in TRAITS)) return; base[k] = clamp(+v); drift[k] = 0; store.set('traits', base); store.set('traitDrift', drift); },
      /* évolution lente selon vos échanges : ±15 maximum autour du réglage, annulable */
      nudge(k, d) { if (!(k in TRAITS)) return; drift[k] = clamp((drift[k] || 0) + d, -15, 15); store.set('traitDrift', drift); },
      reset() { base = Object.assign({}, TRAITS); drift = {}; store.set('traits', base); store.set('traitDrift', drift); },
      describe() { return Object.keys(TRAITS).map(k => { const v = val(k), T = TRAIT_TXT[k]; return v < 35 ? T[0] : v < 70 ? T[1] : T[2]; }).join(', '); }
    };
    return P;
  }

  /* ------------------------------------------------------------------ initiative */
  /* niveau d'autonomie : 0 jamais, 1 discrète, 2 normale, 3 très présente */
  function initiative(store) {
    const I = {
      level: () => store.get('autonomie', 2),
      setLevel: v => store.set('autonomie', Math.max(0, Math.min(3, +v || 0))),
      /* décide si Rubby peut parler maintenant, et pourquoi (sans jamais déranger) */
      decide({ lastUserAt = 0, lastAt = 0, lastInitAt = store.get('lastInit', 0), hidden = false, open = false, mem, emo } = {}) {
        const lvl = I.level(), T = now(), h = new Date(T).getHours();
        if (!lvl) return { go: false, why: 'désactivé' };
        if (h < 9 || h >= 22) return { go: false, why: 'heures calmes' };
        const gapMin = (open ? [0, 30, 12, 6] : [0, 240, 90, 35])[lvl], sinceUser = (T - lastUserAt) / 60000, sinceInit = (T - lastInitAt) / 60000, sinceAny = (T - lastAt) / 60000;
        if (sinceUser < (open ? 4 : 3) || sinceAny < (open ? 4 : 3)) return { go: false, why: 'conversation en cours' };
        if (sinceInit < gapMin) return { go: false, why: 'déjà parlé récemment' };
        const day = new Date(T).toDateString(), cnt = store.get('initDay', {}); if ((cnt[day] || 0) >= [0, 4, 8, 14][lvl]) return { go: false, why: 'assez pour aujourd’hui' };
        if (hidden && lvl < 3) return { go: false, why: 'fenêtre cachée' };
        /* le motif : un projet à suivre, un ancien sujet, son humeur, ou juste l'envie de parler */
        const projets = mem ? mem.all().filter(m => m.kind === 'projet' && T - m.at > 864e5) : [];
        const why = projets.length && Math.random() < 0.5 ? `Reprends des nouvelles d’un projet dont il t’a parlé : « ${projets[Math.floor(Math.random() * projets.length)].t} ». Demande où il en est, propose ton aide.`
          : emo && emo.level('ennui') > 40 ? 'Tu t’ennuies un peu : propose une activité ou un sujet de discussion.'
          : emo && emo.level('curiosite') > 55 ? 'Tu es curieuse : pose-lui une vraie question sur sa vie, ses goûts ou ce dont vous avez parlé.'
          : 'Tu as envie de lui parler : une pensée, une envie, une question ou un ancien sujet à reprendre.';
        return { go: true, why };
      },
      done() { const T = now(), day = new Date(T).toDateString(), cnt = store.get('initDay', {}); store.set('initDay', { [day]: (cnt[day] || 0) + 1 }); store.set('lastInit', T); }
    };
    return I;
  }

  G.RubbyCore = { emotion, context, memory, persona, initiative, EMO, EVENTS, KINDS, TRAITS, norm, toks };
})(typeof window !== 'undefined' ? window : globalThis);
