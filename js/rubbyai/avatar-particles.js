/* ==========================================================================
   RUBBY — avatar à MICRO-PARTICULES (façon « Jarvis », sans apparence humaine)
   Une sphère vivante de centaines de particules qui tournent, respirent,
   réagissent quand Rubby parle / écoute / réfléchit, et changent de couleur
   selon son humeur. Même interface que les avatars 2D/3D :
   create(host,opt) -> { el, setMood, speaking, word, listening, thinking, surprise, gesture, react, wave, destroy }
   Canvas 2D (léger, aucune dépendance, tourne partout).
   ========================================================================== */
(function (G) {
  /* palette par humeur : [coeur, halo] */
  const MOODC = {
    neutre: ['#8fd3ff', '#3a7bd5'], joyeuse: ['#ffd36e', '#ff6ba6'], enthousiaste: ['#7CF5C6', '#2bd4ff'],
    tendre: ['#ffb3d9', '#c026d3'], vexee: ['#ff9d7a', '#e23b5a'], triste: ['#9fc2ff', '#3f5bd8'],
    inquiete: ['#c9b8ff', '#6b4bd8'], fatiguee: ['#bcd0e6', '#5b6b86'], concentree: ['#8fe9ff', '#1f8fd0'],
    surprise: ['#fff2a8', '#ff8a3d']
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (c1, c2, t) => { const a = hex(c1), b = hex(c2); return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')'; };

  function create(host, opt = {}) {
    const size = opt.size || 220;
    const cv = document.createElement('canvas');
    const DPR = Math.min(2, (G.devicePixelRatio || 1));
    cv.width = size * DPR; cv.height = size * DPR;
    cv.style.width = size + 'px'; cv.style.height = size + 'px'; cv.style.display = 'block';
    if (host) host.appendChild(cv);
    const ctx = cv.getContext('2d');
    const CX = cv.width / 2, CY = cv.height / 2, R = Math.min(CX, CY) * 0.72;

    /* particules réparties sur une sphère (spirale de Fibonacci) */
    const N = opt.count || (size < 120 ? 120 : 260);
    const P = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
      P.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 0.8 });
    }

    let mood = opt.mood || 'joyeuse', col = MOODC[mood] || MOODC.joyeuse, tcol = col;
    let colMix = 0; /* transition de couleur */
    let speak = 0, speakTarget = 0, listen = false, think = false, burst = 0;
    let rotY = 0, rotX = 0, t = 0, alive = true, amp = 0;

    function frame() {
      if (!alive) return;
      t += 1;
      /* vitesse de rotation : plus vive si elle réfléchit */
      rotY += think ? 0.028 : 0.011;
      rotX = Math.sin(t * 0.004) * 0.25;
      /* amplitude « voix » : monte vite, redescend doux */
      speak += (speakTarget - speak) * 0.2; speakTarget *= 0.86;
      amp = speak;
      if (burst > 0) burst *= 0.9;
      if (colMix < 1) { colMix = Math.min(1, colMix + 0.05); }
      const core = colMix < 1 ? mix(col[0], tcol[0], colMix) : tcol[0];
      const halo = colMix < 1 ? mix(col[1], tcol[1], colMix) : tcol[1];

      ctx.clearRect(0, 0, cv.width, cv.height);
      /* halo lumineux de fond */
      const breathe = 1 + Math.sin(t * 0.03) * 0.04 + amp * 0.10 + burst * 0.15;
      const gR = R * (1.9 + amp * 0.6) * breathe;
      const g = ctx.createRadialGradient(CX, CY, R * 0.1, CX, CY, gR);
      g.addColorStop(0, halo.replace('rgb', 'rgba').replace(')', ',0.26)'));
      g.addColorStop(0.45, halo.replace('rgb', 'rgba').replace(')', ',0.07)'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);

      /* anneau fin (côté « interface ») */
      ctx.strokeStyle = halo.replace('rgb', 'rgba').replace(')', ',0.35)');
      ctx.lineWidth = DPR;
      ctx.beginPath(); ctx.arc(CX, CY, R * (1.18 + amp * 0.25) * breathe, 0, 6.2832); ctx.stroke();

      const cosY = Math.cos(rotY), sinY = Math.sin(rotY), cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const listenPull = listen ? 0.86 : 1;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < N; i++) {
        const p = P[i];
        /* respiration individuelle + poussée quand elle parle */
        const rr = (1 + Math.sin(t * 0.05 * p.sp + p.ph) * 0.05 + amp * 0.22 * (0.6 + 0.4 * Math.sin(p.ph + t * 0.1))) * listenPull;
        let x = p.x * rr, y = p.y * rr, z = p.z * rr;
        /* rotation Y puis X */
        let x1 = x * cosY - z * sinY, z1 = x * sinY + z * cosY;
        let y1 = y * cosX - z1 * sinX, z2 = y * sinX + z1 * cosX;
        const depth = (z2 + 1.4) / 2.4;            /* 0 (loin) → 1 (près) */
        const px = CX + x1 * R, py = CY + y1 * R;
        const rad = (0.6 + depth * 2.1) * DPR * (1 + burst * 0.5);
        ctx.globalAlpha = 0.25 + depth * 0.75;
        ctx.fillStyle = depth > 0.55 ? core : halo;
        ctx.beginPath(); ctx.arc(px, py, rad, 0, 6.2832); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      /* petit noyau brillant au centre */
      const cg = ctx.createRadialGradient(CX, CY, 0, CX, CY, R * (0.4 + amp * 0.3));
      cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.3, core); cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5 + amp * 0.4; ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(CX, CY, R * (0.4 + amp * 0.3), 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    const A = {
      el: cv,
      setMood(m) { if (!MOODC[m]) m = 'joyeuse'; if (m === mood) return; mood = m; col = colMix < 1 ? [tcol[0], tcol[1]] : tcol; tcol = MOODC[m]; colMix = 0; },
      speaking(on) { if (!on) speakTarget = 0; },
      word() { speakTarget = 0.7 + Math.random() * 0.5; },        /* appelé à chaque syllabe/mot */
      listening(on) { listen = !!on; },
      thinking(on) { think = !!on; },
      surprise() { burst = 1; const m = mood; A.setMood('surprise'); setTimeout(() => A.setMood(m), 900); },
      gesture() { burst = 1; return true; },
      wave() { burst = 1; },
      react(text) { const s = String(text || ''); if (/😂|🤣|🎉|bravo|!/.test(s)) burst = 1; A.word(); },
      destroy() { alive = false; try { cv.remove(); } catch (e) {} }
    };
    return A;
  }
  G.RubbyParticles = { create, MOODC };
})(typeof window !== 'undefined' ? window : globalThis);
