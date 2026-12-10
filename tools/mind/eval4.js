global.window = global; require('../../js/rubbyai/mind-data.js'); require('../../js/rubbyai/mind.js');
const mem = {}; const M = RubbyMind.create({ store: { get: (k, d) => k in mem ? mem[k] : d, set: (k, v) => { mem[k] = v; } } });
const T = { salut: ['salut salut ma belle', 'bonjour rubby comment tu vas'], moi_mal: ['ça va vraiment pas aujourd hui', 'je me sens super mal', 'j ai envie de rien'], moi_bien: ['ça va nickel merci'],
  content: ['j ai réussi mon contrôle de maths', 'trop heureux aujourd hui'], fatigue: ['je suis à bout de forces', 'je suis trop fatigué pour faire quoi que ce soit'], stress: ['je suis super stressé', 'j ai peur de pas y arriver demain'],
  ennui: ['je m ennuie trop là', 'j ai rien à faire ce soir'], faim: ['j ai super faim', 'tu as une idée de repas ?'], merci: ['merci infiniment rubby', 'merci beaucoup pour tout'], bye: ['à plus tard rubby', 'je dois partir à plus'],
  nuit: ['je vais dormir maintenant', 'bonne nuit à toi'], qui_es_tu: ['qui t a créée ?', 'comment tu t appelles ?'], es_tu_ia: ['tu es humaine ou pas ?', 't es une intelligence artificielle ?'],
  gouts: ['tu aimes les chiens ?', 'c est quoi ta couleur préférée'], compliment: ['tu es trop belle', 't es géniale franchement'], je_taime: ['je t aime trop', 'tu tiens à moi ?'], insulte: ['t es conne', 'tu es vraiment nulle'],
  excuse: ['pardon je voulais pas', 'je m excuse vraiment'], blague: ['une blague stp', 'raconte une blague drôle'], jouer: ['on fait un jeu ?', 'tu veux jouer ?'], souvenir: ['tu te souviens de mon prénom ?', 'qu est ce que tu sais de moi ?'],
  meteo: ['il va faire beau demain ?', 'il fait combien à lyon'], savoir: ['c est quoi la photosynthèse', 'qui était molière'], conseil: ['donne moi ton avis', 'j hésite tu me conseilles quoi'],
  motivation: ['j ai pas le courage de travailler', 'motive moi stp'], reco: ['conseille moi une série', 'tu me conseilles quel livre'], amour: ['j ai un crush sur quelqu un', 'comment parler à mon crush'],
  manque: ['tu m as manqué', 'je t ai manqué ?'], anniv: ['c est mon anniversaire aujourd hui'], sport: ['je reviens de la salle de sport', 'on a gagné notre match de foot'] };
let ok = 0, tot = 0; for (const [want, L] of Object.entries(T)) for (const t of L) { tot++; const u = M.understand(t); if (u.intent === want || (want === 'ca_va' && u.intent === 'et_toi')) ok++; else console.log(`  ✗ ${t} → ${u.intent} (${u.score.toFixed(2)}) attendu ${want}`); }
console.log(`Test n°4 (jamais vu) : ${ok}/${tot} (${Math.round(ok / tot * 100)} %)`);
