/* ==========================================================================
   RUBBY — avatar animé (2D vectoriel, original)
   Expressions selon ses émotions, clignements naturels, regard vivant,
   lèvres qui bougent quand elle parle, attitude quand elle écoute ou réfléchit.
   Même interface que l'avatar 3D de Rubby VR (setMood / speaking / listening / thinking),
   pour pouvoir brancher plus tard un avatar 3D sans changer le reste.
   ========================================================================== */
(function (G) {
  const NS = 'http://www.w3.org/2000/svg';
  /* expressions : sourcils (inclinaison, hauteur), paupières, bouche (largeur, courbe), joues */
  const FACES = {
    neutre:       { brow: 0, browY: 0, lid: 0, mouthW: 16, curve: 3, blush: .25, tilt: 0 },
    joyeuse:      { brow: -2, browY: -2, lid: .02, mouthW: 20, curve: 8, blush: .45, tilt: -3 },
    enthousiaste: { brow: -3, browY: -5, lid: 0, mouthW: 22, curve: 10, blush: .55, tilt: -5, open: .35 },
    tendre:       { brow: -3, browY: -1, lid: .12, mouthW: 16, curve: 6, blush: .7, tilt: 4 },
    vexee:        { brow: 7, browY: 2, lid: .22, mouthW: 12, curve: -4, blush: .35, tilt: 6, pout: 1 },
    triste:       { brow: -6, browY: -1, lid: .35, mouthW: 13, curve: -5, blush: .15, tilt: 3 },
    inquiete:     { brow: -7, browY: -3, lid: .05, mouthW: 12, curve: -2, blush: .2, tilt: 2 },
    fatiguee:     { brow: -1, browY: 1, lid: .55, mouthW: 13, curve: 0, blush: .15, tilt: 5 },
    concentree:   { brow: 3, browY: 1, lid: .08, mouthW: 12, curve: 1, blush: .2, tilt: 0 },
    surprise:     { brow: -2, browY: -7, lid: -.1, mouthW: 9, curve: 0, blush: .3, tilt: 0, open: .7 }
  };
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

  function create(host, opt = {}) {
    const size = opt.size || 220;
    const svg = el('svg', { viewBox: '0 0 200 220', width: size, height: size * 1.1, role: 'img', 'aria-label': 'Rubby' });
    svg.style.overflow = 'visible';
    svg.innerHTML = `
      <defs>
        <linearGradient id="rbHair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7eb3"/><stop offset=".55" stop-color="#d9387f"/><stop offset="1" stop-color="#8b1e5c"/></linearGradient>
        <radialGradient id="rbSkin" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#ffe9df"/><stop offset="1" stop-color="#f6c9b6"/></radialGradient>
        <radialGradient id="rbIris" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ff9ccc"/><stop offset=".6" stop-color="#b0306f"/><stop offset="1" stop-color="#5a1038"/></radialGradient>
        <linearGradient id="rbTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1630"/><stop offset="1" stop-color="#170b1a"/></linearGradient>
      </defs>
      <clipPath id="rbEyeCL"><path d="M68 104 Q79 89 92 102 Q80 115 68 104 Z"/></clipPath>
      <clipPath id="rbEyeCR"><path d="M132 104 Q121 89 108 102 Q120 115 132 104 Z"/></clipPath>
      <linearGradient id="rbLip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9566f"/><stop offset="1" stop-color="#b23a55"/></linearGradient>
      <g data-p="body">
        <path d="M34 222 C40 188 66 176 100 176 C134 176 160 188 166 222 Z" fill="url(#rbTop)"/>
        <path d="M88 150 L87 178 C93 186 107 186 113 178 L112 150 Z" fill="#efbda8"/>
        <path d="M70 182 C84 200 116 200 130 182" fill="none" stroke="#ffd166" stroke-width="1.4" opacity=".9"/><circle cx="100" cy="197" r="3" fill="#ff7eb3"/>
      </g>
      <g data-p="head">
        <path d="M58 70 C40 110 42 170 56 206 C64 190 62 160 64 128 C64 108 66 92 70 80 Z" fill="url(#rbHair)"/>
        <path d="M142 70 C160 110 160 170 146 208 C138 190 138 160 136 128 C136 108 134 92 130 80 Z" fill="url(#rbHair)"/>
        <path d="M62 96 C62 136 80 160 100 163 C120 160 138 136 138 96 C138 64 122 48 100 48 C78 48 62 64 62 96 Z" fill="url(#rbSkin)"/>
        <ellipse data-p="blushL" cx="76" cy="122" rx="8" ry="4" fill="#ff7d9e" opacity=".3"/>
        <ellipse data-p="blushR" cx="124" cy="122" rx="8" ry="4" fill="#ff7d9e" opacity=".3"/>
        <g data-p="eyeL"><path d="M68 104 Q79 89 92 102 Q80 115 68 104 Z" fill="#fff"/><g clip-path="url(#rbEyeCL)"><g data-p="pupL"><circle cx="80" cy="103.5" r="7" fill="url(#rbIris)"/><circle cx="80" cy="103.5" r="2.8" fill="#2a0717"/><circle cx="82" cy="101.4" r="1.4" fill="#fff"/></g></g>
          <path d="M67 104 Q79 88 93 101.5 L95 98" fill="none" stroke="#2c0d1d" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M71 106 Q80 110 90 104" fill="none" stroke="#c98f80" stroke-width=".8"/></g>
        <g data-p="eyeR"><path d="M132 104 Q121 89 108 102 Q120 115 132 104 Z" fill="#fff"/><g clip-path="url(#rbEyeCR)"><g data-p="pupR"><circle cx="120" cy="103.5" r="7" fill="url(#rbIris)"/><circle cx="120" cy="103.5" r="2.8" fill="#2a0717"/><circle cx="122" cy="101.4" r="1.4" fill="#fff"/></g></g>
          <path d="M133 104 Q121 88 107 101.5 L105 98" fill="none" stroke="#2c0d1d" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M129 106 Q120 110 110 104" fill="none" stroke="#c98f80" stroke-width=".8"/></g>
        <rect data-p="lidL" x="0" y="0" width="0" height="0"/><rect data-p="lidR" x="0" y="0" width="0" height="0"/>
        <path data-p="browL" d="M70 88 Q80 84 90 88" fill="none" stroke="#6e1f47" stroke-width="2.2" stroke-linecap="round"/>
        <path data-p="browR" d="M110 88 Q120 84 130 88" fill="none" stroke="#6e1f47" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M100 106 Q99 116 97 119 Q100 121 103 119" fill="none" stroke="#d9957f" stroke-width="1.3" stroke-linecap="round"/>
        <path data-p="mouthIn" d="" fill="#5a1426"/>
        <path data-p="mouth" d="" fill="url(#rbLip)"/>
        <path d="M60 98 C56 60 78 42 102 42 C128 42 146 60 140 100 C136 80 126 66 110 60 C98 72 82 76 66 80 C63 86 61 92 60 98 Z" fill="url(#rbHair)"/>
        <path d="M76 54 C88 46 104 45 116 50" fill="none" stroke="#ffb3d1" stroke-width="2" stroke-linecap="round" opacity=".5"/>
        <circle cx="62" cy="120" r="2.4" fill="#ffd166"/><circle cx="138" cy="120" r="2.4" fill="#ffd166"/>
      </g>`;
    host.appendChild(svg);
    const $ = k => svg.querySelector(`[data-p="${k}"]`);
    const eyeL = $('eyeL'), eyeR = $('eyeR'), mouthIn = $('mouthIn'), head = $('head'), pupL = $('pupL'), pupR = $('pupR'), lidL = $('lidL'), lidR = $('lidR'), browL = $('browL'), browR = $('browR'), mouth = $('mouth'), blL = $('blushL'), blR = $('blushR');
    let F = Object.assign({}, FACES.neutre), target = FACES.neutre, mood = 'neutre', speak = false, listen = false, think = false, mouthOpen = 0, mouthTarget = 0, blink = 0, nextBlink = performance.now() + 2500;
    let look = { x: 0, y: 0 }, lookT = { x: 0, y: 0 }, nextLook = 0, alive = true, t0 = performance.now();
    const lerp = (a, b, k) => a + (b - a) * k;
    function frame(now) {
      if (!alive) return; const dt = Math.min(50, now - t0); t0 = now; const k = Math.min(1, dt / 160);
      for (const key of Object.keys(FACES.neutre)) F[key] = lerp(F[key] || 0, target[key] || 0, k);
      F.open = lerp(F.open || 0, target.open || 0, k); F.pout = lerp(F.pout || 0, target.pout || 0, k);
      /* clignements naturels (parfois doubles) */
      if (now > nextBlink) { blink = 1; nextBlink = now + 2200 + Math.random() * 4200 + (Math.random() < .15 ? -1900 : 0); }
      blink = Math.max(0, blink - dt / 110);
      const lid = Math.min(1, Math.max(0, F.lid + (blink > 0 ? Math.sin(blink * Math.PI) : 0)));
      const sy = Math.max(.06, 1 - lid); eyeL.setAttribute('transform', `translate(0 ${103 * (1 - sy)}) scale(1 ${sy})`); eyeR.setAttribute('transform', `translate(0 ${103 * (1 - sy)}) scale(1 ${sy})`);
      /* regard : petits mouvements ; vers le haut quand elle réfléchit, vers toi quand elle écoute */
      if (now > nextLook) { lookT = think ? { x: 2.5, y: -3 } : listen ? { x: (Math.random() - .5) * 1.2, y: 0 } : { x: (Math.random() - .5) * 5, y: (Math.random() - .5) * 3 }; nextLook = now + 700 + Math.random() * 2300; }
      look.x = lerp(look.x, lookT.x, Math.min(1, dt / 70)); look.y = lerp(look.y, lookT.y, Math.min(1, dt / 70));
      pupL.setAttribute('transform', `translate(${look.x} ${look.y})`); pupR.setAttribute('transform', `translate(${look.x} ${look.y})`);
      /* sourcils */
      const by = 88 + F.browY + (listen ? -1.5 : 0);
      browL.setAttribute('d', `M70 ${by + F.brow * .5} Q80 ${by - 4} 90 ${by - F.brow * .5}`);
      browR.setAttribute('d', `M110 ${by - F.brow * .5} Q120 ${by - 4} 130 ${by + F.brow * .5}`);
      /* bouche : forme selon l'émotion + ouverture quand elle parle */
      if (speak) { if (Math.random() < dt / 90) mouthTarget = .15 + Math.random() * .75; } else mouthTarget = F.open || 0;
      mouthOpen = lerp(mouthOpen, mouthTarget, Math.min(1, dt / 55));
      const w = (F.mouthW * .78) * (1 - mouthOpen * .2) - (F.pout || 0) * 2.5, c = F.curve * .7, o = mouthOpen * 8, y = 136;
      /* lèvre du haut (arc de Cupidon), ouverture, lèvre du bas */
      mouthIn.setAttribute('d', `M${100 - w} ${y} Q100 ${y + c - 1} ${100 + w} ${y} Q100 ${y + c + o} ${100 - w} ${y} Z`);
      mouth.setAttribute('d', `M${100 - w} ${y} Q${100 - w / 2} ${y - 3.2 + c * .3} 100 ${y - 1.6 + c * .2} Q${100 + w / 2} ${y - 3.2 + c * .3} ${100 + w} ${y} Q100 ${y + c - 1 + o * .15} ${100 - w} ${y} Z M${100 - w} ${y} Q100 ${y + c + o} ${100 + w} ${y} Q100 ${y + c + o + 4.5} ${100 - w} ${y} Z`);
      blL.setAttribute('opacity', F.blush); blR.setAttribute('opacity', F.blush);
      /* tête : respiration, inclinaison selon l'humeur, petits hochements quand elle écoute */
      const breath = Math.sin(now / 900) * 1.2, nod = listen ? Math.sin(now / 420) * 1.3 : 0, sway = think ? Math.sin(now / 1300) * 2 : 0;
      head.setAttribute('transform', `rotate(${F.tilt + sway} 100 150) translate(0 ${breath + nod})`);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    const A = {
      el: svg,
      setMood(m) { mood = FACES[m] ? m : 'neutre'; target = FACES[mood]; },
      mood: () => mood,
      speaking(on) { speak = !!on; if (!on) mouthTarget = 0; },
      word() { mouthTarget = .5 + Math.random() * .5; },
      listening(on) { listen = !!on; },
      thinking(on) { think = !!on; nextLook = 0; },
      surprise() { const m = mood; A.setMood('surprise'); setTimeout(() => A.setMood(m), 900); },
      /* gestes simples en 2D (même noms que la 3D) */
      gesture(n) { const K = /colere|explose|grr|tape_pied/.test(n) ? [['translateX(-4px)'], ['translateX(4px)'], ['translateX(-3px)'], ['translateX(3px)'], ['none']] : /dos|tourne_dos|boude|vexee|hmpf|menton/.test(n) ? [['none'], ['scaleX(.92) rotate(-6deg)'], ['scaleX(.92) rotate(-6deg)'], ['none']]
          : /saut|victoire|sautille|applaudit|pirouette|danse|rire|encourage/.test(n) ? [['none'], ['translateY(-14px)'], ['none'], ['translateY(-8px)'], ['none']] : /triste|pleure|soupir|somnole/.test(n) ? [['none'], ['translateY(5px) rotate(3deg)'], ['none']] : [['none'], ['rotate(5deg)'], ['rotate(-3deg)'], ['none']];
        try { svg.animate(K.map(([t]) => ({ transform: t })), { duration: 900, easing: 'ease-in-out' }); } catch (e) {} return true; },
      react(text) { const t = String(text || ''); A.gesture(/😂|🤣|haha|🎉|bravo|!/.test(t) ? 'saut' : /😤|hmpf/i.test(t) ? 'hmpf' : /😢|😔|mince/.test(t) ? 'triste' : 'penche'); },
      destroy() { alive = false; svg.remove(); }
    };
    return A;
  }
  G.RubbyAvatar = { create, FACES };
})(typeof window !== 'undefined' ? window : globalThis);
