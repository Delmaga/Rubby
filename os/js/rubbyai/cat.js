/* ==========================================================================
   RUBBY — la petite chatte rose (2D, SVG en pièces séparées)
   États : idle, walk, run, sit, sleep, sulk, happy, love, think, talk,
           listen, cold, hot, scared, play, hide, work
   Garde-robe : bonnet, écharpe, lunettes, masque (plongée), nœud, couronne,
           casque, chapeau de fête, chapeau de sorcière, oreilles de lapin
   Utilisé sur le PC (bureau + compagnon à l'écran), le téléphone et la VR.
   ========================================================================== */
(function (G) {
  const CSS = `
.rcat{position:relative;display:inline-block;line-height:0;user-select:none;-webkit-user-select:none}
.rcat svg{width:100%;height:100%;overflow:visible}
.rcat .flip{transform-origin:100px 75px;transition:transform .25s}.rcat.left .flip{transform:scaleX(-1)}
.rcat .bob{transform-origin:100px 130px}
.rcat .tail{transform-origin:52px 92px;animation:rcTail 2.6s ease-in-out infinite}
.rcat .body{transform-origin:95px 100px;animation:rcBreath 3.2s ease-in-out infinite}
.rcat .head{transform-origin:140px 80px;transition:transform .3s}
.rcat .earL,.rcat .earR{transition:transform .25s}.rcat .earL{transform-origin:128px 42px}.rcat .earR{transform-origin:158px 40px}
.rcat .eyesO{transform-origin:150px 61px;animation:rcBlink 5s infinite}
.rcat .eyesC,.rcat .mouthO,.rcat .zz,.rcat .hearts,.rcat .dots,.rcat .sweat,.rcat .tear,.rcat .brows,.rcat .tongue,.rcat .blush2,.rcat .bubble{opacity:0;transition:opacity .2s}
.rcat .leg{transform-box:fill-box;transform-origin:50% 0}.rcat .legsB,.rcat .legsF{transform-box:fill-box;transform-origin:50% 100%;transition:transform .25s}
.rcat .pupil{transition:transform .2s}
/* marche / course */
.rcat.walk .lf1,.rcat.walk .lb2{animation:rcLeg .5s ease-in-out infinite}.rcat.walk .lf2,.rcat.walk .lb1{animation:rcLeg .5s ease-in-out infinite reverse}
.rcat.walk .bob{animation:rcBob .25s ease-in-out infinite alternate}
.rcat.run .lf1,.rcat.run .lb2{animation:rcLeg .26s linear infinite}.rcat.run .lf2,.rcat.run .lb1{animation:rcLeg .26s linear infinite reverse}
.rcat.run .bob{animation:rcBob .13s linear infinite alternate}.rcat.run .tail{animation:rcTail .5s linear infinite}
/* assise */
.rcat.sit .legsB{transform:translateX(6px) scaleY(.4) scaleX(1.25)}.rcat.sit .body{transform:rotate(-14deg) translate(6px,-2px);animation:none}.rcat.sit .tail{animation-duration:4s}
/* dort */
.rcat.sleep .legs{opacity:0}.rcat.sleep .bob{transform:translateY(16px)}.rcat.sleep .body{animation:rcBreath 4s ease-in-out infinite}
.rcat.sleep .eyesO{opacity:0}.rcat.sleep .eyesC{opacity:1}.rcat.sleep .zz{opacity:1}.rcat.sleep .head{transform:translate(-4px,14px) rotate(8deg)}
.rcat.sleep .tail{animation:none;transform:rotate(60deg)}
/* boude */
.rcat.sulk .flipAll{transform:scaleX(-1)}.rcat.sulk .head{transform:rotate(-8deg) translateY(4px)}
.rcat.sulk .earL{transform:rotate(-38deg)}.rcat.sulk .earR{transform:rotate(30deg)}.rcat.sulk .brows{opacity:1}
.rcat.sulk .eyesO{transform:scaleY(.55);animation:none}.rcat.sulk .blush2{opacity:1}.rcat.sulk .tail{animation:rcTailAngry .6s ease-in-out infinite}
.rcat.sulk .legsB,.rcat.sulk .legsF{transform:scaleY(.55)}.rcat.sulk .body,.rcat.sulk .head,.rcat.sulk .tail{translate:0 12px}
/* contente / amoureuse / joue */
.rcat.happy .bob,.rcat.love .bob,.rcat.play .bob{animation:rcHop .55s ease-in-out infinite}
.rcat.happy .eyesO,.rcat.love .eyesO{opacity:0}.rcat.happy .eyesC,.rcat.love .eyesC{opacity:1}
.rcat.love .hearts,.rcat.happy .hearts{opacity:1}.rcat.love .blush2{opacity:1}.rcat.happy .tail,.rcat.play .tail{animation:rcTail .5s ease-in-out infinite}
.rcat.play .head{transform:rotate(-10deg)}.rcat.play .lf1{transform:rotate(-55deg)}
/* réfléchit / travaille */
.rcat.think .pupil,.rcat.work .pupil{transform:translate(2px,-3px)}.rcat.think .dots,.rcat.work .dots{opacity:1}.rcat.think .head{transform:rotate(-6deg)}
.rcat.work .earL,.rcat.work .earR{transform:rotate(-6deg)}
/* parle / écoute */
.rcat.talk .mouthO{opacity:1;animation:rcTalk .22s steps(2) infinite}.rcat.talk .mouthC{opacity:0}
.rcat.listen .earL{transform:rotate(-8deg) scale(1.1)}.rcat.listen .earR{transform:rotate(8deg) scale(1.1)}.rcat.listen .head{transform:rotate(5deg)}
/* froid / chaud / peur / triste */
.rcat.cold .flip{animation:rcShiver .09s linear infinite}.rcat.cold .cheek{fill:#93c5fd}.rcat.cold .legs{transform:scaleY(.75)}
.rcat.hot .sweat,.rcat.hot .tongue{opacity:1}.rcat.hot .eyesO{transform:scaleY(.6);animation:none}.rcat.hot .body{animation:rcBreath .7s ease-in-out infinite}
.rcat.scared .earL{transform:rotate(-40deg)}.rcat.scared .earR{transform:rotate(36deg)}.rcat.scared .tail{transform:rotate(-30deg) scale(1.15);animation:rcShiver .08s infinite}.rcat.scared .pupil{transform:scale(.6)}
.rcat.sad .tear{opacity:1}.rcat.sad .earL{transform:rotate(-25deg)}.rcat.sad .earR{transform:rotate(22deg)}.rcat.sad .head{transform:translateY(5px) rotate(4deg)}.rcat.sad .tail{animation:none;transform:rotate(40deg)}
/* tenues */
.rcat .o{display:none}.rcat.o-bonnet .o-bonnet,.rcat.o-echarpe .o-echarpe,.rcat.o-lunettes .o-lunettes,.rcat.o-masque .o-masque,.rcat.o-noeud .o-noeud,.rcat.o-couronne .o-couronne,.rcat.o-casque .o-casque,.rcat.o-fete .o-fete,.rcat.o-sorciere .o-sorciere,.rcat.o-lapin .o-lapin,.rcat.o-fleurs .o-fleurs{display:inline}
.rcat .bubble{position:absolute;bottom:100%;left:50%;transform:translate(-50%,-6px);background:#fff;color:#3b0a24;font:600 13px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;padding:8px 12px;border-radius:14px;box-shadow:0 6px 20px rgba(0,0,0,.25);white-space:normal;width:max-content;max-width:240px;pointer-events:none}
.rcat .bubble:after{content:"";position:absolute;top:100%;left:50%;margin-left:-7px;border:7px solid transparent;border-top-color:#fff}
.rcat .bubble.on{opacity:1}
@keyframes rcTail{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(14deg)}}
@keyframes rcTailAngry{0%,100%{transform:rotate(-18deg)}50%{transform:rotate(22deg)}}
@keyframes rcBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.035)}}
@keyframes rcBlink{0%,93%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
@keyframes rcLeg{0%{transform:rotate(26deg)}50%{transform:rotate(-26deg)}100%{transform:rotate(26deg)}}
@keyframes rcBob{from{transform:translateY(0)}to{transform:translateY(-3px)}}
@keyframes rcHop{0%,100%{transform:translateY(0)}40%{transform:translateY(-14px)}}
@keyframes rcTalk{0%{transform:scaleY(.5)}100%{transform:scaleY(1.1)}}
@keyframes rcShiver{0%{transform:translateX(-1px)}50%{transform:translateX(1px)}100%{transform:translateX(-1px)}}
@keyframes rcFloat{0%{transform:translateY(0);opacity:1}100%{transform:translateY(-26px);opacity:0}}
.rcat .hearts path,.rcat .zz text{animation:rcFloat 2s ease-out infinite}.rcat .hearts path:nth-child(2),.rcat .zz text:nth-child(2){animation-delay:.7s}.rcat .zz text:nth-child(3){animation-delay:1.4s}
.rcat .dots circle{animation:rcBlinkDot 1.2s infinite}.rcat .dots circle:nth-child(2){animation-delay:.2s}.rcat .dots circle:nth-child(3){animation-delay:.4s}
@keyframes rcBlinkDot{0%,100%{opacity:.25}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.rcat *{animation-duration:0s!important}}`;

  let uid = 0;
  const svg = id => `<svg viewBox="0 0 220 160" aria-hidden="true"><defs>
<radialGradient id="fur${id}" cx="45%" cy="35%" r="75%"><stop offset="0" stop-color="#ffd2e3"/><stop offset=".55" stop-color="#ff9cc4"/><stop offset="1" stop-color="#f06ca3"/></radialGradient>
<radialGradient id="head${id}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffdbe9"/><stop offset=".6" stop-color="#ffa3c8"/><stop offset="1" stop-color="#f177aa"/></radialGradient>
<linearGradient id="leg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff98c0"/><stop offset="1" stop-color="#ef6ea4"/></linearGradient>
<radialGradient id="eye${id}" cx="40%" cy="40%" r="60%"><stop offset="0" stop-color="#7c3aed"/><stop offset=".7" stop-color="#3b0764"/><stop offset="1" stop-color="#1e0533"/></radialGradient>
<filter id="soft${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".6"/></filter></defs>
<ellipse cx="100" cy="146" rx="62" ry="7" fill="rgba(0,0,0,.18)"/>
<g class="flipAll" style="transform-origin:100px 80px;transition:transform .3s"><g class="flip"><g class="bob">
 <g class="tail"><path d="M54 92 C30 88 18 70 22 48 C24 38 34 34 38 42 C32 56 38 74 60 82 Z" fill="url(#fur${id})"/><path d="M24 50 C24 42 30 38 35 42" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/></g>
 <g class="legs"><g class="legsB"><rect class="leg lb1" x="58" y="104" width="15" height="34" rx="7.5" fill="url(#leg${id})"/><rect class="leg lb2" x="76" y="106" width="15" height="32" rx="7.5" fill="url(#leg${id})"/></g>
  <g class="legsF"><rect class="leg lf1" x="118" y="104" width="14" height="34" rx="7" fill="url(#leg${id})"/><rect class="leg lf2" x="134" y="104" width="14" height="34" rx="7" fill="url(#leg${id})"/></g>
  <g fill="#ffd1e2"><ellipse cx="65.5" cy="138" rx="8" ry="4"/><ellipse cx="83.5" cy="138" rx="8" ry="4"/><ellipse cx="125" cy="138" rx="8" ry="4"/><ellipse cx="141" cy="138" rx="8" ry="4"/></g></g>
 <g class="body"><ellipse cx="98" cy="98" rx="52" ry="29" fill="url(#fur${id})"/><ellipse cx="104" cy="110" rx="34" ry="13" fill="#ffe3ee" opacity=".85"/>
  <path d="M70 80 q8 -6 16 0 M84 76 q8 -6 16 0" stroke="#e85d97" stroke-width="2.2" fill="none" opacity=".35" stroke-linecap="round"/></g>
 <g class="o o-echarpe"><path d="M118 84 q22 14 44 0 l2 10 q-24 16 -48 0z" fill="#22c55e"/><path d="M150 92 l6 26 l-10 -2 z" fill="#16a34a"/><path d="M122 88 h6 M134 92 h6 M146 92 h6" stroke="#fff" stroke-width="3"/></g>
 <g class="head">
  <g class="earL"><path d="M122 50 L124 18 L146 40 Z" fill="url(#head${id})"/><path d="M126 44 L127 26 L140 39 Z" fill="#ff5d9c"/></g>
  <g class="earR"><path d="M150 38 L170 14 L176 46 Z" fill="url(#head${id})"/><path d="M156 38 L168 22 L171 42 Z" fill="#ff5d9c"/></g>
  <ellipse cx="150" cy="64" rx="33" ry="29" fill="url(#head${id})"/>
  <path d="M120 70 q-10 2 -14 -2 M121 75 q-10 4 -14 2" stroke="#ffc2d9" stroke-width="2" fill="none" stroke-linecap="round"/>
  <ellipse class="cheek" cx="133" cy="74" rx="6.5" ry="4" fill="#ff6fa8" opacity=".55"/><ellipse class="cheek" cx="171" cy="73" rx="6" ry="4" fill="#ff6fa8" opacity=".55"/>
  <g class="blush2" fill="#ff3d7f" opacity=".5"><ellipse cx="133" cy="74" rx="9" ry="5.5"/><ellipse cx="171" cy="73" rx="8.5" ry="5.5"/></g>
  <g class="eyesO"><ellipse cx="140" cy="60" rx="7.5" ry="9" fill="url(#eye${id})"/><ellipse cx="163" cy="59" rx="7" ry="8.6" fill="url(#eye${id})"/>
   <g class="pupil"><circle cx="142.5" cy="56.5" r="3" fill="#fff"/><circle cx="165" cy="55.5" r="2.8" fill="#fff"/><circle cx="138" cy="63" r="1.3" fill="#fff" opacity=".8"/><circle cx="161" cy="62" r="1.2" fill="#fff" opacity=".8"/></g></g>
  <g class="eyesC" stroke="#3b0764" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M133 61 q7 6 14 0"/><path d="M156 60 q7 6 14 0"/></g>
  <g class="brows" stroke="#b0185d" stroke-width="2.6" stroke-linecap="round"><path d="M132 48 l14 5"/><path d="M170 47 l-13 5"/></g>
  <path d="M150 69 l5 0 l-2.5 3.2 z" fill="#d6336c"/>
  <path class="mouthC" d="M147 75 q2.5 3 5 0 q2.5 3 5 0" stroke="#9d174d" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <ellipse class="mouthO" cx="152.5" cy="77" rx="3.6" ry="3.2" fill="#9d174d" style="transform-origin:152px 75px"/>
  <path class="tongue" d="M150 77 q3 7 6 0z" fill="#fb7185"/>
  <g stroke="#fff" stroke-opacity=".75" stroke-width="1.1" stroke-linecap="round"><path d="M162 72 l20 -3"/><path d="M162 75 l20 1"/><path d="M142 72 l-20 -3"/><path d="M142 75 l-20 1"/></g>
  <path class="tear" d="M139 70 q-3 6 0 8 q3 -2 0 -8z" fill="#60a5fa"/>
  <g class="sweat" fill="#7dd3fc"><path d="M178 44 q-4 7 0 9 q4 -2 0 -9z"/></g>
  <!-- tenues -->
  <g class="o o-bonnet"><path d="M122 44 Q140 2 186 26 Q170 22 176 40 Z" fill="#dc2626"/><path d="M118 44 q30 -14 62 -6" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none"/><circle cx="188" cy="28" r="7" fill="#fff"/></g>
  <g class="o o-lunettes"><path d="M128 56 h26 M154 57 h20" stroke="#111" stroke-width="2"/><rect x="128" y="52" width="22" height="14" rx="6" fill="#111" opacity=".88"/><rect x="155" y="51" width="19" height="14" rx="6" fill="#111" opacity=".88"/><path d="M132 55 l6 0" stroke="#fff" stroke-opacity=".5" stroke-width="2"/></g>
  <g class="o o-masque"><rect x="126" y="48" width="50" height="22" rx="10" fill="#38bdf8" opacity=".55" stroke="#0ea5e9" stroke-width="3"/><path d="M176 56 q12 -2 10 -26" stroke="#f97316" stroke-width="5" fill="none" stroke-linecap="round"/></g>
  <g class="o o-noeud"><path d="M142 36 l-14 -8 l0 16z M146 36 l14 -8 l0 16z" fill="#a855f7"/><circle cx="144" cy="36" r="4.5" fill="#7e22ce"/></g>
  <g class="o o-couronne"><path d="M130 38 l4 -16 l8 10 l7 -14 l7 14 l8 -10 l3 16z" fill="#facc15" stroke="#eab308" stroke-width="1.5"/><circle cx="149" cy="30" r="2.6" fill="#ef4444"/></g>
  <g class="o o-casque"><path d="M120 62 q2 -40 30 -40 q30 0 32 40" stroke="#1f2937" stroke-width="6" fill="none"/><rect x="113" y="56" width="14" height="22" rx="6" fill="#ec4899"/><rect x="174" y="55" width="14" height="22" rx="6" fill="#ec4899"/></g>
  <g class="o o-fete"><path d="M140 36 l12 -34 l12 34z" fill="#22d3ee"/><path d="M144 26 l14 4 M147 16 l9 3" stroke="#fde047" stroke-width="3"/><circle cx="152" cy="2" r="4" fill="#f472b6"/></g>
  <g class="o o-sorciere"><path d="M118 42 q34 -12 66 0 q-6 -4 -18 -4 l-10 -32 q-2 6 -14 30 q-14 2 -24 6z" fill="#4c1d95"/><path d="M134 36 q16 -4 32 0" stroke="#f59e0b" stroke-width="4" fill="none"/></g>
  <g class="o o-lapin"><ellipse cx="132" cy="14" rx="6" ry="20" fill="#fff" transform="rotate(-12 132 14)"/><ellipse cx="162" cy="12" rx="6" ry="20" fill="#fff" transform="rotate(10 162 12)"/><ellipse cx="132" cy="16" rx="3" ry="14" fill="#fbcfe8" transform="rotate(-12 132 14)"/><ellipse cx="162" cy="14" rx="3" ry="14" fill="#fbcfe8" transform="rotate(10 162 12)"/></g>
  <g class="o o-fleurs"><g fill="#fde047"><circle cx="128" cy="40" r="4"/><circle cx="168" cy="34" r="4"/></g><g fill="#f472b6"><circle cx="138" cy="34" r="4.5"/><circle cx="158" cy="32" r="4.5"/></g><circle cx="148" cy="31" r="4.5" fill="#a78bfa"/></g>
 </g>
</g></g></g>
<g class="hearts" fill="#ff3d7f"><path d="M182 40 c-5-7-15-2-8 7 l8 7 l8-7 c7-9-3-14-8-7z"/><path d="M196 62 c-4-6-12-2-7 5 l7 6 l7-6 c6-7-2-11-7-5z"/></g>
<g class="zz" font-family="system-ui" font-weight="800" fill="#c084fc"><text x="178" y="40" font-size="14">z</text><text x="190" y="26" font-size="17">z</text><text x="202" y="12" font-size="20">Z</text></g>
<g class="dots" fill="#fff"><circle cx="186" cy="30" r="3.5"/><circle cx="197" cy="24" r="4"/><circle cx="209" cy="16" r="4.5"/></g>
</svg>`;

  const STATES = ['idle', 'walk', 'run', 'sit', 'sleep', 'sulk', 'happy', 'love', 'think', 'talk', 'listen', 'cold', 'hot', 'scared', 'play', 'sad', 'work'];
  const OUTFITS = { bonnet: 'Bonnet de Noël', echarpe: 'Écharpe', lunettes: 'Lunettes de soleil', masque: 'Masque de plongée', noeud: 'Nœud', couronne: 'Couronne', casque: 'Casque gaming', fete: 'Chapeau de fête', sorciere: 'Chapeau de sorcière', lapin: 'Oreilles de lapin', fleurs: 'Couronne de fleurs' };
  /* tenue de saison (hiver : bonnet + écharpe, été : lunettes, Halloween, Pâques…) */
  function seasonal(d) {
    d = d || new Date(); const m = d.getMonth() + 1, day = d.getDate();
    if (m === 10 && day >= 20 || m === 11 && day <= 1) return ['sorciere'];
    if (m === 12 || m === 1 || m === 2) return ['bonnet', 'echarpe'];
    if (m === 4 && day <= 20) return ['lapin'];
    if (m === 5) return ['fleurs'];
    if (m >= 6 && m <= 8) return ['lunettes'];
    return [];
  }

  function create(host, opt) {
    opt = opt || {};
    if (!document.getElementById('rcat-css')) { const s = document.createElement('style'); s.id = 'rcat-css'; s.textContent = CSS; document.head.appendChild(s); }
    const el = document.createElement('div'); el.className = 'rcat idle'; const sz = opt.size || 140; el.style.width = sz + 'px'; el.style.height = Math.round(sz * 160 / 220) + 'px';
    el.innerHTML = svg(++uid) + '<div class="bubble"></div>'; if (host) host.appendChild(el);
    let state = 'idle', outfit = [], dir = 'right', bt = 0;
    const cls = () => { el.className = ['rcat', state, dir === 'left' ? 'left' : ''].concat(outfit.map(o => 'o-' + o)).join(' '); };
    const api = {
      el,
      get state() { return state; },
      set(s) { if (STATES.includes(s)) { state = s; cls(); } return api; },
      outfit(list) { outfit = (list || []).filter(o => OUTFITS[o]); cls(); return api; },
      get outfits() { return outfit.slice(); },
      face(d) { dir = d; cls(); return api; },
      look(dx, dy) { const p = el.querySelector('.pupil'); if (p) p.style.transform = `translate(${Math.max(-2.5, Math.min(2.5, dx))}px,${Math.max(-2.5, Math.min(2.5, dy))}px)`; return api; },
      say(t, ms) { const b = el.querySelector('.bubble'); clearTimeout(bt); if (!t) { b.classList.remove('on'); return api; } b.textContent = t; b.classList.add('on'); bt = setTimeout(() => b.classList.remove('on'), ms || Math.min(9000, 2500 + t.length * 55)); return api; }
    };
    return api;
  }
  G.RubbyCat = { create, STATES, OUTFITS, seasonal };
})(window);
