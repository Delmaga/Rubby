/* ==========================================================================
   RUBBY — sa bibliothèque de gestes (corps, posture, petites manies, effets)
   Chaque geste est une petite fonction du temps (p : de 0 à 1) qui renvoie des décalages :
     pitch (pencher avant/arrière), yaw (tourner le buste), roll (incliner sur le côté),
     x / y / z (se déplacer, sauter, s'approcher), rot (pivoter tout le corps), sc (gonfler),
     cam (la caméra s'approche), shake (tremblement).
   a = intensité, m = côté (−1 ou 1). L'avatar tire a, m et la vitesse au hasard à chaque fois :
   ~80 gestes × intensité × vitesse × côté × effets → des milliers de variantes, jamais deux fois pareil.
   ========================================================================== */
const PI = Math.PI, S = Math.sin, A = Math.abs;
const bell = p => S(PI * p);                                  /* monte puis redescend */
const osc = (p, n) => S(2 * PI * n * p);                       /* oscille n fois */
const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const hold = (p, a = .2, b = .8) => p < a ? ease(p / a) : p > b ? ease((1 - p) / (1 - b)) : 1;   /* va, reste, revient */
const quick = p => Math.min(1, p * 5) * Math.pow(1 - p, 1.5);  /* départ vif, retour lent */

