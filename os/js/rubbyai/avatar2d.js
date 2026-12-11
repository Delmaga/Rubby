/* ==========================================================================
   RUBBY — dessinée à la main (vectoriel 2D), animée à la main.
   Pas de modèle 3D : chaque partie (cheveux, oreilles, yeux, sourcils, bouche,
   joues, bras, kimono, queue) est un dessin séparé qu'on anime proprement.
   → aucune déformation possible, visage toujours net.
   Même interface que l'ancien avatar (setMood / speaking / word / listening /
   thinking / wave / gesture / react / talk / destroy), et les mêmes gestes
   (gestes.js) traduits en mouvements 2D.
   ========================================================================== */
import { GESTES, POSTURE, IDLE, FX, COMBOS, pickReaction } from './gestes.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NS = 'http://www.w3.org/2000/svg';

/* ---------------------------------------------------------------- dessin */
const SVG = U => `
<defs>
  <linearGradient id="RBhair${U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0263f"/><stop offset=".55" stop-color="#b3132b"/><stop offset="1" stop-color="#7d0a1d"/></linearGradient>
  <linearGradient id="RBhairF${U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef3a52"/><stop offset="1" stop-color="#b8142c"/></linearGradient>
  <linearGradient id="RBskin${U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdeee9"/><stop offset="1" stop-color="#f6dcd5"/></linearGradient>
  <radialGradient id="RBiris${U}" cx=".5" cy=".62" r=".62"><stop offset="0" stop-color="#ff6d7d"/><stop offset=".55" stop-color="#d4122f"/><stop offset="1" stop-color="#5a0012"/></radialGradient>
  <linearGradient id="RBkimono${U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#efe7ea"/></linearGradient>
  <linearGradient id="RBtail${U}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8162e"/><stop offset=".7" stop-color="#ef5b6c"/><stop offset="1" stop-color="#fff3f4"/></linearGradient>
  <radialGradient id="RBblush${U}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff7a95" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a95" stop-opacity="0"/></radialGradient>
  <filter id="RBsoft${U}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>
</defs>
<g id="all">
 <g id="tail" transform="translate(292 446) rotate(48) scale(.78)">
   <path d="M-6 6 C20 -20 52 -30 72 -58 C66 -70 80 -80 86 -92 C84 -106 98 -114 100 -128 C96 -142 108 -154 104 -170 C96 -186 104 -200 90 -212 C80 -206 70 -214 64 -204 C74 -186 66 -170 72 -156 C64 -142 70 -128 58 -116 C60 -102 44 -96 40 -82 C30 -74 26 -58 12 -48 C6 -30 -4 -14 -14 -2 Z" fill="url(#RBtail${U})" stroke="#7d0a1d" stroke-width="2" stroke-linejoin="round"/>
   <path d="M90 -212 C80 -206 70 -214 64 -204 C74 -186 66 -170 72 -156 C78 -170 92 -180 104 -170 C96 -186 104 -200 90 -212 Z" fill="#fff6f6" opacity=".95"/>
   <path d="M20 -40 C44 -70 70 -110 78 -160" fill="none" stroke="#ff9aa6" stroke-width="2.5" opacity=".5"/>
 </g>
 <g id="body">
   <path id="hairBack" d="M118 120 C100 190 92 300 80 455 L320 455 C308 300 300 190 282 120 C270 60 130 60 118 120 Z" fill="url(#RBhair${U})"/>
   <!-- bras -->
   <!-- buste / kimono -->
   <path d="M200 262 C176 266 150 274 128 292 C114 304 108 330 110 370 C112 400 114 430 112 460 L288 460 C286 430 288 400 290 370 C292 330 286 304 272 292 C250 274 224 266 200 262 Z" fill="url(#RBkimono${U})" stroke="#d6c7cc" stroke-width="1.5"/>
   <path d="M178 270 L200 330 L222 270 L232 274 L200 352 L168 274 Z" fill="#d3172f"/>
   <path d="M200 330 L178 270 L186 268 L200 312 Z" fill="#fff" opacity=".9"/>
   <path d="M112 414 Q200 424 288 414 L288 450 Q200 460 112 450 Z" fill="#d1a03a"/><path d="M112 421 Q200 431 288 421 M112 443 Q200 453 288 443" stroke="#8d1222" stroke-width="3" fill="none"/><path d="M186 424 L214 424 L210 452 L190 452 Z" fill="#d3172f"/>
   <g fill="#d3172f" opacity=".8"><circle cx="140" cy="360" r="5"/><circle cx="148" cy="356" r="3.5"/><circle cx="262" cy="370" r="5"/><circle cx="254" cy="376" r="3.5"/><circle cx="160" cy="395" r="3"/><circle cx="244" cy="398" r="3"/></g>
   <path d="M128 292 C120 298 114 306 112 316 L132 320 C134 310 136 304 140 298 Z M272 292 C280 298 286 306 288 316 L268 320 C266 310 264 304 260 298 Z" fill="#d3172f"/>
   <rect x="187" y="232" width="26" height="40" rx="10" fill="#f2d2ca"/>
   <path d="M187 258 Q200 266 213 258 L213 272 L187 272 Z" fill="#e7beb5" opacity=".6"/>
   <!-- tête -->
   <g id="head">
     <g id="earL" transform="translate(152 84)"><path d="M-8 6 C-22 -16 -34 -42 -32 -66 C-30 -72 -24 -72 -18 -66 C-2 -48 14 -30 30 -10 Z" fill="#c8132c" stroke="#6e0818" stroke-width="2.2" stroke-linejoin="round"/><path d="M-6 -4 C-16 -20 -24 -38 -24 -56 C-10 -42 4 -28 16 -12 Z" fill="#fff1ea"/><path d="M-10 -10 C-14 -22 -18 -32 -20 -44 M-2 -12 C-6 -22 -10 -30 -13 -38 M4 -12 C1 -18 -2 -24 -5 -30" stroke="#efc9c1" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>
     <g id="earR" transform="translate(248 84)"><g transform="scale(-1 1)"><path d="M-8 6 C-22 -16 -34 -42 -32 -66 C-30 -72 -24 -72 -18 -66 C-2 -48 14 -30 30 -10 Z" fill="#c8132c" stroke="#6e0818" stroke-width="2.2" stroke-linejoin="round"/><path d="M-6 -4 C-16 -20 -24 -38 -24 -56 C-10 -42 4 -28 16 -12 Z" fill="#fff1ea"/><path d="M-10 -10 C-14 -22 -18 -32 -20 -44 M-2 -12 C-6 -22 -10 -30 -13 -38 M4 -12 C1 -18 -2 -24 -5 -30" stroke="#efc9c1" stroke-width="1.6" fill="none" stroke-linecap="round"/></g></g>
     <path d="M134 150 C126 92 160 58 200 58 C240 58 274 92 266 150 L258 150 C256 110 236 84 200 84 C164 84 144 110 142 150 Z" fill="url(#RBhair${U})"/>
     <path id="face" d="M140 140 C140 196 160 228 186 244 Q200 252 214 244 C240 228 260 196 260 140 C260 96 232 76 200 76 C168 76 140 96 140 140 Z" fill="url(#RBskin${U})" stroke="#e5c3bb" stroke-width="1.5"/>
     <g id="feat">
       <ellipse id="blushL" cx="163" cy="200" rx="15" ry="8" fill="url(#RBblush${U})" opacity=".35"/>
       <ellipse id="blushR" cx="237" cy="200" rx="15" ry="8" fill="url(#RBblush${U})" opacity=".35"/>
       <g id="eyeL" transform="translate(172 170)">
         <clipPath id="clipL${U}"><path d="M-21 2 C-17 -12 13 -15 20 -3 C16 9 -14 11 -21 2 Z"/></clipPath>
         <g class="open"><path class="white" d="M-21 2 C-17 -12 13 -15 20 -3 C16 9 -14 11 -21 2 Z" fill="#fff"/>
           <g clip-path="url(#clipL${U})"><g class="iris"><ellipse cx="1" rx="12.5" ry="14.5" fill="url(#RBiris${U})"/><ellipse cx="1" cy="1" rx="5.5" ry="7" fill="#3a0010"/><ellipse cx="-3.5" cy="-5.5" rx="4" ry="3.6" fill="#fff"/><circle cx="5.5" cy="5" r="2" fill="#fff" opacity=".85"/><path d="M-10 6 Q1 13 12 6" stroke="#ff9aa6" stroke-width="2" fill="none" opacity=".55"/></g><path d="M-22 -2 C-16 -10 12 -13 21 -5 L21 -1 C12 -7 -14 -6 -22 2 Z" fill="#3a0b14" opacity=".22"/></g>
           <path class="lid" d="M-23 1 C-18 -14 12 -18 22 -4" fill="none" stroke="#2a0710" stroke-width="4.2" stroke-linecap="round"/><path d="M-22 0 L-28 -4 M-20 -5 L-25 -10" stroke="#2a0710" stroke-width="2.4" stroke-linecap="round"/>
           <path d="M-14 8 C-5 11 7 10 15 5" fill="none" stroke="#8a3040" stroke-width="1.3" stroke-linecap="round" opacity=".75"/></g>
         <path class="shut" d="M-21 1 C-12 9 11 9 20 0" fill="none" stroke="#2a0710" stroke-width="3.4" stroke-linecap="round"/>
         <path class="happy" d="M-19 5 C-11 -9 11 -9 19 5" fill="none" stroke="#2a0710" stroke-width="3.6" stroke-linecap="round"/>
       </g>
       <g id="eyeR" transform="translate(228 170) scale(-1 1)">
         <clipPath id="clipR${U}"><path d="M-21 2 C-17 -12 13 -15 20 -3 C16 9 -14 11 -21 2 Z"/></clipPath>
         <g class="open"><path class="white" d="M-21 2 C-17 -12 13 -15 20 -3 C16 9 -14 11 -21 2 Z" fill="#fff"/>
           <g clip-path="url(#clipR${U})"><g class="iris"><ellipse cx="1" rx="12.5" ry="14.5" fill="url(#RBiris${U})"/><ellipse cx="1" cy="1" rx="5.5" ry="7" fill="#3a0010"/><ellipse cx="-3.5" cy="-5.5" rx="4" ry="3.6" fill="#fff"/><circle cx="5.5" cy="5" r="2" fill="#fff" opacity=".85"/><path d="M-10 6 Q1 13 12 6" stroke="#ff9aa6" stroke-width="2" fill="none" opacity=".55"/></g><path d="M-22 -2 C-16 -10 12 -13 21 -5 L21 -1 C12 -7 -14 -6 -22 2 Z" fill="#3a0b14" opacity=".22"/></g>
           <path class="lid" d="M-23 1 C-18 -14 12 -18 22 -4" fill="none" stroke="#2a0710" stroke-width="4.2" stroke-linecap="round"/><path d="M-22 0 L-28 -4 M-20 -5 L-25 -10" stroke="#2a0710" stroke-width="2.4" stroke-linecap="round"/>
           <path d="M-14 8 C-5 11 7 10 15 5" fill="none" stroke="#8a3040" stroke-width="1.3" stroke-linecap="round" opacity=".75"/></g>
         <path class="shut" d="M-21 1 C-12 9 11 9 20 0" fill="none" stroke="#2a0710" stroke-width="3.4" stroke-linecap="round"/>
         <path class="happy" d="M-19 5 C-11 -9 11 -9 19 5" fill="none" stroke="#2a0710" stroke-width="3.6" stroke-linecap="round"/>
       </g>
       <path id="browL" d="M156 144 Q172 138 186 143" fill="none" stroke="#8d1426" stroke-width="2.6" stroke-linecap="round"/>
       <path id="browR" d="M214 143 Q228 138 244 144" fill="none" stroke="#8d1426" stroke-width="2.6" stroke-linecap="round"/>
       <path d="M199 198 L201 201" stroke="#d9a79f" stroke-width="2" stroke-linecap="round"/>
       <path id="mouth" d="M191 217 Q200 223 209 217" fill="#b6283d" stroke="#7a1626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
       <g id="tears" opacity="0"><path d="M160 182 C157 190 156 196 160 199 C164 196 163 190 160 182 Z" fill="#8fd8ff"/><path d="M240 182 C237 190 236 196 240 199 C244 196 243 190 240 182 Z" fill="#8fd8ff"/></g>
     </g>
     <!-- cheveux devant (frange + mèches) -->
     <g id="bangs">
       <path d="M136 132 C132 92 158 62 200 60 C242 62 268 92 264 132 C254 112 246 104 236 98 C238 116 236 128 230 140 C226 122 220 110 210 102 C212 122 208 138 200 150 C194 134 188 118 182 104 C178 120 172 132 164 140 C164 124 162 112 160 100 C150 108 142 118 136 132 Z" fill="url(#RBhairF${U})" stroke="#8a0c20" stroke-width="1.5" stroke-linejoin="round"/>
       <path d="M196 64 C204 80 206 96 200 150" fill="none" stroke="#ff8a98" stroke-width="2" opacity=".5"/>
       <path d="M150 80 C175 66 225 66 250 80" fill="none" stroke="#ff9aa6" stroke-width="3" opacity=".45"/>
     </g>
     <g id="lockL" transform="translate(142 118)"><path d="M2 0 C-12 44 -18 110 -12 176 C-10 196 -2 206 2 214 C6 196 8 182 10 168 C8 120 10 64 22 18 Z" fill="url(#RBhairF${U})" stroke="#7d0a1d" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 20 C-4 70 -6 130 -2 190" fill="none" stroke="#ff8a98" stroke-width="1.6" opacity=".45"/><path d="M14 30 C10 70 8 120 9 160" fill="none" stroke="#8a0c20" stroke-width="1.2" opacity=".5"/></g>
     <g id="lockR" transform="translate(258 118)"><g transform="scale(-1 1)"><path d="M2 0 C-12 44 -18 110 -12 176 C-10 196 -2 206 2 214 C6 196 8 182 10 168 C8 120 10 64 22 18 Z" fill="url(#RBhairF${U})" stroke="#7d0a1d" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 20 C-4 70 -6 130 -2 190" fill="none" stroke="#ff8a98" stroke-width="1.6" opacity=".45"/><path d="M14 30 C10 70 8 120 9 160" fill="none" stroke="#8a0c20" stroke-width="1.2" opacity=".5"/></g></g>
     <g transform="translate(236 92)"><circle r="8" fill="#e8b23c" stroke="#9c6a12"/><circle cx="-9" cy="6" r="6" fill="#f06a84"/><circle cx="7" cy="9" r="5" fill="#f06a84"/></g>
     <g id="over">
       <text id="sweat" x="256" y="128" font-size="20" opacity="0">💧</text>
       <text id="vein" x="236" y="104" font-size="22" opacity="0">💢</text>
       <g id="gloom" opacity="0" stroke="#4b3c8f" stroke-width="2" stroke-linecap="round"><path d="M160 108 L160 130 M170 106 L170 134 M180 108 L180 128 M220 108 L220 128 M230 106 L230 134 M240 108 L240 130"/></g>
     </g>
     <!-- vue de dos (quand elle boude fort) -->
     <g id="backView" opacity="0"><path d="M132 120 C128 70 160 52 200 52 C240 52 272 70 268 120 C276 200 270 330 262 440 L138 440 C130 330 124 200 132 120 Z" fill="url(#RBhair${U})" stroke="#7d0a1d" stroke-width="2"/><path d="M200 60 L200 430" stroke="#ff8a98" stroke-width="2" opacity=".35"/></g>
   </g>
   <!-- bras devant (pour applaudir, se cacher les yeux, faire coucou) -->
   <g id="armL" transform="translate(126 306)"><path d="M-12 -2 C-26 30 -38 78 -42 122 L24 130 C20 90 16 40 14 2 Z" fill="url(#RBkimono${U})" stroke="#cdbcc2" stroke-width="1.6" stroke-linejoin="round"/><path d="M-2 20 C-8 50 -12 80 -14 110" stroke="#e2d6da" stroke-width="2" fill="none"/><path d="M-42 112 L24 120 L24 132 L-42 124 Z" fill="#d3172f"/><g transform="translate(-6 138)"><path d="M-10 -4 C-12 6 -8 16 0 18 C8 18 12 10 11 -2 Z" fill="url(#RBskin${U})" stroke="#e2b8ae" stroke-width="1.2"/><path d="M11 0 C16 2 17 8 13 10" fill="url(#RBskin${U})" stroke="#e2b8ae" stroke-width="1.2"/><path d="M-5 14 L-5 8 M0 16 L0 9 M5 15 L5 8" stroke="#e2b8ae" stroke-width="1"/></g></g>
   <g id="armR" transform="translate(274 306)"><g transform="scale(-1 1)"><path d="M-12 -2 C-26 30 -38 78 -42 122 L24 130 C20 90 16 40 14 2 Z" fill="url(#RBkimono${U})" stroke="#cdbcc2" stroke-width="1.6" stroke-linejoin="round"/><path d="M-2 20 C-8 50 -12 80 -14 110" stroke="#e2d6da" stroke-width="2" fill="none"/><path d="M-42 112 L24 120 L24 132 L-42 124 Z" fill="#d3172f"/><g transform="translate(-6 138)"><path d="M-10 -4 C-12 6 -8 16 0 18 C8 18 12 10 11 -2 Z" fill="url(#RBskin${U})" stroke="#e2b8ae" stroke-width="1.2"/><path d="M11 0 C16 2 17 8 13 10" fill="url(#RBskin${U})" stroke="#e2b8ae" stroke-width="1.2"/><path d="M-5 14 L-5 8 M0 16 L0 9 M5 15 L5 8" stroke="#e2b8ae" stroke-width="1"/></g></g></g>
 </g>
</g>`;

