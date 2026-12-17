/* Rubby Mobile — Terminal (mode Dev) : exécute de vraies commandes PowerShell/cmd sur TON PC
   via la liaison. Déverrouillé par le mode Dev (admin, ou activé à la main). */
(function () {
  const $ = s => document.querySelector(s);
  const LS = localStorage;
  const devOn = () => { const M = window.RubbyAccount || {}, r = M.profile && M.profile.role; return LS.getItem('rubby.dev') === '1' || r === 'admin'; };
  window.setDev = v => { LS.setItem('rubby.dev', v ? '1' : '0'); drawDevBtn(); if (typeof toast === 'function') toast(v ? '🛠️ Mode Dev activé' : 'Mode Dev désactivé'); };

  let shell = LS.getItem('rubby.dev.shell') || 'powershell';
  const hist = []; let hi = -1;
  const out = () => $('#dtOut'), inp = () => $('#dtIn');
  const write = (t, cls) => { const o = out(); if (!o) return; const s = document.createElement('span'); if (cls) s.style.color = cls; s.textContent = t; o.appendChild(s); o.scrollTop = o.scrollHeight; };
  const prompt = () => { const p = $('#dtPrompt'); if (p) p.innerHTML = shell === 'cmd' ? 'C:\\&gt;' : 'PS&gt;'; };

  async function run() {
    const i = inp(); if (!i) return; const line = i.value; if (!line.trim()) return;
    i.value = ''; hist.unshift(line); hi = -1;
    write((shell === 'cmd' ? 'C:\\> ' : 'PS> ') + line + '\n', '#7fd3ff');
    if (typeof RL === 'undefined' || !RL.online) { write('⚠️ PC hors ligne — allume-le et prends la main d’abord.\n', '#ffb3b3'); return; }
    write('…\n', '#6f86aa');
    try {
      const r = await RL.cmd({ t: 'exec', shell, line });
      out().lastChild.remove();                                  /* enlève le « … » */
      if (r.out) write(r.out + (r.out.endsWith('\n') ? '' : '\n'));
      if (r.err) write(r.err + (r.err.endsWith('\n') ? '' : '\n'), '#ffb3b3');
      if (!r.out && !r.err) write('(aucune sortie)\n', '#6f86aa');
      if (r.code) write('[code ' + r.code + ']\n', '#eab308');
    } catch (e) { try { out().lastChild.remove(); } catch (x) {} write('Erreur : ' + (e.message || e) + '\n', '#ffb3b3'); }
  }

  window.openDevTerm = function () {
    if (!devOn()) return;
    show('devterm'); prompt();
    document.querySelectorAll('#dtShell button').forEach(b => b.classList.toggle('on', b.dataset.s === shell));
    if (!out().dataset.init) { out().dataset.init = '1'; write('RubbyOS Terminal — connecté à ton PC.\nTape une commande (ex : ipconfig, Get-Process, whoami).\n\n', '#6f86aa'); }
    setTimeout(() => inp() && inp().focus(), 200);
  };

  /* bouton sur l'accueil quand le mode Dev est actif */
  function drawDevBtn() {
    const row = document.querySelector('#s-home .homex'); if (!row) return;
    let b = document.getElementById('dtHomeBtn');
    if (!devOn()) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('button'); b.id = 'dtHomeBtn'; b.innerHTML = '<i>⌨️</i>Terminal'; b.onclick = () => openDevTerm(); row.appendChild(b); }
  }

  document.addEventListener('click', e => {
    const s = e.target.closest('#dtShell button'); if (s) { shell = s.dataset.s; LS.setItem('rubby.dev.shell', shell); document.querySelectorAll('#dtShell button').forEach(b => b.classList.toggle('on', b === s)); prompt(); inp() && inp().focus(); }
    if (e.target.id === 'dtRun') run();
  });
  document.addEventListener('keydown', e => {
    if (e.target.id !== 'dtIn') return;
    if (e.key === 'Enter') { e.preventDefault(); run(); }
    else if (e.key === 'ArrowUp') { if (hi < hist.length - 1) { hi++; inp().value = hist[hi]; } e.preventDefault(); }
    else if (e.key === 'ArrowDown') { if (hi > 0) { hi--; inp().value = hist[hi]; } else { hi = -1; inp().value = ''; } e.preventDefault(); }
  });

  /* active le mode Dev en tapant 5 fois sur le titre « Rubby » de l'accueil */
  let taps = 0, tapT = 0;
  document.addEventListener('click', e => { if (!e.target.closest('#hello')) return; const now = Date.now(); if (now - tapT > 1500) taps = 0; tapT = now; if (++taps >= 5) { taps = 0; setDev(!(LS.getItem('rubby.dev') === '1')); } });

  setInterval(drawDevBtn, 2500);
})();