export const GESTES = {
  /* --- oui, non, écoute --- */
  hoche: { d: .9, f: (p, a) => ({ pitch: .09 * a * osc(p, 2) * bell(p) }) },
  hoche_vite: { d: .6, f: (p, a) => ({ pitch: .07 * a * osc(p, 3) * bell(p) }) },
  hoche_lent: { d: 1.6, f: (p, a) => ({ pitch: .1 * a * osc(p, 1.5) * bell(p) }) },
  non: { d: 1, f: (p, a) => ({ yaw: .12 * a * osc(p, 2.5) * bell(p) }) },
  non_non: { d: 1.4, f: (p, a) => ({ yaw: .14 * a * osc(p, 4) * bell(p), pitch: .03 * bell(p) }) },
  ecoute: { d: 2.2, f: (p, a, m) => ({ z: .06 * a * hold(p), roll: .1 * a * m * hold(p), pitch: .03 * hold(p) }) },
  ecoute_fort: { d: 2, f: (p, a, m) => ({ z: .12 * a * hold(p), roll: .14 * m * hold(p) }), fx: ['👂'], n: 1 },
  penche: { d: 1.6, f: (p, a, m) => ({ roll: .14 * a * m * bell(p) }) },
  penche_curieux: { d: 1.8, f: (p, a, m) => ({ roll: .2 * a * m * hold(p), pitch: -.05 * hold(p) }), fx: ['❓'], n: 1 },
  /* --- joie --- */
  sautille: { d: .8, f: (p, a) => ({ y: .05 * a * A(osc(p, 1)) * bell(p) }) },
  saut_joie: { d: 1, f: (p, a) => ({ y: .14 * a * Math.pow(bell(p), .7), sc: .03 * bell(p), pitch: -.06 * bell(p) }), fx: ['✨', '🎉', '⭐'], n: 5 },
  double_saut: { d: 1.3, f: (p, a) => ({ y: .1 * a * A(osc(p, 1)), pitch: -.04 * bell(p) }), fx: ['✨'] },
  triple_saut: { d: 1.6, f: (p, a) => ({ y: .08 * a * A(osc(p, 1.5)) }), fx: ['🎶', '✨'] },
  danse: { d: 2.4, f: (p, a, m) => ({ x: .04 * a * m * osc(p, 2), roll: .08 * a * osc(p, 2), y: .02 * A(osc(p, 4)) }), fx: ['🎵', '🎶'], n: 4 },
  danse_hanches: { d: 2.8, f: (p, a, m) => ({ rot: .3 * a * m * osc(p, 2) * bell(p), y: .025 * A(osc(p, 4)), roll: .05 * osc(p, 4) }), fx: ['🎵', '💃'], n: 3 },
  pirouette: { d: 1.5, f: (p, a, m) => ({ rot: 2 * PI * m * ease(p), y: .05 * bell(p) }), fx: ['✨', '💫'], n: 4, solo: 1 },
  demi_tour_coquin: { d: 1.4, f: (p, a, m) => ({ rot: .9 * a * m * bell(p), roll: .05 * bell(p) }) },
  victoire: { d: 1.1, f: (p, a) => ({ y: .1 * a * A(osc(p, 1.5)), pitch: -.06 * bell(p) }), fx: ['🏆', '✨', '💪'], n: 4 },
  applaudit: { d: 1.4, f: (p, a) => ({ y: .015 * a * A(osc(p, 5)) * bell(p), pitch: -.03 * bell(p) }), fx: ['👏', '✨'], n: 4 },
  rire: { d: 1.4, f: (p, a) => ({ pitch: -.08 * a * bell(p) + .03 * osc(p, 6) * bell(p), y: .015 * A(osc(p, 6)) * bell(p) }), fx: ['😂', '🤣', '✨'], n: 3 },
  fou_rire: { d: 2.2, f: (p, a) => ({ pitch: .12 * a * bell(p) + .04 * osc(p, 9) * bell(p), y: .02 * A(osc(p, 9)) * bell(p), roll: .05 * osc(p, 2) }), fx: ['🤣', '😂', '💦'], n: 4 },
  pouffe: { d: .9, f: (p, a) => ({ pitch: .05 * a * bell(p), roll: .03 * osc(p, 5) * bell(p) }), fx: ['🤭'], n: 1 },
  fier: { d: 1.6, f: (p, a) => ({ pitch: -.12 * a * hold(p), sc: .03 * hold(p), roll: .04 * hold(p) }), fx: ['⭐', '😎'], n: 2 },
  idee: { d: .9, f: (p, a) => ({ y: .08 * a * bell(p), pitch: -.08 * bell(p) }), fx: ['💡'], n: 1 },
  encourage: { d: 1.2, f: (p, a) => ({ y: .05 * A(osc(p, 2)) * a, pitch: -.05 * bell(p) }), fx: ['💪', '🔥', '✨'], n: 3 },
  hop_cote: { d: .9, f: (p, a, m) => ({ x: .08 * a * m * bell(p), y: .05 * bell(p) }) },
  glisse: { d: 2, f: (p, a, m) => ({ x: .1 * a * m * osc(p, 1) * bell(p), roll: -.06 * m * osc(p, 1) * bell(p) }) },
  balance_joyeuse: { d: 2.6, f: (p, a) => ({ roll: .07 * a * osc(p, 2), y: .012 * A(osc(p, 4)) }), fx: ['🎵'], n: 1 },
  /* --- tendresse --- */
  calin: { d: 2, f: (p, a) => ({ z: .2 * a * hold(p), sc: .04 * hold(p), pitch: .06 * hold(p), cam: -.08 * hold(p) }), fx: ['💗', '🫂', '💕'], n: 5 },
  bisou: { d: 1.2, f: (p, a) => ({ pitch: .1 * a * bell(p), z: .12 * bell(p) }), fx: ['💋', '💗'], n: 3 },
  coeur: { d: 1.6, f: (p, a) => ({ y: .03 * A(osc(p, 2)) * a, sc: .03 * bell(p) }), fx: ['💗', '💖', '💕', '💞'], n: 6 },
  timide: { d: 2.2, f: (p, a, m) => ({ roll: .1 * a * osc(p, 1.5) * bell(p), yaw: -.1 * m * hold(p), pitch: .07 * hold(p) }), fx: ['😳', '💗'], n: 2 },
  timide_balance: { d: 2.6, f: (p, a) => ({ x: .02 * a * osc(p, 2), rot: .18 * a * osc(p, 1) * bell(p), pitch: .05 * bell(p) }) },
  gene: { d: 1.8, f: (p, a, m) => ({ roll: .1 * m * hold(p), pitch: .08 * a * hold(p), x: -.02 * m * hold(p) }), fx: ['💦', '😳'], n: 2 },
  chuchote: { d: 1.8, f: (p, a, m) => ({ z: .14 * a * hold(p), roll: .08 * m * hold(p), cam: -.05 * hold(p) }), fx: ['🤫'], n: 1 },
  approche: { d: 1.6, f: (p, a) => ({ z: .15 * a * hold(p), pitch: .06 * hold(p), cam: -.05 * hold(p) }) },
  clin: { d: .8, f: (p, a, m) => ({ roll: .09 * a * m * quick(p) }), fx: ['😉'], n: 1 },
  taquine: { d: 1.4, f: (p, a, m) => ({ roll: .1 * a * m * bell(p), yaw: .1 * m * bell(p), x: .03 * m * bell(p) }), fx: ['😜', '😏'], n: 1 },
  coucou_cote: { d: 1.8, f: (p, a, m) => ({ x: .12 * a * m * hold(p), roll: -.16 * m * hold(p) }), fx: ['👋'], n: 1 },
  salut: { d: 2.2, clip: 'Wave_One_Hand', f: (p, a) => ({ y: .02 * A(osc(p, 2)) * a, roll: .05 * osc(p, 1) }), fx: ['👋', '✨'], n: 2 },
  reverence: { d: 1.8, f: (p, a) => ({ pitch: .28 * a * hold(p, .3, .7) }), fx: ['✨'], n: 1 },
  /* --- surprise, réflexion --- */
  surprise: { d: .9, f: (p, a) => ({ y: .06 * a * quick(p), pitch: -.12 * quick(p), z: -.08 * quick(p), cam: .03 * quick(p) }), fx: ['❗', '😮'], n: 2 },
  sursaut: { d: .6, f: (p, a) => ({ y: .09 * a * quick(p), z: -.1 * quick(p) }), fx: ['❗'], n: 1 },
  recule: { d: 1.4, f: (p, a) => ({ z: -.15 * a * hold(p), pitch: -.06 * hold(p) }) },
  reflechit: { d: 2.4, f: (p, a, m) => ({ yaw: .1 * a * m * hold(p), roll: .08 * m * hold(p), pitch: -.06 * hold(p) }), fx: ['💭', '🤔'], n: 1 },
  reflechit_fort: { d: 3, f: (p, a, m) => ({ yaw: .12 * m * osc(p, 1) * bell(p), pitch: -.08 * bell(p), roll: .06 * osc(p, 1.5) }), fx: ['💭', '❓', '⚙️'], n: 3 },
  regarde_autour: { d: 3, f: (p, a) => ({ yaw: .15 * a * osc(p, 1) * bell(p), pitch: -.03 * bell(p) }) },
  regarde_haut: { d: 2, f: (p, a, m) => ({ pitch: -.1 * a * hold(p), yaw: .06 * m * hold(p) }) },
  mefiante: { d: 1.8, f: (p, a, m) => ({ pitch: -.07 * hold(p), yaw: .12 * a * m * hold(p), x: -.03 * m * hold(p), z: -.06 * hold(p) }), fx: ['🤨'], n: 1 },
  oups: { d: 1, f: (p, a, m) => ({ pitch: .07 * a * bell(p), y: -.02 * bell(p), yaw: .06 * m * bell(p) }), fx: ['😅', '💦'], n: 1 },
  ouf: { d: 1.6, f: (p, a) => ({ pitch: -.06 * a * bell(p), y: -.025 * Math.max(0, S(PI * (p - .3) / .7)) }), fx: ['😮‍💨'], n: 1 },
  haussement: { d: 1.2, f: (p, a, m) => ({ y: .025 * a * bell(p), roll: .06 * m * bell(p) }), fx: ['🤷‍♀️'], n: 1 },
  /* --- calme, ennui, fatigue --- */
  respire: { d: 3.2, f: (p, a) => ({ sc: .012 * a * bell(p), pitch: -.03 * bell(p), y: .008 * bell(p) }) },
  balance: { d: 3, f: (p, a) => ({ roll: .05 * a * osc(p, 1), x: .02 * a * osc(p, 1) }) },
  pas_cote: { d: 1.6, f: (p, a, m) => ({ x: .05 * a * m * hold(p), roll: -.03 * m * bell(p) }) },
  fredonne: { d: 3, f: (p, a) => ({ roll: .06 * a * osc(p, 2), y: .01 * A(osc(p, 4)) }), fx: ['🎵', '🎶'], n: 3 },
  soupir: { d: 2, f: (p, a) => ({ pitch: .1 * a * bell(p), y: -.02 * bell(p), sc: -.01 * bell(p) }), fx: ['💨'], n: 1 },
  ennui: { d: 2.6, f: (p, a, m) => ({ roll: .12 * a * m * hold(p), pitch: .05 * hold(p) }), fx: ['😑'], n: 1 },
  tapote: { d: 1.8, f: (p, a) => ({ y: .008 * a * A(osc(p, 6)), roll: .02 * osc(p, 3) }) },
  baille: { d: 2.4, f: (p, a) => ({ pitch: -.14 * a * bell(Math.min(1, p * 1.3)) + .04 * Math.max(0, p - .7), roll: .05 * bell(p) }), fx: ['🥱'], n: 1 },
  etire: { d: 2.4, f: (p, a) => ({ pitch: -.1 * a * hold(p), y: .035 * hold(p), sc: .025 * hold(p) }), fx: ['✨'], n: 1 },
  somnole: { d: 3.2, f: (p, a) => ({ pitch: .2 * a * (p < .8 ? ease(p / .8) : (1 - p) / .2), y: -.01 * bell(p) }), fx: ['💤', 'Z'], n: 3 },
  reveil: { d: .7, f: (p, a) => ({ y: .05 * a * quick(p), pitch: -.1 * quick(p) }), fx: ['❗'], n: 1 },
  /* --- tristesse, peur --- */
  triste: { d: 2.6, f: (p, a) => ({ pitch: .14 * a * hold(p), sc: -.015 * hold(p), y: -.01 * hold(p) }), fx: ['💧'], n: 1 },
  pleure: { d: 2.6, f: (p, a) => ({ pitch: .16 * a * hold(p), y: .008 * osc(p, 8) * bell(p) }), fx: ['💧', '😢'], n: 3 },
  frisson: { d: .8, f: (p, a) => ({ x: .01 * a * osc(p, 14) * bell(p) }), fx: ['🥶'], n: 1 },
  peur: { d: 1.8, f: (p, a) => ({ x: .012 * osc(p, 16) * bell(p), pitch: .08 * a * hold(p), z: -.08 * hold(p) }), fx: ['😨', '💦'], n: 2 },
  inquiete: { d: 2, f: (p, a, m) => ({ pitch: .06 * a * hold(p), yaw: .06 * m * osc(p, 1), z: .04 * hold(p) }), fx: ['💦'], n: 1 },
  /* --- vexée, bouderie, colère --- */
  vexee: { d: 1.4, f: (p, a, m) => ({ rot: .5 * a * m * hold(p, .15, .9), pitch: -.08 * hold(p), roll: -.05 * m * hold(p) }), fx: ['💢', '😤'], n: 2 },
  menton_haut: { d: 2, f: (p, a, m) => ({ pitch: -.1 * a * hold(p), yaw: .15 * m * hold(p) }), fx: ['😤'], n: 1 },
  tape_pied: { d: 1.4, f: (p, a) => ({ y: .018 * a * A(osc(p, 4)) * bell(p), roll: .03 * osc(p, 2) }), fx: ['💢'], n: 2 },
  hmpf: { d: 1, f: (p, a, m) => ({ rot: .35 * m * quick(p), pitch: -.08 * a * quick(p) }), fx: ['😤', '💨'], n: 1 },
  regard_dos: { d: 2, f: (p, a, m) => ({ rot: -1.25 * m * hold(p, .3, .75), pitch: -.04 * hold(p) }), fx: ['👀'], n: 1 },
  colere: { d: 1.4, f: (p, a) => ({ x: .015 * osc(p, 9) * bell(p), roll: .05 * osc(p, 7) * bell(p), pitch: .08 * a * bell(p), shake: .004 * bell(p) }), fx: ['💢', '😡', '🔥'], n: 4 },
  explose: { d: 1.1, f: (p, a) => ({ y: .06 * a * quick(p), shake: .012 * bell(p), sc: .04 * quick(p), cam: .05 * quick(p) }), fx: ['💢', '💥', '😡', '🔥'], n: 6, solo: 1 },
  grr: { d: 1.2, f: (p, a) => ({ pitch: .1 * a * hold(p), shake: .005 * bell(p) }), fx: ['💢'], n: 2 },
  tourne_dos: { d: 1.6, f: (p, a, m) => ({ rot: PI * m * hold(p, .25, .85) }), fx: ['😤'], n: 1, solo: 1 },
  /* --- petites manies de petite fille --- */
  eternue: { d: 1.4, f: (p, a) => ({ pitch: p < .6 ? -.08 * a * ease(p / .6) : .14 * a * quick((p - .6) / .4), y: p > .6 ? -.01 : 0 }), fx: ['💨', '🤧'], n: 1 },
  hoquet: { d: 1.6, f: (p, a) => ({ y: .03 * a * (Math.max(0, S(PI * Math.min(1, p * 6))) + Math.max(0, S(PI * Math.min(1, Math.max(0, p - .5) * 6)))), pitch: -.03 * bell(p) }), fx: ['💭'], n: 1 },
  souffle_meche: { d: 1.4, f: (p, a, m) => ({ pitch: -.07 * a * bell(p), roll: .05 * m * bell(p) }), fx: ['💨'], n: 1 },
  regarde_ecran: { d: 2.2, f: (p, a) => ({ z: .1 * a * hold(p), pitch: .05 * hold(p), yaw: .04 * osc(p, 1.5) * hold(p), cam: -.04 * hold(p) }), fx: ['👀'], n: 1 },
  toc_toc: { d: 1.4, f: (p, a) => ({ z: .07 * a * A(osc(p, 1.5)) * bell(p), pitch: .05 * A(osc(p, 1.5)) }), fx: ['✊'], n: 1 },
  boing: { d: .9, f: (p, a) => ({ y: .07 * a * bell(p), sc: (p < .2 ? -.03 : .02) * bell(p) }) },
  marche_sur_place: { d: 2.4, f: (p, a) => ({ y: .012 * a * A(osc(p, 4)), roll: .03 * osc(p, 2), x: .01 * osc(p, 2) }) },
  tete_rythme: { d: 2.6, f: (p, a, m) => ({ roll: .08 * a * osc(p, 3), y: .008 * A(osc(p, 6)) }), fx: ['🎵'], n: 2 },
  cherche: { d: 2.6, f: (p, a) => ({ yaw: .2 * a * osc(p, 1) * bell(p), pitch: .04 * bell(p), z: .03 * bell(p) }), fx: ['🔍'], n: 1 },
  frissonne_joie: { d: 1, f: (p, a) => ({ x: .008 * osc(p, 12) * bell(p), sc: .02 * bell(p), y: .02 * bell(p) }), fx: ['✨', '💖'], n: 3 },
  balance_pieds: { d: 2.4, f: (p, a, m) => ({ rot: .12 * a * osc(p, 1.5) * bell(p), y: .006 * A(osc(p, 3)) }) },
  hausse_sourcils: { d: .9, f: (p, a) => ({ pitch: -.06 * a * quick(p), y: .01 * quick(p) }), fx: ['❓'], n: 1 },
  boude_mini: { d: 1.6, f: (p, a, m) => ({ rot: .4 * m * hold(p), pitch: -.06 * hold(p) }), fx: ['😤'], n: 1 },
  coeur_battant: { d: 1.4, f: (p, a) => ({ sc: .02 * a * A(osc(p, 3)) * bell(p) }), fx: ['💓', '💗'], n: 3 },
  chante: { d: 3, f: (p, a, m) => ({ roll: .07 * a * osc(p, 1.5), pitch: -.05 * bell(p), y: .01 * A(osc(p, 3)) }), fx: ['🎤', '🎵', '🎶'], n: 4 },
  rigole_seule: { d: 1.6, f: (p, a) => ({ pitch: .06 * a * bell(p) + .02 * osc(p, 7) * bell(p) }), fx: ['🤭', '😆'], n: 1 },
  attrape_mouche: { d: 1.2, f: (p, a, m) => ({ yaw: .15 * m * quick(p), z: .06 * quick(p), y: .02 * quick(p) }), fx: ['🦋'], n: 1 },
  admire: { d: 2, f: (p, a) => ({ pitch: -.08 * a * hold(p), sc: .015 * hold(p) }), fx: ['🤩', '✨'], n: 2 },
  frotte_yeux: { d: 1.6, f: (p, a) => ({ pitch: .1 * a * bell(p), roll: .03 * osc(p, 4) * bell(p) }), fx: ['🥱'], n: 1 },
  danse_joyeuse: { d: 3, f: (p, a, m) => ({ rot: .25 * m * osc(p, 1.5) * bell(p), roll: .06 * osc(p, 3), y: .02 * A(osc(p, 3)), x: .03 * osc(p, 1.5) }), fx: ['🎶', '💃', '✨'], n: 4 },
  /* --- encore plus de vie --- */
  ressort: { d: 1.2, f: (p, a) => ({ y: .05 * a * A(osc(p, 2.5)) * (1 - p) }), fx: ['✨'], n: 1 },
  vague: { d: 2.4, f: (p, a, m) => ({ roll: .07 * a * osc(p, 1), pitch: .04 * osc(p, 2), x: .02 * m * osc(p, 1) }) },
  cache_visage: { d: 1.8, f: (p, a) => ({ pitch: .16 * a * hold(p), z: -.04 * hold(p) }), fx: ['🙈'], n: 1 },
  coucou_cache: { d: 2.2, f: (p, a, m) => ({ x: (p < .5 ? .14 : .14 * (1 - (p - .5) * 2)) * m * a, roll: -.12 * m * bell(p) }), fx: ['👀', '🙈'], n: 1 },
  tournicote: { d: 2.6, f: (p, a, m) => ({ rot: .5 * m * osc(p, 1.5) * bell(p), y: .015 * A(osc(p, 3)) }), fx: ['💫'], n: 2 },
  bondit: { d: .8, f: (p, a) => ({ y: .1 * a * bell(p), z: .05 * bell(p) }), fx: ['💥'], n: 1 },
  piaffe: { d: 1.4, f: (p, a) => ({ y: .012 * a * A(osc(p, 6)), pitch: -.04 * bell(p) }), fx: ['✨', '❗'], n: 2 },
  rebond_tete: { d: 1.6, f: (p, a, m) => ({ roll: .1 * a * m * osc(p, 2) * bell(p) }) },
  souffle: { d: 1.6, f: (p, a) => ({ sc: .02 * a * bell(p), pitch: -.04 * bell(p) }), fx: ['💨'], n: 1 },
  tremble_froid: { d: 1.6, f: (p, a) => ({ x: .008 * osc(p, 18) * bell(p), sc: -.01 * bell(p) }), fx: ['🥶', '❄️'], n: 2 },
  chaud: { d: 1.8, f: (p, a) => ({ pitch: .05 * a * bell(p), y: -.01 * bell(p) }), fx: ['🥵', '💦'], n: 2 },
  ecoute_musique: { d: 3.2, f: (p, a, m) => ({ roll: .06 * a * osc(p, 4), y: .01 * A(osc(p, 8)), yaw: .04 * m * osc(p, 2) }), fx: ['🎧', '🎵'], n: 3 },
  lit_livre: { d: 3, f: (p, a) => ({ pitch: .1 * a * hold(p), yaw: .03 * osc(p, 3) }), fx: ['📖'], n: 1 },
  mange: { d: 2.4, f: (p, a) => ({ pitch: .04 * a * A(osc(p, 3)), y: .005 * A(osc(p, 6)) }), fx: ['🍫', '😋'], n: 2 },
  boit: { d: 2, f: (p, a) => ({ pitch: -.1 * a * hold(p, .3, .7) }), fx: ['🥤'], n: 1 },
  ecrit: { d: 2.6, f: (p, a) => ({ pitch: .1 * a * hold(p), x: .006 * osc(p, 8) }), fx: ['✏️'], n: 1 },
  telephone: { d: 2.6, f: (p, a, m) => ({ pitch: .12 * a * hold(p), roll: .05 * m * hold(p) }), fx: ['📱'], n: 1 },
  magie: { d: 1.8, f: (p, a) => ({ y: .03 * bell(p), sc: .03 * a * quick(p) }), fx: ['🪄', '✨', '⭐'], n: 5 },
  super_heroine: { d: 2, f: (p, a) => ({ pitch: -.12 * a * hold(p), sc: .03 * hold(p), y: .02 * hold(p) }), fx: ['💪', '🦸‍♀️'], n: 2 },
  princesse: { d: 2.2, f: (p, a, m) => ({ rot: .25 * m * bell(p), pitch: -.06 * bell(p), roll: .05 * bell(p) }), fx: ['👑', '✨'], n: 2 },
  detective: { d: 2.6, f: (p, a, m) => ({ z: .06 * a * hold(p), yaw: .12 * m * osc(p, 1), pitch: .04 }), fx: ['🔍', '🕵️‍♀️'], n: 1 },
  robot: { d: 2.4, f: (p, a, m) => ({ yaw: .1 * m * Math.sign(osc(p, 2)) * bell(p), y: .01 * Math.sign(osc(p, 4)) }), fx: ['🤖'], n: 1 },
  zombie: { d: 2.4, f: (p, a) => ({ pitch: .12 * a * hold(p), roll: .08 * osc(p, 1), z: .05 * hold(p) }), fx: ['🧟'], n: 1 },
  fantome: { d: 2.4, f: (p, a, m) => ({ y: .02 * a * osc(p, 1.5), x: .04 * m * osc(p, 1), sc: .01 * osc(p, 3) }), fx: ['👻'], n: 1 },
  ninja: { d: 1.4, f: (p, a, m) => ({ x: .1 * m * quick(p), y: .04 * quick(p), rot: .6 * m * quick(p) }), fx: ['🥷', '💨'], n: 2 },
  pardon_soulagee: { d: 1.6, f: (p, a) => ({ y: .04 * bell(p), sc: .02 * bell(p), pitch: .05 * bell(p) }), fx: ['💗', '🥺'], n: 3 }
};