/* positions de base des pièces animées */
const MOUTH = {
  neutre: 'M191 217 Q200 223 209 217', petit: 'M193 218 Q200 221 207 218',
  sourire: 'M187 214 Q200 228 213 214 Q200 220 187 214 Z', rire: 'M185 212 Q200 236 215 212 Q200 216 185 212 Z',
  moue: 'M193 220 Q196 214 200 219 Q204 214 207 220', triste: 'M190 222 Q200 214 210 222', plat: 'M192 219 L208 219',
  o: 'M196 216 Q200 211 204 216 Q206 222 200 224 Q194 222 196 216 Z', colere: 'M188 223 Q200 212 212 223 Q200 220 188 223 Z', onde: 'M190 219 Q195 215 200 219 Q205 223 210 219'
};
const EXPR = { // yeux (open/happy/shut/half/wide), sourcils (inclinaison, hauteur), bouche, joues, extras
  neutre: { eye: 'open', brow: [0, 0], mouth: 'neutre', blush: .3 },
  joyeuse: { eye: 'open', brow: [0, -2], mouth: 'sourire', blush: .45 },
  enthousiaste: { eye: 'wide', brow: [0, -4], mouth: 'rire', blush: .5 },
  tendre: { eye: 'half', brow: [-3, -1], mouth: 'sourire', blush: .7 },
  timide: { eye: 'down', brow: [-4, 0], mouth: 'onde', blush: 1 },
  amusee: { eye: 'happy', brow: [0, -3], mouth: 'rire', blush: .55 },
  vexee: { eye: 'half', brow: [6, 2], mouth: 'moue', blush: .5, vein: .9 },
  boude: { eye: 'shut', brow: [7, 3], mouth: 'moue', blush: .65, vein: 1, gloom: .5 },
  colere: { eye: 'narrow', brow: [10, 4], mouth: 'colere', blush: .6, vein: 1 },
  triste: { eye: 'half', brow: [-8, -1], mouth: 'triste', blush: .2, tears: 1, gloom: .6 },
  fatiguee: { eye: 'sleepy', brow: [-3, 2], mouth: 'petit', blush: .2 },
  concentree: { eye: 'up', brow: [3, 1], mouth: 'plat', blush: .2 },
  inquiete: { eye: 'open', brow: [-7, -3], mouth: 'onde', blush: .3, sweat: 1 },
  surprise: { eye: 'wide', brow: [0, -7], mouth: 'o', blush: .3 }
};

