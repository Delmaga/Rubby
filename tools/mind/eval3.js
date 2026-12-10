global.window = global; require('../../js/rubbyai/mind-data.js'); require('../../js/rubbyai/mind.js');
const mem = {}; const M = RubbyMind.create({ store: { get: (k, d) => k in mem ? mem[k] : d, set: (k, v) => { mem[k] = v; } } });
const T = { salut: ['hello toi', 'bonjour ma chère rubby', 'coucou c est encore moi'], ca_va: ['comment tu te portes', 'tu vas comment aujourd hui ma belle', 'tout va bien pour toi ?'],
  moi_mal: ['j ai passé une sale journée', 'je me sens pas très bien', 'aujourd hui c était nul', 'je suis vraiment triste ce soir'], moi_bien: ['je vais très bien merci', 'ça va trop bien aujourd hui'],
  content: ['je viens d avoir mon diplôme', 'je suis trop content aujourd hui', 'j ai réussi mon code'], fatigue: ['je suis lessivé', 'je tiens plus debout tellement je suis fatigué'],
  stress: ['je suis trop angoissé pour demain', 'j ai la boule au ventre pour mon exam'], ennui: ['je sais vraiment pas quoi faire', 'je m ennuie à mourir'], faim: ['qu est ce que je pourrais manger', 'je crève la dalle'],
  merci: ['merci c est sympa', 'un grand merci'], bye: ['j y vais à plus', 'à tout à l heure rubby', 'bon allez bye'], nuit: ['je vais me coucher bonne nuit', 'il est temps de dormir'],
  qui_es_tu: ['dis moi qui tu es', 'tu es qui exactement'], capacites: ['tu sais faire quoi au juste', 'qu est ce que tu peux faire'], es_tu_ia: ['tu es un robot ?', 'tu es une vraie fille ?'],
  gouts: ['tu aimes quoi comme films', 'c est quoi ton animal préféré'], compliment: ['t es trop mignonne', 't es vraiment intelligente'], je_taime: ['je t aime ma rubby', 'tu m aimes un peu ?'],
  insulte: ['t es trop bête', 't es vraiment inutile'], excuse: ['je suis désolé rubby', 'excuse moi pour tout à l heure'], blague: ['raconte nous une blague', 'tu peux me faire rire ?'],
  jouer: ['tu veux faire un jeu', 'on joue ensemble ?'], devinette: ['donne moi une devinette', 'une petite énigme ?'], souvenir: ['tu te rappelles de moi ?', 'tu sais comment je m appelle ?'],
  meteo: ['il fait froid dehors ?', 'quelle météo pour demain', 'est ce qu il pleut à paris'], savoir: ['qui a inventé le téléphone', 'c est quoi une galaxie', 'qu est ce que la démocratie'],
  conseil: ['tu peux me conseiller', 'qu est ce que tu ferais toi'], reve: ['tu as peur de quelque chose ?', 'est ce que tu rêves la nuit'], motivation: ['j ai besoin que tu me motives', 'aide moi à me motiver'],
  reco: ['tu connais un bon film', 'une série sympa à regarder ?'], manque: ['tu m as trop manqué', 'tu as pensé à moi ?'], histoire: ['raconte moi un truc sympa', 'dis moi quelque chose d intéressant'],
  amour: ['je suis amoureuse de mon voisin', 'comment savoir si il m aime'] };
let ok = 0, tot = 0; for (const [want, L] of Object.entries(T)) for (const t of L) { tot++; const u = M.understand(t); if (u.intent === want || (want === 'ca_va' && u.intent === 'et_toi')) ok++; else console.log(`  ✗ ${t} → ${u.intent} (${u.score.toFixed(2)}) attendu ${want}`); }
console.log(`Test neuf : ${ok}/${tot} (${Math.round(ok / tot * 100)} %)`);