/* posture de fond selon l'humeur (bob : sautillement [amplitude, vitesse], sway : balancement) */
export const POSTURE = {
  neutre: { sway: [.02, .45] }, joyeuse: { pitch: -.03, bob: [.008, 1.6], sway: [.035, .55] }, enthousiaste: { pitch: -.05, bob: [.018, 2.2], sway: [.05, .8] },
  tendre: { roll: .08, z: .04, sway: [.04, .4] }, timide: { roll: .1, yaw: -.08, pitch: .06, sway: [.03, .5] }, amusee: { roll: -.05, bob: [.01, 1.8], sway: [.03, .6] },
  vexee: { rot: .35, pitch: -.06, roll: -.04, sway: [.01, .3] }, boude: { rot: .95, pitch: -.08, roll: -.06, sway: [.01, .25] }, colere: { pitch: .06, shake: .004, sway: [.015, 1.2] },
  triste: { pitch: .13, y: -.015, sway: [.012, .3] }, fatiguee: { pitch: .1, roll: .08, sway: [.03, .25] }, concentree: { pitch: .03, yaw: .05, sway: [.008, .3] },
  inquiete: { pitch: .05, z: -.03, shake: .0015, sway: [.015, .6] }, surprise: { pitch: -.06, z: -.04 }
};

