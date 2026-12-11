// Envoie des milliers de messages variés (phrases d'entraînement, mélanges, bruit) : aucune erreur ne doit sortir.
global.window = global; ['core', 'mind-data', 'mind', 'brain'].forEach(f => require('../../js/rubbyai/' + f + '.js'));
const D = RUBBY_MIND_DATA, all = Object.values(D).flat(); const R = a => a[Math.floor(Math.random() * a.length)];
const noise = ['', ' ', '?', '!!!', '😂😂', '...', 'a', '12', '3+', 'é', '«»', '<script>', '\n\n', 'x'.repeat(3000), '{"dit":1}', 'quand je dis', 'retiens que', 'ça veut dire', 'et', 'stop', '50', 'oui', 'non', 'rappelle-moi à 25h de rien', 'quel temps il fait à', 'traduis en anglais', 'combien font', '1/0', '9'.repeat(400)];
const mem = {}, T = { rappel: { desc: 'r', run: async () => 'ok' }, note: { desc: 'n', run: async () => 'ok' }, recherche_web: { desc: 'w', run: async () => 'ok' } };
const B = RubbyBrain.create({ store: { get: (k, d) => k in mem ? JSON.parse(JSON.stringify(mem[k])) : d, set: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); } }, tools: T, know: async q => Math.random() < .5 ? { titre: 'X', resume: 'Y.', suite: 'Z.' } : null, meteo: async v => Math.random() < .5 ? { ville: v, temp: 1, ciel: 'c', min: 0, max: 2, pluie: 0, demain: null } : null });
(async () => { let err = 0, empty = 0, sil = 0, n = 0; const t0 = Date.now();
  for (let i = 0; i < 3000; i++) { const r = Math.random(); const m = r < .55 ? R(all) : r < .75 ? R(all) + ' ' + R(all) : r < .9 ? R(noise) : R(all).split('').reverse().join('');
    try { const out = await B.ask(m, {}); n++; if (out && out.silence) { sil++; } else if (!out || typeof out.dit !== 'string' || !out.dit.trim()) { empty++; if (empty < 6) console.log('  réponse vide pour :', JSON.stringify(m).slice(0, 60)); } }
    catch (e) { err++; if (err < 6) console.log('  ERREUR', e.message, 'pour', JSON.stringify(m).slice(0, 60)); } }
  console.log(`${n} messages, ${err} erreur(s), ${empty} réponse(s) vide(s), ${sil} silence(s) de bouderie, ${Math.round((Date.now() - t0) / n)} ms par message`); })();
