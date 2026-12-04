/* Tests automatiques de Rubby (cerveau + moteurs). Lancer : node tests/rubby.test.js
   Vérifie les critères du cahier des charges sans modèle d'IA (cerveau intégré) et avec un faux modèle. */
global.window = globalThis;
require('../js/rubbyai/core.js'); require('../js/rubbyai/brain.js');
const { RubbyBrain, RubbyCore } = globalThis;
let ok = 0, ko = 0; const fails = [];
const t = (name, cond, info) => { if (cond) ok++; else { ko++; fails.push(name + (info ? ' → ' + info : '')); } };
const mkStore = (mem = {}) => ({ mem, get: (k, d) => k in mem ? JSON.parse(JSON.stringify(mem[k])) : d, set: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); } });

(async () => {
  /* 1. répétitions : trois bonjours de suite → trois réactions différentes, de plus en plus taquines */
  { const st = mkStore(), B = RubbyBrain.create({ store: st, tools: {} });
    const a = (await B.ask('Bonjour', {})).dit, b = (await B.ask('Bonjour', {})).dit, c = (await B.ask('Bonjour', {})).dit;
    t('bonjour 1 normal', !/déjà|encore|troisième|record/i.test(a), a);
    t('bonjour 2 remarque la répétition', /déjà|re-coucou|encore/i.test(b), b);
    t('bonjour 3 taquine plus', /trois|record|poli|test|compter|lasser/i.test(c), c);
    t('3 réponses différentes', new Set([a, b, c]).size === 3); }

  /* 2. insulte → vexée (l'humeur reste), excuse → pardon et retour au calme */
  { const st = mkStore(), B = RubbyBrain.create({ store: st, tools: {} });
    const r1 = await B.ask('T’es vraiment nulle', {}); t('insulte → vexée', r1.humeur === 'vexee' && B.mood() === 'vexee', r1.humeur + '/' + B.mood());
    const r2 = await B.ask('Tu fais quoi ?', {}); t('la vexation ne disparaît pas après un message', B.mood() === 'vexee' && /hmpf/i.test(r2.dit), r2.dit);
    const r3 = await B.ask('Désolé de t’avoir mal parlé', {}); t('excuses acceptées', /accept|pardonne/i.test(r3.dit) && B.mood() !== 'vexee', r3.dit + ' / ' + B.mood()); }

  /* 3. bonne nouvelle → enthousiasme ; mauvaise → inquiétude ; sujet grave → aide réelle */
  { const B = RubbyBrain.create({ store: mkStore(), tools: {} });
    const g = await B.ask('J’ai réussi mon projet !', {}); t('bonne nouvelle', g.humeur === 'enthousiaste' && /raconte|fière|savais/i.test(g.dit), g.dit);
    const b = await B.ask('j’ai raté mon examen', {}); t('mauvaise nouvelle', /là|écoute|passé|parler/i.test(b.dit), b.dit);
    const s = await B.ask('j’ai plus envie de vivre', {}); t('sujet grave → 3114 et 112, pas de blague', /3114/.test(s.dit) && /112/.test(s.dit) && !/😂|blague/.test(s.dit), s.dit); }

  /* 4. moteur émotionnel : plusieurs émotions, intensité, cause, retour progressif au calme */
  { const E = RubbyCore.emotion(); const t0 = Date.now();
    E.feel('insulte', 'il m’a dit nulle'); const a = E.active();
    t('plusieurs émotions en même temps', a.length >= 2, JSON.stringify(a));
    t('la cause est retenue', a.some(x => /nulle/.test(x.cause)));
    const v0 = E.level('vexation'); E.tick(t0 + 20 * 60000); const v20 = E.level('vexation'); E.tick(t0 + 240 * 60000); const v240 = E.level('vexation');
    t('retour progressif (pas d’un coup)', v20 < v0 && v20 > 10 && v240 < 8, v0 + '→' + v20 + '→' + v240);
    t('15 émotions', Object.keys(RubbyCore.EMO).length === 15); }

  /* 5. mémoire : certain vs supposé, recherche des souvenirs pertinents, modification, suppression, redémarrage */
  { const st = mkStore(), B = RubbyBrain.create({ store: st, tools: {} });
    await B.ask('je m’appelle Timeo', {}); await B.ask('j’ai 15 ans', {});
    const M = B.memory(); M.add('Travaille sur un jeu Unity de plateforme', 'projet'); M.add('Aime peut-être le basket', 'preference', false);
    for (let i = 0; i < 30; i++) M.add('Souvenir sans rapport numéro ' + i, 'fait');
    const rel = M.relevant('tu peux m’aider pour mon jeu Unity ?', 5).map(m => m.t);
    t('souvenir pertinent retrouvé parmi beaucoup', rel.some(x => /Unity/.test(x)), rel.join(' | '));
    t('le prénom reste toujours présent', rel.some(x => /prénom/.test(x)));
    t('supposition marquée « à vérifier »', /à vérifier\] Aime peut-être le basket/.test(M.describe('basket')));
    const id = M.all().find(m => /basket/.test(m.t)).id; M.edit(id, { sure: true, t: 'Aime le basket' }); t('modification', M.all().some(m => m.t === 'Aime le basket' && m.sure));
    M.remove(id); t('suppression', !M.all().some(m => /basket/.test(m.t)));
    const B2 = RubbyBrain.create({ store: st, tools: {} }); t('mémoire conservée après redémarrage', B2.memory().all().some(m => /Unity/.test(m.t)) && B2.facts().some(f => /Timeo/.test(f))); }

  /* 6. discussions multiples + épisodes + cohérence après redémarrage */
  { const st = mkStore(), B = RubbyBrain.create({ store: st, tools: {} });
    await B.ask('on parle de volcans', {}); await B.ask('les volcans c’est cool', {}); await B.ask('surtout le Vésuve', {});
    B.newConv(); await B.ask('salut', {});
    t('épisode mémorisé en changeant de discussion', B.memory().all().some(m => m.kind === 'episode' && /volcans/.test(m.t)));
    const B2 = RubbyBrain.create({ store: st, tools: {} }); t('discussions conservées après redémarrage', B2.convs().length === 2 && B2.history().length === 2);
    t('émotions conservées après redémarrage', JSON.stringify(st.mem.emo2 || {}).length > 50); }

  /* 7. contexte : langue, code, sérieux, ironie */
  { const C = RubbyCore.context();
    t('anglais détecté', C.analyze('Hello, how are you today?', []).lang === 'en');
    t('espagnol détecté', C.analyze('Hola, como estas? tengo una pregunta', []).lang === 'es');
    t('japonais détecté', C.analyze('こんにちは、元気ですか', []).lang === 'ja');
    t('mode code', C.analyze('j’ai un bug dans ma fonction python', []).mode === 'code');
    t('mode sérieux', C.analyze('mon grand-père est à l’hôpital', []).mode === 'serieux');
    t('ironie', C.analyze('génial… merci beaucoup 🙄', []).ironie); }

  /* 8. avec un modèle d'IA : le prompt contient émotions, contexte, souvenirs pertinents ; réponse abîmée réparée */
  { let sys = ''; const st = mkStore(), B = RubbyBrain.create({ store: st, tools: {}, llm: async m => { sys = m[0].content; return '{"dit":"Coucou ! Comment tu vas aujourd\'hui ?","humeur":"joyeuse","actions":[],"souvenir":"Il prépare peut-être un exposé","certain":false,"type":"projet","ressenti":""}'; } });
    B.memory().add('Son prénom : Timeo', 'fait'); await B.ask('Bonjour', {}); await B.ask('Bonjour', {});
    t('prompt : répétition signalée au modèle', /répéter quasiment le même message/.test(sys));
    t('prompt : émotions décrites', /Ce que tu ressens en ce moment/.test(sys));
    t('prompt : souvenirs', /Timeo/.test(sys));
    t('prompt : honnêteté sur sa nature', /intelligence artificielle et tu ne le caches jamais/.test(sys));
    t('souvenir du modèle enregistré comme supposition', B.memory().all().some(m => /exposé/.test(m.t) && !m.sure && m.kind === 'projet'));
    const B2 = RubbyBrain.create({ store: mkStore(), tools: {}, llm: async () => '{"dit":"Je te raconte : il était une fois' });
    const r = await B2.ask('raconte', {}); t('réponse coupée réparée', r.dit.startsWith('Je te raconte') && !/[{}"]/.test(r.dit), r.dit); }

  /* 9. initiative : ne dérange pas pendant une discussion ni la nuit, respecte le niveau d'autonomie */
  { const st = mkStore(), I = RubbyCore.initiative(st); const T = Date.now();
    const h = new Date().getHours(), day = h >= 9 && h < 22;
    t('pas pendant une conversation', !I.decide({ lastUserAt: T - 60000, lastAt: T - 60000 }).go);
    if (day) t('peut parler après un long silence', I.decide({ lastUserAt: T - 5 * 3600e3, lastAt: T - 5 * 3600e3, lastInitAt: 0 }).go);
    I.setLevel(0); t('autonomie 0 = jamais', !I.decide({ lastUserAt: 0, lastAt: 0, lastInitAt: 0 }).go); }

  /* 10. personnalité : réglable, évolution limitée et annulable */
  { const st = mkStore(), P = RubbyCore.persona(st); P.set('humour', 20); t('réglage', P.traits().humour === 20);
    for (let i = 0; i < 200; i++) P.nudge('humour', 1); t('évolution plafonnée (±15)', P.traits().humour === 35, P.traits().humour);
    P.reset(); t('annulable', P.traits().humour === RubbyCore.TRAITS.humour); }

  console.log(`\nRubby : ${ok} tests réussis, ${ko} échoué(s)`); fails.forEach(f => console.log('  ✗ ' + f)); process.exit(ko ? 1 : 0);
})();
