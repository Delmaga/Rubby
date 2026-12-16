/* Rubby OS — Visionneuse : photos, vidéos, musique et PDF du PC, sans les applis Windows */
(() => {
  const N = window.NOVA, RN = window.rubbyNative; if (!N || !RN || !RN.fs || !RN.fs.mediaUrl) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const IMG = /\.(png|jpe?g|gif|webp|bmp|svg|ico|avif)$/i, VID = /\.(mp4|webm|mkv|mov|m4v|ogv)$/i, AUD = /\.(mp3|wav|ogg|oga|m4a|flac|aac|opus)$/i, PDF = /\.pdf$/i;
  const kind = p => IMG.test(p) ? 'img' : VID.test(p) ? 'vid' : AUD.test(p) ? 'aud' : PDF.test(p) ? 'pdf' : '';
  N.visio = { kind, can: p => !!kind(p) };
  const base = p => String(p).split(/[\\/]/).pop(), dirOf = p => String(p).replace(/[\\/][^\\/]*$/, '') || p;
  const fmtB = n => n > 1e9 ? (n / 1e9).toFixed(1) + ' Go' : n > 1e6 ? (n / 1e6).toFixed(1) + ' Mo' : n > 1e3 ? Math.round(n / 1e3) + ' Ko' : n + ' o';
  const toast = (t, b) => N.notify ? N.notify({ title: t, body: b || '' }) : null;

  N.app({ id: 'visio', name: 'Visionneuse', icon: 'image', color: '#0ea5e9', cat: 'Multimédia', system: true, w: 980, h: 680, desc: 'Regarde tes photos, vidéos, musiques et PDF du PC directement dans Rubby.',
    launch(win, args) {
      const st = { path: args && args.path, list: [], i: 0, z: 1, rot: 0, dx: 0, dy: 0, slide: null };
      win.body.innerHTML = `<div class="vz"><header class="vz-bar"><button class="nv-btn sm" data-v="prev" title="Précédent (←)">‹</button><button class="nv-btn sm" data-v="next" title="Suivant (→)">›</button><b class="vz-t" data-t>Visionneuse</b><span class="vz-sp"></span>
        <span class="vz-img"><button class="nv-btn sm" data-v="zo" title="Zoom −">−</button><button class="nv-btn sm" data-v="z1" title="Taille réelle / ajuster" data-zl>100 %</button><button class="nv-btn sm" data-v="zi" title="Zoom +">+</button><button class="nv-btn sm" data-v="rot" title="Pivoter (R)">⟳</button><button class="nv-btn sm" data-v="slide" title="Diaporama">▶ Diaporama</button><button class="nv-btn sm" data-v="wall" title="Mettre en fond d’écran">🖼️ Fond d’écran</button><button class="nv-btn sm" data-v="wallshow" title="Toutes les photos de ce dossier en fond d’écran, qui changent toutes les 10 min">🔁 Dossier en fond</button></span>
        ${RN.link && RN.link.sendFile ? '<button class="nv-btn sm" data-v="phone" title="Envoyer au téléphone">📱</button>' : ''}<button class="nv-btn sm" data-v="vwall" title="Cette vidéo en fond d’écran, en boucle" hidden>🎞️ Fond animé</button><button class="nv-btn sm" data-v="more" title="Plus d’actions">⋯</button><button class="nv-btn sm" data-v="pick" title="Ouvrir un fichier">📂 Ouvrir</button><button class="nv-btn sm" data-v="folder" title="Voir dans l’Explorateur Rubby">🗂️</button><button class="nv-btn sm" data-v="full" title="Plein écran (F)">⛶</button></header>
        <main class="vz-stage" data-stage tabindex="0"></main><footer class="vz-strip" data-strip></footer></div>`;
      const $ = s => win.body.querySelector(s), stage = $('[data-stage]');
      const cur = () => st.list[st.i] || st.path;
      async function loadList() { try { const all = await RN.fs.list(dirOf(st.path)); st.list = all.filter(f => !f.dir && kind(f.path)).sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true })).map(f => f.path); } catch (e) { st.list = []; } if (!st.list.includes(st.path)) st.list.unshift(st.path); st.i = st.list.indexOf(st.path); strip(); }
      async function strip() { const s = $('[data-strip]'); const imgs = st.list.length > 1 ? st.list : []; s.hidden = !imgs.length; const from = Math.max(0, st.i - 12), part = imgs.slice(from, from + 25);
        s.innerHTML = part.map((p, k) => `<button class="vz-th ${from + k === st.i ? 'on' : ''}" data-i="${from + k}" title="${esc(base(p))}">${IMG.test(p) ? '<span class="vz-ph"></span>' : `<span class="vz-ic">${VID.test(p) ? '🎬' : AUD.test(p) ? '🎵' : '📄'}</span>`}</button>`).join('');
        for (const b of s.querySelectorAll('.vz-th')) { const p = st.list[+b.dataset.i]; if (!IMG.test(p)) continue; try { const u = await RN.fs.mediaUrl(p); const ph = b.querySelector('.vz-ph'); if (ph) ph.outerHTML = `<img src="${u}" alt="" loading="lazy">`; } catch (e) {} }
        const on = s.querySelector('.on'); on && on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
      function tf() { const im = stage.querySelector('.vz-im'); if (im) im.style.transform = `translate(${st.dx}px,${st.dy}px) scale(${st.z}) rotate(${st.rot}deg)`; const zl = $('[data-zl]'); if (zl) zl.textContent = Math.round(st.z * 100) + ' %'; }
      async function show() { const p = cur(); if (!p) { stage.innerHTML = `<div class="vz-empty"><b>Rien à afficher</b><p>Clique sur « Ouvrir » ou double-clique une photo dans l’Explorateur.</p></div>`; return; }
        const k = kind(p); st.z = 1; st.rot = 0; st.dx = st.dy = 0; win.setTitle && win.setTitle(base(p) + ' — Visionneuse'); $('[data-t]').textContent = base(p) + (st.list.length > 1 ? `  ·  ${st.i + 1}/${st.list.length}` : '');
        win.body.querySelector('.vz-img').hidden = k !== 'img'; const vb = win.body.querySelector('[data-v=vwall]'); if (vb) vb.hidden = k !== 'vid'; win.body.querySelectorAll('[data-v=prev],[data-v=next]').forEach(b => b.disabled = st.list.length < 2);
        let u; try { u = k === 'pdf' ? null : await RN.fs.mediaUrl(p); } catch (e) { stage.innerHTML = `<div class="vz-empty"><b>Impossible d’ouvrir ce fichier</b><p>${esc(e.message)}</p></div>`; return; }
        if (k === 'img') stage.innerHTML = `<img class="vz-im" src="${u}" alt="${esc(base(p))}" draggable="false">`;
        else if (k === 'vid') stage.innerHTML = `<video class="vz-vid" src="${u}" controls autoplay></video>`;
        else if (k === 'aud') stage.innerHTML = `<div class="vz-aud"><div class="vz-disc">🎵</div><b>${esc(base(p).replace(/\.[^.]+$/, ''))}</b><audio src="${u}" controls autoplay></audio></div>`;
        else if (k === 'pdf') { stage.innerHTML = `<div class="vz-empty"><div style="font-size:54px">📄</div><b>${esc(base(p))}</b><p>Le PDF s’ouvre dans la fenêtre de lecture Rubby.</p><button class="nv-btn pri" data-v="pdf">Ouvrir le PDF</button></div>`; RN.fs.pdf(p).catch(e => toast('PDF', e.message)); }
        else stage.innerHTML = `<div class="vz-empty"><b>Format non pris en charge</b><button class="nv-btn" data-v="win">Ouvrir avec Windows</button></div>`;
        { const md = stage.querySelector('audio,video'); if (md) { const vv = N.storage.get('visio.vol'); md.volume = vv == null ? 1 : vv; md.addEventListener('volumechange', () => N.storage.set('visio.vol', md.volume));
          if (k === 'aud') md.addEventListener('ended', () => { const n = st.list.findIndex((q, j) => j > st.i && AUD.test(q)); if (n >= 0) { st.i = n; show(); } }); } }
        RN.fs.stat(p).then(s => { const t = $('[data-t]'); if (t && cur() === p) t.title = `${base(p)} · ${fmtB(s.size)} · ${new Date(s.mtime).toLocaleString('fr-FR')}`; }).catch(() => {});
        win.body.querySelectorAll('.vz-th').forEach(b => b.classList.toggle('on', +b.dataset.i === st.i)); stage.focus(); }
      const go = d => { if (st.list.length < 2) return; st.i = (st.i + d + st.list.length) % st.list.length; show(); const s = $('[data-strip] .on'); if (!s) strip(); else s.scrollIntoView({ block: 'nearest', inline: 'center' }); };
      async function act(a) {
        if (a === 'prev') go(-1); else if (a === 'next') go(1);
        else if (a === 'zi') { st.z = Math.min(8, st.z * 1.25); tf(); } else if (a === 'zo') { st.z = Math.max(.1, st.z / 1.25); tf(); }
        else if (a === 'z1') { st.z = st.z === 1 ? 2 : 1; st.dx = st.dy = 0; tf(); } else if (a === 'rot') { st.rot = (st.rot + 90) % 360; tf(); }
        else if (a === 'full') { const el = win.body.querySelector('.vz'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else el.requestFullscreen && el.requestFullscreen().catch(() => {}); }
        else if (a === 'slide') { if (st.slide) { clearInterval(st.slide); st.slide = null; } else { st.slide = setInterval(() => { if (!win.body.isConnected) return clearInterval(st.slide); const n = st.list.findIndex((p, k) => k > st.i && IMG.test(p)); st.i = n >= 0 ? n : Math.max(0, st.list.findIndex(p => IMG.test(p))); show(); }, 4000); } $('[data-v=slide]').textContent = st.slide ? '⏸ Pause' : '▶ Diaporama'; }
        else if (a === 'vwall') { try { await vwSet(cur()); toast('Fond d’écran animé 🎞️', base(cur()) + ' — il se met en pause pendant tes jeux.'); } catch (e) { toast('Fond d’écran', e.message); } }
        else if (a === 'wall') { try { N.pcWall = await RN.fs.mediaUrl(cur()); N.settings.set('look.wall', { type: 'pcimg', path: cur(), t: Date.now() }); toast('Fond d’écran changé', base(cur())); } catch (e) { toast('Fond d’écran', e.message); } }
        else if (a === 'wallshow') { N.wallShow.start(dirOf(cur()), 10); toast('Diaporama de fond d’écran', 'Les photos de ce dossier changent toutes les 10 min. (Réglages du PC › Écran pour l’arrêter)'); }
        else if (a === 'phone') RN.link.sendFile(cur()).then(() => toast('Envoyé au téléphone 📱', base(cur()))).catch(e => toast('Envoi impossible', e.message));
        else if (a === 'more') { const p = cur(), b = win.body.querySelector('[data-v=more]').getBoundingClientRect(); N.shell.menu({ clientX: b.left, clientY: b.bottom + 4, preventDefault() {}, stopPropagation() {} }, [N.openWith ? { l: 'Ouvrir avec…', ic: 'apps', f: () => N.openWith.open(p) } : null, RN.fs.print && /\.(pdf|png|jpe?g|bmp)$/i.test(p) ? { l: 'Imprimer', ic: 'paste', f: () => RN.fs.print(p).then(() => toast('Impression lancée', base(p))).catch(e => toast('Impression impossible', e.message)) } : null, { l: 'Copier le chemin', ic: 'copy', f: () => navigator.clipboard.writeText(p).catch(() => {}) }, { l: 'Afficher dans l’Explorateur', ic: 'folder', f: () => N.launch('pcfiles', { path: dirOf(p), select: p }) }, { l: 'Ouvrir avec l’appli de Windows', ic: 'monitor', f: () => RN.fs.open(p).catch(e => toast('Ouverture impossible', e.message)) }].filter(Boolean)); }
        else if (a === 'pick') { try { const r = await RN.fs.pick(); const p = Array.isArray(r) ? r[0] : r && r.path || r; if (p) { st.path = p; await loadList(); show(); } } catch (e) {} }
        else if (a === 'folder') N.launch('pcfiles', { path: dirOf(cur()), select: cur() });
        else if (a === 'pdf') RN.fs.pdf(cur()).catch(e => toast('PDF', e.message));
        else if (a === 'win') RN.fs.open(cur()).catch(e => toast('Ouverture impossible', e.message));
      }
      win.body.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) return act(b.dataset.v); const t = e.target.closest('[data-i]'); if (t) { st.i = +t.dataset.i; show(); } });
      stage.addEventListener('dblclick', e => { if (e.target.closest('.vz-im')) act('z1'); });
      stage.addEventListener('wheel', e => { if (!stage.querySelector('.vz-im')) return; e.preventDefault(); st.z = Math.max(.1, Math.min(8, st.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12))); tf(); }, { passive: false });
      let drag = null; stage.addEventListener('pointerdown', e => { if (!e.target.closest('.vz-im') || st.z <= 1) return; drag = { x: e.clientX - st.dx, y: e.clientY - st.dy }; stage.setPointerCapture(e.pointerId); });
      stage.addEventListener('pointermove', e => { if (!drag) return; st.dx = e.clientX - drag.x; st.dy = e.clientY - drag.y; tf(); }); stage.addEventListener('pointerup', () => { drag = null; });
      win.body.addEventListener('keydown', e => { if (e.target.closest('input,textarea')) return; const k = e.key; const md = stage.querySelector('video,audio'); if (md && (k === ' ' || k === 'k' || k === 'j' || k === 'l')) { e.preventDefault(); if (k === 'j') md.currentTime = Math.max(0, md.currentTime - 10); else if (k === 'l') md.currentTime += 10; else md.paused ? md.play() : md.pause(); return; } if (k === 'ArrowRight') go(1); else if (k === 'ArrowLeft') go(-1); else if (k === '+' || k === '=') act('zi'); else if (k === '-') act('zo'); else if (k === 'r' || k === 'R') act('rot'); else if (k === 'f' || k === 'F') act('full'); else return; e.preventDefault(); });
      if (st.path) loadList().then(show); else show();
    } });

  /* diaporama de fond d’écran : une photo d’un dossier du PC, changée toutes les X minutes */
  const WS = { t: null };
  async function wallNext() { const c = N.storage.get('wall.show'); if (!c || !c.dir) return; try { const L = (await RN.fs.list(c.dir)).filter(f => !f.dir && /\.(png|jpe?g|webp|bmp)$/i.test(f.path) && f.size < 40e6); if (!L.length) return; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && L[i].path === c.last) i = (i + 1) % L.length; const p = L[i].path; N.pcWall = await RN.fs.mediaUrl(p); c.last = p; N.storage.set('wall.show', c); N.settings.set('look.wall', { type: 'pcimg', path: p, show: 1, t: Date.now() }); } catch (e) {} }
  N.wallShow = { get: () => N.storage.get('wall.show'), start(dir, min) { N.storage.set('wall.show', { dir, min: Math.max(1, min | 0 || 10) }); clearInterval(WS.t); wallNext(); WS.t = setInterval(wallNext, Math.max(1, min | 0 || 10) * 60e3); }, stop() { N.storage.set('wall.show', null); clearInterval(WS.t); }, next: wallNext };
  if (!N.secondary) { const c = N.storage.get('wall.show'); if (c && c.dir) setTimeout(() => N.wallShow.start(c.dir, c.min), 5000); }
  /* fond d’écran animé : une vidéo du PC en boucle, en pause pendant les jeux ou quand Rubby est caché */
  const VW = { el: null, t: null, obs: null };
  const LW = () => { const w = N.settings.get('look.wall') || {}; return JSON.stringify([w.type || '', w.i || 0, w.path || '', w.a || '', w.b || '']); };
  function vwClear(keep) { if (VW.el) VW.el.remove(); VW.el = null; clearInterval(VW.t); if (VW.obs) VW.obs.disconnect(); VW.obs = null; if (!keep) N.storage.set('wall.video', null); }
  async function vwSet(p) { const wall = document.getElementById('nvWall'); if (!wall) return; vwClear(true); if (N.wallShow && N.wallShow.get()) N.wallShow.stop(); const u = await RN.fs.mediaUrl(p);
    const v = document.createElement('video'); v.className = 'nv-vwall'; v.src = u; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute('aria-hidden', 'true'); wall.appendChild(v); VW.el = v; v.play().catch(() => {});
    const lw = LW, bg = lw(); N.storage.set('wall.video', { path: p, lw: bg });
    VW.obs = new MutationObserver(() => { if (lw() !== bg) vwClear(); }); VW.obs.observe(wall, { attributes: true, attributeFilter: ['style'] });
    VW.t = setInterval(async () => { if (!VW.el || !VW.el.isConnected) return; let front = !document.hidden; try { if (front && RN.front) front = await RN.front(); } catch (e) {} if (front && VW.el.paused) VW.el.play().catch(() => {}); else if (!front && !VW.el.paused) VW.el.pause(); }, 3000); }
  N.vidWall = { set: vwSet, clear: () => vwClear() };
  if (!N.secondary) setInterval(() => { const c = N.storage.get('wall.video'); if (!c || !c.path || (VW.el && VW.el.isConnected) || !document.getElementById('nvWall') || document.querySelector('.rba-gate')) return; if (LW() === c.lw) vwSet(c.path).catch(() => {}); else N.storage.set('wall.video', null); }, 3000);
  /* fond d’écran choisi depuis le PC : on retrouve l’adresse au démarrage */
  const w = N.settings && N.settings.get('look.wall'); if (w && w.type === 'pcimg' && w.path) RN.fs.mediaUrl(w.path).then(u => { N.pcWall = u; N.settings.set('look.wall', { ...w, t: Date.now() }); }).catch(() => {});
})();
