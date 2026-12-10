global.window = global; require('../../js/rubbyai/mind-data.js'); require('../../js/rubbyai/mind.js');
const mem = {}; const M = RubbyMind.create({ store: { get: (k, d) => k in mem ? mem[k] : d, set: (k, v) => { mem[k] = v; } } });
const T = { salut: ['coucou toi ça faisait longtemps', 'bonjour à toi rubby'], ca_va: ['tu vas bien aujourd hui ?', 'comment tu te sens ce matin'], moi_mal: ['je déprime un peu', 'franchement je vais pas bien du tout'],
  moi_bien: ['je vais bien merci'], content: ['j ai décroché mon stage !', 'super nouvelle j ai été augmenté'], fatigue: ['je suis à bout je dors debout', 'quelle fatigue aujourd hui'],
  stress: ['je flippe pour mon oral', 'j ai trop de pression au boulot'], ennui: ['je m ennuie terriblement', 'aucune idée de quoi faire ce soir'], faim: ['je mangerais bien quelque chose', 'idée de recette rapide ?'],
  merci: ['un immense merci', 'merci pour tout ce que tu fais'], bye: ['allez salut je file', 'à la prochaine rubby'], nuit: ['je vais me coucher bonne nuit à toi', 'au dodo'],
  qui_es_tu: ['tu es qui au juste', 'qui t a fait'], capacites: ['tu sais faire quoi d utile', 'à quoi tu peux me servir'], es_tu_ia: ['tu es une vraie fille ?', 't es une intelligence artificielle ou quoi'],
  gouts: ['tu préfères quel animal', 'quelle est ta saison préférée'], compliment: ['t es vraiment adorable', 'trop forte rubby'], je_taime: ['je t aime ma rubby', 'tu m aimes bien ?'],
  insulte: ['t es vraiment conne', 'tu sers vraiment à rien'], excuse: ['désolé de t avoir dit ça', 'pardon pour tout à l heure'], blague: ['une petite blague ?', 'raconte nous un truc drôle'],
  jouer: ['tu veux faire un jeu avec moi', 'on joue au nombre mystère'], devinette: ['pose moi une devinette difficile'], souvenir: ['tu te souviens de ce que je t ai dit sur moi ?'],
  meteo: ['il va faire beau ce week end ?', 'quel temps à marseille aujourd hui'], savoir: ['qui était cléopâtre', 'c est quoi la relativité'], motivation: ['donne moi de la motivation', 'j ai envie de tout lâcher'],
  reco: ['une bonne série à me conseiller ?', 'tu connais un bon jeu vidéo ?'], amour: ['je crois que je suis amoureux', 'comment je fais pour lui parler à elle'], manque: ['tu m as manqué rubby'],
  sport: ['je reviens de mon entraînement de foot'], plainte: ['ça me saoule les cours', 'mon boulot m énerve'], devoirs: ['tu peux m aider pour mon exercice de maths'], sante: ['j ai mal au ventre depuis ce matin'],
  peux_pas: ['envoie un sms à mon père'], chanter: ['chante moi un truc'], rubby_couple: ['tu as un amoureux ?'], seule_amie: ['tu es la seule qui me comprend'] };
let ok = 0, tot = 0; for (const [want, L] of Object.entries(T)) for (const t of L) { tot++; const u = M.understand(t); if (u.intent === want || (want === 'ca_va' && u.intent === 'et_toi')) ok++; else console.log(`  ✗ ${t} → ${u.intent} (${u.score.toFixed(2)}) attendu ${want}`); }
console.log(`Test n°5 (jamais vu) : ${ok}/${tot} (${Math.round(ok / tot * 100)} %)`);
