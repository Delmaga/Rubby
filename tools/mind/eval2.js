global.window = global; require('../../js/rubbyai/mind-data.js'); require('../../js/rubbyai/mind.js');
const mem = {}; const M = RubbyMind.create({ store: { get: (k, d) => k in mem ? mem[k] : d, set: (k, v) => { mem[k] = v; } } });
const T = {
  salut: ['wesh rubby', 'bonjour bonjour ma rubby', 'yo ça dit quoi'], ca_va: ['et sinon tu vas bien ?', 'tu as passé une bonne journée toi ?', 'tu es en forme ce matin ?'],
  moi_mal: ['franchement ça va pas fort', 'j ai le cafard', 'ma copine m a quitté je suis mal', 'je suis au fond du trou'], moi_bien: ['ça va plutôt bien', 'franchement ça va'],
  content: ['j ai eu une super nouvelle aujourd hui', 'j ai été accepté dans l école que je voulais'], fatigue: ['je suis complètement épuisé', 'j ai trop mal dormi cette nuit'],
  stress: ['j ai le bac dans une semaine j angoisse', 'j ai trop de boulot je vais pas y arriver'], ennui: ['je m ennuie grave', 'il y a rien à faire ici'],
  faim: ['qu est ce que je pourrais cuisiner', 'j ai une faim de loup'], merci: ['merci t es top', 'merci pour ton aide'], bye: ['allez à plus tard', 'je file à demain'],
  nuit: ['je vais pioncer', 'il est tard je vais au lit bonne nuit'], qui_es_tu: ['c est qui qui t a programmée', 'tu t appelles comment déjà'],
  capacites: ['tu es capable de faire quoi', 'en quoi tu peux m aider'], es_tu_ia: ['est ce que tu es consciente', 't es juste un programme non ?'],
  gouts: ['quel est ton plat préféré ?', 'tu aimes les animaux ?', 'c est quoi ton film préféré'], compliment: ['t es la plus belle', 'franchement t es trop forte'],
  je_taime: ['je t aime trop rubby', 'tu tiens à moi ?'], insulte: ['t es complètement débile', 'tais toi un peu'], excuse: ['je m excuse pour tout à l heure', 'pardonne moi stp'],
  blague: ['tu connais des blagues ?', 'une blague drôle stp'], jouer: ['on peut jouer ?', 'j ai envie de jouer à un jeu'], devinette: ['fais moi une énigme', 'teste moi avec une devinette'],
  souvenir: ['tu te rappelles comment je m appelle ?', 'tu sais qui je suis ?'], meteo: ['il fait beau dehors ?', 'est ce qu il va neiger ce week end', 'il fait quelle température'],
  savoir: ['c est quoi un exoplanète', 'qui est mozart', 'explique moi ce qu est l adn', 'c est quoi la capitale du canada'], heure: ['quelle heure est il svp'],
  date: ['quelle date on est aujourd hui'], conseil: ['tu me conseilles quoi', 'je dois faire quoi selon toi'], reve: ['tu fais des rêves ?', 'tu es triste parfois ?'],
};
let ok = 0, tot = 0; for (const [want, L] of Object.entries(T)) for (const t of L) { tot++; const u = M.understand(t); if (u.intent === want || (want === 'ca_va' && u.intent === 'et_toi')) ok++; else console.log(`  ✗ ${t} → ${u.intent} (${u.score.toFixed(2)}) attendu ${want}`); }
console.log(`Phrases jamais vues : ${ok}/${tot} (${Math.round(ok / tot * 100)} %)`);
