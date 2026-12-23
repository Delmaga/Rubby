/* ==========================================================================
   RUBBY — avatar à MICRO-PARTICULES MORPHABLES (façon Jarvis, en mieux)
   Au repos : une sphère vivante de particules qui tourne et respire.
   Quand on parle d'un sujet, les particules se RÉORGANISENT pour former la
   chose (une carotte, un cœur, une étoile, du code…) avec sa vraie couleur,
   puis reviennent doucement à la sphère.
   Même interface que les autres avatars + .morph(emoji) / .reactText(txt).
   Canvas 2D, aucune dépendance.
   ========================================================================== */
(function (G) {
  const MOODC = {
    neutre: ['#8fd3ff', '#3a7bd5'], joyeuse: ['#ffd36e', '#ff6ba6'], enthousiaste: ['#7CF5C6', '#2bd4ff'],
    tendre: ['#ffb3d9', '#c026d3'], vexee: ['#ff9d7a', '#e23b5a'], triste: ['#9fc2ff', '#3f5bd8'],
    inquiete: ['#c9b8ff', '#6b4bd8'], fatiguee: ['#bcd0e6', '#5b6b86'], concentree: ['#8fe9ff', '#1f8fd0'],
    surprise: ['#fff2a8', '#ff8a3d']
  };
  /* mots → emoji : la forme que prennent les particules quand le sujet apparaît */
  const WORD2EMOJI = [
    [/carott/, '🥕'], [/\bcode\b|coder|programm|dev\b|developp|python|javascript|html|informatiq/, '💻'],
    [/c[œo]eur|je t aime|amour|t aime/, '❤️'], [/etoile|star\b|brille/, '⭐'], [/\bchat\b|chaton|minou/, '🐱'],
    [/\bchien\b|chiot|toutou/, '🐶'], [/musique|chanson|chante|🎵/, '🎵'], [/pizza/, '🍕'], [/soleil|beau temps/, '☀️'],
    [/\blune\b|nuit|dodo/, '🌙'], [/fleur|rose\b|tulipe/, '🌸'], [/fus[ée]e|espace|decolle/, '🚀'], [/\bterre\b|planete|monde/, '🌍'],
    [/arc en ciel/, '🌈'], [/eclair|orage|foudre/, '⚡'], [/feu\b|flamme/, '🔥'], [/neige|hiver|flocon/, '❄️'],
    [/gateau|anniversaire/, '🎂'], [/cadeau|noel/, '🎁'], [/ballon|foot|football/, '⚽'], [/livre|lire|lecture/, '📖'],
    [/poisson/, '🐟'], [/papillon/, '🦋'], [/abeille/, '🐝'], [/dauphin/, '🐬'], [/dinosaure|dino/, '🦖'],
    [/glace\b|creme glacee/, '🍦'], [/fraise/, '🍓'], [/pomme/, '🍎'], [/content|heureux|sourire|😊|😄|haha|mdr/, '😄'],
    [/triste|pleure|😢/, '😢'], [/cerveau|reflechi|pense/, '🧠'], [/robot/, '🤖'], [/licorne/, '🦄'], [/renard/, '🦊']
  ];
  const lerp = (a, b, t) => a + (b - a) * t;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  /* échantillonne une forme (emoji) : renvoie N points {x,y in [-1,1], r,g,b} ou null */
  const shapeCache = {};
  function sampleEmoji(emoji, N) {
    const key = emoji + '@' + N; if (shapeCache[key] !== undefined) return shapeCache[key];
    try {
      const S = 128, oc = document.createElement('canvas'); oc.width = oc.height = S;
      const o = oc.getContext('2d', { willReadFrequently: true });
      o.clearRect(0, 0, S, S); o.textAlign = 'center'; o.textBaseline = 'middle';
      o.font = (S * 0.82) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      o.fillText(emoji, S / 2, S / 2 + S * 0.04);
      const d = o.getImageData(0, 0, S, S).data, pts = [];
      for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) { const i = (y * S + x) * 4; if (d[i + 3] > 60) pts.push([x, y, d[i], d[i + 1], d[i + 2]]); }
      if (pts.length < 20) { shapeCache[key] = null; return null; }
      const out = [];
      for (let i = 0; i < N; i++) { const p = pts[(Math.random() * pts.length) | 0]; out.push({ x: p[0] / S * 2 - 1, y: p[1] / S * 2 - 1, r: p[2], g: p[3], b: p[4] }); }
      shapeCache[key] = out; return out;
    } catch (e) { shapeCache[key] = null; return null; }
  }

  function create(host, opt = {}) {
    const size = opt.size || 230;
    const cv = document.createElement('canvas');
    const DPR = Math.min(2, (G.devicePixelRatio || 1));
    cv.width = size * DPR; cv.height = size * DPR;
    cv.style.width = size + 'px'; cv.style.height = size + 'px'; cv.style.display = 'block';
    if (host) host.appendChild(cv);
    const ctx = cv.getContext('2d');
    const CX = cv.width / 2, CY = cv.height / 2, R = Math.min(CX, CY) * 0.66;
    const N = opt.count || 420;

    const P = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
      P.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 0.8, sx: 0, sy: 0, px: CX, py: CY });
    }

    let mood = opt.mood || 'joyeuse', tcol = MOODC[mood] || MOODC.joyeuse, col = tcol, colMix = 1;
    let speak = 0, speakTarget = 0, listen = false, think = false, burst = 0;
    let rotY = 0, rotX = 0, t = 0, alive = true, amp = 0;
    let shape = null, morph = 0, morphTarget = 0, morphUntil = 0;

    function frame() {
      if (!alive) return; t += 1;
      if (shape && Date.now() > morphUntil) morphTarget = 0;
      morph += (morphTarget - morph) * 0.07;
      if (morph < 0.02 && morphTarget === 0) shape = null;
      rotY += (think ? 0.03 : 0.012) * (1 - morph * 0.85);
      rotX = Math.sin(t * 0.004) * 0.25 * (1 - morph);
      speak += (speakTarget - speak) * 0.2; speakTarget *= 0.86; amp = speak;
      if (burst > 0) burst *= 0.9;
      if (colMix < 1) colMix = Math.min(1, colMix + 0.05);
      const mc = (idx) => colMix < 1 ? mixHex(col[idx], tcol[idx], colMix) : tcol[idx];
      const core = mc(0), halo = mc(1), haloRGB = hex(halo);

      ctx.clearRect(0, 0, cv.width, cv.height);
      /* halo (s'estompe quand elle prend une forme) */
      const breathe = 1 + Math.sin(t * 0.03) * 0.04 + amp * 0.1 + burst * 0.15;
      const gR = R * (1.9 + amp * 0.6) * breathe;
      const g = ctx.createRadialGradient(CX, CY, R * 0.1, CX, CY, gR);
      const ha = (1 - morph) * 0.26;
      g.addColorStop(0, `rgba(${haloRGB[0]},${haloRGB[1]},${haloRGB[2]},${ha})`);
      g.addColorStop(0.45, `rgba(${haloRGB[0]},${haloRGB[1]},${haloRGB[2]},${ha * 0.27})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
      /* anneau d'interface (s'estompe en forme) */
      if (morph < 0.9) { ctx.strokeStyle = `rgba(${haloRGB[0]},${haloRGB[1]},${haloRGB[2]},${(1 - morph) * 0.35})`; ctx.lineWidth = DPR; ctx.beginPath(); ctx.arc(CX, CY, R * (1.18 + amp * 0.25) * breathe, 0, 6.2832); ctx.stroke(); }

      const cosY = Math.cos(rotY), sinY = Math.sin(rotY), cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const pull = listen ? 0.86 : 1;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < N; i++) {
        const p = P[i];
        const rr = (1 + Math.sin(t * 0.05 * p.sp + p.ph) * 0.05 + amp * 0.22) * pull;
        let x = p.x * rr, y = p.y * rr, z = p.z * rr;
        const x1 = x * cosY - z * sinY, z1 = x * sinY + z * cosY;
        const y1 = y * cosX - z1 * sinX, z2 = y * sinX + z1 * cosX;
        const depth = (z2 + 1.4) / 2.4;
        const sphX = CX + x1 * R, sphY = CY + y1 * R;
        /* position cible = forme (si morph) sinon sphère */
        let fx = sphX, fy = sphY, rad = (0.6 + depth * 2.1) * DPR, al = 0.25 + depth * 0.75, colr = depth > 0.55 ? core : halo;
        if (shape) {
          const s = shape[i], shX = CX + s.x * R * 1.15, shY = CY + s.y * R * 1.15;
          fx = lerp(sphX, shX, morph); fy = lerp(sphY, shY, morph);
          rad = lerp(rad, 1.7 * DPR, morph); al = lerp(al, 0.95, morph);
          if (morph > 0.35) colr = `rgb(${s.r},${s.g},${s.b})`;
        }
        /* petit lissage du mouvement */
        p.px += (fx - p.px) * 0.5; p.py += (fy - p.py) * 0.5;
        ctx.globalAlpha = al; ctx.fillStyle = colr;
        ctx.beginPath(); ctx.arc(p.px, p.py, rad * (1 + burst * 0.5), 0, 6.2832); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      /* noyau central brillant (sphère uniquement) */
      if (morph < 0.6) {
        const cg = ctx.createRadialGradient(CX, CY, 0, CX, CY, R * (0.4 + amp * 0.3));
        cg.addColorStop(0, '#fff'); cg.addColorStop(0.3, core); cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = (0.5 + amp * 0.4) * (1 - morph / 0.6); ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(CX, CY, R * (0.4 + amp * 0.3), 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    function doMorph(emoji, ms) { const s = sampleEmoji(emoji, N); if (!s) return false; shape = s; morphTarget = 1; morphUntil = Date.now() + (ms || 5200); return true; }

    const A = {
      el: cv,
      setMood(m) { if (!MOODC[m] || m === mood) return; mood = m; col = colMix < 1 ? [tcol[0], tcol[1]] : tcol; tcol = MOODC[m]; colMix = 0; },
      speaking(on) { if (!on) speakTarget = 0; },
      word() { speakTarget = 0.7 + Math.random() * 0.5; },
      listening(on) { listen = !!on; },
      thinking(on) { think = !!on; },
      surprise() { burst = 1; const m = mood; A.setMood('surprise'); setTimeout(() => A.setMood(m), 900); },
      gesture() { burst = 1; return true; },
      wave() { burst = 1; },
      morph(emoji, ms) { return doMorph(emoji, ms); },
      /* analyse un texte et prend la forme du 1er sujet reconnu */
      reactText(text) { const s = ' ' + String(text || '').toLowerCase() + ' '; for (const [re, em] of WORD2EMOJI) { if (re.test(s)) { doMorph(em); break; } } A.word(); },
      react(text) { A.reactText(text); },
      destroy() { alive = false; try { cv.remove(); } catch (e) {} }
    };
    return A;
  }
  function mixHex(c1, c2, t) { const a = hex(c1), b = hex(c2); return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')'; }
  G.RubbyParticles = { create, MOODC, sampleEmoji };
})(typeof window !== 'undefined' ? window : globalThis);
