// Évalue la compréhension sur des phrases JAMAIS vues à l'entraînement.
global.window = global; require('../../js/rubbyai/mind-data.js'); require('../../js/rubbyai/mind.js');
const mem = {}; const M = RubbyMind.create({ store: { get: (k, d) => k in mem ? mem[k] : d, set: (k, v) => { mem[k] = v; } } });
const T = {
  salut: ['bonjour ma rubby', 'coucouuu', 'salut ça fait longtemps', 'hey toi', 'bonsoir rubby'],
  ca_va: ['comment ça va aujourd hui', 'tu vas bien ma belle ?', 'ça va de ton côté ?', 'la forme rubby ?', 'tu te sens bien ?'],
  moi_mal: ['jsuis pas bien', 'ça va pas trop aujourd hui', 'je suis tellement triste', 'j ai eu une journée horrible', 'je me sens vraiment seul ce soir'],
  moi_bien: ['ça va super bien', 'nickel et toi', 'tranquille'],
  content: ['j ai réussi mon examen !', 'j ai eu mon permis aujourd hui', 'devine quoi j ai gagné le match'],
  fatigue: ['je suis trop crevé', 'jsuis mort de fatigue', 'j ai super sommeil'],
  stress: ['j ai un contrôle de maths demain et je stresse', 'je suis trop stressé par le boulot', 'j ai peur de rater mon entretien'],
  ennui: ['je m ennuie de ouf', 'je sais pas quoi faire de ma journée', 'trouve moi un truc à faire'],
  faim: ['j ai trop la dalle', 'je mange quoi ce midi', 'une idée de repas pour ce soir ?'],
  merci: ['merci beaucoup ma belle', 'trop gentille merci', 'merciii'],
  bye: ['bon je dois y aller', 'à toute à l heure', 'je te laisse bisous'],
  nuit: ['allez bonne nuit', 'je vais me coucher là', 'dodo bonne nuit rubby'],
  qui_es_tu: ['t es qui toi', 'comment tu t appelles ?', 'qui t a créé ?', 'présente toi un peu'],
  capacites: ['tu peux faire quoi pour moi ?', 'tu sers à quoi exactement', 'qu est ce que tu sais faire'],
  es_tu_ia: ['t es un robot ou pas ?', 'tu as des sentiments ?', 'tu es une vraie personne ?'],
  age: ['t as quel âge toi ?', 'quel est ton âge'],
  tu_fais_quoi: ['tu fais quoi de beau toi', 'qu est ce que tu fais là'],
  gouts: ['c est quoi ta couleur préférée ?', 'tu aimes quel genre de musique', 'tu préfères les chats ou les chiens ?'],
  compliment: ['t es trop belle rubby', 't es vraiment géniale', 'bien joué !'],
  je_taime: ['je t aime fort', 'tu m aimes ?', 'tu es mon amie ?'],
  insulte: ['t es vraiment nulle', 'ferme la', 'tu sers à rien'],
  excuse: ['pardon rubby je voulais pas', 'désolé pour tout à l heure', 'excuse moi'],
  blague: ['raconte moi une blague stp', 't as une blague ?', 'fais moi rire'],
  rire: ['mdrrr', 'ptdrr', 'hahaha trop drôle'],
  jouer: ['on joue à un jeu ?', 'tu veux jouer avec moi', 'on fait un petit jeu'],
  devinette: ['pose moi une devinette', 't as une énigme ?'],
  souvenir: ['tu te souviens de moi ?', 'c est quoi mon prénom ?', 'qu est ce que tu sais de moi'],
  meteo: ['quel temps fait il à marseille', 'il va pleuvoir demain ?', 'la météo stp'],
  savoir: ['c est quoi un trou noir', 'qui était napoléon bonaparte', 'qu est ce que la photosynthèse ?', 'qui a inventé l ampoule'],
  heure: ['il est quelle heure ?', 't as l heure'],
  histoire: ['raconte moi une histoire', 'dis moi un truc intéressant'],
  conseil: ['j ai besoin d un conseil', 'tu ferais quoi à ma place ?'],
  reve: ['tu rêves la nuit ?', 'tu as peur de quoi ?'],
};
let ok = 0, tot = 0; const bad = [];
for (const [want, L] of Object.entries(T)) for (const t of L) { tot++; const u = M.understand(t); if (u.intent === want) ok++; else bad.push(`${t}  → ${u.intent} (${u.score.toFixed(2)}) attendu ${want}`); }
console.log(`Compréhension : ${ok}/${tot} (${Math.round(ok / tot * 100)} %)`); bad.forEach(b => console.log('  ✗ ' + b));
const none = ['ma voiture fait un bruit bizarre', 'le chat de ma voisine est roux', 'demain je vais chez ma grand mère'];
none.forEach(t => { const u = M.understand(t); console.log('  (libre) ' + t + ' → ' + u.intent + ' ' + u.score.toFixed(2)); });