export async function create(host, opt = {}) {
  const W = opt.width || opt.size || 260, H = opt.height || Math.round((opt.size || 260) * 1.15);
  const wrap = document.createElement('div'); wrap.style.cssText = `position:relative;width:${W}px;height:${H}px;overflow:hidden;touch-action:manipulation`;
  const aura = document.createElement('div'); aura.style.cssText = 'position:absolute;inset:8% 12% 0;border-radius:50%;filter:blur(36px);opacity:.42;transition:background 1.2s,opacity 1.2s';
  wrap.appendChild(aura);
  const svg = document.createElementNS(NS, 'svg');
  /* cadrage : en bandeau large (téléphone), on montre la tête et les épaules ; sinon le buste entier */
  const wide = W / H > 1.45, vb = wide ? [55, 8, 290, 240] : W / H > .95 ? [40, 8, 320, 330] : [10, 0, 380, 460];
  svg.setAttribute('viewBox', vb.join(' ')); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('preserveAspectRatio', 'xMidYMin meet');
  svg.style.cssText = 'position:relative;display:block;overflow:visible;cursor:pointer';
  const U = 'r' + Math.random().toString(36).slice(2, 7); svg.innerHTML = SVG(U); wrap.appendChild(svg); host.appendChild(wrap);
  const $ = id => svg.querySelector('#' + id), q = (el, s) => el.querySelector(s);
  const P = { all: $('all'), body: $('body'), head: $('head'), feat: $('feat'), bangs: $('bangs'), earL: $('earL'), earR: $('earR'), tail: $('tail'), lockL: $('lockL'), lockR: $('lockR'), armL: $('armL'), armR: $('armR'), mouth: $('mouth'), browL: $('browL'), browR: $('browR'), eyeL: $('eyeL'), eyeR: $('eyeR'), blushL: $('blushL'), blushR: $('blushR'), tears: $('tears'), sweat: $('sweat'), vein: $('vein'), gloom: $('gloom'), back: $('backView'), face: $('face') };
  const EYES = [P.eyeL, P.eyeR].map(e => ({ g: e, open: q(e, '.open'), iris: q(e, '.iris'), shut: q(e, '.shut'), happy: q(e, '.happy'), white: q(e, '.white'), lid: q(e, '.lid') }));

  /* effets qui flottent (cœurs, étoiles, 💢, 💤…) */
  const fxLayer = document.createElement('div'); fxLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden'; wrap.appendChild(fxLayer);
  if (!document.getElementById('rb-fx-css')) { const cs = document.createElement('style'); cs.id = 'rb-fx-css'; cs.textContent = '@keyframes rbfx{0%{transform:translate(0,0) scale(.4) rotate(0);opacity:0}15%{opacity:1;transform:translate(calc(var(--dx)*.2),-10px) scale(1) rotate(var(--r))}100%{transform:translate(var(--dx),var(--dy)) scale(.9) rotate(calc(var(--r)*2));opacity:0}}'; document.head.appendChild(cs); }
  const fx = (list, n = 3) => { if (!list || !list.length || document.hidden) return; for (let i = 0; i < n; i++) setTimeout(() => { const sp = document.createElement('span'), up = !/💧|💦/.test(list[0]);
      sp.textContent = pick(list); sp.style.cssText = `position:absolute;left:${Math.random() < .5 ? 6 + Math.random() * 22 : 70 + Math.random() * 22}%;top:${up ? 25 + Math.random() * 25 : 30}%;font-size:${14 + Math.random() * 12}px;--dx:${(Math.random() - .5) * 80}px;--dy:${up ? -60 - Math.random() * 60 : 50 + Math.random() * 30}px;--r:${(Math.random() - .5) * 40}deg;animation:rbfx ${1.4 + Math.random() * 1.2}s ease-out forwards`;
      fxLayer.appendChild(sp); setTimeout(() => sp.remove(), 3000); }, i * (120 + Math.random() * 180)); };

  /* ------------------------------------------------------------ état */
  const AURA = { joyeuse: '#ff7eb3', enthousiaste: '#ffb347', tendre: '#ff9ccc', vexee: '#ff4d6d', triste: '#6c8cff', inquiete: '#b48cff', fatiguee: '#8a7fa8', concentree: '#5ad1ff', neutre: '#ff7eb3', surprise: '#ffe066', boude: '#ff4d6d', colere: '#ff2a2a', timide: '#ffb3d1', amusee: '#ffd166' };
  let mood = 'neutre', speak = false, listen = false, think = false, alive = true, wordKick = 0, stance = 0, asleep = false, lastAct = performance.now();
  let active = [], lastIdle = [], nextIdle = 2 + Math.random() * 2, seqT = [], lastCombo = '';
  let blinkT = 1.5 + Math.random() * 3, blinkK = 0, happyT = 0, blushK = 0, tearT = 0, gaze = { x: 0, y: 0 }, gazeT = { x: 0, y: 0 }, nextGaze = 0, ptr = { x: 0, y: 0 }, ptrAt = 0, earT = 3, earK = 0, earSide = 1, mouthOpen = 0, mt = 0;
  const S = { roll: 0, pitch: 0, yaw: 0, x: 0, y: 0, z: 0, rot: 0, sc: 0, shake: 0 }, post = { ...S };
  const setAura = () => { aura.style.background = AURA[mood] || AURA.neutre; aura.style.opacity = speak ? .6 : listen ? .5 : .4; }; setAura();
  const poke = () => { lastAct = performance.now(); if (asleep) { asleep = false; startG('reveil'); fx(['❗'], 1); } };

  const startG = (name, o = {}) => { const g = GESTES[name]; if (!g) return false; const a = o.a || (.7 + Math.random() * .6), sp = o.sp || (.8 + Math.random() * .45), m = o.m || (Math.random() < .5 ? -1 : 1);
    active = active.filter(x => !x.g.solo || !g.solo).slice(-2); active.push({ g, t: 0, d: g.d / sp, a, m, name });
    if (g.fx && Math.random() < (o.fx ?? .85)) fx(g.fx, g.n || 3);
    if (/timide|gene|calin|coeur|bisou|pardon/.test(name)) blushK = 1; if (/pleure/.test(name)) tearT = 3; if (/rire|fou_rire|saut_joie|pouffe|calin|victoire|frissonne_joie|rigole/.test(name)) happyT = 1.4;
    if (/salut|coucou/.test(name)) waveT = 2.2; if (/cache_visage/.test(name)) coverT = 1.8; if (/applaudit/.test(name)) clapT = 1.4; if (/victoire|super_heroine/.test(name)) fistT = 1.2;
    return true; };
  let waveT = 0, coverT = 0, clapT = 0, fistT = 0;
  const play2 = name => { seqT.forEach(clearTimeout); seqT = []; const C = COMBOS[name];
    if (C && Math.random() < .4) { const L = C.filter(c => c.join() !== lastCombo), c = pick(L.length ? L : C); lastCombo = c.join(); let at = 0;
      c.forEach((g, i) => { if (!GESTES[g]) return; if (i === 0) startG(g); else seqT.push(setTimeout(() => startG(g), at * 1000)); at += GESTES[g].d * .75; }); return true; }
    return startG(name); };
  const moodFx = () => { const f = FX[mood]; if (f && Math.random() < .5) fx(f, 1 + Math.floor(Math.random() * 2)); };

  /* le regard suit ton doigt / ta souris ; si on la touche, elle réagit */
  const onPtr = e => { const r = wrap.getBoundingClientRect(); ptr = { x: clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth / 2), -1, 1), y: clamp((e.clientY - (r.top + r.height / 3)) / (innerHeight / 2), -1, 1) }; ptrAt = performance.now(); };
  addEventListener('pointermove', onPtr, { passive: true }); addEventListener('pointerdown', onPtr, { passive: true });
  let taps = [];
  svg.addEventListener('pointerdown', () => { const n0 = performance.now(); taps = taps.filter(x => n0 - x < 4000).concat(n0); poke();
    if (taps.length >= 6) { startG(pick(['hmpf', 'colere', 'tape_pied'])); fx(['💢', '😤'], 2); taps = []; } else if (taps.length >= 4) startG(pick(['mefiante', 'boude_mini'])); else startG(pick(['pouffe', 'timide', 'sursaut', 'clin', 'coeur', 'rigole_seule', 'gene']));
    try { wrap.dispatchEvent(new CustomEvent('rubbytouch', { bubbles: true, detail: { n: taps.length } })); } catch (e) {} });

  /* ------------------------------------------------------------ animation */
  const set = (el, tr) => el.setAttribute('transform', tr);
  const base = { earL: 'translate(152 84)', earR: 'translate(248 84)', tail: 'translate(292 446) rotate(48) scale(.78)', lockL: 'translate(142 118)', lockR: 'translate(258 118)', armL: 'translate(126 306)', armR: 'translate(274 306)', eyeL: 'translate(172 170)', eyeR: 'translate(228 170) scale(-1 1)' };
  let last = performance.now(), T = 0;
  function frame(now) {
    if (!alive) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
    if (!asleep && now - lastAct > 240000 && !speak && !listen) { asleep = true; startG('somnole'); }
    /* posture de l'humeur + gestes en cours */
    const pm = POSTURE[asleep ? 'fatiguee' : mood] || {}, k = 1 - Math.pow(.15, dt);
    for (const key in post) post[key] += ((key === 'rot' ? stance : pm[key] || 0) - post[key]) * k;
    const c = { ...post }; if (pm.bob) c.y += Math.abs(Math.sin(T * pm.bob[1] * Math.PI)) * pm.bob[0]; if (pm.sway) { c.roll += Math.sin(T * pm.sway[1] * 2) * pm.sway[0]; c.x += Math.sin(T * pm.sway[1]) * pm.sway[0] * .25; }
    for (const g of active) { g.t += dt; const o = g.g.f(Math.min(1, g.t / g.d), g.a, g.m) || {}; for (const key in o) c[key] = (c[key] || 0) + o[key]; }
    active = active.filter(g => g.t < g.d);
    nextIdle -= dt; if (nextIdle <= 0 && !speak) { const hr = new Date().getHours(), L = (asleep ? ['somnole', 'respire', 'frotte_yeux'] : (hr >= 22 || hr < 7) && Math.random() < .35 ? ['baille', 'frotte_yeux', 'soupir'] : IDLE[mood] || IDLE.neutre).filter(x => !lastIdle.includes(x)); const nm = pick(L.length ? L : ['respire']);
      if (startG(nm, { fx: .5 })) lastIdle = [nm].concat(lastIdle).slice(0, 4); if (Math.random() < .35) moodFx();
      nextIdle = (mood === 'enthousiaste' || mood === 'joyeuse' ? 2.2 : mood === 'fatiguee' || mood === 'triste' ? 4.5 : 3.2) + Math.random() * 3.5; }
    if (c.shake) { c.x += Math.sin(T * 61) * c.shake; c.roll += Math.sin(T * 47) * c.shake * 2; }
    wordKick *= Math.pow(.05, dt);
    const breath = Math.sin(T * 1.6) * .012, talk = speak ? (Math.sin(T * 9) * .5 + .5) * .02 + wordKick * .02 : 0;
    /* dos tourné (elle boude fort) : on montre l'arrière de sa tête */
    const rot = Math.atan2(Math.sin(c.rot), Math.cos(c.rot)), turn = Math.cos(rot), backV = turn < -.2;
    const bo = clamp(-turn * 4 + .5, 0, 1); P.back.setAttribute('opacity', bo); P.feat.style.opacity = 1 - bo; P.bangs.style.opacity = 1 - bo; P.face.style.opacity = 1 - bo;
    const flip = 1, side = clamp(Math.sin(rot), -.6, .6);
    /* corps : saut, déplacement, zoom, respiration, demi-tour (compression horizontale) */
    const sc = 1 + c.sc + c.z * .6 + breath * .3;
    set(P.all, `translate(${200 + c.x * 260 + side * 18} ${230 - c.y * 320}) scale(${sc * flip} ${sc}) translate(-200 -230)`);
    set(P.body, `rotate(${c.roll * 14} 200 460)`);
    /* tête : penche (roll), hoche (pitch), tourne un peu (yaw) */
    const hy = c.pitch * 70 + talk * 30, hx = c.yaw * 40, hr = c.roll * 40;
    set(P.head, `translate(${hx} ${hy}) rotate(${hr} 200 250)`);
    /* traits du visage : se décalent quand elle tourne la tête (effet 3D doux) */
    const fx0 = clamp(c.yaw * 70 + side * 30 + gaze.x * 2, -26, 26), fy0 = clamp(c.pitch * 20, -10, 14);
    set(P.feat, `translate(${fx0} ${fy0})`); set(P.bangs, `translate(${fx0 * .35} ${fy0 * .3})`);
    /* regard */
    if (now - ptrAt < 2500 && !think) { gazeT = { x: ptr.x * 4, y: ptr.y * 2.5 }; nextGaze = T + 1; } else if (T > nextGaze) { gazeT = think ? { x: 4, y: -4 } : { x: (Math.random() - .5) * 5, y: (Math.random() - .5) * 2.5 }; nextGaze = T + 1 + Math.random() * 2.5; }
    gaze.x += (gazeT.x - gaze.x) * Math.min(1, dt * 8); gaze.y += (gazeT.y - gaze.y) * Math.min(1, dt * 8);
    /* expression */
    const E = EXPR[asleep ? 'fatiguee' : mood] || EXPR.neutre; if (happyT > 0) happyT -= dt;
    blinkT -= dt; if (blinkT <= 0) { blinkK = 1; blinkT = Math.random() < .18 ? .25 : 2 + Math.random() * 4; } const blink = blinkK > 0 ? Math.sin(Math.PI * blinkK) : 0; if (blinkK > 0) blinkK = Math.max(0, blinkK - dt * 7);
    let eyeMode = asleep ? 'shut' : happyT > 0 ? 'happy' : E.eye;
    const open = eyeMode === 'shut' || eyeMode === 'happy' ? 0 : eyeMode === 'half' ? .72 : eyeMode === 'sleepy' ? .45 : eyeMode === 'narrow' ? .55 : eyeMode === 'wide' ? 1.12 : 1, oy = Math.max(.06, open * (1 - blink));
    const gx = gaze.x + (eyeMode === 'down' ? -3 : eyeMode === 'up' ? 4 : 0), gy = gaze.y + (eyeMode === 'down' ? 4 : eyeMode === 'up' ? -5 : 0);
    EYES.forEach((e, i) => { const showOpen = eyeMode !== 'shut' && eyeMode !== 'happy' && oy > .12;
      e.open.style.display = showOpen ? '' : 'none'; e.shut.style.display = !showOpen && eyeMode !== 'happy' ? '' : 'none'; e.happy.style.display = eyeMode === 'happy' ? '' : 'none';
      e.open.setAttribute('transform', `scale(1 ${oy.toFixed(3)})`); e.iris.setAttribute('transform', `translate(${(i ? -gx : gx).toFixed(2)} ${gy.toFixed(2)}) scale(${eyeMode === 'wide' ? .85 : 1})`); });
    /* sourcils */
    const [bt, bh] = E.brow; P.browL.setAttribute('transform', `translate(0 ${bh + fy0 * .2}) rotate(${bt} 186 143)`); P.browR.setAttribute('transform', `translate(0 ${bh + fy0 * .2}) rotate(${-bt} 214 143)`);
    /* bouche : expression, ou elle parle */
    mt += dt; const tOpen = speak ? clamp(wordKick * .9 + .3 + .3 * Math.abs(Math.sin(mt * 13)), 0, 1) : 0; mouthOpen += (tOpen - mouthOpen) * .35;
    if (mouthOpen > .12) { const h = 3 + mouthOpen * 11; P.mouth.setAttribute('d', `M191 216 Q200 ${212 - h * .2} 209 216 Q210 ${216 + h} 200 ${217 + h * 1.1} Q190 ${216 + h} 191 216 Z`); }
    else P.mouth.setAttribute('d', MOUTH[happyT > 0 ? 'rire' : E.mouth] || MOUTH.neutre);
    /* joues, larmes, goutte, veine, ombre */
    blushK = Math.max(0, blushK - dt * .25); const bl = Math.max(E.blush || 0, blushK); P.blushL.setAttribute('opacity', bl.toFixed(2)); P.blushR.setAttribute('opacity', bl.toFixed(2));
    if (tearT > 0) tearT -= dt; P.tears.setAttribute('opacity', (tearT > 0 || E.tears) ? .9 : 0); if (tearT > 0 || E.tears) P.tears.setAttribute('transform', `translate(0 ${(T * 14) % 14})`);
    P.sweat.setAttribute('opacity', E.sweat || 0); P.vein.setAttribute('opacity', E.vein || 0); P.gloom.setAttribute('opacity', E.gloom || 0);
    if (E.vein) P.vein.setAttribute('transform', `translate(236 104) scale(${1 + Math.sin(T * 8) * .08}) translate(-236 -104)`);
    /* oreilles : petits frémissements, couchées quand elle est triste/fâchée */
    earT -= dt; if (earT <= 0) { earK = 1; earSide = Math.random() < .5 ? -1 : 1; earT = 2 + Math.random() * 5; } earK = Math.max(0, earK - dt * 4); const flick = Math.sin(earK * Math.PI) * 12;
    const earDown = mood === 'triste' || mood === 'boude' ? 22 : mood === 'vexee' || mood === 'colere' || mood === 'fatiguee' || asleep ? 12 : listen ? -6 : 0;
    set(P.earL, `${base.earL} rotate(${-earDown + (earSide < 0 ? -flick : 0)})`); set(P.earR, `${base.earR} rotate(${earDown + (earSide > 0 ? flick : 0)})`);
    /* queue : remue (vite quand elle est contente, tombante quand elle est triste) */
    const tailSp = mood === 'enthousiaste' || mood === 'joyeuse' || mood === 'amusee' ? 4.5 : mood === 'triste' || mood === 'fatiguee' ? 1 : 2, tailA = mood === 'triste' ? 4 : mood === 'enthousiaste' ? 14 : 8;
    set(P.tail, `${base.tail} rotate(${Math.sin(T * tailSp) * tailA + (mood === 'triste' ? 18 : 0)})`);
    /* mèches : ondulent avec les mouvements */
    const sw = Math.sin(T * 1.3) * 1.5 - c.roll * 25 - c.x * 30;
    set(P.lockL, `${base.lockL} rotate(${sw})`); set(P.lockR, `${base.lockR} rotate(${sw})`);
    /* bras : coucou, mains sur les yeux, applaudir, poing levé, sinon le long du corps */
    let aL = Math.sin(T * 1.1) * 1.5, aR = -Math.sin(T * 1.1) * 1.5;
    if (waveT > 0) { waveT -= dt; aR = -150 + Math.sin(T * 14) * 18; }
    if (coverT > 0) { coverT -= dt; aL = -146; aR = 146; }
    if (clapT > 0) { clapT -= dt; const cc = Math.abs(Math.sin(T * 12)); aL = -50 + cc * 14; aR = 50 - cc * 14; }
    if (fistT > 0) { fistT -= dt; aR = -160; }
    armL = armL + (aL - armL) * Math.min(1, dt * 10); armR = armR + (aR - armR) * Math.min(1, dt * 10);
    set(P.armL, `${base.armL} rotate(${armL})`); set(P.armR, `${base.armR} rotate(${armR})`);
  }
  let armL = 0, armR = 0;
  requestAnimationFrame(frame);

  const A = {
    el: wrap, is3D: false, is2D: true,
    setMood(m) { poke(); const n = EXPR[m] ? m : 'neutre'; if (n === mood) return; const was = mood; mood = n; if (n !== 'boude') stance = 0; setAura(); const r = pickReaction('humeur:' + n); if (r && was !== n) play2(r); moodFx(); },
    mood: () => mood,
    speaking(on) { speak = !!on; if (on) poke(); setAura(); },
    word() { wordKick = 1; if (Math.random() < .1 && active.length < 2) startG(pick(['hoche_vite', 'penche', 'hoche', 'balance']), { a: .5 + Math.random() * .4, fx: 0 }); },
    listening(on) { listen = !!on; if (on) poke(); setAura(); },
    thinking(on) { think = !!on; nextGaze = 0; },
    wave() { startG('salut'); }, surprise() { startG('surprise'); },
    gesture(name) { poke(); if (name === 'dos') { stance = Math.PI; fx(FX.boude, 2); return true; } if (name === 'boude') { stance = .8; startG('tape_pied'); return true; }
      if (name === 'regard' && stance) { startG('regard_dos'); return true; } return play2(GESTES[name] ? name : pickReaction(name)); },
    react(text, humeur) { poke(); const nm = pickReaction('texte', text, humeur || mood); if (nm) play2(nm); },
    talk(ms) { clearInterval(A._tk); clearTimeout(A._te); speak = true; setAura(); poke(); A._tk = setInterval(() => { wordKick = .6 + Math.random() * .6; }, 140 + Math.random() * 90); A._te = setTimeout(() => { clearInterval(A._tk); speak = false; setAura(); }, Math.max(500, Math.min(5000, ms || 1500))); },
    gestures: () => Object.keys(GESTES),
    resize(w, h) { wrap.style.width = w + 'px'; wrap.style.height = h + 'px'; svg.setAttribute('width', w); svg.setAttribute('height', h); },
    destroy() { alive = false; seqT.forEach(clearTimeout); clearInterval(A._tk); removeEventListener('pointermove', onPtr); removeEventListener('pointerdown', onPtr); wrap.remove(); }
  };
  setTimeout(() => startG('salut'), 400);
  return A;
}
export async function best(host, opt = {}) { return create(host, opt); }
/* même nom qu'avant : toutes les applis (téléphone, PC, appel) utilisent maintenant la Rubby dessinée */
window.RubbyAvatar2D = { create, best };
window.RubbyAvatar3D = { create, best };
