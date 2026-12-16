/* ==========================================================================
   GESTIONNAIRE DES TÂCHES (le vrai) — processus du PC regroupés par appli,
   processeur et mémoire en direct, « Fin de tâche », graphiques de performances.
   Remplace la version de démonstration quand Rubby tourne sur un vrai PC.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}; if (!N || !RN.pc || !RN.pc.procs || !N.apps.taskmgr) return;
  const esc = N.esc, fmtM = b => b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' Go' : Math.round(b / 1048576) + ' Mo';
  const SYS = /^(svchost|System|Idle|Registry|smss|csrss|wininit|services|lsass|winlogon|fontdrvhost|dwm|Memory Compression|conhost|RuntimeBroker|sihost|taskhostw|ctfmon|SearchHost|StartMenuExperienceHost|ShellExperienceHost|TextInputHost|dllhost|WmiPrvSE|spoolsv|audiodg|SecurityHealthService|MsMpEng|NisSrv|SgrmBroker|WUDFHost|smartscreen|LsaIso|unsecapp|SearchIndexer|SearchProtocolHost|SearchFilterHost|backgroundTaskHost|ApplicationFrameHost|UserOOBEBroker|CompPkgSrv|MoUsoCoreWorker|wlanext|igfxEM|NVDisplay\.Container|AggregatorHost|MpDefenderCoreService|powershell)$/i;
  const NICE = { chrome: 'Google Chrome', msedge: 'Microsoft Edge', firefox: 'Firefox', discord: 'Discord', steam: 'Steam', steamwebhelper: 'Steam', spotify: 'Spotify', 'rubby os': 'Rubby OS', code: 'Visual Studio Code', obs64: 'OBS Studio', explorer: 'Explorateur Windows', claude: 'Claude', epicgameslauncher: 'Epic Games', riotclientservices: 'Riot Client' };
  const def = N.apps.taskmgr; def.name = 'Gestionnaire des tâches'; def.desc = 'Les programmes qui tournent sur ton PC, en vrai.';
  def.launch = function (win) {
    let tab = 'proc', sort = 'c', q = '', open = new Set(), alive = true, H = { cpu: [], mem: [] };
    win.body.innerHTML = `<div class="pcs"><nav class="pcs-nav"><button data-t="proc" class="on">Processus</button><button data-t="perf">Performances</button><button data-t="start">Au démarrage</button></nav><main class="pcs-main"></main></div>`;
    const main = win.body.querySelector('.pcs-main');
    win.on && win.on('close', () => { alive = false; });
    const group = L => { const g = new Map(); for (const p of L) { const k = p.n.toLowerCase(); const sys = SYS.test(p.n); const key = sys ? '~sys' : k; if (!g.has(key)) g.set(key, { key, name: sys ? 'Processus Windows' : (NICE[k] || (p.t && p.t.length < 40 ? p.t : p.n)), sys, c: 0, m: 0, l: [] }); const x = g.get(key); x.c += p.c; x.m += p.m; x.l.push(p); if (!sys && p.t && !NICE[k] && p.t.length < 40) x.name = x.name || p.t; } return [...g.values()]; };
    const drawProc = L => {
      const G = group(L).filter(x => !q || (x.name + ' ' + x.l.map(p => p.n).join(' ')).toLowerCase().includes(q)).sort((a, b) => sort === 'n' ? a.name.localeCompare(b.name, 'fr') : (b[sort] - a[sort]));
      const totC = Math.min(100, Math.round(L.reduce((a, p) => a + p.c, 0))), totM = L.reduce((a, p) => a + p.m, 0);
      main.innerHTML = `<div class="tm-top"><input class="nv-in" data-q placeholder="Chercher un programme" value="${esc(q)}"><span class="nv-mut">${L.length} processus · processeur ${totC} % · mémoire ${fmtM(totM)}</span></div>
        <table class="tm-tab"><thead><tr><th data-s="n">Nom</th><th data-s="c" class="r">Processeur</th><th data-s="m" class="r">Mémoire</th><th></th></tr></thead><tbody>${G.map(x => `<tr class="${x.sys ? 'sys' : ''}"><td><button class="tm-x" data-o="${esc(x.key)}">${open.has(x.key) ? '▾' : '▸'}</button>${esc(x.name)} <small class="nv-mut">${x.l.length > 1 ? '(' + x.l.length + ')' : ''}</small></td><td class="r ${x.c > 30 ? 'hot' : ''}">${x.c.toFixed(1)} %</td><td class="r">${fmtM(x.m)}</td><td class="r">${x.sys ? '' : `<button class="nv-btn sm" data-k="${esc(x.key)}">Fin de tâche</button>`}</td></tr>
          ${open.has(x.key) ? x.l.sort((a, b) => b.m - a.m).map(p => `<tr class="sub"><td>${esc(p.n)} <small class="nv-mut">#${p.i}</small></td><td class="r">${p.c.toFixed(1)} %</td><td class="r">${fmtM(p.m)}</td><td class="r"><button class="nv-btn sm" data-kp="${p.i}" data-kn="${esc(p.n)}">Arrêter</button></td></tr>`).join('') : ''}`).join('')}</tbody></table>`;
      const i = main.querySelector('[data-q]'); i.oninput = () => { q = i.value.toLowerCase(); const pos = i.selectionStart; drawProc(last); const j = main.querySelector('[data-q]'); j.focus(); j.setSelectionRange(pos, pos); };
    };
    const spark = (arr, col) => { const w = 520, h = 120, max = 100; const pts = arr.map((v, i) => `${(i / Math.max(1, 59)) * w},${h - (v / max) * h}`).join(' '); return `<svg viewBox="0 0 ${w} ${h}" class="tm-sp"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2"/><polygon points="0,${h} ${pts} ${(arr.length - 1) / 59 * w},${h}" fill="${col}22"/></svg>`; };
    const drawPerf = st => { main.innerHTML = `<h2>Performances</h2><section class="rbs-card"><div class="rbs-row"><div><b>Processeur</b><p class="nv-mut">${st.cpu} % · ${navigator.hardwareConcurrency || '?'} cœurs logiques</p></div></div>${spark(H.cpu, '#0ea5e9')}</section>
        <section class="rbs-card"><div class="rbs-row"><div><b>Mémoire</b><p class="nv-mut">${fmtM(st.memUsed)} utilisés sur ${fmtM(st.memTotal)} (${Math.round(st.memUsed / st.memTotal * 100)} %)</p></div></div>${spark(H.mem, '#a855f7')}</section>
        <p class="nv-mut">Allumé depuis ${Math.floor(st.uptime / 86400) ? Math.floor(st.uptime / 86400) + ' j ' : ''}${Math.floor(st.uptime % 86400 / 3600)} h ${Math.floor(st.uptime % 3600 / 60)} min</p>`; };
    let last = [];
    const tick = async () => {
      if (!alive) return;
      try { const st = await RN.stats(); H.cpu.push(st.cpu); H.mem.push(Math.round(st.memUsed / st.memTotal * 100)); if (H.cpu.length > 60) { H.cpu.shift(); H.mem.shift(); } if (tab === 'perf') drawPerf(st); } catch (e) {}
      if (tab === 'proc') { try { const L = await (window.__tmMock || RN.pc.procs)(); if (L && L.length) { last = L; if (!main.querySelector('[data-q]') || document.activeElement !== main.querySelector('[data-q]')) drawProc(L); } else if (!last.length) main.innerHTML = '<div class="pcs-load"><span class="pcs-spin"></span>Lecture des programmes…</div>'; } catch (e) {} }
      setTimeout(tick, 2000);
    };
    win.body.addEventListener('click', async e => {
      const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; win.body.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b === t)); if (tab === 'start') return N.launch('pcset', { tab: 'demarrage' }); main.innerHTML = '<div class="pcs-load"><span class="pcs-spin"></span>…</div>'; if (tab === 'proc' && last.length) drawProc(last); return; }
      const s = e.target.closest('[data-s]'); if (s) { sort = s.dataset.s; return drawProc(last); }
      const o = e.target.closest('[data-o]'); if (o) { open.has(o.dataset.o) ? open.delete(o.dataset.o) : open.add(o.dataset.o); return drawProc(last); }
      const k = e.target.closest('[data-k]'); if (k) { const g = group(last).find(x => x.key === k.dataset.k); if (!g || !await N.ui.confirm('Fin de tâche', 'Fermer « ' + g.name + ' » ? Ce qui n’est pas enregistré sera perdu.', 'Fermer', true)) return; for (const p of g.l) await RN.proc.kill(p.i).catch(() => {}); return; }
      const kp = e.target.closest('[data-kp]'); if (kp) { if (!await N.ui.confirm('Arrêter', 'Arrêter « ' + kp.dataset.kn + ' » ?', 'Arrêter', true)) return; await RN.proc.kill(+kp.dataset.kp).catch(() => {}); }
    });
    main.innerHTML = '<div class="pcs-load"><span class="pcs-spin"></span>Lecture des programmes…</div>';
    tick();
  };
  def.w = 860; def.h = 600;
})();