/* petites manies de repos, par humeur */
export const IDLE = {
  neutre: ['vague', 'rebond_tete', 'ecoute_musique', 'lit_livre', 'telephone', 'piaffe', 'respire', 'balance', 'regarde_autour', 'penche', 'pas_cote', 'fredonne', 'hoche_lent', 'regarde_haut', 'tapote', 'sautille', 'etire', 'clin', 'balance_joyeuse', 'eternue', 'hoquet', 'souffle_meche', 'regarde_ecran', 'toc_toc', 'marche_sur_place', 'tete_rythme', 'cherche', 'balance_pieds', 'attrape_mouche', 'rigole_seule'],
  joyeuse: ['ressort', 'tournicote', 'coucou_cache', 'magie', 'princesse', 'ecoute_musique', 'sautille', 'balance_joyeuse', 'fredonne', 'danse', 'hop_cote', 'penche', 'clin', 'double_saut', 'glisse', 'respire', 'coucou_cote', 'pouffe', 'danse_hanches', 'boing', 'tete_rythme', 'chante', 'danse_joyeuse', 'frissonne_joie', 'balance_pieds', 'regarde_ecran', 'rigole_seule'],
  enthousiaste: ['bondit', 'piaffe', 'super_heroine', 'ninja', 'magie', 'tournicote', 'saut_joie', 'double_saut', 'triple_saut', 'danse', 'danse_hanches', 'victoire', 'hop_cote', 'applaudit', 'pirouette', 'glisse', 'encourage', 'boing', 'danse_joyeuse', 'frissonne_joie', 'chante'],
  tendre: ['timide', 'timide_balance', 'coeur', 'penche', 'balance', 'approche', 'respire', 'clin', 'bisou', 'coeur_battant', 'admire', 'balance_pieds'],
  timide: ['cache_visage', 'coucou_cache', 'timide', 'timide_balance', 'gene', 'penche', 'regarde_autour', 'balance'],
  amusee: ['robot', 'zombie', 'fantome', 'ninja', 'detective', 'pouffe', 'rire', 'taquine', 'clin', 'sautille', 'balance_joyeuse'],
  vexee: ['menton_haut', 'hmpf', 'tape_pied', 'mefiante', 'soupir', 'regarde_autour'],
  boude: ['tape_pied', 'hmpf', 'menton_haut', 'regard_dos', 'soupir', 'grr', 'boude_mini'],
  colere: ['grr', 'tape_pied', 'colere', 'hmpf', 'menton_haut'],
  triste: ['triste', 'soupir', 'balance', 'regarde_autour', 'pleure', 'respire'],
  fatiguee: ['boit', 'souffle', 'baille', 'somnole', 'reveil', 'soupir', 'etire', 'balance', 'respire', 'frotte_yeux'],
  concentree: ['detective', 'ecrit', 'lit_livre', 'reflechit', 'reflechit_fort', 'regarde_haut', 'hoche_lent', 'tapote', 'penche_curieux'],
  inquiete: ['inquiete', 'regarde_autour', 'soupir', 'penche', 'ecoute', 'frisson'],
  surprise: ['surprise', 'regarde_autour', 'penche_curieux']
};

