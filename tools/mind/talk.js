// Discussion de test avec le cerveau complet de Rubby (sans serveur : savoir/météo simulés)
global.window = global; ['core', 'mind-data', 'mind', 'brain'].forEach(f => require('../../js/rubbyai/' + f + '.js'));
const mem = {}; const store = { get: (k, d) => k in mem ? JSON.parse(JSON.stringify(mem[k])) : d, set: (k, v) => { mem[k] = v; } };
const B = RubbyBrain.create({ store, tools: {}, know: async q => /trou noir/.test(q) ? { titre: 'Trou noir', resume: 'Un trou noir est un objet céleste si compact que l’intensité de son champ gravitationnel empêche toute forme de matière ou de rayonnement de s’en échapper.' } : null,
  meteo: async v => ({ ville: v.charAt(0).toUpperCase() + v.slice(1), temp: 6, ciel: 'couvert ☁️', min: 3, max: 9, pluie: 60, demain: { min: 2, max: 8, ciel: 'de la pluie 🌧️', pluie: 80 } }) });
const L = (process.argv[2] || '').split('|').filter(Boolean);
(async () => { for (const t of L) { const r = await B.ask(t, {}); console.log('🧑 ' + t + '\n🦊 ' + r.dit + '   [' + r.humeur + (r.actions.length ? ' · ' + r.actions.map(a => a.outil).join(',') : '') + ']'); } })();
