/* Rubby Mobile — Terminal (mode Dev) : exécute de vraies commandes PowerShell/cmd sur TON PC
   via la liaison. Déverrouillé par le CODE DEV (généré sur le PC dans la Console Dev).
   Il marche depuis N'IMPORTE QUEL compte (utilisateur, staff, admin) À CONDITION de connaître le code.
   Le PC refuse toute commande sans le bon code : ce n'est donc jamais « accessible à tout le monde ». */
(function () {
  const $ = s => document.querySelector(s);
  const LS = localStorage, SS = window.sessionStorage;
  /* visible pour tout compte connecté ; la vraie barrière, c'est le code (vérifié par le PC) */
  const devOn = () => { const M = window.RubbyAccount || {}; return !!(M.profile && M.profile.login); };
  /* le code reste en mémoire de session seulement (effacé quand tu fermes l'appli) */
  let devCode = SS.getItem('rubby.dev.code') || '';
  let gate = false; /* true = on attend que tu tapes le code */

  let shell = LS.getItem('rubby.dev.shell') || 'powershell';
  const hist = []; let hi = -1;
  const out = () => $('#dtOut'), inp = () => $('#dtIn');
  const write = (t, cls) => { const o = out(); if (!o) return; const s = document.createElement('span'); if (cls) s.style.color = cls; s.textContent = t; o.appendChild(s); o.scrollTop = o.scrollHeight; };
  const prompt = () => { const p = $('#dtPrompt'); if (p) p.innerHTML = gate ? '🔒' : (shell === 'cmd' ? 'C:\\&gt;' : 'PS&gt;'); };

  function askCode() { gate = true; prompt(); try { if (inp()) inp().type = 'password'; } catch (x) {} write('\n🔒 Terminal verrouillé. Tape ton CODE DEV (généré sur le PC, dans la Console Dev) puis Entrée.\n', '#8fb4e8'); }
  const unmask = () => { try { if (inp()) inp().type = 'text'; } catch (x) {} };

  async function run() {
    const i = inp(); if (!i) return; const line = i.value; if (!line.trim()) return;
    i.value = '';
    if (typeof RL === 'undefined' || !RL.online) { write('⚠️ PC hors ligne — allume-le et prends la main d’abord.\n', '#ffb3b3'); return; }

    /* phase 1 : on attend le code */
    if (gate || !devCode) {
      const code = line.trim(); write('🔑 vérification…\n', '#6f86aa');
      try {
        const r = await RL.cmd({ t: 'exec', shell: 'powershell', line: 'echo RUBBYOK', code });
        try { out().lastChild.remove(); } catch (x) {}
        if (r && !r.err) { devCode = code; SS.setItem('rubby.dev.code', code); gate = false; unmask(); prompt(); write('✅ Déverrouillé. Tape une commande (ex : ipconfig, Get-Process, whoami).\n\n', '#5ee6a8'); }
        else { write('❌ ' + (r.err || 'Code refusé') + '\n', '#ffb3b3'); askCode(); }
      } catch (e) { try { out().lastChild.remove(); } catch (x) {} write('❌ ' + (e.message || 'Code refusé') + '\n', '#ffb3b3'); askCode(); }
      return;
    }

    /* phase 2 : vraie commande */
    hist.unshift(line); hi = -1;
    write((shell === 'cmd' ? 'C:\\> ' : 'PS> ') + line + '\n', '#7fd3ff');
    write('…\n', '#6f86aa');
    try {
      const r = await RL.cmd({ t: 'exec', shell, line, code: devCode });
      out().lastChild.remove();                                  /* enlève le « … » */
      if (r.out) write(r.out + (r.out.endsWith('\n') ? '' : '\n'));
      if (r.err) write(r.err + (r.err.endsWith('\n') ? '' : '\n'), '#ffb3b3');
      if (!r.out && !r.err) write('(aucune sortie)\n', '#6f86aa');
      if (r.code) write('[code ' + r.code + ']\n', '#eab308');
    } catch (e) {
      try { out().lastChild.remove(); } catch (x) {}
      const msg = String(e.message || e);
      write('Erreur : ' + msg + '\n', '#ffb3b3');
      if (/verrouillé|code dev/i.test(msg)) { devCode = ''; SS.removeItem('rubby.dev.code'); askCode(); } /* le code n'est plus bon : on le redemande */
    }
  }

  window.openDevTerm = function () {
    if (!devOn()) return;
    show('devterm'); gate = false; unmask(); prompt();
    document.querySelectorAll('#dtShell button').forEach(b => b.classList.toggle('on', b.dataset.s === shell));
    if (!out().dataset.init) { out().dataset.init = '1'; write('RubbyOS Terminal — connecté à ton PC.\n', '#6f86aa'); }
    if (!devCode) askCode(); else { write('\nPrêt.\n', '#6f86aa'); }
    setTimeout(() => inp() && inp().focus(), 200);
  };

  /* bouton sur l'accueil (tous comptes ; verrouillé par le code) */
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

  setInterval(drawDevBtn, 2500);
})();