/* effets qui flottent autour d'elle selon l'humeur */
export const FX = {
  joyeuse: ['✨', '🎵', '💫'], enthousiaste: ['✨', '⭐', '🎉'], tendre: ['💗', '💕'], timide: ['💗', '😳'], amusee: ['😆', '✨'],
  vexee: ['💢', '😤'], boude: ['💢', '😤', '🙄'], colere: ['💢', '🔥', '😡'], triste: ['💧'], fatiguee: ['💤'], concentree: ['💭', '❓'], inquiete: ['💦'], surprise: ['❗']
};

/* ce qu'elle fait selon la situation : une réaction tirée parmi plusieurs (jamais la même suite) */
const R = {
  'humeur:joyeuse': ['sautille', 'balance_joyeuse', 'hop_cote', 'pouffe'], 'humeur:enthousiaste': ['saut_joie', 'double_saut', 'victoire', 'applaudit', 'pirouette'],
  'humeur:tendre': ['timide', 'coeur', 'approche'], 'humeur:vexee': ['vexee', 'hmpf', 'menton_haut'], 'humeur:boude': ['tourne_dos', 'hmpf', 'tape_pied'],
  'humeur:colere': ['colere', 'explose', 'grr'], 'humeur:triste': ['triste', 'soupir'], 'humeur:fatiguee': ['baille', 'soupir'], 'humeur:inquiete': ['inquiete', 'approche'],
  'humeur:concentree': ['reflechit', 'regarde_haut'], 'humeur:surprise': ['surprise', 'sursaut'], 'humeur:neutre': ['respire', 'penche'], 'humeur:timide': ['timide', 'gene'], 'humeur:amusee': ['rire', 'pouffe'],
  ecoute: ['ecoute', 'hoche_lent', 'penche', 'ecoute_fort', 'hoche'],
  pardon: ['pardon_soulagee', 'coeur', 'timide'], calin: ['calin', 'coeur', 'pardon_soulagee'], mefiante: ['mefiante', 'menton_haut'], regard: ['regard_dos', 'mefiante']
};
const last = [];
const choose = L => { const ok = L.filter(x => !last.includes(x)); const g = (ok.length ? ok : L)[Math.floor(Math.random() * (ok.length || L.length))]; last.unshift(g); last.length = Math.min(last.length, 3); return g; };
export function pickReaction(kind, text, humeur) {
  if (kind !== 'texte') return R[kind] ? choose(R[kind]) : null;
  const t = String(text || '').toLowerCase();
  const rules = [
    [/pirouette/, ['pirouette']], [/magie|abracadabra/, ['magie']], [/froid|🥶|❄️/, ['tremble_froid']], [/chaud|🥵/, ['chaud']], [/ninja/, ['ninja']], [/robot|🤖/, ['robot']], [/fantôme|👻/, ['fantome']], [/zombie/, ['zombie']], [/princesse|👑/, ['princesse']], [/manger|miam|😋/, ['mange']], [/🙈|cache/, ['cache_visage', 'coucou_cache']], [/\*danse|je danse/, ['danse', 'danse_hanches']], [/câlin géant|serre fort/, ['calin']], [/remue les oreilles|ronronne/, ['timide', 'timide_balance']], [/fait la statue/, ['respire']],
    [/😂|🤣|haha|hihi|mdr|trop drôle/, ['rire', 'fou_rire', 'pouffe']], [/🎉|🥳|bravo|yes+s|trop fière|génial|incroyable|trop fort/, ['saut_joie', 'victoire', 'applaudit', 'double_saut', 'pirouette']],
    [/💗|💕|🫂|câlin|je t’aime|je t'aime|tu m’as manqué/, ['calin', 'coeur', 'timide', 'bisou']], [/😳|rougir|gênée|timide/, ['timide', 'gene', 'timide_balance']],
    [/😤|hmpf|vexée|boude/, ['hmpf', 'menton_haut', 'tape_pied', 'vexee']], [/😡|💢|arrête|stop !/, ['colere', 'explose', 'grr']],
    [/😢|😔|😕|mince|oh non|aïe|désolée pour toi/, ['triste', 'soupir', 'inquiete']], [/😴|🥱|dormir|bonne nuit|fatigu/, ['baille', 'somnole', 'etire']],
    [/🤔|hmm|réfléchi|je sais pas|colle/, ['reflechit', 'reflechit_fort', 'regarde_haut', 'haussement']], [/😮|quoi ?!|sérieux|non ?!|wow|waouh/, ['surprise', 'sursaut', 'recule']],
    [/😜|😏|😉|taquin|hihi/, ['taquine', 'clin']], [/🎵|🎶|chant|musique|danse/, ['danse', 'fredonne', 'danse_hanches', 'chante', 'danse_joyeuse', 'tete_rythme']], [/coucou|salut|bonjour|hello|bonsoir|à plus|bisous/, ['salut', 'coucou_cote', 'sautille']],
    [/💪|courage|tu vas assurer|tu peux le faire/, ['encourage', 'victoire']], [/😅|oups|pardon/, ['oups', 'gene']], [/\?\s*$/, ['penche', 'penche_curieux', 'hoche_lent']],
    [/^(oui|ok|d’accord|bien sûr|exactement)/, ['hoche', 'hoche_vite']], [/^(non|nan|pas du tout)/, ['non', 'non_non']], [/!/, ['sautille', 'hop_cote', 'hoche_vite']]
  ];
  for (const [re, L] of rules) if (re.test(t)) return choose(L);
  return R['humeur:' + humeur] ? choose(R['humeur:' + humeur]) : choose(['hoche', 'penche', 'balance', 'respire']);
}
export const COUNT = Object.keys(GESTES).length;

/* enchaînements : parfois, au lieu d'un seul geste, elle en enchaîne deux ou trois (surprise → saut de joie → fierté…) */
export const COMBOS = {
  saut_joie: [['surprise', 'saut_joie'], ['sursaut', 'double_saut', 'fier'], ['saut_joie', 'pirouette'], ['applaudit', 'saut_joie', 'danse']],
  victoire: [['victoire', 'danse'], ['encourage', 'victoire', 'fier']], applaudit: [['applaudit', 'double_saut']], pirouette: [['pirouette', 'fier'], ['danse', 'pirouette']],
  calin: [['surprise', 'calin', 'timide'], ['coeur', 'calin'], ['calin', 'pardon_soulagee']], coeur: [['timide', 'coeur'], ['coeur', 'bisou']],
  rire: [['pouffe', 'fou_rire'], ['rire', 'oups'], ['rire', 'balance_joyeuse']], fou_rire: [['fou_rire', 'ouf']],
  triste: [['soupir', 'triste'], ['triste', 'pleure']], pleure: [['triste', 'pleure', 'soupir']],
  vexee: [['sursaut', 'vexee', 'menton_haut'], ['vexee', 'hmpf']], hmpf: [['hmpf', 'tape_pied'], ['hmpf', 'menton_haut', 'regard_dos']], colere: [['grr', 'colere'], ['colere', 'tape_pied']], explose: [['grr', 'explose', 'tape_pied']],
  surprise: [['surprise', 'recule', 'penche_curieux'], ['sursaut', 'surprise']], reflechit: [['regarde_haut', 'reflechit', 'idee'], ['reflechit', 'hoche_lent']],
  timide: [['timide', 'gene'], ['timide_balance', 'timide']], salut: [['salut', 'sautille'], ['coucou_cote', 'salut']], danse: [['danse', 'danse_hanches', 'pirouette']],
  ninja: [['ninja', 'fier'], ['detective', 'ninja']], magie: [['magie', 'reverence'], ['reflechit', 'magie', 'fier']], robot: [['robot', 'pouffe']], zombie: [['zombie', 'rire']], fantome: [['fantome', 'surprise', 'fou_rire']],
  cache_visage: [['timide', 'cache_visage', 'coucou_cache']], coucou_cache: [['coucou_cache', 'pouffe']], super_heroine: [['super_heroine', 'victoire']], princesse: [['princesse', 'reverence']], bondit: [['piaffe', 'bondit', 'saut_joie']],
  tremble_froid: [['tremble_froid', 'frisson']], chaud: [['chaud', 'souffle']], ecoute_musique: [['ecoute_musique', 'danse']], mange: [['mange', 'coeur']], detective: [['detective', 'idee']],
  baille: [['baille', 'etire'], ['somnole', 'reveil', 'baille']], pardon_soulagee: [['mefiante', 'pardon_soulagee', 'calin'], ['soupir', 'pardon_soulagee']]
};
