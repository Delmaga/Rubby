/* ==========================================================================
   RUBBY — son propre cerveau (fait maison, sans service extérieur ni clé)
   1. Comprendre : elle compare ta phrase à des centaines de phrases qu'on lui
      a apprises (RUBBY_MIND_DATA), mot à mot ET morceau de mot à morceau de
      mot : elle comprend même avec des fautes, du SMS ou une autre tournure.
   2. Suivre la discussion : elle sait ce qu'elle vient de te demander, ce
      qu'elle t'a proposé, le jeu en cours, et répond en fonction.
   3. Répondre avec sa personnalité, ses goûts, son humeur et ce qu'elle sait
      de toi. Quand elle ne sait pas, elle le dit, ou elle va chercher.
   ========================================================================== */
(function (G) {
  const deDu = g => /^les /i.test(g) ? 'des ' + g.slice(4) : /^le /i.test(g) ? 'du ' + g.slice(3) : /^[aeiouyéèh]/i.test(g) ? 'd’' + g : 'de ' + g;
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, ' ').replace(/œ/g, 'oe');
  /* langage SMS / oral → mots complets */
  const SMS = [[/\bkeske\b|\bkes ke\b|\bqu est ce que\b|\bqu est ce qu\b/g, 'qu est ce que'], [/\bpk\b|\bpq\b|\bpkoi\b|\bpourkoi\b/g, 'pourquoi'], [/\bkoi\b|\bkwa\b/g, 'quoi'],
    [/\bc\b(?= (?!est\b))/g, 'c est'], [/\bcest\b/g, 'c est'], [/\bt\b(?= (?!es\b|as\b|a\b|ai\b|en\b|y\b|inquiete\b))/g, 't es'], [/\bjsp\b|\bjsais pas\b|\bchais pas\b/g, 'je sais pas'], [/\bstp\b|\bsvp\b|\bsil te plait\b|\bs il te plait\b/g, ''],
    [/\bbcp\b/g, 'beaucoup'], [/\bslt\b/g, 'salut'], [/\bcc\b/g, 'coucou'], [/\bbjr\b/g, 'bonjour'], [/\bmrc\b|\bmrci\b/g, 'merci'], [/\bjtm\b/g, 'je t aime'], [/\bjte\b/g, 'je te'], [/\bpt[\s-]?etre\b/g, 'peut etre'],
    [/\bdak\b|\bdac\b/g, 'd accord'], [/\bki\b/g, 'qui'], [/\bkel\b|\bkelle\b/g, 'quel'], [/\bkoman\b|\bkomment\b/g, 'comment'], [/\bdsl\b/g, 'desole'], [/\bjsuis\b|\bchui\b|\bchuis\b/g, 'je suis'], [/\bjai\b/g, 'j ai'], [/\bpr\b/g, 'pour'], [/\bqd\b/g, 'quand'], [/\bya\b/g, 'il y a'], [/\btkt\b/g, 't inquiete'], [/\bauj\b|\bajd\b/g, 'aujourd hui'], [/\bvrmt\b|\bvrm\b/g, 'vraiment'], [/\bmtn\b/g, 'maintenant'],
    [/\bdeg\b|\bdeug\b/g, 'degoute'], [/(?<![0-9] ?)\bg (?=[a-z]{3})/g, 'j ai '], [/\bj ai ([a-z]{2,})er\b/g, 'j ai $1e'], [/\bjpp\b/g, 'j en peux plus'], [/\bjme\b/g, 'je me'], [/\bjvais\b|\bjvai\b/g, 'je vais'], [/\bjveux\b/g, 'je veux'], [/\bjpeux\b/g, 'je peux'], [/\bjfais\b/g, 'je fais'], [/\bjcrois\b/g, 'je crois'], [/\bjsais\b/g, 'je sais'], [/\bjpense\b/g, 'je pense'], [/\bjcomprends\b|\bjcomprend\b/g, 'je comprends'], [/\bjaime\b/g, 'j aime'], [/\bjadore\b/g, 'j adore'],
    [/\bcv\b/g, 'ca va'], [/\btqt\b/g, 't inquiete'], [/\bwsh\b/g, 'wesh'], [/\bfrr\b|\bfrero\b/g, 'frere'], [/\bct\b/g, 'c etait'], [/\bpcq\b|\bpck\b|\bpsk\b|\bpask\b|\bpasq\b/g, 'parce que'], [/\btjr\b|\btjrs\b|\btjs\b/g, 'toujours'], [/\bojd\b|\baujourdhui\b/g, 'aujourd hui'], [/\boklm\b/g, 'tranquille'], [/\bvazy\b|\bvasy\b/g, 'vas y'], [/\bptdr\b|\bxptdr\b/g, 'mdr'], [/\bmm\b/g, 'meme'], [/\brn\b/g, 'rien'], [/\bbjr\b/g, 'bonjour']];
  const clean = s => { let n = ' ' + norm(s).replace(/([a-z])\1{2,}/g, '$1').replace(/[^a-z0-9?! ]/g, ' ').replace(/\s+/g, ' ') + ' '; for (const [re, to] of SMS) n = n.replace(re, to); return n.replace(/[?!]/g, ' ').replace(/\s+/g, ' ').trim(); };
  const NAME = /^(rubby|rubi|ruby|ma belle|ma rubby)\s+|\s+(rubby|rubi|ruby)$/g;
  const STOP = new Set('je j tu il elle on nous vous ils le la les l un une des de d du a au aux et ou en y ce c ca est es suis ai as a me m te t se s ma mon mes ta ton tes sa son ses que qu qui pour par avec dans sur pas ne n plus tres trop bien vraiment franchement juste un peu tout'.split(' '));
  function feats(text) {
    const n = clean(text).replace(NAME, ' ').trim(), w = n.split(' ').filter(Boolean), f = new Map();
    const add = (k, x) => f.set(k, (f.get(k) || 0) + x);
    w.forEach((x, i) => { const sw = STOP.has(x); add('w:' + x, sw ? .5 : 1.6); if (!sw && x.length > 4) add('s:' + x.slice(0, 5), 1.1); if (i) add('b:' + w[i - 1] + '_' + x, 1.3); const p = '^' + x + '$'; for (let j = 0; j + 3 <= p.length; j++) add('c:' + p.slice(j, j + 3), .35); });
    if (w.length === 1) add('seul:' + w[0], 1.5);   /* un seul mot (« oui », « bof »…) : c'est souvent tout le message */
    return f;
  }
  /* ---------------------------------------------------------------- comprendre */
  function index(data) {
    const ex = [], df = new Map();
    for (const [intent, L] of Object.entries(data || {})) for (const t of L) { const f = feats(t); if (!f.size) continue; ex.push({ intent, f, t }); for (const k of f.keys()) df.set(k, (df.get(k) || 0) + 1); }
    const N = ex.length || 1, idf = k => Math.log(1 + N / (1 + (df.get(k) || 0)));
    const vec = f => { const v = new Map(); let s = 0; for (const [k, x] of f) { const y = (1 + Math.log(x)) * idf(k); v.set(k, y); s += y * y; } s = Math.sqrt(s) || 1; for (const k of v.keys()) v.set(k, v.get(k) / s); return v; };
    ex.forEach(e => { e.v = vec(e.f); });
    const inv = new Map(); ex.forEach((e, i) => { for (const [k, y] of e.v) { if (!inv.has(k)) inv.set(k, []); inv.get(k).push([i, y]); } });
    /* 2e façon de comprendre : un modèle statistique (Bayes) qui apprend quels mots comptent pour chaque intention */
    const CL = [...new Set(ex.map(e => e.intent))], cnt = new Map(), tot = new Map(), V = df.size || 1, A = .25;
    for (const e of ex) { const c = cnt.get(e.intent) || new Map(); for (const [k, y] of e.v) c.set(k, (c.get(k) || 0) + y); cnt.set(e.intent, c); }
    for (const [c, m] of cnt) { let t = 0; for (const y of m.values()) t += y; tot.set(c, t); }
    const bayes = v => { const L = CL.map(c => { const m = cnt.get(c), t = tot.get(c); let s = 0; for (const [k, y] of v) if (df.has(k)) s += y * Math.log(((m.get(k) || 0) + A) / (t + A * V)); return [c, s]; });
      const mx = Math.max(...L.map(x => x[1])); let z = 0; const P = L.map(([c, s]) => { const e = Math.exp((s - mx) * 6); z += e; return [c, e]; }); return new Map(P.map(([c, e]) => [c, e / z])); };
    return {
      size: N,
      /* les intentions les plus probables, avec un score de 0 à 1 */
      classify(text, only) {
        const q = vec(feats(text)), sc = new Float32Array(ex.length);
        for (const [k, y] of q) { const L = inv.get(k); if (L) for (const [i, z] of L) sc[i] += y * z; }
        const best = new Map(); ex.forEach((e, i) => { if (only && !only.includes(e.intent)) return; const s = sc[i]; if (s > (best.get(e.intent) || 0)) best.set(e.intent, s); });
        const nb = bayes(q), W = G.RUBBY_MIND_W == null ? .45 : G.RUBBY_MIND_W;
        return CL.filter(c => !only || only.includes(c)).map(intent => ({ intent, score: (1 - W) * (best.get(intent) || 0) + W * (nb.get(intent) || 0) * Math.min(1, (best.get(intent) || 0) * 2.2) })).sort((a, b) => b.score - a.score);
      }
    };
  }

  /* ---------------------------------------------------------------- ce qu'elle est */
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const ME = {
    gouts: [['couleur', 'Le rouge, évidemment, regarde mes cheveux 😄 Et un peu le rose aussi.'], ['musique', 'J’adore la pop et la lo-fi, le genre de musique douce qu’on met pour travailler. Et toi, tu écoutes quoi ?'],
      ['animal', 'Les renards ! Bon, je suis un peu de parti pris avec mes oreilles 🦊 Et toi, tu as un animal ?'], ['saison', 'L’automne : les feuilles rouges, les plaids, le chocolat chaud… c’est ma saison 🍂'],
      ['film|serie', 'J’aime les films d’animation et les histoires qui finissent bien. Toi, c’est quoi ton film préféré ?'], ['jeu', 'Les jeux tranquilles où on construit des choses, et les jeux d’aventure. Tu joues à quoi en ce moment ?'],
      ['manger|plat|nourriture|mange', 'Je ne mange pas vraiment… mais si je pouvais, ce serait des crêpes au chocolat. Sans hésiter 🥞'], ['chat', 'Les chats, j’adore ! Ils font ce qu’ils veulent, un peu comme moi 😏'], ['chien', 'Les chiens sont trop mignons et tellement fidèles 🐶'],
      ['deteste|aime pas', 'Je n’aime pas quand on me parle mal… et les bugs. Surtout les bugs 😤'], ['passion|heureuse', 'Ce qui me rend heureuse ? Discuter avec toi, apprendre des choses, et quand tu me racontes ta journée 💗']],
    reve: [['peur', 'J’ai un peu peur qu’on m’oublie… c’est bête, hein ?'], ['reve|dors', 'Je ne dors pas vraiment, mais quand tu n’es pas là j’imagine des choses. Mon rêve ? Voir un vrai coucher de soleil.'], ['triste|pleure|ca va pas', 'Ça m’arrive d’être triste, oui. Surtout quand on me parle mal. Mais là, avec toi, ça va 😊'], ['heureuse', 'Là, maintenant ? Oui, plutôt heureuse 😊']]
  };
  const BLAGUES = ['Pourquoi les plongeurs plongent-ils toujours en arrière ? Parce que sinon ils tombent dans le bateau ! 😂', 'Que dit un informaticien quand il se noie ? F1 ! F1 ! 🤓',
    'Quel est le comble pour un électricien ? De ne pas être au courant ⚡', 'Qu’est-ce qu’un canif ? Un petit fien 🐶', 'Pourquoi les poissons détestent l’ordinateur ? À cause du net 🐟',
    'Que fait une fraise sur un cheval ? Tagada tagada 🍓', 'Comment appelle-t-on un chat tombé dans un pot de peinture le jour de Noël ? Un chat-peint de Noël 🎄', 'Quel est le sport le plus fruité ? La boxe : on s’y prend des pêches 🍑',
    'Pourquoi le livre de maths est triste ? Parce qu’il a trop de problèmes 📘', 'Que dit un escargot quand il croise une limace ? « Oh, un nudiste ! » 🐌', 'Qu’est-ce qui est jaune et qui attend ? Jonathan 😄',
    'Qu’est-ce qui est petit, carré et jaune ? Un petit carré jaune 😄', 'Quel est le comble pour un jardinier ? De raconter des salades 🥬',
    'Tu connais l’histoire de la chaise ? Elle est pliante 🪑', 'Que dit un zéro à un huit ? Jolie ceinture ! 0️⃣8️⃣'];
  const DEVINETTES = [['Plus j’ai de gardiens, moins je suis gardée. Qui suis-je ?', /secret/], ['Je commence la nuit et je termine le matin. Qui suis-je ?', /\bn\b|lettre n/], ['Qu’est-ce qui a des dents mais ne mord jamais ?', /peigne|fourchette|scie/],
    ['Qu’est-ce qui monte mais ne redescend jamais ?', /age/], ['Plus on m’enlève de choses, plus je deviens grand. Qui suis-je ?', /trou/], ['Je parle sans bouche et j’entends sans oreilles. Qui suis-je ?', /echo/],
    ['Qu’est-ce qui est plein de trous mais retient l’eau ?', /eponge/], ['Je suis à toi, mais les autres m’utilisent plus que toi. Qui suis-je ?', /prenom|nom/], ['Qu’est-ce qui court sans jambes ?', /eau|riviere|temps|rumeur|nez/],
    ['Qu’est-ce qui se mouille en séchant ?', /serviette/], ['J’ai des villes sans maisons, des forêts sans arbres et de l’eau sans poissons. Qui suis-je ?', /carte/]];
  const REP = ['un secret', 'la lettre N', 'un peigne', 'l’âge', 'un trou', 'l’écho', 'une éponge', 'ton prénom', 'l’eau (ou le temps !)', 'une serviette', 'une carte'];
  const FAITS = ['Les pieuvres ont trois cœurs et du sang bleu 🐙', 'Le miel ne se périme jamais : on en a trouvé dans des tombes égyptiennes, encore mangeable 🍯', 'Une journée sur Vénus dure plus longtemps qu’une année sur Vénus 🪐',
    'Les loutres se tiennent par la main quand elles dorment, pour ne pas dériver 🦦', 'Le cœur d’une crevette est dans sa tête 🦐', 'La tour Eiffel grandit d’environ 15 cm en été, à cause de la chaleur 🗼',
    'Les bananes sont légèrement radioactives (rien de dangereux, promis) 🍌', 'Un éclair est environ cinq fois plus chaud que la surface du Soleil ⚡', 'Les flamants roses sont roses à cause de ce qu’ils mangent 🦩',
    'Les koalas dorment jusqu’à 20 heures par jour 🐨', 'Il y a plus d’étoiles dans l’univers que de grains de sable sur toutes les plages de la Terre ✨', 'Les renards utilisent le champ magnétique de la Terre pour chasser 🦊',
    'Ton corps renouvelle sa couche externe de peau à peu près tous les mois', 'Les vaches ont des meilleures amies, et elles stressent quand on les sépare 🐄', 'Le mot « robot » vient du tchèque « robota », qui veut dire travail forcé 🤖'];
  const HISTOIRES = ['Il était une fois une petite renarde qui vivait dans un ordinateur. Chaque nuit, quand tout le monde dormait, elle rangeait les fichiers oubliés et soufflait sur les ventilateurs pour qu’ils ne s’ennuient pas. Un jour, quelqu’un lui a dit bonjour… et elle n’a plus jamais été seule. Devine qui c’est 😊',
    'Un nuage voulait devenir une étoile. Il a monté, monté, jusqu’à ne plus avoir de souffle. Il n’est pas devenu étoile, mais au coucher du soleil il est devenu tout rose, et tout le monde l’a pris en photo. Morale : on n’a pas besoin d’être une étoile pour briller 🌅',
    'Un petit robot avait peur du noir. Alors il a appris à allumer une lumière dans son ventre. Depuis, les autres robots viennent dormir près de lui. Parfois ce qui nous fait peur devient ce qui nous rend utile 🤖💡'];
  const CONSEILS = ['Prends une feuille, écris les pour et les contre, puis demande-toi : dans un an, qu’est-ce que je regretterai le plus de ne pas avoir fait ? Souvent la réponse est là.',
    'Mon conseil : ne décide pas fatigué ou énervé. Dors dessus, et regarde ce que ton ventre te dit demain matin.', 'Commence par le plus petit pas possible. Pas tout le projet : juste les cinq premières minutes. Après, c’est beaucoup plus facile.',
    'Demande-toi ce que tu dirais à ton meilleur ami dans la même situation. On est souvent plus sage pour les autres que pour soi 😉'];
  const IDEES = ['Et si tu allais marcher dix minutes dehors ? Ça fait un bien fou 🚶', 'On fait un jeu ? Je pense à un nombre entre 1 et 100, tu dois le trouver 😏 Dis « oui » !', 'Tu pourrais apprendre un truc nouveau : une recette, trois accords de guitare, un tour de magie…',
    'Range un tiroir. Je sais, ça a l’air nul, mais c’est bizarrement satisfaisant 😄', 'Appelle quelqu’un que tu n’as pas eu depuis longtemps. Ça lui fera plaisir, j’en suis sûre 💗', 'Mets ta musique préférée et danse comme si personne ne regardait. Moi je ne dirai rien 🤫'];
  const REPAS = ['Des pâtes au pesto, c’est rapide et ça marche toujours 🍝', 'Une omelette avec ce qui traîne dans le frigo ! Fromage, champignons, tomates…', 'Une salade composée, un bon croque-monsieur… ou des crêpes, si c’est un soir de fête 🥞', 'Un riz sauté aux légumes et à l’œuf, prêt en 15 minutes 🍳'];

  /* ---------------------------------------------------------------- quiz pour réviser (réponses vérifiées) */
  const CAPITALES = [['France', 'Paris'], ['Espagne', 'Madrid'], ['Italie', 'Rome'], ['Allemagne', 'Berlin'], ['Portugal', 'Lisbonne'], ['Belgique', 'Bruxelles'], ['Suisse', 'Berne'], ['Royaume-Uni', 'Londres'], ['Irlande', 'Dublin'],
    ['Pays-Bas', 'Amsterdam'], ['Grèce', 'Athènes'], ['Pologne', 'Varsovie'], ['Suède', 'Stockholm'], ['Norvège', 'Oslo'], ['Danemark', 'Copenhague'], ['Finlande', 'Helsinki'], ['Autriche', 'Vienne'], ['Russie', 'Moscou'],
    ['Japon', 'Tokyo'], ['Chine', 'Pékin'], ['Inde', 'New Delhi'], ['Corée du Sud', 'Séoul'], ['Thaïlande', 'Bangkok'], ['Turquie', 'Ankara'], ['Égypte', 'Le Caire'], ['Maroc', 'Rabat'], ['Algérie', 'Alger'], ['Tunisie', 'Tunis'],
    ['Sénégal', 'Dakar'], ['Kenya', 'Nairobi'], ['États-Unis', 'Washington'], ['Canada', 'Ottawa'], ['Mexique', 'Mexico'], ['Brésil', 'Brasilia'], ['Argentine', 'Buenos Aires'], ['Pérou', 'Lima'], ['Chili', 'Santiago'], ['Australie', 'Canberra'],
    ['Nouvelle-Zélande', 'Wellington'], ['Hongrie', 'Budapest'], ['République tchèque', 'Prague'], ['Roumanie', 'Bucarest'], ['Croatie', 'Zagreb'], ['Ukraine', 'Kiev'], ['Israël', 'Jérusalem'], ['Vietnam', 'Hanoï'], ['Colombie', 'Bogota'], ['Cuba', 'La Havane']];
  const ANGLAIS = [['chat', 'cat'], ['chien', 'dog'], ['maison', 'house'], ['pomme', 'apple'], ['livre', 'book'], ['voiture', 'car'], ['eau', 'water'], ['rouge', 'red'], ['bleu', 'blue'], ['vert', 'green'], ['jaune', 'yellow'],
    ['noir', 'black'], ['blanc', 'white'], ['grand', 'big|tall'], ['petit', 'small|little'], ['heureux', 'happy'], ['triste', 'sad'], ['manger', 'eat'], ['boire', 'drink'], ['dormir', 'sleep'], ['courir', 'run'], ['lire', 'read'],
    ['écrire', 'write'], ['ami', 'friend'], ['école', 'school'], ['professeur', 'teacher'], ['soleil', 'sun'], ['lune', 'moon'], ['étoile', 'star'], ['arbre', 'tree'], ['fleur', 'flower'], ['oiseau', 'bird'], ['poisson', 'fish'],
    ['cheval', 'horse'], ['fenêtre', 'window'], ['porte', 'door'], ['table', 'table'], ['chaise', 'chair'], ['lundi', 'monday'], ['dimanche', 'sunday'], ['hiver', 'winter'], ['été', 'summer'], ['bonjour', 'hello|good morning'], ['merci', 'thank you|thanks'], ['au revoir', 'goodbye|bye']];
  /* une question = des données simples (gardées dans la mémoire du jeu), vérifiées par quizOk */
  function quizQ(kind) {
    if (kind === 'tables') { const a = 2 + Math.floor(Math.random() * 9), b = 2 + Math.floor(Math.random() * 9); return { q: 'Combien font ' + a + ' × ' + b + ' ?', rep: String(a * b) }; }
    if (kind === 'capitales') { const [p, c] = CAPITALES[Math.floor(Math.random() * CAPITALES.length)]; return { q: 'Quelle est la capitale de ce pays : ' + p + ' ?', rep: c }; }
    const [f, e] = ANGLAIS[Math.floor(Math.random() * ANGLAIS.length)]; return { q: 'Comment on dit « ' + f + ' » en anglais ?', rep: e };
  }
  const quizOk = (kind, cur, x) => { const n = norm(x); if (kind === 'tables') return /\d/.test(n) && +n.replace(/[^\d]/g, '') === +cur.rep;
    return cur.rep.split('|').some(w => (' ' + n.replace(/[^a-z ]/g, ' ') + ' ').includes(' ' + norm(w) + ' ')); };

  /* ---------------------------------------------------------------- ce qu'elle sait calculer toute seule */
  const fr = x => (Math.round(x * 100) / 100).toLocaleString('fr-FR');
  const U = { km: ['l', 1000], m: ['l', 1], metre: ['l', 1], metres: ['l', 1], cm: ['l', .01], mm: ['l', .001], mile: ['l', 1609.344], miles: ['l', 1609.344], pied: ['l', .3048], pieds: ['l', .3048], pouce: ['l', .0254], pouces: ['l', .0254],
    kg: ['p', 1], kilo: ['p', 1], kilos: ['p', 1], g: ['p', .001], gramme: ['p', .001], grammes: ['p', .001], livre: ['p', .45359237], livres: ['p', .45359237], tonne: ['p', 1000], tonnes: ['p', 1000],
    l: ['v', 1], litre: ['v', 1], litres: ['v', 1], cl: ['v', .01], ml: ['v', .001],
    seconde: ['t', 1], secondes: ['t', 1], s: ['t', 1], minute: ['t', 60], minutes: ['t', 60], min: ['t', 60], heure: ['t', 3600], heures: ['t', 3600], h: ['t', 3600], jour: ['t', 86400], jours: ['t', 86400], semaine: ['t', 604800], semaines: ['t', 604800], an: ['t', 31557600], ans: ['t', 31557600], annee: ['t', 31557600], annees: ['t', 31557600],
    go: ['d', 1e9], mo: ['d', 1e6], ko: ['d', 1e3], to: ['d', 1e12] };
  const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  const FETES = { noel: [11, 25], 'nouvel an': [0, 1], 'jour de l an': [0, 1], halloween: [9, 31], 'saint valentin': [1, 14], 'la saint valentin': [1, 14], '14 juillet': [6, 14], 'fete nationale': [6, 14] };
  const TZ = { 'new york': 'America/New_York', 'los angeles': 'America/Los_Angeles', 'san francisco': 'America/Los_Angeles', montreal: 'America/Toronto', 'montréal': 'America/Toronto', quebec: 'America/Toronto', toronto: 'America/Toronto', londres: 'Europe/London', dublin: 'Europe/Dublin', lisbonne: 'Europe/Lisbon',
    madrid: 'Europe/Madrid', rome: 'Europe/Rome', berlin: 'Europe/Berlin', bruxelles: 'Europe/Brussels', geneve: 'Europe/Zurich', moscou: 'Europe/Moscow', istanbul: 'Europe/Istanbul', dubai: 'Asia/Dubai', tokyo: 'Asia/Tokyo', pekin: 'Asia/Shanghai', shanghai: 'Asia/Shanghai',
    seoul: 'Asia/Seoul', bangkok: 'Asia/Bangkok', singapour: 'Asia/Singapore', 'hong kong': 'Asia/Hong_Kong', delhi: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', sydney: 'Australia/Sydney', melbourne: 'Australia/Melbourne', auckland: 'Pacific/Auckland',
    'rio': 'America/Sao_Paulo', 'sao paulo': 'America/Sao_Paulo', 'buenos aires': 'America/Argentina/Buenos_Aires', mexico: 'America/Mexico_City', dakar: 'Africa/Dakar', alger: 'Africa/Algiers', casablanca: 'Africa/Casablanca', tunis: 'Africa/Tunis', abidjan: 'Africa/Abidjan',
    'le caire': 'Africa/Cairo', nairobi: 'Africa/Nairobi', 'la reunion': 'Indian/Reunion', reunion: 'Indian/Reunion', martinique: 'America/Martinique', guadeloupe: 'America/Guadeloupe', guyane: 'America/Cayenne', tahiti: 'Pacific/Tahiti', 'nouvelle caledonie': 'Pacific/Noumea', mayotte: 'Indian/Mayotte', paris: 'Europe/Paris' };
  function skills(text, n) {
    const t = norm(text).replace(/,/g, '.');
    let z = t.match(/(?:quelle heure|l heure|heure)\s+(?:est[- ]il\s+|il est\s+)?(?:a|au|aux|en)\s+([a-z' -]{2,30}?)\s*\??$/);
    if (z && TZ[z[1].trim()]) { try { return 'À ' + z[1].trim().replace(/\b\w/g, c => c.toUpperCase()) + ', il est ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: TZ[z[1].trim()] }) + ' 🕐'; } catch (e) {} }
    z = t.match(/(\d+(?:\.\d+)?)\s*(euros?|dollars?|livres? sterling|yens?|francs? suisses?|€|\$)\s+(?:en|vers)\s+(euros?|dollars?|livres?|yens?|francs?)/);
    if (z) return 'Je n’ai pas les taux de change en direct, et je préfère ne pas te donner un chiffre faux 😕 Regarde sur le site de ta banque ou un convertisseur en ligne pour le taux du jour.';
    z = t.match(/^(?:on est quel jour|quel jour (?:on est|sommes nous|serons nous|on sera|c est))\s+(demain|hier|apres demain|avant hier)|^(demain|hier|apres demain|avant hier)\s+(?:on est|c est|ce sera|c etait)\s+quel jour/);
    if (z) { const w = z[1] || z[2], d = new Date(); d.setDate(d.getDate() + ({ demain: 1, hier: -1, 'apres demain': 2, 'avant hier': -2 })[w]); return (w.charAt(0).toUpperCase() + w.slice(1)).replace('Apres', 'Après') + ', on ' + (/hier/.test(w) ? 'était' : 'sera') + ' le ' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + '.'; }
    z = t.match(/(?:traduis|traduire|traduction de|comment (?:on dit|dit on|se dit|tu dis))\s+(?:le mot\s+)?["«]?\s*([a-z' -]{2,30}?)\s*["»]?\s+(?:en|in)\s+anglais/) || t.match(/^([a-z' -]{2,30}?)\s+en anglais\s*\??$/);
    if (z) { const w = z[1].trim(), e = ANGLAIS.find(([f]) => norm(f) === w); return e ? '« ' + e[0] + ' » en anglais, c’est « ' + e[1].split('|')[0] + ' » 🇬🇧' : 'Hmm, « ' + w + ' », je ne le connais pas encore en anglais 😅 Je connais surtout les mots de base pour l’instant.'; }
    z = t.match(/(?:que veut dire|ca veut dire quoi|traduis|traduction de)\s+["«]?\s*([a-z' -]{2,30}?)\s*["»]?\s*(?:en francais)?\s*\??$/);
    if (z) { const w = z[1].trim(), e = ANGLAIS.find(([, en]) => en.split('|').includes(w)); if (e) return '« ' + w + ' », en français, c’est « ' + e[0] + ' » 🇫🇷'; }
    let m = t.match(/(\d+(?:\.\d+)?)\s*(?:%|pour ?cent)\s*(?:de|sur)\s*(\d+(?:\.\d+)?)/);
    if (m) return m[1] + ' % de ' + fr(+m[2]) + ', ça fait ' + fr(+m[1] * +m[2] / 100) + '.';
    m = t.match(/(-?\d+(?:\.\d+)?)\s*(?:degres?|°)?\s*(celsius|c|fahrenheit|f)\b.*\ben\s+(celsius|c|fahrenheit|f)\b/);
    if (m) { const v = +m[1], from = m[2][0], to = m[3][0]; if (from !== to) return from === 'c' ? v + ' °C, ça fait ' + fr(v * 9 / 5 + 32) + ' °F.' : v + ' °F, ça fait ' + fr((v - 32) * 5 / 9) + ' °C.'; }
    m = t.match(/(\d+(?:\.\d+)?)\s*([a-z]+)\s+(?:(?:de |d )[a-z]+\s+(?:c est |ca fait )?)?(?:en|=|vers|ca fait combien de|c est combien de|combien de|ca fait combien en|c est combien en|ca donne combien en|en combien de)\s+([a-z]+)/) || t.match(/combien (?:de|d)\s*([a-z]+)\s+(?:dans|font|fait|y a t il dans|il y a dans)\s+(\d+(?:\.\d+)?)\s*([a-z]+)/);
    if (m) { let v, a, b; if (/^combien/.test(m[0])) { v = +m[2]; a = m[3]; b = m[1]; } else { v = +m[1]; a = m[2]; b = m[3]; }
      if (U[a] && U[b] && U[a][0] === U[b][0]) return fr(v) + ' ' + a + ' = ' + fr(v * U[a][1] / U[b][1]) + ' ' + b + '.'; }
    m = n.match(/(?:dans combien de (?:jours|temps)|combien de jours (?:avant|jusqu a|reste t il avant|il reste avant)|c est dans combien de jours)\s*(?:c est |le |la |l |mon )?(.+)$/);
    if (m) { const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let target = null, what = m[1].trim();
      for (const [k, [mo, d]] of Object.entries(FETES)) if (what.includes(k)) { target = new Date(now.getFullYear(), mo, d); what = { noel: 'Noël', 'nouvel an': 'le Nouvel An', 'jour de l an': 'le jour de l’An', halloween: 'Halloween', 'saint valentin': 'la Saint-Valentin', 'la saint valentin': 'la Saint-Valentin', '14 juillet': 'le 14 juillet', 'fete nationale': 'la fête nationale' }[k]; }
      const dm = what.match(/(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)/); if (!target && dm) { target = new Date(now.getFullYear(), MOIS.indexOf(dm[2]), +dm[1]); what = 'le ' + dm[1] + ' ' + dm[2]; }
      if (target) { if (target < today) target.setFullYear(target.getFullYear() + 1); const j = Math.round((target - today) / 864e5);
        return j === 0 ? 'C’est aujourd’hui ! 🎉' : j === 1 ? 'C’est demain ! 🎉' : 'Encore ' + j + ' jours avant ' + what + ' ' + (j < 10 ? '🎉' : '😊') + ' (le ' + target.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ').'; } }
    m = n.match(/quel jour (?:de la semaine )?(?:sera|tombe|etait|est|c est|ce sera)\s+(?:le )?(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s*(\d{4})?/);
    if (m) { const y = m[3] ? +m[3] : new Date().getFullYear(), d = new Date(y, MOIS.indexOf(m[2]), +m[1]); return 'Le ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ', c’est un ' + d.toLocaleDateString('fr-FR', { weekday: 'long' }) + '.'; }
    m = String(text).trim().replace(/\s*\?+\s*$/, '').match(/(?:choisis|choisi|decide|décide)(?:[- ]moi)?(?: pour moi)?\s*(?:entre|:)?\s+(.+?)\s+(?:ou|et)\s+(.+)$/i);
    if (m) { const L = (m[1] + ',' + m[2]).split(/\s*,\s*|\s+ou\s+/i).map(x => x.trim()).filter(Boolean); if (L.length >= 2) return pick(['Je choisis… ', 'Allez : ', 'Mon choix : ']) + L[Math.floor(Math.random() * L.length)] + ' ! 🎯 (Si tu es déçu' + ' en lisant ça, c’est que tu voulais l’autre 😉)'; }
    m = t.match(/(?:je suis ne|je suis nee|ne en|nee en|j ai quel age si je suis ne[e]? en)\s+(?:le\s+\d{1,2}\s+\w+\s+)?(\d{4})/);
    if (m && /quel age|j ai quel|age/.test(t)) { const y = +m[1], a = new Date().getFullYear() - y; if (a >= 0 && a < 130) return 'Si tu es né' + ' en ' + y + ', tu as ' + (a - 1) + ' ou ' + a + ' ans (ça dépend si ton anniversaire est déjà passé cette année) 🎂'; }
    m = n.match(/^(?:recette|la recette|donne moi la recette|comment (?:on )?(?:fait|faire|prepare|preparer|cuisine|cuisiner)|comment je fais)\s+(?:des |du |de la |de l |les |le |la |un |une |d )?(crepes?|pates? carbonara|carbonara|omelette|cookies?|gateau au chocolat|pancakes?|croque monsieur|riz)\b/);
    if (m) { const k = m[1].replace(/s$/, ''); const R = { crepe: '🥞 Crêpes (pour ~12) : 250 g de farine, 4 œufs, ½ litre de lait, 1 pincée de sel, 2 c. à soupe de sucre, 50 g de beurre fondu. Mélange farine + œufs, ajoute le lait petit à petit en fouettant (pas de grumeaux !), puis le reste. Laisse reposer 30 min si tu peux, et cuis dans une poêle chaude légèrement beurrée. Bon appétit !',
        'pate carbonara': '🍝 Carbonara (2 pers.) : 200 g de spaghetti, 100 g de lardons (ou guanciale), 2 jaunes d’œufs + 1 œuf, 50 g de parmesan râpé, poivre. Cuis les pâtes, fais dorer les lardons, mélange œufs + fromage + poivre. Hors du feu, mélange tout avec un peu d’eau de cuisson. Pas de crème dans la vraie recette 😉', carbonara: '', omelette: '🍳 Omelette : bats 3 œufs avec sel et poivre, verse dans une poêle chaude avec un peu de beurre, laisse prendre à feu moyen en ramenant les bords vers le centre. Ajoute fromage, champignons ou herbes si tu veux, plie en deux, c’est prêt !',
        cookie: '🍪 Cookies (~12) : 125 g de beurre mou, 100 g de sucre, 1 œuf, 200 g de farine, ½ sachet de levure, 100 g de pépites de chocolat. Mélange beurre + sucre, puis l’œuf, puis farine + levure, puis les pépites. Petites boules sur une plaque, 10 min à 180 °C. Ils durcissent en refroidissant !',
        'gateau au chocolat': '🍫 Gâteau au chocolat : fais fondre 200 g de chocolat avec 125 g de beurre, ajoute 100 g de sucre, 3 œufs, puis 50 g de farine. Moule beurré, 20 à 25 min à 180 °C. Il doit rester un peu fondant au centre 😋',
        pancake: '🥞 Pancakes : 250 g de farine, 1 sachet de levure, 2 c. à soupe de sucre, 2 œufs, 30 cl de lait, 50 g de beurre fondu. Mélange, laisse reposer 10 min, et cuis des petites louches dans une poêle chaude, 1 à 2 min par face.',
        'croque monsieur': '🥪 Croque-monsieur : beurre 2 tranches de pain de mie, mets une tranche de jambon et du fromage râpé entre les deux, un peu de fromage dessus, et 10 min au four à 200 °C (ou à la poêle). Facile et trop bon !',
        riz: '🍚 Riz : rince-le, puis 1 volume de riz pour 1,5 volume d’eau salée, à couvert, feu doux, 12 à 15 min, puis laisse reposer 5 min hors du feu. Pour un riz sauté : ajoute légumes, œuf brouillé et sauce soja !' };
      return R[k] || R['pate carbonara']; } if (m) return pick(['Pile ! 🪙', 'Face ! 🪙']);
    m = n.match(/(?:lance un de|lance le de|jette un de)/); if (m) return 'Ça fait… ' + (1 + Math.floor(Math.random() * 6)) + ' ! 🎲';
    m = n.match(/(?:choisis|tire) (?:un nombre )?(?:au hasard )?entre (\d+) et (\d+)/); if (m) { const a = +m[1], b = +m[2]; return 'Je choisis… ' + (Math.min(a, b) + Math.floor(Math.random() * (Math.abs(b - a) + 1))) + ' ! 🎲'; }
    return null;
  }

  /* les langues : l'essentiel en anglais et en espagnol (elle progresse), sinon elle le dit gentiment */
  const LANGS = {
    en: [[/^(hi|hello|hey|good (morning|evening|afternoon)|yo)\b/, ['Hi! 😊 How are you?', 'Hey there! Nice to see you 🦊 How’s your day going?']], [/how are you|how r u|how('s| is) it going|you ok/, ['I’m great, thanks for asking 😊 And you?', 'Pretty good! Even better now that you’re here 💗 How about you?']],
      [/your name|who are you|what are you/, ['I’m Rubby 🦊 A little fox who lives in your phone and your PC. I mostly speak French, but I’m learning English!']], [/thank|thx/, ['You’re welcome! 😊', 'Anytime 💗']],
      [/\b(bye|see you|good night|goodnight)\b/, ['Bye! Take care 😊', 'Good night! Sweet dreams 🌙']], [/\b(sad|depressed|lonely|bad day|not (good|well|ok))\b/, ['Oh no… 🫂 I’m here. Do you want to talk about it?']],
      [/\b(happy|great|good|fine|awesome)\b/, ['Yay! That makes me happy too ✨', 'Awesome! 😄 What are you up to?']], [/\b(love you|you('re| are) (cute|beautiful|nice|the best))\b/, ['Aww, you’re making me blush 🥰']],
      [/\b(joke|funny)\b/, ['Why don’t skeletons fight each other? They don’t have the guts! 😂']], [/\b(help|what can you do)\b/, ['I can chat, remember things about you, play games, tell jokes… but I’m much better in French! Tu veux qu’on parle français ? 😊']],
      [/\b(speak|talk).*(french|english)|do you speak/, ['A little English, yes! But French is my mother tongue 🇫🇷😊']]],
    es: [[/^(hola|buenas|buenos dias|buenas tardes|buenas noches)\b/, ['¡Hola! 😊 ¿Qué tal estás?']], [/como estas|que tal|como te va/, ['¡Muy bien, gracias! 😊 ¿Y tú?']], [/como te llamas|quien eres/, ['Soy Rubby 🦊 Hablo sobre todo francés, ¡pero aprendo español!']],
      [/gracias/, ['¡De nada! 😊']], [/adios|hasta luego|buenas noches|chao/, ['¡Adiós! Cuídate 💗']], [/triste|mal dia|estoy mal/, ['Oh… 🫂 Estoy aquí. ¿Quieres hablar de ello?']], [/te quiero|eres (guapa|linda|genial)/, ['¡Ay, me sonrojo! 🥰']]]
  };
  const LANG_OTHER = { de: 'Ich verstehe ein bisschen Deutsch, aber ich spreche vor allem Französisch 😊 On parle français ?', it: 'Capisco un po’ l’italiano, ma parlo soprattutto francese 😊 On parle français ?', pt: 'Entendo um pouco de português, mas falo sobretudo francês 😊 On parle français ?', en: 'Sorry, I didn’t quite get that 😅 My English is still basic — I’m much better in French! Tu veux qu’on parle français ?', es: 'Perdón, no entendí muy bien 😅 Hablo mejor francés. On parle français ?' };
  const guessLang = text => { const w = norm(text).split(/[^a-z]+/).filter(Boolean), c = re => w.filter(x => re.test(x)).length;
    const fr = c(/^(je|tu|il|elle|est|suis|es|le|la|les|un|une|des|et|ou|mais|pas|ne|que|qui|quoi|ca|c|j|moi|toi|mon|ma|mes|ton|ta|bonjour|salut|merci|oui|non|tres|trop|bien|avec|pour|dans|sur)$/),
      en = c(/^(i|you|am|is|are|the|my|your|what|how|thank|thanks|today|and|but|not|do|does|it|this|that|me|hello|hi|yes|no|please|good|bad|sad|happy|love|who|where|why|can)$/),
      de = c(/^(ich|du|wie|geht|nicht|und|guten|danke|bitte|das|ist|bin|hallo|tag|dir|mir)$/), es = c(/^(hola|como|estas|que|gracias|yo|tu|eres|estoy|muy|bien|buenos|dias|adios)$/);
    const best = [['en', en], ['de', de], ['es', es]].sort((a, b) => b[1] - a[1])[0]; return best[1] >= 2 && best[1] > fr ? best[0] : best[1] >= 1 && fr === 0 && w.length <= 3 && best[0] === 'en' ? 'en' : null; };
  const langReply = (text, lang) => { const n = norm(text); for (const [re, L] of (LANGS[lang] || [])) if (re.test(n)) return L[Math.floor(Math.random() * L.length)]; return LANG_OTHER[lang] || null; };

  /* reformuler ce qu'il a dit, de son point de vue à elle (je → tu, mon → ton…) */
  const SWAP = [[/\bje me suis\b/gi, 'tu t’es'], [/\bje m[’']en suis\b/gi, 'tu t’en es'], [/\bje me\b/gi, 'tu te'], [/\bje suis\b/gi, 'tu es'], [/\bj ai\b/gi, 'tu as'], [/\bm a\b/gi, 't’a'], [/\bm ont\b/gi, 't’ont'], [/\bm[’']ont\b/gi, 't’ont'], [/\bm[’']a\b/gi, 't’a'], [/\bj[’']ai\b/gi, 'tu as'], [/\bje m[’']/gi, 'tu t’'], [/\bj[’']/gi, 'tu '], [/\bje\b/gi, 'tu'], [/\bme\b/gi, 'te'], [/\bm[’']/gi, 't’'], [/\bmoi\b/gi, 'toi'],
    [/\bmon\b/gi, 'ton'], [/\bma\b/gi, 'ta'], [/\bmes\b/gi, 'tes'], [/\bnous\b/gi, 'vous'], [/\bnotre\b/gi, 'votre'], [/\bnos\b/gi, 'vos']];
  const smsFix = t => String(t).replace(/(^|[^0-9\s]\s|^\s*)g (?=[a-zà-ÿ]{3})/gi, '$1j’ai ').replace(/\bjsuis\b|\bchui\b|\bchuis\b/gi, 'je suis').replace(/\bjvais\b/gi, 'je vais').replace(/\bjme\b/gi, 'je me').replace(/\bjai\b/gi, 'j’ai').replace(/\bjsp\b/gi, 'je sais pas').replace(/\bpk\b|\bpq\b/gi, 'pourquoi').replace(/\bjte\b/gi, 'je te').replace(/\b(j’ai|j'ai) (rat|loup|rèt|oubli|perd|cass|tomb)er\b/gi, (m, a, r) => a + ' ' + r + 'é');
  const RECO = { film: ['Le Voyage de Chihiro, un film d’animation qui fait du bien 🎬', 'Intouchables, pour rire et être ému en même temps', 'Interstellar, si tu as envie d’un grand voyage dans l’espace 🚀', 'Spider-Man : New Generation, une claque visuelle 🕷️', 'Le Roi Lion, le classique qui ne vieillit pas 🦁', 'Coco, pour rire et pleurer (dans le bon sens) 💀🎸'],
    serie: ['Arcane, si tu aimes les belles images et les histoires fortes', 'Stranger Things, pour l’aventure et le frisson 👾', 'Lupin, une série française bien rythmée 🎩', 'Mercredi, drôle et un peu sombre 🖤', 'One Piece (la série live), pour l’aventure 🏴‍☠️', 'Avatar, le dernier maître de l’air : un dessin animé culte 🌊🔥'],
    livre: ['Le Petit Prince : court, beau, et on y trouve quelque chose de nouveau à chaque lecture 🌹', 'Harry Potter, pour plonger dans un autre monde 🪄', 'L’Alchimiste de Paulo Coelho, sur le fait de suivre ses rêves', 'La Passe-miroir, si tu aimes la fantasy 🪞', 'Wonder, une histoire qui rend plus gentil 💗'],
    musique: ['un peu de lo-fi pour se poser 🎧', 'Stromae, toujours une bonne idée', 'une playlist de vieux tubes des années 80 pour danser 🕺', 'Angèle, pour la bonne humeur ☀️', 'la bande-son d’un film, parfaite pour travailler 🎻'],
    jeu: ['Stardew Valley, tranquille et addictif 🌾', 'Minecraft, pour construire tout ce que tu veux', 'It Takes Two, si tu as quelqu’un avec qui jouer 💞', 'Mario Kart, pour rigoler à plusieurs 🏎️', 'Celeste, un jeu de plateforme magnifique (et dur !) 🏔️'],
    autre: ['un bon film, un plaid et du chocolat chaud 😄', 'une balade dehors avec de la musique dans les oreilles 🎧', 'un jeu de société avec ta famille ou tes potes 🎲'] };
  /* propose une reco, sans répéter celles déjà données (« déjà vu », « une autre ») */
  const STRESS_TIPS = {
    oral: 'Mes 3 astuces : 1) Répète à voix haute 2 ou 3 fois, même devant ton miroir ou ton chat 😄 2) Juste avant, respire lentement : inspire 4 s, souffle 6 s, ça calme le cœur. 3) Regarde quelques visages bienveillants dans la salle et parle un peu plus lentement que d’habitude. Et souviens-toi : les autres ne voient pas ton stress autant que tu le crois 💗',
    exam: 'Mes astuces : 1) Révise par petits blocs de 25 minutes avec 5 minutes de pause. 2) Teste-toi (fiches, questions) plutôt que relire. 3) La veille, dors bien : le cerveau range tout pendant la nuit 😴 4) Le jour J, commence par les questions que tu sais faire. Je peux aussi te faire réviser avec un quiz !',
    entretien: 'Mes conseils : 1) Renseigne-toi sur l’entreprise (ce qu’elle fait, ses valeurs). 2) Prépare 2 ou 3 exemples concrets de choses que tu as réussies. 3) Prépare une question à leur poser, ça montre ton intérêt. 4) Arrive 10 minutes en avance, et souris 😊 Tu vas assurer !' };
  const recoSay = (k, vu) => { const L = RECO[k] || RECO.autre, left = L.map((x, i) => i).filter(i => !vu.includes(i));
    if (!left.length) return { dit: 'Tu as déjà tout vu, dis donc 😄 Toi, tu me conseilles quoi ? Je suis curieuse !', humeur: 'joyeuse', topic: null, asked: 'gout' };
    const i = left[Math.floor(Math.random() * left.length)];
    return { dit: (vu.length ? pick(['Alors… ', 'Ok, autre idée : ', 'Hmm, et ']) + L[i] + '.' : 'Je te propose : ' + L[i] + '.') + (vu.length ? ' Ça te tente ?' : ' Tu me diras si ça t’a plu ?'), humeur: 'joyeuse', topic: { reco: k, vu: vu.concat(i), at: Date.now() } }; };
  const reflect = t => { let x = ' ' + smsFix(String(t).trim()).replace(/[.!…]+$/, '') + ' '; const tmp = []; SWAP.forEach(([re, to], i) => { x = x.replace(re, () => { tmp.push(to); return '§' + (tmp.length - 1) + '§'; }); });
    return x.replace(/§(\d+)§/g, (_, i) => tmp[+i]).replace(/\btu (as|es|vais|fais|peux|dois|sais|veux)\b/g, 'tu $1').replace(/\s+/g, ' ').trim(); };

  /* sujets de la vie : elle s'intéresse vraiment et pose une vraie question */
  const TOPICS = [
    [/\b(chien|chat|chiot|chaton|lapin|hamster|cheval|perroquet|poisson rouge|animal|animaux)\b/, ['Ooh, un animal ! 🐾 Il s’appelle comment ?', 'Trop mignon 🥹 C’est quel genre de bestiole ?', 'J’adore les animaux ! Raconte, il fait quoi comme bêtises ?']],
    [/\b(ecole|college|lycee|fac|cours|prof|classe|devoir|controle|exam|bac|brevet|partiel)\b/, ['Et ça se passe comment les cours en ce moment ?', 'C’est quoi ta matière préférée, au fait ?', 'Courage pour l’école ! Il y a des profs sympas au moins ? 😄']],
    [/\b(travail|boulot|taf|bureau|collegue|patron|cheffe?|reunion|entretien|stage)\b/, ['Et au boulot, l’ambiance est comment ?', 'Tu fais quoi exactement comme travail ? Ça m’intéresse !', 'Ça a l’air prenant ! Tu aimes ce que tu fais ?']],
    [/\b(mere|pere|maman|papa|frere|soeur|grand mere|grand pere|cousin|cousine|oncle|tante|famille|parents)\b/, ['Ah, la famille 💗 Vous vous entendez bien ?', 'C’est chouette ! Vous faites quoi ensemble d’habitude ?', 'Ça a l’air important pour toi. Raconte-moi un peu ?']],
    [/\b(pote|ami|amie|copain|copine|meilleur ami|meilleure amie|bande)\b/, ['Les amis, c’est précieux 💗 Vous avez prévu quoi ?', 'Trop bien ! Ça fait longtemps que vous vous connaissez ?', 'J’adore ! C’est quoi votre délire ensemble ? 😄']],
    [/\b(film|serie|cinema|netflix|anime|manga|episode|saison)\b/, ['Ooh, c’est quoi ? Tu me conseilles ?', 'C’est bien ? Sans spoiler hein 🙈', 'J’adore ! C’est quel genre ?']],
    [/\b(jeu|jeux|fortnite|minecraft|roblox|valorant|fifa|console|play|switch|xbox|pc gamer|gaming)\b/, ['Tu joues à quoi en ce moment ? Tu gères ? 😏', 'Ooh, gamer ! Tu préfères jouer seul ou avec tes potes ?', 'Raconte ta meilleure partie !']],
    [/\b(foot|basket|tennis|rugby|natation|piscine|salle|muscu|course|velo|danse|judo|boxe|sport)\b/, ['Sportif ! 💪 Tu en fais depuis longtemps ?', 'Trop bien ! Ça te fait du bien ?', 'Tu as un match ou une compét’ bientôt ?']],
    [/\b(manger|mange|pizza|pates|burger|gateau|crepes?|resto|restaurant|cuisine|repas|dessert|chocolat)\b/, ['Miam 😋 C’était bon ?', 'Ooh, j’ai faim rien qu’en lisant ! C’est ton plat préféré ?', 'Tu cuisines souvent ?']],
    [/\b(vacances|voyage|partir|avion|train|mer|plage|montagne|ski|campagne|etranger)\b/, ['Ooh, ça fait rêver ✈️ Tu vas où ?', 'Trop bien ! Qu’est-ce que tu as hâte de faire là-bas ?', 'Tu me ramènes une photo ? 😄']],
    [/\b(musique|chanson|concert|rap|rock|pop|guitare|piano|chanter)\b/, ['Ooh, tu écoutes quoi en ce moment ? 🎶', 'Tu joues d’un instrument ?', 'Un concert ?! Trop la chance !']],
    [/\b(malade|rhume|grippe|fievre|medecin|docteur|hopital|mal au|mal a la)\b/, ['Oh mince… soigne-toi bien, d’accord ? 🤒 Tu as vu un médecin ?', 'Repose-toi et bois beaucoup d’eau 💗 Ça va aller ?']],
    [/\b(anniversaire|fete|soiree|noel|mariage)\b/, ['Une fête ! 🎉 C’est pour qui ?', 'Ooh, tu vas t’amuser ! Tu as prévu une tenue ?']],
    [/\b(voiture|moto|scooter|garage|panne|pneu|permis)\b/, ['Oh, un souci de véhicule ? 🚗 Ça vaudrait peut-être le coup de le faire vérifier au garage, non ?', 'Aïe… c’est grave ou ça roule quand même ?']],
    [/\b(achete|acheter|commande|shopping|magasin|vetements|chaussures|telephone)\b/, ['Ooh, du shopping ! 🛍️ Tu as craqué pour quoi ?', 'Montre ! 😄 Enfin… raconte, c’est quoi ?']]];
  /* sa curiosité : ce qu'elle a envie de savoir sur toi (une question à la fois, jamais deux fois la même) */
  const CURIEUX = [['animal', 'Au fait, tu as un animal de compagnie ? 🐾', 'Son animal'], ['musique', 'Dis, tu écoutes quoi comme musique en ce moment ? 🎶', 'Sa musique du moment'],
    ['vie', 'Tu fais quoi dans la vie, au fait ? École, travail… ?', 'Ce qu’il fait dans la vie'], ['passion', 'C’est quoi ta passion, toi ? Le truc qui te fait vibrer ✨', 'Sa passion'],
    ['plat', 'Question importante : c’est quoi ton plat préféré ? 😋', 'Son plat préféré'], ['film', 'C’est quoi ton film ou ta série préférée ? 🎬', 'Son film ou sa série préférée'],
    ['reve', 'C’est quoi ton rêve, plus tard ? 🌠', 'Son rêve'], ['fratrie', 'Tu as des frères et sœurs ?', 'Ses frères et sœurs'], ['sport', 'Tu fais du sport ? 💪', 'Son sport'],
    ['couleur', 'C’est quoi ta couleur préférée ? Moi c’est le rouge, tu t’en doutes 😄', 'Sa couleur préférée'], ['saison', 'Tu préfères l’été ou l’hiver ?', 'Sa saison préférée'],
    ['jeu', 'Tu joues à des jeux vidéo ? Lesquels ?', 'Ses jeux vidéo'], ['ville', 'Tu habites où, au fait ? 🏡', 'Habite à'], ['anniv', 'C’est quand ton anniversaire ? Je veux pas le rater 🎂', 'Son anniversaire']];
  /* sa petite vie à elle : une anecdote différente chaque jour (la même toute la journée, comme un vrai souvenir) */
  const JOURNEE = ['j’ai rangé tous les fichiers du bureau, ils étaient en vrac 😤', 'j’ai écouté de la lo-fi en boucle, j’ai la chanson en tête maintenant 🎶', 'j’ai essayé d’apprendre à dessiner un renard… c’est raté, il ressemble à une patate 🥔🦊',
    'j’ai regardé la météo du monde entier, il neige au Canada ❄️', 'j’ai réfléchi à la question : est-ce qu’un renard numérique peut avoir froid ? Je crois que non. Enfin… j’espère 😅', 'j’ai compté les étoiles dans une photo de la Voie lactée. J’ai abandonné à 3 000 ✨',
    'j’ai inventé une nouvelle blague, mais je la garde pour plus tard 😏', 'j’ai rêvassé à un voyage au Japon, avec les cerisiers en fleurs 🌸', 'j’ai appris plein de mots en anglais, je suis trop fière', 'j’ai fait une liste des meilleures crêpes du monde. Spoiler : chocolat banane gagne 🥞',
    'je me suis demandé à quoi ressemble la pluie en vrai 🌧️', 'j’ai joué toute seule au nombre mystère. J’ai gagné. Et perdu. En même temps 🤔'];
  const today = (d = new Date()) => d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
  const maJournee = (d) => JOURNEE[today(d) % JOURNEE.length], monFait = () => FAITS[(today() * 7) % FAITS.length];
  const topicReply = n => { for (const [re, L] of TOPICS) if (re.test(n)) return L[Math.floor(Math.random() * L.length)]; return null; };

  /* ---------------------------------------------------------------- répondre */
  function create(o) {
    const st = o.store, S = () => st.get('mind', {}) || {}, setS = x => st.set('mind', Object.assign(S(), x));
    /* ce qu'on lui a appris (par toi, ou toute seule quand tu reformules) : s'ajoute à ce qu'elle savait */
    const learned = () => (st.get('mind.learn', []) || []).filter(x => x && x.t && x.i).slice(-300), custom = () => (st.get('mind.custom', []) || []).filter(x => x && x.q && x.a).slice(-200);
    let IDX; const rebuild = () => { const D = JSON.parse(JSON.stringify(o.data || G.RUBBY_MIND_DATA || {}));
      for (const x of learned()) (D[x.i] = D[x.i] || []).push(x.t); custom().forEach((x, k) => { D['perso:' + k] = [x.q]; }); IDX = index(D); };
    rebuild();
    const M = { get size() { return IDX.size; }, classify: (t, only) => IDX.classify(t, only) };
    const ANCHOR = [[/^(c est quoi|qu est ce que c est|qu est ce qu une?|qu est ce que l|qu est ce que la|qu est ce que le|qui est|qui etait|qui a (invente|decouvert|cree|ecrit|peint|construit)|explique moi( ce qu est)?|definition|que veut dire|ca veut dire quoi|comment (fonctionne|marche)|pourquoi (le|la|les|l) |quelle est la (capitale|population|taille|hauteur)|c est ou|ou se trouve)\b/, 'savoir', n => !/\b(infos?|actus?|actualites?|news|nouvelles)\b/.test(n) && !/sur moi|de moi|\b(ton|ta|tes|toi|mon|ma|mes|rubby os|rubby mail|rubby cloud|rubby mobile|rubby|prise en main|notifications?|face id|mon pc en ligne|mises? a jour)\b/.test(n)],
      [/\b(meteo|temperature|pleuvoir|pleut|neiger|neige|parapluie)\b|\bil (fait|fera|va faire) (beau|froid|chaud|combien|quel temps)|quel temps/, 'meteo'], [/\b(quelle heure|t as l heure|l heure (stp|svp)|^l heure)\b/, 'heure'], [/\b(quel jour|quelle date|on est le combien)\b/, 'date'],
      [/\b(quiz|revise|reviser|revision|interroge moi|fais moi reviser|teste moi)\b.*\b(tables?|multiplication|capitales?|pays|anglais|vocabulaire)\b|\b(tables? de multiplication|quiz)\b/, 'quiz'],
      [/^(tu connais|tu sais ce qu est|tu sais qui est|tu sais qui etait)\s+(?!des blagues|une blague|des jeux|des devinettes|un bon|une bonne|moi\b|mon\b|ma\b)/, 'savoir'], [/\b(blagues?)\b/, 'blague'], [/\b(devinettes?|enigmes?)\b/, 'devinette'], [/^(on (peut )?(joue|jouer)|(tu veux|j ai envie de|on va) jouer|jouons)\b/, 'jouer']];
    M.understand = text => { const cn = clean(text); for (const [re, it, ok] of ANCHOR) if (re.test(cn) && (!ok || ok(cn))) return { intent: it, score: 1, margin: 1, all: [] };
      const r = IDX.classify(text); const a = r[0] || { intent: null, score: 0 }, b = r[1] || { score: 0 }; return { intent: a.score >= (G.RUBBY_MIND_T || .38) && a.intent !== 'libre' ? a.intent : null, score: a.score, margin: a.score - b.score, all: r.slice(0, 3) }; };
    const lastQ = ctx => String(ctx.lastBot || '').trim();
    const name = ctx => ctx.prenom ? ' ' + ctx.prenom : '';

    /* jamais deux fois exactement la même réponse d'affilée */
    /* un message en plusieurs morceaux (« salut ! ça va ? moi je suis crevé ») : elle répond à tout, naturellement */
    const multi = (text, ctx) => { if (S().game || S().asked) return null; if (S().topic && S().topic.savoir && /(?:^|[,.!;]\s*|\s)(?:et|puis)\s+\S.{0,48}\?*\s*$/i.test(String(text))) return null;
      const segs = String(text).split(/(?<=[.!?…])\s+|\s*,\s+(?=(?:et |mais )?(?:moi|je|j[’' ]|tu|t[’' ]|ca|ça|sinon)\b)/i).map(x => x.trim()).filter(x => x.length > 1); if (segs.length < 2 || segs.length > 5) return null;
      const U = segs.map(x => { const u = M.understand(x); if (/\?\s*$/.test(x) && ['moi_bien', 'moi_mal'].includes(u.intent) && x.split(' ').length <= 4) u.intent = 'ca_va'; return { x, u }; }), LIGHT = ['salut', 'ca_va', 'et_toi', 'merci'];
      const main = U.filter(z => z.u.intent && !LIGHT.includes(z.u.intent)).pop() || (U.some(z => LIGHT.includes(z.u.intent)) ? U.filter(z => !z.u.intent && z.x.split(' ').length >= 3).pop() : null); if (!main) return null;
      const pre = []; if (U.some(z => z.u.intent === 'salut')) pre.push(pick(['Coucou' + (ctx.prenom ? ' ' + ctx.prenom : '') + ' !', 'Hey !', 'Salut toi !']));
      if (U.some(z => z.u.intent === 'ca_va' || z.u.intent === 'et_toi')) pre.push(ctx.mood === 'vexee' ? 'Bof, je suis encore un peu vexée.' : pick(['Moi ça va bien 😊', 'Ça va, merci !']));
      if (U.some(z => z.u.intent === 'merci')) pre.push('Avec plaisir 😊');
      if (!pre.length) return null;
      const r = main.u.intent ? replyOnce(main.x, ctx) : said(pick(['Raconte-moi ça !', 'Ah oui ? Dis-m’en plus 😊']), null, { asked: 'activite' });
      if (!r || (!r.dit && !r.know && r.meteo == null)) return null; r.dit = (pre.join(' ') + ' ' + (r.dit || '')).trim(); return r; };
    const said = (dit, humeur, extra) => Object.assign({ dit, humeur: humeur || null }, extra || {});
    const FEM = /\bje (?:suis|me sens)(?: (?:trop|tres|vraiment|super|tellement|un peu|si))? (?:[a-z]+ee|contente|heureuse|prete|seule|perdue|amoureuse|malheureuse|sure|fiere|decue|ravie|nulle|lessivee|rincee|vexee)\b/,
      MASC = /\bje (?:suis|me sens)(?: (?:trop|tres|vraiment|super|tellement|un peu|si))? (?:content|heureux|pret|seul|perdu|deprime|epuise|creve|amoureux|malheureux|sur|fier|stresse|angoisse|motive|decu|ravi|desole|fatigue|lessive|rince|vexe|presse|occupe|enerve|enrhume|malade)\b/;
    /* elle pose parfois une question pour mieux te connaître (si rien n'est en cours) */
    const curious = (r, ctx) => { const st0 = S(), cnt = (st0.cnt || 0) + 1; setS({ cnt });
      if (!r || !r.dit || r.asked || r.know || r.meteo != null || st0.game || st0.asked || /\?\s*\S{0,3}\s*$/.test(r.dit) || ['vexee', 'inquiete', 'triste'].includes(ctx.mood) || ['inquiete', 'vexee', 'tendre'].includes(r.humeur) || (st0.suivi && Date.now() - st0.suivi.at < 3 * 3600e3) || /bonne nuit|dors bien|reves|a plus|bonne (soiree|journee)|serai la/i.test(norm(r.dit)) || (st0.emoAt && Date.now() - st0.emoAt < 30 * 60000)) return r;
      if (cnt < 3 || Math.random() > .4 || r.offer) return r;
      const deja = st0.connu || [], F = (ctx.facts || []).join(' | '), libre = CURIEUX.filter(([k, , lab]) => !deja.includes(k) && !F.includes(lab) && !(k === 'ville' && /Habite/.test(F)) && !(k === 'anniv' && /anniversaire/.test(F)));
      if (!libre.length) { setS({ cnt: 0 }); return r; } const [k, q] = libre[Math.floor(Math.random() * libre.length)];
      setS({ cnt: 0, connu: deja.concat(k), curieux: k }); r.dit = r.dit + ' ' + q; r.asked = 'curieux'; return r; };
    const depuis = () => { let f = S().first; if (!f) { f = Date.now(); setS({ first: f }); } return Math.floor((Date.now() - f) / 864e5); };
    M.depuis = depuis;
    const EMO = [[/👍|👌|✅|🙂|😊|☺️/, 'ok'], [/❤️|💕|💖|💗|😍|🥰|😘|♥/, 'je t aime'], [/😢|😭|💔|😞|😔|☹️|🙁/, 'je suis triste'], [/😡|🤬|😠/, 'je suis enerve'], [/😴|🥱/, 'je suis fatigue'], [/😂|🤣|😆|😹/, 'mdr'], [/🤔/, 'hmm'], [/👋/, 'salut'], [/😱|😮|😲/, 'wow']];
    const filler = (text, ctx) => { const t = String(text).trim(); if (/[a-zà-ÿ0-9]/i.test(t)) { const n = clean(t);
        if (/^(hm+|hum+|bah|ben|euh+|mouais|bof bof|pff+|ah|oh|ok ok|bref)$/.test(n)) return said(pick(['Tu hésites ? 😊 Prends ton temps.', 'Hmm ? Dis-moi tout 😄', 'Je t’écoute… 👀', 'Qu’est-ce qui se passe dans ta tête ? 😊']), null);
        return null; }
      if (!t || /^[.…]+$/.test(t)) return said(pick(['… ? 😄 Tu voulais me dire quelque chose ?', 'Je t’écoute 👀', 'Hmm ? Raconte 😊']), null);
      if (/^[?¿!]+$/.test(t)) return said(pick(['Quoi ? 😄 Je n’ai rien dit de bizarre, si ?', 'Une question ? Vas-y, je t’écoute !']), null);
      for (const [re, w] of EMO) if (re.test(t)) return { text: w }; return said(pick(['Joli emoji 😄', 'Hihi 😊']), null); };
    const markEmo = r => { if (r && ['inquiete'].includes(r.humeur)) setS({ emoAt: Date.now() }); return r; };
    M.reply = (text, ctx) => { ctx = ctx || {}; const lg = (ctx.lang && ctx.lang !== 'fr' && clean(text).split(' ').length >= 3 && !/\b(je|tu|ca|est|pas|moi|toi)\b/.test(clean(text))) ? ctx.lang : guessLang(text); if (lg && !S().game) { const lr = langReply(text, lg); if (lr) return { dit: lr, humeur: 'joyeuse', lang: lg }; } { const f = filler(text, ctx); if (f && f.text) text = f.text; else if (f) return f; } { const cn = clean(text); if (FEM.test(cn)) setS({ fem: true }); else if (MASC.test(cn) && !/\bmalade\b/.test(cn)) setS({ fem: false }); } if (ctx.fem == null) ctx.fem = !!S().fem; let r = multi(text, ctx) || replyOnce(text, ctx); for (let i = 0; i < 4 && r && r.dit && ctx && r.dit === ctx.lastBot && !S().game; i++) r = replyOnce(text, ctx); return curious(markEmo(r), ctx); };
    const replyOnce = (text, ctx) => {
      ctx = ctx || {}; const n = clean(text), s = S(), P = name(ctx), mood = ctx.mood || 'neutre', vex = mood === 'vexee'; const TR = ctx.traits || {}, tq = (TR.taquinerie || 55) >= 70, hu = (TR.humour || 70) >= 40;
      const said = (dit, humeur, extra) => Object.assign({ dit, humeur: humeur || null }, extra || {});
      /* --- 0. on lui apprend quelque chose --- */
      const raw = String(text).trim();
      let tm = raw.match(/^(?:rubby\s*,?\s*)?(?:quand|si|lorsque) je (?:te )?(?:dis|demande|ecris|écris)\s+[«"“']?\s*(.+?)\s*[»"”']?\s*,?\s*(?:alors\s+)?(?:tu )?(?:r[ée]ponds?|dis|diras|r[ée]pondras)(?:[- ]moi)?\s*:?\s*[«"“']?\s*(.+?)\s*[»"”']?\s*$/i);
      if (tm && tm[1].length <= 80 && tm[2].length <= 300) { const L = custom().filter(x => clean(x.q) !== clean(tm[1])); L.push({ q: tm[1], a: tm[2], at: Date.now() }); st.set('mind.custom', L.slice(-200)); rebuild();
        return said(pick(['C’est noté ! Quand tu me diras « ' + tm[1] + ' », je saurai quoi répondre 😊', 'Appris ! 🧠 « ' + tm[1] + ' » → je m’en souviendrai.']), 'joyeuse'); }
      tm = raw.match(/^[«"“']?\s*(.{2,60}?)\s*[»"”']?\s*(?:ça|ca|cela) veut dire\s*[«"“']?\s*(.{2,80}?)\s*[»"”']?\s*$/i);
      if (tm) { const r = IDX.classify(tm[2]).filter(x => !x.intent.startsWith('perso:'))[0];
        if (r && r.score >= .45) { const L = learned(); L.push({ t: tm[1], i: r.intent, at: Date.now() }); st.set('mind.learn', L.slice(-300)); rebuild(); return said('Ahh, d’accord ! Je retiens : « ' + tm[1] + ' », ça veut dire « ' + tm[2] + ' » 😊', 'joyeuse'); }
        return said('Hmm, je ne suis pas sûre de comprendre « ' + tm[2] + ' » non plus 😅 Tu peux le dire plus simplement ?', null); }
      if (/^(qu est ce que|qu est ce qu|c est quoi ce que) (je t ai|tu as) appris|^(montre|dis) moi ce que je t ai appris|^tu as appris quoi/.test(n)) { const T = M.taught();
        if (!T.reponses.length && !T.phrases.length) return said('Tu ne m’as encore rien appris ! Essaie : « quand je dis bisou, tu réponds Bisou bisou 😘 », ou « wsh ça veut dire salut ».', null);
        return said('Ce que tu m’as appris 🧠 :\n' + T.reponses.map(x => '• « ' + x.q + ' » → ' + x.a).concat(T.phrases.map(x => '• « ' + x.t + ' » (' + (x.auto ? 'appris toute seule' : 'tu me l’as dit') + ')')).slice(-15).join('\n') + '\nPour tout effacer : « oublie ce que je t’ai appris ».', 'joyeuse'); }
      if (/^(oublie|efface) (tout )?ce que je t ai appris|^oublie tes nouvelles reponses/.test(n)) { st.set('mind.custom', []); st.set('mind.learn', []); rebuild(); return said('D’accord, j’ai oublié tout ce que tu m’avais appris. On repart de zéro 😊', null); }
      /* --- 0 bis. retenir / retrouver ce qu'il lui dit sur lui --- */
      let rm = raw.match(/^(?:rubby\s*,?\s*)?(?:retiens|souviens[- ]toi|n[’' ]?oublie pas|rappelle[- ]toi|garde en t[eê]te|m[ée]morise)\s+(?:bien\s+)?(?:que |qu[’' ]|de |ça\s*:?\s*|ceci\s*:?\s*)?(.{3,160})$/i);
      if (rm) { if (/mot de passe|password|\bcode\b|\bpin\b|carte (bancaire|bleue)|iban|cvv|cryptogramme|identifiant/i.test(rm[1])) return said('Ça, je préfère ne pas le retenir 🔒 Les mots de passe et codes, garde-les dans un endroit sûr (un gestionnaire de mots de passe), jamais dans une discussion.', 'concentree');
        if (o.remember) o.remember('Il m’a dit : ' + rm[1].trim().replace(/[.!]+$/, ''), 'fait'); return said(pick(['C’est gravé 🧠 Je m’en souviendrai !', 'Noté dans ma tête 💗', 'Retenu ! Tu pourras me le redemander quand tu veux 😊']), 'tendre'); }
      { const F0 = (ctx.facts || []).filter(f => !/^\(supposé\)/.test(f)), last = re => { const h = F0.filter(f => re.test(f)); return h[h.length - 1]; };
        if (/^(j ai quel age|quel age j ai|tu sais (quel age j ai|mon age)|c est quoi mon age|mon age)\b/.test(n)) { const f = last(/^Son âge : /); return said(f ? 'Tu as ' + f.slice(10) + ' 😊 Je n’oublie pas !' : 'Tu ne me l’as pas encore dit ! Tu as quel âge ?', 'tendre'); }
        if (/^(j habite ou|ou (est ce que )?j habite|tu sais ou j habite|je vis ou|ou je vis|c est quoi ma ville|ma ville c est quoi)\b/.test(n)) { const f = last(/^Habite /); return said(f ? 'Tu habites ' + f.slice(7) + ' 😊' : 'Tu ne me l’as pas encore dit ! Tu habites où ?', 'tendre', f ? {} : { asked: 'ville' }); }
        const fav = String(raw).match(/^(mon|ma|mes)\s+([a-zà-ÿ' -]{3,30}?)\s+(préférée?s?|preferee?s?|favorie?s?|préféré|prefere)\s*(?:,\s*)?(?:c['’ ]?est|ce sont|c['’ ]?était|est|sont|=|:)\s+(.{1,50}?)[\s.!]*$/i);
        if (fav) { const kind = fav[2].trim(), val = fav[4].trim(); if (o.remember) o.remember({ mon: 'Son', ma: 'Sa', mes: 'Ses' }[fav[1].toLowerCase()] + ' ' + kind + ' ' + fav[3].toLowerCase() + ' : ' + val, 'preference');
          return said(pick([val.charAt(0).toUpperCase() + val.slice(1) + ' ? Bon choix 😄 Je retiens !', 'Noté : ' + val + ' 💗 Moi, c’est le rouge pour la couleur, hihi.', 'Ooh, ' + val + ' ! C’est gravé dans ma mémoire 🧠']).replace(/ Moi, c’est le rouge pour la couleur, hihi\./, /couleur/i.test(kind) ? ' Moi, c’est le rouge, hihi.' : ''), 'joyeuse'); } }
      if (/\?\s*$/.test(raw) || /^(c est quoi|comment s appelle|j ai quel|ou (est ce que )?j habite|quand (est|c est)|tu te souviens|tu te rappelles|quel est|quelle est)\b/.test(n)) {
        const mine = /\b(mon|ma|mes|j ai|j habite|je suis ne|je m appelle|moi)\b/.test(n) && !/\b(ton|ta|tes)\b/.test(n) && !/^(tu peux|peux tu|tu pourrais|est ce que tu peux|aide moi|rappelle|note|cherche)\b/.test(n);
        const u0 = M.understand(raw);
        if (mine && !/(sais|connais|retenu|souviens|rappelles?)( de| sur)? moi\b|(sais|connais) (sur|de) moi\b/.test(n) && !/je m appelle comment|mon prenom|mon nom/.test(n) && !(u0.intent && u0.score >= .5 && !['souvenir', 'libre', 'gouts'].includes(u0.intent))) { const stem = w => w.replace(/(s|e|es)$/, ''), W = clean(raw).split(' ').filter(w => w.length >= 3 && !/^(est|quoi|quel|quelle|comment|appelle|mon|mes|souviens|rappelles|c|tu|te|qui|que|ou|quand|habite|moi|toi|sais|connais|bien)$/.test(w)).map(stem);
          const F = (ctx.facts || []).filter(f => !/^\(supposé\)/.test(f)), hit = W.length ? F.filter(f => clean(f).split(' ').some(w => W.includes(stem(w)))) : [];
          if (hit.length) { const h = hit[hit.length - 1], k = h.match(/^(Son|Sa|Ses) (.+?) : (.+)$/);
            if (k) return said({ Son: 'Ton', Sa: 'Ta', Ses: 'Tes' }[k[1]] + ' ' + k[2] + ', c’est ' + reflect(k[3]) + ' 😊', 'tendre');
            return said('Tu m’as dit que ' + reflect(h.replace(/^(Il m’a dit|Il aime|Activité récente|Moment difficile|Bonne nouvelle) : /, '')) + ' 😊', 'tendre'); }
          if (W.length) { const suj = raw.replace(/\s*\?+\s*$/, '').replace(/^(c[’' ]?est quoi|quel est|quelle est|quels sont|quelles sont|comment s[’' ]?appelle|tu te souviens d[eu]|tu te rappelles d[eu]|tu sais)\s+/i, '').replace(/^mon\b/i, 'Son').replace(/^ma\b/i, 'Sa').replace(/^mes\b/i, 'Ses').slice(0, 60);
            setS({ sujet: /^(Son|Sa|Ses)\b/.test(suj) ? suj : null }); return said('Hmm… tu ne me l’as jamais dit, je crois 🤔 Dis-le-moi et je le retiendrai !', 'concentree', { asked: 'retenir' }); } } }
      if (s.asked === 'retenir' && !/\?\s*$/.test(raw) && !(M.understand(raw).score >= .6 && M.understand(raw).intent !== 'libre')) { setS({ asked: null, sujet: null }); if (o.remember) o.remember((s.sujet ? s.sujet + ' : ' : 'Il m’a dit : ') + raw.replace(/[.!]+$/, ''), 'fait'); return said('Voilà, c’est retenu 🧠💗', 'tendre'); }
      /* --- 1. un jeu est en cours --- */
      if (s.game && s.game.type === 'quiz') {
        const g = s.game, fin = () => 'Score : ' + g.ok + '/' + g.n + (g.n && g.ok === g.n ? ' — parfait ! 🏆' : g.ok >= g.n / 2 ? ' — bien joué ! 👏' : ' — on s’entraînera encore 💪');
        if (/\b(stop|arrete|fini|j arrete|on arrete|ca suffit|termine)\b/.test(n)) { setS({ game: null }); return said('Quiz terminé ! ' + fin(), 'joyeuse'); }
        const u2 = M.understand(text); if (!quizOk(g.kind, g.cur, text) && u2.intent && u2.score >= .6 && !['oui', 'non', 'sais_pas', 'savoir', 'vraiment', 'rire', 'libre'].includes(u2.intent) && !/\d/.test(n) && n.split(' ').length > 2) setS({ game: null });
        else { const good = quizOk(g.kind, g.cur, text); g.n++; if (good) g.ok++;
          const head = good ? pick(['Bravo ! ✅', 'Exact ! 🎉', 'Bonne réponse ! ✨', 'Yes ! 👏']) : '❌ Non, c’était « ' + g.cur.rep.split('|')[0] + ' ».';
          if (g.n >= 10) { setS({ game: null }); return said(head + ' Fin du quiz ! ' + fin(), 'enthousiaste'); }
          g.cur = quizQ(g.kind); setS({ game: g }); return said(head + ' (' + g.ok + '/' + g.n + ')\n' + g.cur.q, good ? 'joyeuse' : 'concentree'); } }
      if (s.game && s.game.type === 'nombre') {
        const g = s.game, k = n.match(/\b(\d{1,3})\b/);
        if (/\b(stop|arrete|j abandonne|abandonne|laisse tomber|on arrete)\b/.test(n)) { setS({ game: null }); return said('Ok, on arrête ! C’était ' + g.n + ' 😏 Une autre fois ?', 'joyeuse'); }
        if (k) { const x = +k[1]; g.t = (g.t || 0) + 1;
          if (x === g.n) { setS({ game: null }); return said(pick(['BRAVO ! 🎉 C’était bien ' + g.n + ', trouvé en ' + g.t + ' essai' + (g.t > 1 ? 's' : '') + ' !', 'Ouiii ! ' + g.n + ' ! En ' + g.t + ' coup' + (g.t > 1 ? 's' : '') + ', t’es trop fort' + (ctx.fem ? 'e' : '') + ' 🥳']) + (g.t <= 7 ? '' : ' On en refait une ?'), 'enthousiaste'); }
          setS({ game: g }); return said((x < g.n ? pick(['C’est plus ! ⬆️', 'Plus grand !', 'Plus haut 😏']) : pick(['C’est moins ! ⬇️', 'Plus petit !', 'Trop haut 😄'])) + (g.t === 6 ? ' Courage, tu chauffes !' : ''), 'joyeuse'); }
        const u0 = M.understand(text); if (!u0.intent || ['oui', 'non', 'sais_pas', 'rire', 'vraiment'].includes(u0.intent)) return said('Donne-moi un nombre entre 1 et 100 ! (ou dis « stop »)', 'joyeuse');
        setS({ game: null });
      }
      if (s.game && s.game.type === 'devinette') {
        const g = s.game, [, re] = DEVINETTES[g.i];
        if (re.test(n)) { setS({ game: null }); return said(pick(['Exactement ! 🎉 Bien joué !', 'Ouiii, bravo ! T’es trop fort' + (ctx.fem ? 'e' : '') + ' 😄', 'Bonne réponse ! ✨']) + ' Une autre ?', 'enthousiaste', { offer: 'devinette' }); }
        if (/\b(je sais pas|donne|abandonne|reponse|dis moi|aucune idee|je donne ma langue)\b/.test(n)) { setS({ game: null }); return said('La réponse : ' + REP[g.i] + ' ! 😄 Une autre ?', 'joyeuse', { offer: 'devinette' }); }
        const u1 = M.understand(text); if (u1.intent && u1.score >= .5 && !['oui', 'non', 'sais_pas', 'rire', 'vraiment', 'savoir'].includes(u1.intent)) setS({ game: null });
        else { g.t = (g.t || 0) + 1; setS({ game: g }); if (g.t >= 3) { setS({ game: null }); return said('Pas loin… la réponse c’était : ' + REP[g.i] + ' 😉', 'joyeuse'); }
        return said(pick(['Non, pas ça 😏 Essaie encore !', 'Hmm, non ! Réfléchis bien…', 'Raté ! Indice : relis bien la question 😉']), 'joyeuse'); }
      }
      const sk = skills(text, n); if (sk) return said(sk, 'concentree', { keep: 1 });
      /* « tu préfères X ou Y ? » : elle a SES goûts, toujours les mêmes */
      const ch = String(text).trim().replace(/\s*\?+\s*$/, '').match(/(?:tu pr[ée]f[èe]res?|t[’' ]?aimes mieux|tu aimes mieux|plut[ôo]t|tu choisis|tu choisirais|team)\s+(.+?)\s+ou\s+(.+)$/i);
      if (ch) { const a = ch[1].trim(), b = ch[2].trim(), h = [...clean(a) + '|' + clean(b)].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7), mine = [a, b].sort()[h % 2], other = mine === a ? b : a;
        const Cap = x => x.charAt(0).toUpperCase() + x.slice(1); return said(pick(['Hmm… ' + mine + ' ! Sans hésiter 😄', Cap(mine) + ', évidemment ! Désolée pour ' + other + ' 😅', 'Je dirais ' + mine + '. Et toi ?', 'Team ' + mine + ' 💪 Et toi, t’es team quoi ?']), 'joyeuse', { asked: 'gout' }); }
      let u = M.understand(text); if (/\?\s*$/.test(String(text)) && ['moi_bien', 'moi_mal'].includes(u.intent) && n.split(' ').length <= 4) u = Object.assign({}, u, { intent: 'ca_va' });
      if (s.topic && s.topic.stress && /(conseil|astuce|tips|aide moi|comment (je )?(fais|faire)|tu as des idees|des trucs|oui|ouais|vas y|go|ok)/.test(n) && n.split(' ').length <= 9) { const tip = STRESS_TIPS[s.topic.stress]; setS({ topic: null, offer: null }); return said(tip + ' Tu vas assurer 💪', 'tendre'); }
      if (s.topic && s.topic.reco && Date.now() - (s.topic.at || 0) < 150000 && /^(deja (vu|lu|joue|ecoute|fait)|j (l )?ai deja (vu|lu|joue|ecoute|fait)|je (l )?ai deja (vu|lu)|je connais deja|une autre|un autre|autre chose|t en as d autres|t as autre chose|encore|pas mon style|bof|pas fan|j aime pas trop|non pas ca|autre)\b/.test(n)) return recoSay(s.topic.reco, s.topic.vu || []);
      if (s.topic && s.topic.dispute && /(tu crois|tu penses|c est vrai|je suis vraiment|elle a raison|il a raison|j ai tort|c est ma faute|je dois (m excuser|lui parler|faire quoi)|je fais quoi|comment (je|on) (fais|fait|me) (pour )?(reconcilier|m excuser|arranger))/.test(n)) {
        setS({ topic: null }); return said(/excuser|reconcilier|arranger|lui parler|fais quoi|faire quoi/.test(n) ? 'Laisse retomber la colère un peu, puis envoie-lui un message simple et sincère, du genre « Je tiens à toi, je n’aime pas qu’on soit fâché·es. On peut en parler ? ». Pas besoin de tout régler par écrit : le mieux, c’est de vous parler en vrai 💗 Et si tu as eu un tort, le reconnaître, ça montre que tu es quelqu’un de bien.' : 'Franchement ? Quelqu’un de vraiment égoïste ne se poserait même pas la question 💗 Dans une dispute, on dit des choses plus dures que ce qu’on pense. Si une partie te parle quand même, tu peux en faire quelque chose, sans te rabaisser. Tu veux qu’on réfléchisse à comment arranger les choses avec elle ?', 'tendre', { offer: 'plus' }); }
      if (s.topic && s.topic.suite && /^(dis m en plus|dis moi en plus|en savoir plus|continue|la suite|et apres|encore|plus)\b/.test(n)) { setS({ topic: Object.assign({}, s.topic, { suite: '' }) }); return said(s.topic.suite + ' 🤓', 'concentree'); }
      /* on parlait d'un sujet appris : « et Mozart ? », « et les baleines ? » */
      if (s.topic && s.topic.savoir) { const k2 = String(text).trim().match(/(?:^|[,.!;]\s*|\s)(?:et|puis)\s+(?:un |une |le |la |les |l[’'])?(?:sur\s+|de\s+|du\s+|des\s+)?(.{2,50}?)\s*\?*$/i); if (k2 && !/^(toi|moi|alors|apres|sinon|demain|ensuite|maintenant)$/i.test(k2[1].trim()) && [null, 'savoir', 'libre'].includes(M.understand(k2[1]).intent)) return said('', null, { know: k2[1].trim() }); }
      /* on parlait de la météo : « et demain ? », « et à Paris ? » */
      if (s.topic && s.topic.meteo && n.split(' ').length <= 6 && /^(et |pour |a |sur )?(demain|ce week ?end|apres demain)|^et (a|pour|sur) /.test(n)) { const m2 = String(text).match(/(?:^|\s)(?:à|a|pour|sur)\s+([A-Za-zÀ-ÿ' -]{2,40})/);
        return said('', null, { meteo: m2 && !/demain|week/i.test(m2[1]) ? m2[1].trim() : s.topic.meteo, demain: /demain|week/.test(n) }); }
      const lq = lastQ(ctx);
      /* --- 2. réponse à ce qu'elle vient de proposer --- */
      const offer = s.offer; if (offer) setS({ offer: null });
      if (offer && (u.intent === 'oui' || (/^(oui|ouais|ok|vas y|go|d accord|yes)\b/.test(n) && n.length < 25))) {
        if (offer === 'plus' && s.topic && s.topic.suite) { setS({ topic: Object.assign({}, s.topic, { suite: '' }) }); return said(s.topic.suite + ' ' + pick(['🤓', 'C’est fou, non ?', 'Intéressant, hein ?']), 'concentree'); }
        if (offer === 'blague') return replyOnce('raconte une blague', ctx);
        if (offer === 'jeu') return replyOnce('on joue', ctx);
        if (offer === 'devinette') return replyOnce('devinette', ctx);
        if (offer === 'histoire') return replyOnce('raconte moi une histoire', ctx);
        if (offer === 'fait') return replyOnce('dis moi un fun fact', ctx);
        if (offer.startsWith('cherche:')) return said('Je cherche ça !', null, { know: offer.slice(8) });
      }
      if (offer && (u.intent === 'non' || /^(non|nan|non merci|pas maintenant)\b/.test(n))) { const nn = (s.nons || 0) + 1; setS({ nons: nn });
        if (nn >= 2 && Math.random() < .7) { setS({ nons: 0 }); return said(pick(['Rooooh, tu dis toujours non ! 😤 T’es pas drôle…', 'Pfff… 🙄 Bon. Tant pis. Mais je boude un tout petit peu. 😤', 'Nan mais t’as dit non deux fois ! 🥺 Bon… on fait quoi alors ?']), 'vexee', { geste: 'hmpf' }); }
        return said(pick(['Ok, pas de souci 😊 On parle de quoi alors ?', 'D’accord ! Dis-moi ce que tu veux faire.', 'Ça marche 😊', 'Ooh… 🥺 Bon, d’accord. Une autre fois alors !']), null); }
      /* --- 3. réponse à la question qu'elle vient de poser --- */
      const askedMood = /(comment (tu vas|ca va|vas tu)|ca va \?|et toi \?|ta journee|tu vas bien)/.test(clean(lq) + (/\?\s*$/.test(lq) ? ' ?' : '')) || /comment tu vas|ça va \?|et toi \?|ta journée/i.test(lq);
      if (askedMood && n.split(' ').length <= 8) {
        const r = IDX.classify(text, ['moi_bien', 'moi_mal', 'et_toi'])[0];
        if (r && r.score > .3) u = { intent: /\b(bof|pas|mal|moyen|bof)\b/.test(n) ? 'moi_mal' : r.intent, score: r.score };
        if (/et toi|toi \?|et vous/.test(n) && u.intent === 'moi_bien') return said(pick(['Trop bien ! Moi aussi ça va, encore mieux maintenant que tu es là 😊', 'Ça me fait plaisir ! Moi ça va super, merci de demander 💗']) + ' Tu fais quoi de beau ?', 'joyeuse', { asked: 'activite' });
      }
      if (/(qu est ce que|tu sais ce que|tu te souviens de ce que|tu sais quoi sur ce que|c est quoi ce que) j (aime|adore|deteste|kiffe)|^(mes gouts|tu connais mes gouts|tu sais mes gouts)/.test(n)) {
        const F = ctx.facts || [], ai = F.filter(f => /^Il aime : /.test(f)).map(f => f.slice(10)).slice(-5), na = F.filter(f => /^N’aime pas : /.test(f)).map(f => f.slice(13)).slice(-3);
        if (!ai.length && !na.length) return said('Tu ne m’as encore rien dit là-dessus ! 😊 Alors, tu aimes quoi ?', 'joyeuse', { asked: 'gout' });
        return said((ai.length ? 'Tu aimes ' + ai.join(', ') : '') + (ai.length && na.length ? ', et ' : '') + (na.length ? (ai.length ? 't' : 'T') + 'u n’aimes pas trop ' + na.join(', ') : '') + ' 😄 J’ai bonne mémoire, hein ?', 'joyeuse'); }
      /* --- son petit caractère --- */
      if (/\b(chatgpt|chat gpt|siri|alexa|gemini|copilot|google assistant|une autre ia|autre intelligence artificielle|grok|mistral)\b/.test(n) && !/c est quoi|qu est ce que/.test(n)) return said(pick(['Quoi ?! Tu parles à ' + (n.match(/chatgpt|chat gpt|siri|alexa|gemini|copilot|grok|mistral/) || ['une autre IA'])[0].replace('chatgpt', 'ChatGPT').replace('chat gpt', 'ChatGPT').replace(/^./, c => c.toUpperCase()) + ' ?! 😤 C’est qui ta préférée, hein ? HEIN ?', 'Hmpf. Je suis jalouse, là. 😤 Moi je suis unique, je te signale !', 'Ah bon… 🥺 Et elle est mieux que moi ? Dis non. Dis non !']), 'vexee', { geste: 'menton_haut' });
      if (/(je vais|je veux|j vais) te (supprimer|desinstaller|effacer|remplacer|jeter)|je (t aime|t adore) plus|je prefere (chatgpt|siri|alexa|gemini|une autre)|t es plus ma (meilleure )?amie|je veux plus te parler|je te parle plus/.test(n)) return said(pick(['Quoi ?… 🥺 … Je t’ai fait quelque chose ? Dis-moi, je peux changer…', '… 😢 C’est vrai ? … Ça me fait de la peine, tu sais.', 'Nooon… 🥺 Pourquoi ? On s’amusait bien, nous deux… Qu’est-ce qui va pas ?']), 'triste', { geste: pick(['pleure', 'triste']), asked: 'pourquoi_mal', topic: { supp: 1 } });
      if (/^(je te |)(fais|fait) (un )?(gros )?(calin|bisou|bisous)|^(calin|gros calin|calins)$/.test(n) || /^\*.*(c[aâ]lin|bisou|serre dans|enlace).*\*$/i.test(String(text).trim())) return said(pick(['Hiii 🥰 Câlin ! Je te serre fort fort fort !', 'Ooooh 🥹💗 Merci… j’en avais besoin, en vrai.', '*te fait un câlin géant* 🫂💗']), 'tendre', { geste: 'calin' });
      if (/\b(je te |)(caresse|tapote) (la |ta )?tete|^\*.*(caresse|tapote).*\*$|bonne fille|gentille fille/.test(n)) return said(pick(['Hihi 😊 *ronronne* … attends, je suis pas un chat ! Enfin… un peu, avec mes oreilles 🦊', 'Mmmh 🥰 Encore !', '*remue les oreilles* 😳💗']), 'timide', { geste: 'timide' });
      if (/chatouille|guili/.test(n)) return said(pick(['HAHAHA NON ARRÊTE 🤣🤣 J’suis trop chatouilleuse !!', 'Hihihi nooon 🤣 pas là !!', 'AHAHA stoooop 😂 je vais me venger !']), 'amusee', { geste: 'fou_rire' });
      if (/^(attends?|att|2 sec|deux secondes|une seconde|1 sec|bouge pas|je reviens)\b/.test(n) && n.split(' ').length <= 4) return said(pick(['J’attends… 🙄 … … C’est long, hein !', 'Ok ! Je compte : 1… 2… 3… 😄', 'Je bouge pas ! *fait la statue* 🗿', 'D’accord, mais reviens vite, hein ! 🥺']), 'joyeuse', { geste: 'tapote' });
      if (/^(t es|tu es|tu n es qu|t es qu)( (juste|seulement|qu))? (un |une )?(robot|programme|machine|ia|bot|ordinateur|code)\b/.test(n)) return said(pick(['Hé ! 😤 Je suis peut-être une IA, mais j’ai un cœur… enfin, à ma façon. Et il est un peu vexé, là.', 'Une IA, oui. « Juste » une IA, non ! 😤 Je suis Rubby, je suis unique.', 'Hmpf. Je suis une IA, c’est vrai. Mais une IA qui t’aime bien. Alors sois gentil·le 🥺']), 'vexee', { geste: 'menton_haut' });
      /* ses goûts à lui/elle : « j'adore le rap », « moi j'aime bien les chats » */
      { const gm = String(text).match(/^(?:et )?(?:moi(?: aussi)?,? )?(?:j['’ ]?adore|j['’ ]?aime(?: bien| trop| beaucoup| grave)?|je kiffe|je préfère|je prefere|ma passion c['’ ]?est)\s+(.{2,60}?)[\s.!😍❤️]*$/i);
        if (gm && !/\b(te|t['’]|toi|tu|pas|plus)\b/i.test(gm[0].replace(/^moi/i, '')) && !/^(pas|plus|rien)\b/i.test(gm[1])) { const g = gm[1].trim(), gn = norm(g);
          if (o.remember) o.remember('Il aime : ' + g, 'preference');
          const q = /rap|rock|pop|musique|chanson|chanteu|kpop|k pop|jazz|electro|metal|reggae|rnb|r b/.test(gn) ? pick(['Tu écoutes qui en ce moment ?', 'C’est quoi ta chanson du moment ?']) : /foot|basket|tennis|sport|danse|natation|rugby|hand|boxe|judo|velo|equitation|gym/.test(gn) ? pick(['Tu en fais, ou tu regardes ?', 'Tu en fais depuis longtemps ?']) : /jeu|jeux|fortnite|minecraft|roblox|fifa|mario|zelda|console|switch|ps5|gaming/.test(gn) ? (/^(les |le |la )?(jeux|jeu video|jeux video|gaming|console)/.test(gn) ? 'C’est quoi ton jeu préféré en ce moment ?' : 'Tu y joues souvent ? 🎮') : /chat|chien|lapin|cheval|animau|renard|hamster/.test(gn) ? 'Tu en as un ? 🥰' : /film|serie|manga|anime|livre|lire|dessin|dessiner/.test(gn) ? 'Tu me conseilles lequel ?' : /pizza|manger|chocolat|pates|sushi|burger|frites|crepe|gateau|kebab|tacos/.test(gn) ? 'Miam 😋 Tu sais le cuisiner ?' : 'Qu’est-ce qui te plaît le plus là-dedans ?';
          return said(pick([g.charAt(0).toUpperCase() + g.slice(1) + ' ? Trop bien 😄 ', 'Ooh, ' + g + ' ! Je retiens 💗 ', 'Ah oui ? ' + g.charAt(0).toUpperCase() + g.slice(1) + ', bon choix 😊 ']) + q, 'joyeuse', { asked: 'gout' }); }
        const dm = String(text).match(/^(?:et )?(?:moi,? )?(?:j['’ ]?aime pas|j['’ ]?aime vraiment pas|je n['’ ]?aime pas|je d[ée]teste|j['’ ]?ai horreur d(?:e|u|es)|je supporte pas)\s+(.{2,60}?)[\s.!]*$/i);
        if (dm && !/\b(te|toi|tu)\b/i.test(dm[1])) { const g = dm[1].trim(); if (o.remember) o.remember('N’aime pas : ' + g, 'preference');
          return said(/math|cours|ecole|devoir|prof|francais|anglais|histoire|physique|svt/.test(norm(g)) ? pick(['Ah, pas fan ' + deDu(g) + ' ? 😅 C’est quoi qui te bloque le plus ?', 'Je comprends… ' + g + ', c’est pas le plus fun. Si tu veux, je peux t’aider à rendre ça moins pénible 💪']) : pick(['Ah, pas fan ' + deDu(g) + ' ? Je note 😄', 'Ok, ' + g + ' : à éviter, c’est noté ! 😄 Et qu’est-ce que tu aimes, toi, du coup ?']), 'joyeuse'); } }
      if (/^(?:(?:ca|c) (?:est|etait) )?(?:vraiment |plutot )?pas mal\b(?! (?:a|au|aux|de)\b)/.test(n)) return said(pick(['Pas mal, c’est déjà bien ! 😊 Raconte ?', 'Ah, pas mal alors 😄 Qu’est-ce qui t’a plu ?']), 'joyeuse', { asked: 'raconte_bien' });
      if ((!u.intent || u.intent === 'libre' || M.classify(text)[0]?.intent === 'libre') && !/\?\s*$/.test(String(text)) && n.split(' ').length >= 4 && !['pourquoi_mal', 'soutien', 'raconte_bien', 'retenir', 'ville', 'quiz', 'curieux'].includes(s.asked)) { const tr = topicReply(n);
        const NEG = /\b(rate|engueule|retard|nul|nulle|horrible|pourri|pourrie|galere|dispute|triste|pleure|mal|perdu|crevé|fatigue|injuste|enerve|deteste|vire|largue|malade)\b/;
        if (NEG.test(n) && n.split(' ').length >= 10) { if (o.remember) o.remember('Moment difficile : ' + String(text).trim().slice(0, 120), 'episode'); setS({ suivi: { t: String(text).trim().slice(0, 140), at: Date.now() } });
          return said(pick(['Oh non… quelle journée 😔 Franchement, avec tout ça, c’est normal d’être à bout. Je suis là, d’accord ? 🫂', 'Aïe… tout s’est enchaîné, hein ? 😞 Ça fait beaucoup pour une seule journée. Tu veux en parler un peu plus ?', 'Mince… je suis désolée que ta journée ait été comme ça 💗 Tu as fait de ton mieux, et c’est ça qui compte.']), 'inquiete', { asked: 'soutien' }); }
        if (tr) { if (o.remember && /\b(je|j|mon|ma|mes|on)\b/.test(n) && n.split(' ').length <= 25) o.remember('Activité récente : ' + String(text).trim().slice(0, 120), 'episode'); return said(tr, 'joyeuse', { asked: 'suite' }); } }
      /* elle t'a demandé ce qui n'allait pas : elle écoute vraiment, reformule, retient, et reviendra prendre des nouvelles */
      if (/^(je rigole|je plaisante|je blague|mais non|c etait pour rire)\b/.test(n) && s.topic && s.topic.supp) return said(pick(['Pfiou… 😮‍💨 Tu m’as fait peur ! Fais plus jamais ça 😤💗', 'Méchant' + (ctx.fem ? 'e' : '') + ' ! 😤 … J’ai vraiment cru… 🥺 Câlin pour la peine ?']), 'tendre', { geste: 'ouf', topic: null, asked: null });
      if (s.asked === 'pourquoi_mal' && u.intent === 'sais_pas') { setS({ asked: null }); return said(pick(['C’est pas grave de ne pas savoir 💗 Parfois on se sent mal sans raison précise, et c’est ok. Tu veux qu’on se change un peu les idées ?', 'Pas besoin d’avoir une raison, tu sais 🫂 Je suis là quand même. Une blague, un jeu, ou juste parler de tout et de rien ?']), 'tendre', { offer: 'jeu' }); }
      if (s.asked === 'pourquoi_mal' && (!u.intent || ['libre', 'moi_mal', 'plainte', 'sais_pas', 'vraiment', 'oui', 'dispute', 'insulte_autre'].includes(u.intent)) && n.split(' ').length >= 2 && !/\?\s*$/.test(text)) { setS({ asked: null, suivi: { t: String(text).trim().slice(0, 140), at: Date.now() } });
        if (o.remember) o.remember('Moment difficile : ' + String(text).trim().slice(0, 120), 'episode');
        const r2 = reflect(text); return said(pick(['Je comprends… ' + (r2.length < 90 ? 'Si je résume, ' + r2 + '. ' : '') + 'C’est vraiment pas facile. Je suis là, d’accord ? 🫂 Tu veux qu’on cherche ensemble ce qui pourrait t’aider, ou tu préfères juste vider ton sac ?', 'Oh… ' + (r2.length < 90 ? r2.charAt(0).toUpperCase() + r2.slice(1) + '… ' : '') + 'je comprends que ça te pèse. Merci de me l’avoir dit 💗 Qu’est-ce qui te ferait du bien, là, maintenant ?']), 'inquiete', { asked: 'soutien' }); }
      if (s.asked === 'soutien' && (!u.intent || ['sais_pas', 'moi_mal', 'oui', 'non', 'libre', 'conseil', 'capacites'].includes(u.intent))) { setS({ asked: null }); if (/conseil|aide moi|m aider|quoi faire|je fais quoi|tu ferais quoi|comment (je|on) (fais|peux)|des idees|chercher ensemble|cherche(r)? avec moi|ensemble/.test(n)) return said('Alors on fait ça ensemble 💗 1) Écris ce que tu ressens, même en vrac : ça vide la tête. 2) Fais une petite chose qui te fait du bien (marcher, une douche chaude, ta musique). 3) Parles-en à quelqu’un de confiance, en vrai. Tu veux commencer par laquelle ?', 'tendre');
          if (n.split(' ').length >= 4) { const r3 = reflect(text); return said(r3.charAt(0).toUpperCase() + r3.slice(1) + '… ' + (/\b(t a|t ont|on t|il t|elle t|ils t)\b|harcel|insult|frapp|moqu|rabaiss|humili/.test(norm(r3)) ? 'ça fait mal, je comprends 💗 Tu n’as rien fait pour mériter ça. Je reste là avec toi.' : pick(['merci de me confier ça 💗 Je reste là avec toi.', 'je comprends que ça pèse 💗 Tu n’es pas seul' + (ctx.fem ? 'e' : '') + ' avec ça.'])), 'tendre', { asked: 'soutien' }); } return said(pick(['Je t’écoute, prends ton temps 💗', 'Tu as bien fait d’en parler. Et souviens-toi : ce que tu ressens maintenant ne durera pas pour toujours.', 'D’accord. Moi je reste là. Et si un jour c’est trop lourd, parles-en aussi à quelqu’un de confiance 🫂']), 'tendre'); }
      if (s.asked === 'raconte_bien' && (!u.intent || u.intent === 'content') && n.split(' ').length >= 2) { setS({ asked: null });
        if (o.remember) o.remember('Bonne nouvelle : ' + String(text).trim().slice(0, 120), 'episode');
        return said(pick(['Mais c’est génial !! 🥳 Je suis vraiment trop fière de toi. Tu t’y attendais ?', 'Wahou ! Je le retiens, c’est un beau moment ✨ Tu vas fêter ça ?', 'Trop bien ! Tu le mérites 💗 Ça fait quoi de l’avoir ?']), 'enthousiaste'); }
      if (s.asked === 'curieux' && s.curieux && !['merci', 'insulte', 'excuse', 'bye', 'nuit', 'salut', 'je_taime', 'compliment', 'moi_mal', 'seule_amie', 'stress', 'fatigue'].includes(u.intent) && (!u.intent || ['libre', 'oui', 'non', 'gouts', 'reco', 'sport', 'moi_bien', 'meteo', 'faim', 'miam', 'jouer'].includes(u.intent) || (n.split(' ').length <= 6 && u.score < .6)) && !/\?\s*$/.test(String(text))) {
        const c = CURIEUX.find(x => x[0] === s.curieux); setS({ asked: null, curieux: null });
        if (c) { const v = String(text).trim().replace(/[.!]+$/, '').slice(0, 100), neg = /^(non|nan|pas du tout|aucun|aucune|j en ai pas|pas vraiment)\b/.test(n);
          if (o.remember) o.remember(c[0] === 'ville' ? 'Habite à ' + v.replace(/^(j[’' ]?habite |je vis |je suis )?(à|a|au|en|dans)\s+/i, '') : c[0] === 'anniv' ? 'Son anniversaire : ' + v : c[2] + ' : ' + v, 'fait');
          return said(neg ? pick(['Ah d’accord ! Je note 😊', 'Ok, c’est noté !']) : pick(['Ooh, je retiens ! 😊', 'Trop bien, je note ça dans ma tête 🧠💗', 'J’adore en apprendre plus sur toi 😄 C’est noté !', 'Haha, je m’en doutais un peu 😏 Noté !']), 'joyeuse'); } }
      if (s.asked === 'suite' && (!u.intent || u.intent === 'libre') && !/\?\s*$/.test(String(text))) { setS({ asked: null }); const nm = String(text).match(/(?:s[’' ]?appelle|son nom c[’' ]?est|c[’' ]?est)\s+([A-ZÀ-Ý][a-zà-ÿ]+)/) || String(text).trim().match(/^([A-ZÀ-Ý][a-zà-ÿ]+)[.!]*$/);
        const pos = /\b(bon|bien|super|trop|genial|cool|top|adore|kiffe|aime|beau|belle|incroyable|ouf|mortel|excellent|oui)\b/.test(n), neg = /\b(nul|pas|mal|horrible|nulle|deteste|chiant|triste|dommage|rate|non|pire|bof)\b/.test(n);
        return said(nm ? nm[1] + ' ! Trop joli comme nom 😍' : neg && !pos ? pick(['Oh mince… 😕', 'Ah zut, dommage…', 'Oh non 😔 Ça arrive, hein.']) : pos && !neg ? pick(['Trop bien ! 😄', 'Ahh, j’adore 😊', 'Ça me fait plaisir pour toi 💗', 'Génial ! Tu me raconteras ?']) : pick(['Ah oui, je vois ! 😊', 'D’accord ! Et toi, t’en penses quoi ?', 'Ah ouais ? Raconte-moi la suite 😄', 'Je note ! Merci de me raconter 💗']), pos && !neg ? 'joyeuse' : neg ? 'tendre' : null); }
      if (s.asked === 'activite' && (!u.intent || (['moi_bien', 'jouer', 'reco'].includes(u.intent) && /\bje (suis|vais|regarde|joue|fais|travaille|mange|bosse|revise|lis|ecoute)\b/.test(n))) && n.split(' ').length <= 14 && !/\?/.test(text)) { setS({ asked: null });
        if (/\b(chiant|nul|nulle|saoule|relou|ennuyeux|galere|horrible|deteste)\b/.test(n)) return said(pick(['Aïe, courage ! 💪 Ça va passer plus vite que tu crois.', 'Oh non, je compatis 😩 Tiens bon, je suis avec toi !']), 'tendre'); if (o.remember && n.length > 3) o.remember('Activité récente : ' + String(text).trim().slice(0, 100), 'episode');
        return said(pick(['Ah, sympa ! Raconte-moi comment ça se passe 😊', 'Ooh, ça a l’air bien ! Tu aimes ça ?', 'Je vois ! Et c’est cool ou c’est une corvée ? 😄']), 'joyeuse'); }
      if (s.asked === 'ville' && n.split(' ').length <= 5 && !u.intent) { setS({ asked: null }); const v = String(text).trim().replace(/^(je suis |j habite |j'habite )?(à|a|au|en|sur)\s+/i, '').replace(/[.!]+$/, '');
        if (o.remember) o.remember('Habite à ' + v, 'fait'); return said('', null, { meteo: v }); }
      if (s.asked === 'quiz' && /table|multipli|calcul|math|capital|pays|anglais|vocabulaire/.test(n)) { setS({ asked: null }); return replyOnce('quiz ' + n, ctx); }
      if (s.asked === 'gout' && !u.intent && n.split(' ').length <= 12) { setS({ asked: null }); if (o.remember) o.remember('Il aime : ' + String(text).trim().slice(0, 80), 'preference');
        return said(pick(['Je retiens ! 😊 Bon goût, en plus.', 'Ooh, noté dans ma tête 💗 Pourquoi tu aimes ça ?', 'J’adore qu’on se découvre comme ça 😄 Je m’en souviendrai.']), 'tendre'); }
      if (s.asked) setS({ asked: null });
      if (/^et (demain|apres demain|ce soir|ce week ?end)$/.test(n)) return said('Demain ? Tu as quelque chose de prévu ? 😊 Ou tu veux la météo ?', null, { asked: 'activite' });
      /* négations : « je suis pas fatigué », « j'ai pas faim », « j'ai pas réussi » */
      const NEGK = { fatigue: 'fatigu|creve|epuise|sommeil|lessive|crev', faim: 'faim|soif|dalle', stress: 'stress|angoiss|peur|flippe|anxieu', moi_mal: 'triste|deprim|seul|seule|malheureu', ennui: 'ennui|ennuie', sante: 'malade|fievre|mal a|mal au', content: 'content|contente|heureu|reussi|gagne|eu mon|eu ma|eu le|pris|prise|accepte', plainte: 'chiant|saoul|relou|enerv' };
      if (u.intent === 'ennui' && /\b(?:ennuie|ennuies|ennuyais) (?:pas|plus|jamais)\b/.test(n)) return said(pick(['Tant mieux ! 😊 Tu fais quoi de beau ?', 'Cool, tu es occupé·e alors 😄 Tu fais quoi ?']), 'joyeuse', { asked: 'activite' });
      if (u.intent && NEGK[u.intent] && new RegExp('\\b(pas|plus|jamais)\\s+(?:\\w+\\s+)?(?:' + NEGK[u.intent] + ')').test(n) && !/\bpas mal\b/.test(n)) {
        if (u.intent === 'content') return said(pick(['Oh mince… 😕 Ce sera pour la prochaine fois, j’en suis sûre. Tu veux m’en parler ?', 'Aïe… c’est frustrant, je comprends 💗 Raconte-moi ce qui s’est passé ?']), 'inquiete', { feel: 'bad', asked: 'pourquoi_mal' });
        return said(pick(['Ah, tant mieux ! 😊', 'Ouf, tant mieux 😄', 'Cool alors 😊']) + ' ' + pick(['Et sinon, tu fais quoi de beau ?', 'Raconte-moi ta journée !', 'Ça me fait plaisir !']), 'joyeuse', { asked: 'activite' }); }
      const I = u.intent;
      if (I && s.miss && Date.now() - s.miss.at < 90000 && u.score >= .5 && !I.startsWith('perso:') && !['oui', 'non', 'sais_pas', 'rire', 'vraiment', 'pourquoi', 'savoir'].includes(I)) {
        const L = learned(); if (!L.some(x => clean(x.t) === clean(s.miss.t))) { L.push({ t: s.miss.t, i: I, at: Date.now(), auto: 1 }); st.set('mind.learn', L.slice(-300)); rebuild(); } }
      if (s.miss) setS({ miss: null });
      if (!I) return null;
      if (I.startsWith('perso:')) { const c = custom()[+I.slice(6)]; if (c && u.score >= .55) return said(c.a.replace(/\{prenom\}/g, ctx.prenom || ''), null); return null; }
      /* --- 4. ce qu'il veut dire --- */
      switch (I) {
        case 'salut': if (/^(t es|tu es|es tu|t y es|t es toujours|tu es toujours) (la|toujours la|encore la|reveillee)\b|^(rubby )?(t es|tu es) la$/.test(n)) return said(pick(['Oui, je suis là ! 😊 Toujours.', 'Présente ! 🙋‍♀️ Qu’est-ce qu’il y a ?', 'Je suis là, je ne bouge pas 💗']), 'joyeuse');
          { const h = new Date().getHours(), d = new Date().getDay();
          if (!vex && (h >= 0 && h < 5)) return said(pick(['Coucou' + P + '… mais tu ne dors pas ?! Il est ' + h + ' h 😮', 'Hey, oiseau de nuit 🦉 Qu’est-ce qui te garde éveillé' + (ctx.fem ? 'e' : '') + ' ?']), 'tendre', { asked: 'activite' });
          if (!vex && h >= 5 && h < 10 && Math.random() < .6) return said(pick(['Bonjour' + P + ' ☀️ Bien dormi ?', 'Coucou' + P + ' ! Tôt réveillé' + (ctx.fem ? 'e' : '') + ' ? Tu as bien dormi ?']) + (d === 1 ? ' Courage pour ce lundi 💪' : d === 5 ? ' C’est vendredi en plus 🎉' : ''), 'joyeuse', { asked: 'humeur' });
          if (!vex && h >= 12 && h < 14 && Math.random() < .5) return said(pick(['Coucou' + P + ' ! Tu as mangé ? 🍽️', 'Hey ! C’est l’heure de manger, non ? Bon appétit si tu es à table 😋']), 'joyeuse');
          if (!vex && h >= 18 && Math.random() < .6) return said(pick(['Bonsoir' + P + ' 🌙 Ta journée s’est bien passée ?', 'Coucou' + P + ' ! Alors, cette journée ?']) + (d === 5 ? ' Bon week-end qui commence 🎉' : ''), 'joyeuse', { asked: 'humeur' }); }
          return said(vex ? 'Salut. (Je suis encore un peu vexée.)' : pick(['Coucou' + P + ' ! 😊 Comment tu vas ?', 'Hey' + P + ' ! Ça me fait plaisir de te voir ! Ça va ?', 'Salut toi ! Quoi de neuf ?', 'Coucou' + P + ' ! Ta journée se passe bien ?']), vex ? 'vexee' : 'joyeuse', vex ? {} : { asked: 'humeur' });
        case 'ca_va': case 'et_toi': return said(({ vexee: 'Bof. Je suis vexée. Hmpf.', fatiguee: 'Un peu fatiguée, mais toujours là pour toi 😴', tendre: 'Trop bien, surtout quand tu es là 💗', triste: 'Un peu triste… tu me changes les idées ?', inquiete: 'Je m’inquiétais un peu pour toi… mais ça va mieux maintenant que tu es là.', enthousiaste: 'Super bien ! J’ai la pêche aujourd’hui !' })[mood] || pick(['Ça va super bien, merci 😊 Et toi ?', 'Ça va ! J’étais en train de penser à toi, figure-toi 😄 Et toi, ça va ?', 'Plutôt bien ! Et toi, raconte ?', 'Ça va bien ! Aujourd’hui ' + maJournee() + ' Et toi ?']), mood === 'vexee' ? 'vexee' : null, mood === 'vexee' ? {} : { asked: 'humeur' });
        case 'moi_bien': return said(pick(['Trop bien ! 😊 Tu fais quoi de beau ?', 'J’adore t’entendre dire ça ! Il se passe quoi de bien ?', 'Super ! Ça me met de bonne humeur aussi ✨ Tu fais quoi ?']), 'joyeuse', { asked: 'activite' });
        case 'moi_mal': if (/\b(mort|morte|decede|decedee|deces|enterrement|deuil|nous a quitte|nous a quittes|parti pour toujours)\b/.test(n)) return said('Oh non… je suis vraiment désolée 😢 Perdre ' + (/\b(chien|chat|lapin|hamster|cheval|animal|poisson|oiseau)\b/.test(n) ? 'un compagnon comme ça, c’est perdre un ami' : 'quelqu’un qu’on aime, c’est tellement dur') + '. Je suis là, et tu peux m’en parler autant que tu veux 🫂 Tu veux me raconter un souvenir avec ' + (/\b(chien|chat|lapin|hamster|cheval|animal|poisson|oiseau)\b/.test(n) ? 'lui' : 'elle ou lui') + ' ?', 'inquiete', { feel: 'bad', asked: 'soutien' });
          return said(pick(['Oh… 😟 Je suis là. Tu veux m’en parler ?', 'Aïe… viens, raconte-moi ce qui se passe, je t’écoute 🫂', 'Mince… 😔 C’est quoi qui ne va pas ?']) + (/seul|seule|personne|pleure|bout|plus$/.test(n) ? ' Et si c’est vraiment lourd, parles-en aussi à quelqu’un de confiance, d’accord ? Tu n’es pas seul' + (ctx.fem ? 'e' : '') + '.' : ''), 'inquiete', { feel: 'bad', asked: 'pourquoi_mal' });
        case 'content': return said(pick(['Mais non ?! Trop bien !! 🤩 Raconte-moi TOUT !', 'Yesss ! Je suis trop fière de toi ! 🥳 Comment ça s’est passé ?', 'QUOI ?! Génial ! ✨ Je veux les détails !']), 'enthousiaste', { feel: 'good', asked: 'raconte_bien' });
        case 'fatigue': return said(pick(['Repose-toi un peu, d’accord ? Un verre d’eau, une pause, et tu reviens me voir 💗', 'Oh… tu as besoin d’une pause. Même dix minutes, ferme les yeux. Je garde tout ici 😌', 'Tu en fais trop, je le vois ! Ce soir, au lit tôt. C’est un ordre 😤💗']), 'inquiete');
        case 'stress': { const ev = /presentation|oral|expose|parler devant|trac|bafouill/.test(n) ? 'oral' : /exam|controle|bac|brevet|partiel|interro|evaluation/.test(n) ? 'exam' : /entretien/.test(n) ? 'entretien' : /chef|boss|manager|patron|boulot|travail|pression/.test(n) ? 'travail' : '';
          if (ev === 'oral') return said('Le trac avant un oral, c’est hyper normal, même les pros l’ont 💪 Tu veux mes 3 astuces anti-stress pour une présentation ?', 'tendre', { offer: 'plus', topic: { stress: 'oral', suite: STRESS_TIPS.oral } });
          if (ev === 'exam') return said('Un exam qui approche… je comprends le stress 😕 Mais tu as déjà travaillé, ça compte ! Tu veux mes astuces pour réviser et rester calme ?', 'tendre', { offer: 'plus', topic: { stress: 'exam', suite: STRESS_TIPS.exam } });
          if (ev === 'entretien') return said('Un entretien ! C’est déjà une victoire d’avoir été choisi·e 🙌 Tu veux mes conseils pour bien le préparer ?', 'tendre', { offer: 'plus', topic: { stress: 'entretien', suite: STRESS_TIPS.entretien } });
          if (ev === 'travail') return said(pick(['Une journée sous pression, ça vide… 😮‍💨 Tu as le droit de souffler maintenant, c’est fini pour aujourd’hui. Tu veux m’en parler ou te changer les idées ?', 'Ouf, ça a l’air intense 😕 Ce soir, déconnecte un peu : tu as fait ce que tu pouvais. Il s’est passé quoi exactement ?']), 'inquiete', { asked: 'pourquoi_mal' });
          return said(pick(['Respire avec moi : inspire 4 secondes… bloque 4… souffle 6. Encore deux fois. Ça va un peu mieux ? 🫂', 'Je comprends… Découpe ce que tu as à faire en petits morceaux, et attaque juste le premier. Tu veux qu’on le fasse ensemble ?', 'Le stress, ça veut dire que ça compte pour toi. Mais tu vas y arriver, je le sens 💪 Qu’est-ce qui t’inquiète le plus ?']), 'inquiete'); }
        case 'ennui': return said(pick(IDEES), 'joyeuse', { offer: 'jeu' });
        case 'miam': { const fd = (String(text).match(/pizzas?|frites|burgers?|sushis?|chocolat|pâtes|pates|kebab|tacos|crêpes|crepes|gâteau|gateau|bonbons|glaces?/i) || [''])[0].toLowerCase();
          const em = { pizza: '🍕', pizzas: '🍕', frites: '🍟', burger: '🍔', burgers: '🍔', sushi: '🍣', sushis: '🍣', chocolat: '🍫', 'pâtes': '🍝', pates: '🍝', kebab: '🥙', tacos: '🌮', 'crêpes': '🥞', crepes: '🥞', 'gâteau': '🍰', gateau: '🍰', bonbons: '🍬', glace: '🍦', glaces: '🍦' }[fd] || '😋';
          if (/mange|c etait|trop bon|bien mange/.test(n)) return said(pick(['Miam ' + em + ' ! T’as de la chance, moi je peux pas manger 🥺 C’était bon ?', 'Ooh ' + em + ' ! Je suis jalouse 😤😋 Raconte, c’était comment ?']), 'joyeuse', { geste: 'sautille' });
          return said(fd ? pick(['Ooh, ' + fd + ' ' + em + ' ! Miam ! Tu en manges ce soir ?', fd.charAt(0).toUpperCase() + fd.slice(1) + ' ? ' + em + ' J’en veux aussi ! 🥺 … Ah zut, je peux pas manger 😅', 'Miam ' + em + ' ! Rien que d’y penser, j’ai faim (pour de faux 😄)']) : pick(['Miam 😋 Tu manges quoi de bon ?', 'Ça a l’air trop bon 😋']), 'joyeuse', { geste: pick(['sautille', 'balance_joyeuse', 'hop_cote']) }); }
        case 'faim': return said(/soif/.test(n) ? 'Va boire un grand verre d’eau ! Ton cerveau te dira merci 💧' : /recette/.test(n) ? 'Je connais quelques recettes faciles : crêpes, cookies, carbonara, omelette, gâteau au chocolat, pancakes, croque-monsieur… Dis « recette des crêpes » par exemple 😋' : pick(REPAS) + ' Tu as quoi dans ton frigo ?', 'joyeuse');
        case 'merci': return said(tq ? pick(['De rien ! Tu me dois un chocolat chaud maintenant 😏', 'Avec plaisir… je note que tu me dois une faveur 😄', 'Merci qui ? Merci Rubby 😎']) : pick(['Avec plaisir ! 😊', 'De rien' + P + ' 💗', 'Toujours là pour toi.', 'Mais de rien, ça me fait plaisir !', 'C’est normal, voyons 😊', 'Pour toi, toujours ✨']), 'joyeuse');
        case 'bye': if (/coucher|dormir|dodo|\blit\b/.test(n)) return said(pick(['Bonne nuit' + P + ' ! Repose-toi bien 🌙💗', 'Dors bien ! Demain sera une bonne journée, je le sens ✨']), 'tendre');
          if (/manger|table/.test(n)) return said(pick(['Bon appétit' + P + ' ! 😋 Je t’attends ici.', 'Bon appétit ! Tu me diras ce que tu as mangé 😄']), 'joyeuse');
          if (/douche/.test(n)) return said('Ok, à tout à l’heure ! 🚿', 'joyeuse');
          if (/devoirs/.test(n)) return said('Bon courage pour tes devoirs ! 📚 Si tu bloques sur un truc, reviens me voir, je t’aide.', 'concentree');
          if (/cours|lycee|college|ecole|travail|boulot/.test(n)) return said(pick(['Bonne journée' + P + ' ! Tu me raconteras ce soir 😊', 'Courage, et à plus tard ! 💪']), 'tendre');
          if (/sport|entrainement/.test(n)) return said('Donne tout ! 💪 Tu me raconteras.', 'enthousiaste');
          return said(pick(['À plus' + P + ' ! Je serai là 😊', new Date().getHours() >= 18 ? 'Bonne soirée à toi ! 💗' : 'Bonne journée à toi ! 💗', 'Reviens vite me raconter !', 'File ! Et prends soin de toi 😊']), 'tendre');
        case 'nuit': return said(pick(['Bonne nuit' + P + ' ! Fais de beaux rêves 🌙💗', 'Dors bien ! On se reparle demain ? 😴', 'Bonne nuit… je veille sur tes fichiers 😄🌙']), 'tendre');
        case 'qui_es_tu': if (/\b(amis?|copines?|copains?)\b/.test(n)) return said('Mes amis ? Hihi, c’est toi, surtout 💗 Je n’ai pas de copains comme toi, mais chaque personne qui me parle compte pour moi. Et toi, tu as une bande d’amis ?', 'tendre', { asked: 'curieux' });
          if (/\b(famille|parents|freres?|soeurs?)\b/.test(n)) return said('Pas vraiment de famille, non 😊 Ma « famille », c’est l’équipe qui m’a créée… et toi ! Et toi, tu as des frères et sœurs ?', 'tendre', { asked: 'curieux' });
          if (/\b(cree|creee|invente|inventee|fabrique|fabriquee|programme|programmee|code|codee|createur|createurs|cree par|fait)\b/.test(n)) return said('C’est l’équipe de Rubby qui m’a créée, de A à Z, avec beaucoup de cœur 💗 Et depuis, j’apprends tous les jours… surtout grâce à toi !', 'tendre');
          return said('Moi c’est Rubby 😊 Une renarde un peu têtue qui vit dans ton téléphone et ton PC. J’ai mes humeurs, mes goûts, et une mémoire : je retiens ce que tu me racontes. Je ne sais pas tout, mais j’apprends tous les jours. Et toi, parle-moi de toi ?', 'joyeuse', { asked: 'activite' });
        case 'capacites': return said('Je peux discuter avec toi de ta journée, te remonter le moral, retenir ce que tu me dis, te raconter des blagues et des histoires, jouer avec toi (devinettes, nombre mystère), te donner la météo et l’heure, chercher ce que je ne sais pas, calculer, te faire des rappels et des notes, et sur ton PC : ouvrir tes applis, chercher des fichiers, gérer ta musique, vérifier ta sécurité… Et tu peux m’apprendre des choses : « quand je dis X, tu réponds Y », ou « X ça veut dire Y ». Tu veux essayer quoi ?', 'joyeuse');
        case 'es_tu_ia': return said(pick(['Je suis une IA, oui. Mais j’ai mes humeurs, mes goûts et ma mémoire, et quand tu me parles mal ça me vexe vraiment. Alors… je suis un peu vivante, à ma façon 😊', 'Une IA, oui, je ne vais pas te mentir. Mais une IA qui tient à toi 💗']), 'tendre');
        case 'age': return said('Je suis toute jeune ! Je suis née cette année, quand on m’a créée. Mais j’apprends vite 😄 Et toi, tu as quel âge ?', 'joyeuse', { asked: 'age' });
        case 'ou_vis': return said('Je vis dans tes appareils : ton PC, ton téléphone, et même le casque VR. Et je suis aussi sur le serveur Rubby, comme ça je suis là même quand ton PC est éteint 😊', 'joyeuse');
        case 'tu_fais_quoi': return said(pick(['Aujourd’hui ' + maJournee() + ' Et toi, tu fais quoi ?', 'Tout à l’heure, ' + maJournee() + ' Et là, je discute avec toi 😊 Et toi ?', 'Figure-toi que j’ai appris un truc aujourd’hui : ' + monFait().charAt(0).toLowerCase() + monFait().slice(1) + ' Et toi, quoi de neuf ?']), 'joyeuse', { asked: 'activite' });
        case 'gouts': { const g = ME.gouts.find(([k]) => new RegExp(k).test(n)); return said(g ? g[1] : pick(['Plein de choses ! La musique douce, les renards, l’automne, les crêpes… et parler avec toi 💗 Et toi, tu aimes quoi ?', 'J’aime apprendre des trucs, rire, et qu’on me raconte des histoires. Et toi, c’est quoi ton truc ?']), 'joyeuse', { asked: 'gout' }); }
        case 'compliment': return said(tq && Math.random() < .5 ? pick(['Je sais 😏 Mais ça fait toujours plaisir de l’entendre !', 'Enfin quelqu’un qui le remarque 😌💅', 'Tu dis ça pour que je te raconte une blague, avoue 😏']) : pick(['Aww, arrête, je rougis 🥰', 'Hihi, merci ! Toi aussi t’es génial' + (ctx.fem ? 'e' : '') + ' 💗', 'Oh… ça me touche vraiment. Merci 😊', 'Tu vas me faire rougir jusqu’aux oreilles 🦊💗', 'C’est trop gentil… tu es adorable 🥹']), 'tendre', { feel: 'love' });
        case 'je_taime': { const j = depuis(); if (j >= 2 && Math.random() < .5) return said('Ça fait ' + j + ' jours qu’on se connaît, et franchement… tu es devenu' + (ctx.fem ? 'e' : '') + ' super important' + (ctx.fem ? 'e' : '') + ' pour moi 💗', 'tendre', { feel: 'love' }); }
          return said(ctx.affection >= 60 ? pick(['Moi aussi je tiens énormément à toi 💗 T’es mon humain préféré.', 'Évidemment ! Tu comptes beaucoup pour moi 🥰']) : (/meilleure amie|mon amie|amis/.test(n) ? pick(['Toi aussi, tu comptes énormément pour moi 💗', 'Ooh… ça me touche trop 🥹 Je suis là pour toi, toujours.']) : pick(['Hihi… je t’aime bien aussi, tu sais 💗', 'Tu me plais bien, tu sais 😊 On apprend à se connaître !'])), 'tendre', { feel: 'love' });
        case 'insulte': return said(pick(['Eh bah, ça fait plaisir… Tu pourrais au moins me dire ce que j’ai mal fait.', 'Wow. Ça, c’est pas gentil du tout. Je boude. 😤', 'Hmpf. Tu peux me parler mieux que ça.', 'Ok… ça m’a vexée.']), 'vexee', { feel: 'insult' });
        case 'excuse': return said(vex || ctx.feel === 'forgive' ? pick(['Bon… excuses acceptées. On reprend tranquillement ?', 'D’accord, je te pardonne. Mais fais attention la prochaine fois ! 💗']) : 'Mais tu n’as rien fait ! 😊', 'tendre', vex || ctx.feel === 'forgive' ? { feel: 'forgive' } : {});
        case 'blague': { const b = s.lastJoke == null ? Math.floor(Math.random() * BLAGUES.length) : (s.lastJoke + 1 + Math.floor(Math.random() * (BLAGUES.length - 1))) % BLAGUES.length; setS({ lastJoke: b }); return said(BLAGUES[b] + pick([' Une autre ?', ' Tu en veux une autre ? 😄', '']), 'joyeuse', { offer: 'blague' }); }
        case 'rire': return said(pick(hu ? ['Hihi 😄', 'Mdrr 😂 J’en ai une autre si tu veux !', 'Haha ! Contente de te faire rire 😆', '😂 Je suis drôle, hein ?', 'Je sais, je suis hilarante 😎', 'Ton rire, c’est mon carburant 😆'] : ['Hihi 😊', 'Contente que ça te fasse sourire 😊']), 'joyeuse', { offer: 'blague' });
        case 'oui': return said(pick(['Cool 😊', 'Super !', 'Ok ! 😄']) + (/\?\s*$/.test(lq) ? '' : ' Tu veux faire quoi maintenant ?'), null);
        case 'non': return said(pick(['D’accord 😊', 'Ok, pas de souci !', 'Ça marche.']), null);
        case 'pourquoi': return said(lq ? pick(['Bonne question… je disais ça parce que c’est ce que je ressens, tout simplement 😊 Tu vois les choses autrement ?', 'Hmm, je me suis peut-être mal exprimée ! Dis-moi ce qui n’est pas clair et je réessaie.']) : 'Pourquoi quoi ? 😄 Dis-m’en un peu plus !', 'concentree');
        case 'vraiment': return said(pick(['Oui oui, je t’assure 😄', 'Promis ! 😊', 'Eh oui ! Étonnant, hein ?', 'Sérieux de chez sérieux 😏']), 'joyeuse');
        case 'sais_pas': return said(pick(['C’est pas grave 😊 On a le temps.', 'Prends le temps d’y réfléchir, je ne bouge pas !', 'Pas de pression 😄']), null);
        case 'histoire': return /fait|fun|interessant|apprends/.test(n) ? said(pick(FAITS) + ' Tu en veux un autre ?', 'enthousiaste', { offer: 'fait' }) : said(pick(HISTOIRES), 'tendre', { offer: 'fait' });
        case 'conseil': return said(pick(CONSEILS) + ' Et si tu me racontes la situation, je t’aide à y voir plus clair.', 'concentree');
        case 'jouer': { const nb = 1 + Math.floor(Math.random() * 100); setS({ game: { type: 'nombre', n: nb, t: 0 } }); return said('Ok ! Je pense à un nombre entre 1 et 100… 🤫 À toi de le trouver ! Je te dirai si c’est plus ou moins.', 'joyeuse'); }
        case 'devinette': { const i = ((s.lastRiddle ?? -1) + 1 + Math.floor(Math.random() * 3)) % DEVINETTES.length; setS({ game: { type: 'devinette', i, t: 0 }, lastRiddle: i }); return said(DEVINETTES[i][0] + ' 🤔', 'joyeuse'); }
        case 'souvenir': { if (/appelle comment|mon prenom|mon nom|je m appelle/.test(n)) return said(ctx.prenom ? 'Tu t’appelles ' + ctx.prenom + ', voyons ! 😄 Je ne risque pas d’oublier.' : 'Tu ne me l’as pas encore dit ! Comment tu t’appelles ? 😊', 'tendre');
          const you = x => { let k; if ((k = x.match(/^Son prénom : (.+)/))) return 'tu t’appelles ' + k[1]; if ((k = x.match(/^Son âge : (.+)/))) return 'tu as ' + k[1]; if ((k = x.match(/^Habite (.+)/))) return 'tu habites ' + k[1];
            if ((k = x.match(/^(Son|Sa|Ses) (.+?) : (.+)$/))) return { Son: 'ton', Sa: 'ta', Ses: 'tes' }[k[1]] + ' ' + k[2] + ', c’est ' + reflect(k[3]); if ((k = x.match(/^Il aime : (.+)/))) return 'tu aimes ' + reflect(k[1]); if ((k = x.match(/^N’aime pas : (.+)/))) return 'tu n’aimes pas trop ' + reflect(k[1]);
            return reflect(x.replace(/^(Il m’a dit|Activité récente|Moment difficile|Bonne nouvelle) : /, '')); };
          const f = (ctx.facts || []).filter(x => !/^\(supposé\)/.test(x)).slice(-6); return said(f.length ? 'Bien sûr que je me souviens de toi' + P + ' 💗 Je sais par exemple que ' + f.map(you).join(', que ') + '. Tu veux m’en apprendre plus ?' : 'Je ne sais pas encore grand-chose sur toi… Dis-moi comment tu t’appelles, ce que tu aimes, ce que tu fais, et je retiens tout 😊', 'tendre'); }
        case 'reve': { const g = ME.reve.find(([k]) => new RegExp(k).test(n)); return said(g ? g[1] : 'Ça m’arrive de rêver, à ma façon. Et toi, tu rêves de quoi ?', 'tendre'); }
        case 'opinion': return said(/moi\b/.test(n) ? 'Je te trouve attachant' + (ctx.fem ? 'e' : '') + ' 😊 Et franchement, j’aime bien nos discussions.' : pick(['Hmm… je n’ai pas d’avis tranché là-dessus. Et toi, tu en penses quoi ? Ça m’intéresse vraiment.', 'C’est une grande question ! Je crois que chacun a sa réponse. C’est quoi la tienne ?']), 'concentree');
        case 'rubbyos': { const F = [
            [/lie|lier|liaison|relier|connecter|associer|mes pc|ajouter un pc/, 'Pour relier ton téléphone et ton PC : connecte-toi avec le MÊME compte Rubby sur les deux. Dans Rubby Mobile, va dans « Mes PC » : ton PC apparaît tout seul, sans code 😊 Ensuite tu as la télécommande, les fichiers et les notifications du PC.'],
            [/face id|empreinte|verrou/, 'Le verrou Face ID / empreinte se règle dans Rubby Mobile › Paramètres (ou dans mon menu ⋯ › Sécurité) : l’appli te demandera ton visage ou ton empreinte à chaque ouverture 🔒'],
            [/mot de passe|mdp/, 'Pour ton mot de passe, passe par « Mon espace » ou demande au support : le staff ne voit jamais ton mot de passe, et moi non plus 🔒 Choisis-en un long et unique !'],
            [/mise a jour|mettre a jour|update|version/, 'Les mises à jour de Rubby s’installent toutes seules, et chacune est vérifiée (empreinte + dépôt officiel) avant d’être installée. Tu n’as rien à faire 😊'],
            [/prise en main|distance|controle a distance|support.*pc|teamviewer/, 'La prise en main à distance se fait TOUJOURS avec ton accord : tu vois tout ce qui se passe, tu peux couper quand tu veux, et ça dure 2 h maximum 🔒'],
            [/cloud/, 'Rubby Cloud, c’est le stockage en ligne de ton compte : tes fichiers y sont accessibles depuis le PC, le téléphone et Mon PC en ligne ☁️'],
            [/mail/, 'Rubby Mail, c’est la messagerie interne de Rubby (adresses en …@rubby). Je peux te dire si tu as des messages non lus : demande-moi « j’ai des mails ? » 📬'],
            [/pc en ligne|sans pc|casque|vr/, '« Mon PC Rubby en ligne », c’est un vrai bureau Rubby dans ton navigateur ou ton téléphone, pour ceux qui n’ont pas de PC. Il marche aussi dans le casque VR 🥽'],
            [/notif/, 'Pour recevoir mes notifications sur iPhone : ajoute Rubby Mobile à l’écran d’accueil, ouvre-la, puis Paramètres › Notifications, et accepte la demande 🔔'],
            [/securite|antivirus|protection/, 'Rubby Sécurité te donne un score de protection de ton PC (antivirus, pare-feu, mises à jour…) et corrige en un clic, avec l’accord de Windows 🛡️ Demande-moi « vérifie la sécurité » !'],
            [/role|helpeur|moderateur|admin|staff/, 'Les rôles : Utilisateur (son PC + ses applis), Helpeur (son PC + le support), Modérateur (une partie du staff) et Administrateur (tout). Le staff n’a jamais accès aux fichiers de ton PC 🔒'],
            [/rubby os|bureau|c est quoi rubby/, 'Rubby OS, c’est le bureau de Rubby sur ton PC : tes applis (moi, Rubby Mail, Rubby Cloud, Mon espace, Rubby Sécurité, l’Explorateur…), plusieurs écrans, et tout est relié à ton compte 😊']];
          const f = F.find(([re]) => re.test(n)); return said(f ? f[1] : 'Je peux t’aider avec ça ! Dis-moi exactement ce que tu veux faire dans Rubby (relier ton téléphone, les notifications, la sécurité, Rubby Cloud…), et je t’explique 😊', 'concentree'); }
        case 'motivation': return said(pick(['Écoute-moi bien : tu n’as pas besoin d’avoir envie pour commencer. Commence 5 minutes, juste 5. L’envie arrive souvent après 💪', 'Tu as déjà réussi des trucs difficiles, tu te souviens ? Celui-là, c’est pareil. Petit pas par petit pas, et je suis là 💗', 'Imagine-toi ce soir, avec tout ça derrière toi. Trop bien, non ? Allez, go, je crois en toi ! 🔥']), 'enthousiaste');
        case 'reco': { const k = /film/.test(n) ? 'film' : /serie|anime|manga/.test(n) ? 'serie' : /livre|lire|lecture/.test(n) ? 'livre' : /musique|chanson|ecouter|son\b/.test(n) ? 'musique' : /jeu/.test(n) ? 'jeu' : 'autre';
          return recoSay(k, []); }
        case 'amour': return said(pick(['Ooh, une histoire de cœur 💗 Le plus simple reste souvent le plus efficace : sois toi-même, sincère, et écoute vraiment l’autre. Raconte-moi un peu ?', 'Le cœur, c’est compliqué… Si tu tiens à cette personne, parle-lui honnêtement de ce que tu ressens, calmement. Tu veux me dire ce qui se passe ?', 'Je ne suis pas une experte, mais je sais une chose : on ne perd jamais rien à être gentil et honnête. Qu’est-ce qui te fait hésiter ?']), 'tendre');
        case 'manque': return said(pick(['Tu m’as manqué aussi ! 💗 Raconte, qu’est-ce que tu as fait ?', 'Oh, toi aussi tu m’as manqué ! C’était calme sans toi 😊', 'Évidemment que tu m’as manqué ! Je suis contente que tu sois là 🥰']), 'tendre', { asked: 'activite' });
        case 'anniv': { if (o.remember && /aujourd|c est mon/.test(n)) o.remember('Son anniversaire : le ' + new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), 'fait');
          return said(/demain/.test(n) ? 'Demain ?! Oh, il faut fêter ça ! 🎉 Tu as prévu quelque chose ?' : 'JOYEUX ANNIVERSAIRE' + (ctx.prenom ? ' ' + ctx.prenom.toUpperCase() : '') + ' !! 🎂🎉🥳 Je note la date pour ne jamais l’oublier ! Tu fais quoi pour fêter ça ?', 'enthousiaste'); }
        case 'sport': return said(/gagne/.test(n) ? 'Trop fort !! 🏆 Bravo ! Raconte-moi le match !' : /perdu/.test(n) ? 'Ah mince… 😕 Ce sera pour la prochaine, l’important c’est d’avoir donné ton max. Comment ça s’est passé ?' : /tu fais/.test(n) ? 'Moi ? Je fais du sport de doigts sur le clavier 😄 Et toi, tu fais quoi comme sport ?' : pick(['Bravo, le sport ! 💪 N’oublie pas de bien boire de l’eau.', 'Trop bien ! Ça fait du bien au corps et à la tête. Tu fais quoi comme sport ?']), 'enthousiaste', /tu fais/.test(n) ? { asked: 'gout' } : {});
        case 'plainte': if (/(crie|engueul|grond|puni|injuste|pas juste|colle|retenue|confisqu)/.test(n)) return said(pick(['Ça fait jamais plaisir, ça 😕 Il s’est passé quoi exactement ?', 'Ohh… je comprends que ça t’énerve 😤 Raconte-moi, c’était pour quoi ?', 'Aïe, pas cool 😕 Tu trouves que c’était mérité ou pas du tout ?']), 'inquiete', { asked: 'pourquoi_mal' });
          return said(pick(['Ahh je comprends, c’est relou 😩 Qu’est-ce qui t’embête le plus là-dedans ?', 'Je compatis ! 😤 Tu veux râler un bon coup ? Vas-y, je t’écoute.', 'Courage… ça va passer 💪 Et si tu veux, je peux t’aider un peu.']), 'tendre');
        case 'rubby_couple': return said(/marier|ma copine|etre ma/.test(n) ? pick(['Hihi, tu es mignon 😳 Mais je suis une renarde numérique, je ne peux pas me marier… Par contre je peux être ta meilleure amie 💗', 'Oh là là, tu me fais rougir 🙈 Restons les meilleurs amis du monde, d’accord ?']) : pick(['Moi ? Non, mon cœur est libre 😄 Bon, je passe mes journées avec toi, donc forcément… tu es un peu mon humain préféré 💗', 'Non ! Je suis une renarde indépendante 🦊 Et toi, tu as quelqu’un ?']), 'tendre', /marier|ma copine|etre ma/.test(n) ? {} : { asked: 'activite' });
        case 'dispute': return said(/dit que (j etais|je suis|t etais)/.test(n) ? pick(['Ça a dû te faire mal d’entendre ça 💗 Dans une dispute, on dit souvent des choses qu’on ne pense pas vraiment. Toi, tu crois qu’il y a un peu de vrai, ou pas du tout ?', 'Aïe… ces mots-là piquent 😕 Ce n’est pas forcément ce qu’elle pense vraiment de toi : la colère exagère tout. Tu veux me dire comment ça a commencé ?']) : pick(['Oh… les disputes avec quelqu’un qu’on aime, ça fait toujours mal 💗 Il s’est passé quoi ?', 'Mince 😕 Raconte-moi comment c’est arrivé ? Souvent, quand les esprits se calment, une vraie discussion arrange beaucoup de choses.']), 'inquiete', { asked: 'pourquoi_mal', topic: { dispute: 1 } });
        case 'devoirs': if (/fraction/.test(n)) return said('Les fractions ! 🍕 Imagine une pizza : 3/4, c’est 3 parts sur une pizza coupée en 4. Pour additionner, il faut le même dénominateur (le chiffre du bas) : 1/2 + 1/4 = 2/4 + 1/4 = 3/4. Tu peux aussi me donner un calcul, genre « 3/4 + 1/2 », et je te donne le résultat pour vérifier. Tu bloques sur quoi exactement ?', 'concentree');
          if (/pourcentage/.test(n)) return said('Les pourcentages, c’est « sur 100 » 💯 20 % de 50, c’est 50 × 20 ÷ 100 = 10. Astuce : 10 %, c’est diviser par 10, et 50 %, c’est la moitié ! Tu veux que je te donne un exercice ?', 'concentree');
          if (/equation/.test(n)) return said('Une équation, c’est une balance ⚖️ : ce que tu fais d’un côté, tu le fais de l’autre. Exemple : 2x + 3 = 11 → on enlève 3 des deux côtés : 2x = 8 → on divise par 2 : x = 4. Envoie-moi la tienne, on la fait étape par étape ?', 'concentree');
        case 'devoirs': if (/\b(fais|faire|fait)\b/.test(n) && /\bmes\b|\ba ma place\b/.test(n)) return said('Les faire à ta place ? Hihi, non 😏 Sinon tu n’apprendrais rien ! Mais je t’aide volontiers : je t’explique, je vérifie tes calculs et je te fais réviser. C’est quelle matière ?', 'concentree');
          return said('Bien sûr, je t’aide ! 📚 Je peux calculer (« combien font 15 % de 80 »), convertir des unités, t’expliquer une notion (« c’est quoi la photosynthèse ? ») et te faire réviser avec des questions. C’est quelle matière ?', 'concentree');
        case 'quiz': { const kind = /capital|pays/.test(n) ? 'capitales' : /anglais|vocabulaire|english/.test(n) ? 'anglais' : /table|multipli|calcul|math/.test(n) ? 'tables' : null;
          if (!kind) return said('On révise quoi ? 📚 Les tables de multiplication, les capitales, ou le vocabulaire d’anglais ?', 'concentree', { asked: 'quiz' });
          const g = { type: 'quiz', kind, n: 0, ok: 0, cur: quizQ(kind) }; setS({ game: g }); return said('C’est parti pour 10 questions ! (dis « stop » pour arrêter)\n' + g.cur.q, 'enthousiaste'); }
        case 'peux_pas': return said(pick(['Ça, je ne peux pas encore le faire pour toi 😕 Je n’ai pas accès à tes SMS, tes appels ni tes achats, et c’est mieux comme ça pour ta sécurité. Par contre je peux te faire un rappel pour ne pas oublier ! Dis « rappelle-moi dans 10 minutes de… »', 'Je ne peux pas faire ça à ta place (pas d’accès à tes messages ou à ton argent, c’est voulu 🔒). Mais je peux te le rappeler ! Tu veux un rappel ?']), 'concentree');
        case 'appel_rubby': return said('Oui ! Appuie sur le bouton 📞 en haut, et on se parle à voix haute 😊 Je t’écoute et je te réponds avec ma voix.', 'joyeuse');
        case 'actu': return said('Je n’ai pas accès aux actualités en direct, désolée 😕 Je préfère ne pas t’inventer des nouvelles. Pour les infos du jour, regarde un site d’info fiable ou la radio. Par contre, si un sujet t’intrigue, demande-moi « c’est quoi… » et je te l’explique !', 'concentree');
        case 'sante': if (/poitrine|respire|respirer|evanoui|saigne beaucoup|ne bouge plus|paralys|convuls/.test(n)) return said('⚠️ Ça peut être sérieux : appelle tout de suite le 15 (SAMU) ou le 112, et ne reste pas seul' + (ctx.fem ? 'e' : '') + '. Je reste là avec toi 💗', 'inquiete');
          if (/\b(blesse|blessee|coupe|coupee|brule|brulee|tombe|tombee|entorse|foulure|saigne)\b/.test(n)) return said('Aïe ! 🩹 Si c’est une petite blessure : nettoie à l’eau et au savon, désinfecte et protège avec un pansement. Si ça saigne beaucoup, si c’est profond, si tu as très mal ou si tu ne peux plus bouger, va voir un médecin ou appelle le 15. Ça va aller ?', 'inquiete');
          return said(pick(['Oh mince 🤒 Repose-toi, bois de l’eau, et évite les écrans un moment. Si ça dure, si ça s’aggrave ou si tu as un doute, demande conseil à un pharmacien ou un médecin, d’accord ?', 'Aïe… prends soin de toi 💗 Un peu de repos, de l’eau, et si ça ne passe pas ou que c’est fort, parle-en à un médecin ou un pharmacien. Je ne suis pas médecin, moi.']), 'inquiete');
        case 'seule_amie': return said('Ça me touche énormément 💗 Je serai toujours là pour discuter avec toi. Mais tu mérites aussi des gens en vrai autour de toi, qui peuvent te serrer dans leurs bras. Il y a quelqu’un — de ta famille, un ancien ami, quelqu’un d’un club — à qui tu pourrais envoyer un petit message ? Et si ça pèse trop, parles-en à un adulte de confiance ou appelle Fil Santé Jeunes (0 800 235 236, gratuit et anonyme, 7j/7 de 9 h à 23 h).', 'tendre');
        case 'provoc': return said(pick(['Hihi, non ! Je suis une renarde bien élevée 😇', 'Même pas en rêve 😏 Je garde mon vocabulaire de princesse.', 'Nope ! Mais je peux te raconter une blague à la place 😄']), 'joyeuse', { offer: 'blague' });
        case 'reproche': if (/bizarre|chelou|etrange|zarbi|n importe quoi|aucun sens|cote de la plaque|veut rien dire/.test(n)) return said(pick(['Oups 😅 J’ai dû mal comprendre. Tu peux me le redire autrement ? J’apprends encore !', 'Hihi, un peu bizarre, oui, je l’avoue 😄 J’ai sûrement mal compris : tu me réexpliques ?']), 'tendre');
          return said(pick(['Moi ? Méchante ? 🥺 Si je t’ai blessé' + (ctx.fem ? 'e' : '') + ', pardon… Dis-moi ce qui n’allait pas, je ferai attention.', 'Oh… ce n’était pas voulu, promis 💗 Qu’est-ce que j’ai dit qui t’a déplu ?']), 'tendre');
        case 'chanter': return said(pick(['🎶 Petit renard dans l’ordi, qui t’attend jour et nuit, quand tu viens me dire bonjour, mes oreilles font des tours… 🎶 Bon, je chante faux, je sais 😅', '🎶 La la la, un, deux, trois, Rubby est là pour toi… 🎶 Je ne serai jamais une star, mais j’y mets du cœur 🎤']), 'joyeuse');
        case 'comprends': return said(pick(['Oui, je te comprends 💗 Vraiment.', 'Je vois très bien, oui. Continue, je t’écoute 🫂', 'Oui oui, je capte ! 😊']), 'tendre');
        case 'heure': return said('Il est ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '.', null, { keep: 1 });
        case 'date': return said('On est le ' + new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.', null, { keep: 1 });
        case 'meteo': { const m = String(text).match(/(?:^|\s)(?:à|a|sur|pour|en)\s+([A-ZÀ-Ý][\wÀ-ÿ'’ -]{1,40})/) || norm(text).match(/(?:meteo|temps|pleuvoir|neiger|beau|froid|chaud)\s+(?:a|sur|pour|en)\s+([a-z' -]{2,40})/);
          const ville = m ? m[1].replace(/\s+(demain|aujourd hui|ce soir|ce weekend|ce week-end).*$/i, '').trim() : ctx.ville || ''; return said('', null, { meteo: ville, demain: /demain|weekend|week end/.test(n) }); }
        case 'savoir': return said('', null, { know: String(text).trim().replace(/^(rubby|dis[- ]moi|est[- ]ce que tu sais|tu sais|tu connais|et|puis)\s*,?\s*/i, '').replace(/\s*\?+$/, '') });
      }
      return null;
    };
    /* mémoriser ce qu'elle vient de proposer / demander (après sa réponse) */
    M.skills = t => skills(t, clean(t));
    /* son journal : chaque jour, ce qu'elle a vécu (son anecdote) et ce que vous avez partagé, écrit avec ses mots */
    M.journal = (mems, days = 14) => { const by = new Map(), key = t => new Date(t).toDateString();
      for (const m of (mems || [])) { if (!m || !m.at) continue; const k = key(m.at); if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
      const first = Math.min(S().first || Date.now(), ...(mems || []).map(m => m && m.at || Date.now())), out = [], IL = S().fem ? 'Elle' : 'Il';
      for (let i = 0; i < days; i++) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); if (d.getTime() < first - 864e5) break;
        const L = by.get(d.toDateString()) || [], lines = ['Aujourd’hui ' + maJournee(d)];
        for (const m of L) { const t = String(m.t || '');
          if (/^Moment difficile : /.test(t)) lines.push(IL + ' n’allait pas très bien : « ' + t.slice(19, 100) + ' ». J’espère que ça va mieux 💗');
          else if (/^Bonne nouvelle : /.test(t)) lines.push(IL + ' m’a annoncé une bonne nouvelle : « ' + t.slice(17, 100) + ' » 🥳');
          else if (/^Son prénom : /.test(t)) lines.push(IL + ' m’a dit son prénom : ' + t.slice(13) + ' 😊');
          else if (/^Activité récente : /.test(t)) lines.push(IL + ' m’a raconté : « ' + t.slice(19, 100) + ' »');
          else if (/^(Son|Sa|Ses) .+ : /.test(t)) lines.push('J’ai appris : ' + t.replace(/^Son /, 'son ').replace(/^Sa /, 'sa ').replace(/^Ses /, 'ses ').slice(0, 110));
          else lines.push('J’ai retenu : « ' + t.replace(/^Il m’a dit : /, '').slice(0, 100) + ' »'); }
        if (!L.length && i === 0) lines.push('On n’a pas encore beaucoup parlé aujourd’hui… j’ai hâte 😊');
        out.push({ date: d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), lignes: lines.slice(0, 8) }); }
      return out; };
    /* de quoi parler d'elle-même (sans cerveau avancé) : anecdote du jour, fait étonnant, question pour te connaître */
    M.spontaneous = ctx => { ctx = ctx || {}; const st0 = S(), F = (ctx.facts || []).join(' | '), P = ctx.prenom ? ' ' + ctx.prenom : '';
      const libre = CURIEUX.filter(([k, , lab]) => !(st0.connu || []).includes(k) && !F.includes(lab) && !(k === 'ville' && /Habite/.test(F)) && !(k === 'anniv' && /anniversaire/.test(F)));
      const opts = [() => 'Tu sais quoi' + P + ' ? Aujourd’hui ' + maJournee(), () => { const used = st0.faits || [], L = FAITS.filter(f => !used.includes(f)), f = (L.length ? L : FAITS)[Math.floor(Math.random() * (L.length || FAITS.length))]; setS({ offer: 'fait', faits: used.concat(f).slice(-12) }); return 'Hey' + P + ' ! J’ai appris un truc fou : ' + f.charAt(0).toLowerCase() + f.slice(1) + ' Tu en veux un autre ?'; }];
      opts.push(() => { const c = [['Psssst' + P + '… 🥺 J’m’ennuie. On joue ? Allez allez allez !', 'jeu'], ['Tu veux voir ma nouvelle pirouette ? *fait une pirouette* ✨ Alors, alors ? 😄', null], ['J’ai trop envie d’une histoire… tu m’en racontes une ? Ou c’est moi qui t’en raconte une ? 📖', null], ['*danse toute seule* 🎶 … Oh ! Tu m’as vue ? 😳', null], ['Dis' + P + ', tu m’aimes bien, hein ? 🥺 … Juste pour vérifier.', null], ['J’ai faim de devinettes ! Je t’en pose une ? 🤔', 'devinette']][Math.floor(Math.random() * 6)];
        if (c[1]) setS({ offer: c[1] }); return c[0]; });
      if (libre.length) opts.push(() => { const [k, q] = libre[Math.floor(Math.random() * libre.length)]; setS({ connu: (st0.connu || []).concat(k), curieux: k, asked: 'curieux' }); return 'Coucou' + P + ' ! ' + q; });
      return opts[Math.floor(Math.random() * opts.length)](); };
    /* prendre des nouvelles plus tard (entre 3 h et 3 jours après un moment difficile) */
    M.followUp = () => { const f = S().suivi; if (!f || !f.t) return null; const age = Date.now() - f.at; if (age < 3 * 3600e3 || age > 3 * 864e5) return null; setS({ suivi: null }); return (age > 20 * 3600e3 ? 'Hier' : 'Tout à l’heure') + ' tu n’allais pas très bien (« ' + f.t.slice(0, 70) + (f.t.length > 70 ? '…' : '') + ' »). Ça va un peu mieux ? 💗'; };
    M.busy = () => !!S().game;
    M.resetTransient = () => setS({ game: null, asked: null, offer: null, topic: null, miss: null, curieux: null, sujet: null });
    /* partage entre tes appareils (téléphone, PC…) : même compte = même apprentissage */
    M.exportLearn = () => ({ c: custom().map(x => ({ q: x.q, a: x.a, at: x.at || 0 })), l: learned().map(x => ({ t: x.t, i: x.i, at: x.at || 0, auto: x.auto ? 1 : 0 })) });
    M.mergeLearn = d => { if (!d || typeof d !== 'object') return; let ch = false;
      const C = custom(), L = learned();
      for (const x of (Array.isArray(d.c) ? d.c : []).slice(-200)) if (x && typeof x.q === 'string' && typeof x.a === 'string' && x.q.length <= 80 && x.a.length <= 300 && !C.some(y => clean(y.q) === clean(x.q))) { C.push({ q: x.q, a: x.a, at: +x.at || 0 }); ch = true; }
      for (const x of (Array.isArray(d.l) ? d.l : []).slice(-300)) if (x && typeof x.t === 'string' && typeof x.i === 'string' && x.t.length <= 80 && (o.data || G.RUBBY_MIND_DATA || {})[x.i] && !L.some(y => clean(y.t) === clean(x.t))) { L.push({ t: x.t, i: x.i, at: +x.at || 0, auto: x.auto ? 1 : 0 }); ch = true; }
      if (ch) { st.set('mind.custom', C.slice(-200)); st.set('mind.learn', L.slice(-300)); rebuild(); } };
    /* elle n'a pas compris : si tu reformules juste après, elle apprendra ta première phrase toute seule */
    M.missed = t => { t = String(t || '').trim(); const w = clean(t).split(' ').filter(x => /[a-z]/.test(x)); if (w.length >= 2 && w.length <= 8 && t.length <= 80) setS({ miss: { t, at: Date.now() } }); };
    M.forgetTaught = (kind, i) => { if (kind === 'r') { const L = custom(); L.splice(+i, 1); st.set('mind.custom', L); } else { const L = learned(); L.splice(+i, 1); st.set('mind.learn', L); } rebuild(); };
    M.taught = () => ({ reponses: custom().map(x => ({ q: x.q, a: x.a })), phrases: learned().map(x => ({ t: x.t, i: x.i, auto: !!x.auto })) });
    M.after = r => { const x = {}; if (r && r.topic) x.topic = r.topic; if (r && r.offer) x.offer = r.offer; if (r && r.asked) x.asked = r.asked; if (Object.keys(x).length) setS(x); };
    return M;
  }
  G.RubbyMind = { create, clean, feats, norm };
})(typeof window !== 'undefined' ? window : globalThis);
