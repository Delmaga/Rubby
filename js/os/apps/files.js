/* App : Gestionnaire de fichiers — navigation, création, renommage, suppression,
   couper/copier/coller, glisser-déposer, vues liste/icônes, recherche récursive. */
{
const N = window.NOVA, esc = N.esc, S = () => N.shell;
const PLACES = [['Bureau', '/Bureau', 'desktop2'], ['Documents', '/Documents', 'note'], ['Images', '/Images', 'image'], ['Musique', '/Musique', 'music'], ['Vidéos', '/Vidéos', 'video'], ['Téléchargements', '/Téléchargements', 'upload']];
N.app({ id: 'files', name: 'Fichiers', icon: 'folder', color: '#2563eb', cat: 'Système', system: true, single: false, w: 820, h: 520, size: '4 Mo',
  desc: 'Explorez, organisez et gérez vos dossiers et fichiers de démonstration.',
  launch(win, args) {
    let path = args.path && N.vfs.isDir(args.path) ? args.path : '/Documents', back = [], fwd = [], q = '', sel = null, view = N.settings.get('files.view') || 'icons';
    win.body.innerHTML = `<div class="nv-app-split"><nav class="nv-side" aria-label="Emplacements"></nav><div class="nv-main">
      <div class="nv-tbar"><button class="nv-ib" data-a="back" aria-label="Précédent">${N.ic('back')}</button><button class="nv-ib" data-a="fwd" aria-label="Suivant">${N.ic('fwd')}</button><button class="nv-ib" data-a="up" aria-label="Dossier parent">${N.ic('up')}</button>
        <div class="nv-crumb"></div><div class="nv-url" style="flex:0 1 200px;height:32px">${N.ic('search', 16)}<input data-q placeholder="Rechercher ici" aria-label="Rechercher dans ce dossier"></div>
        <button class="nv-ib" data-a="newd" aria-label="Nouveau dossier" title="Nouveau dossier">${N.ic('folder')}</button><button class="nv-ib" data-a="newf" aria-label="Nouveau document" title="Nouveau document texte">${N.ic('plus')}</button>
        <button class="nv-ib" data-a="icons" aria-label="Vue icônes" title="Vue icônes">${N.ic('grid')}</button><button class="nv-ib" data-a="list" aria-label="Vue liste" title="Vue liste">${N.ic('list')}</button></div>
      <div class="nv-fz" tabindex="0" role="listbox" aria-label="Contenu du dossier"></div><div class="nv-status"></div></div></div>`;
    const $ = s => win.body.querySelector(s), side = $('.nv-side'), fz = $('.nv-fz');
    const go = (p, push = true) => { if (!N.vfs.isDir(p)) return; if (push && p !== path) { back.push(path); fwd = []; } path = p; q = ''; $('[data-q]').value = ''; sel = null; draw(); };
    function drawSide() {
      const tc = Object.keys(N.vfs.node(N.vfs.TRASH).ch).length;
      side.innerHTML = `<h6>Accès rapide</h6>${[['Accueil', '/', 'home']].concat(PLACES).map(([l, p, ic]) => `<button data-go="${esc(p)}" data-drop-dir="${esc(p)}" aria-current="${p === path}">${N.ic(ic)}${esc(l)}</button>`).join('')}${N.pc ? N.pc.sideHTML(path) : ''}<h6>Système</h6><button data-go="${N.vfs.TRASH}" data-drop-dir="${N.vfs.TRASH}" aria-current="${path === N.vfs.TRASH}">${N.ic('trash')}Corbeille${tc ? ` (${tc})` : ''}</button>`;
    }
    function draw() {
      drawSide();
      const parts = N.vfs.parts(path);
      $('.nv-crumb').innerHTML = `<button data-go="/">${N.ic('home', 14)}</button>` + parts.map((p, i) => `›<button data-go="${esc('/' + parts.slice(0, i + 1).join('/'))}" data-drop-dir="${esc('/' + parts.slice(0, i + 1).join('/'))}">${esc(p)}</button>`).join('');
      $('[data-a=back]').disabled = !back.length; $('[data-a=fwd]').disabled = !fwd.length; $('[data-a=up]').disabled = path === '/';
      $('[data-a=icons]').setAttribute('aria-pressed', view === 'icons'); $('[data-a=list]').setAttribute('aria-pressed', view === 'list');
      const items = q ? N.vfs.find(q, path) : N.vfs.ls(path);
      fz.className = 'nv-fz ' + view; fz.dataset.dropDir = path;
      const row = e => { const n = e.node, nm = N.vfs.display(e.name, n);
        return `<button class="nv-it${sel === e.path ? ' sel' : ''}" data-p="${esc(e.path)}" draggable="${N.vfs.parts(e.path).length > 1}" ${n.t === 'd' ? `data-drop-dir="${esc(e.path)}"` : ''} role="option" aria-selected="${sel === e.path}" title="${esc(nm)}">`
          + (view === 'list' ? `<span>${S().fileIcon(n, e.name, 20)}<span>${esc(nm)}</span></span><span>${esc(N.vfs.typeLabel(n))}</span><span>${n.t === 'd' ? Object.keys(n.ch).length + ' élém.' : N.vfs.fmtSize(N.vfs.size(n))}</span><span>${q ? esc(N.vfs.dirname(e.path)) : new Date(n.m).toLocaleDateString('fr-FR')}</span>` : `${S().fileIcon(n, e.name)}<span>${esc(nm)}</span>`) + `</button>`; };
      fz.innerHTML = (view === 'list' ? `<div class="nv-lh"><span>Nom</span><span>Type</span><span>Taille</span><span>${q ? 'Dossier' : 'Modifié'}</span></div>` : '') + (items.map(row).join('') || `<p class="nv-empty">${q ? 'Aucun résultat pour « ' + esc(q) + ' ».' : path === N.vfs.TRASH ? 'La corbeille est vide.' : path === '/Ce PC' ? 'Ouvre un dossier de ton ordinateur pour voir tes vrais fichiers ici.</p><p class="nv-empty"><button class="nv-btn pri" data-pc="open">Ouvrir un dossier de mon PC</button> <button class="nv-btn" data-pc="files">Importer des fichiers</button><br><small class="nv-mut">Astuce : tu peux aussi glisser des fichiers depuis ton ordinateur dans cette fenêtre.</small>' : 'Ce dossier est vide. Clic droit pour créer un élément.'}</p>`);
      count = items.length; status();
      win.setTitle(path === '/' ? 'Fichiers' : N.vfs.basename(path) + ' — Fichiers');
    }
    let count = 0;
    function status() { const sn = sel && N.vfs.node(sel); $('.nv-status').innerHTML = `<span>${count} élément(s)</span>${sn ? `<span>Sélection : ${esc(N.vfs.display(N.vfs.basename(sel), sn))} · ${N.vfs.fmtSize(N.vfs.size(sn))}</span>` : ''}${path === N.vfs.TRASH && count ? '<button class="nv-link" data-a="empty">Vider la corbeille</button>' : ''}`; }
    const open = p => { const n = N.vfs.node(p); if (!n) return; if (n.t === 'd') go(p); else N.openPath(p); };
    const rename = p => { const el = fz.querySelector(`[data-p="${CSS.escape(p)}"]`); if (el) S().renameInline(el, p, np => { if (np) { sel = np; draw(); } }); };
    const bgMenu = e => S().menu(e, [
      { l: 'Nouveau dossier', ic: 'folder', dis: path === N.vfs.TRASH || path === '/', f: () => { const p = N.vfs.mkdir(path); sel = p; draw(); rename(p); } },
      { l: 'Nouveau document texte', ic: 'note', dis: path === N.vfs.TRASH || path === '/', f: () => { const p = N.vfs.write(path, 'Nouveau document.txt', 'txt', '', false); sel = p; draw(); rename(p); } },
      { l: 'Coller', ic: 'paste', dis: !N.clip || path === '/', f: () => S().paste(path) }, '-',
      { l: 'Affichage', ic: 'grid', sub: [{ l: 'Icônes', chk: view === 'icons', f: () => setView('icons') }, { l: 'Liste détaillée', chk: view === 'list', f: () => setView('list') }] },
      { l: 'Actualiser', ic: 'reload', f: draw },
      path === N.vfs.TRASH ? { l: 'Vider la corbeille', ic: 'trash', f: S().emptyTrash } : { l: 'Ouvrir un terminal ici', ic: 'term', f: () => N.launch('terminal', { cwd: path }) }
    ]);
    const setView = v => { view = v; N.settings.set('files.view', v); draw(); };
    win.body.addEventListener('click', e => {
      const g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go); return; }
      const a = e.target.closest('[data-a]'); if (a) {
        const k = a.dataset.a;
        if (k === 'back' && back.length) { fwd.push(path); go(back.pop(), false); }
        if (k === 'fwd' && fwd.length) { back.push(path); go(fwd.pop(), false); }
        if (k === 'up') go(N.vfs.dirname(path));
        if (k === 'newd' || k === 'newf') { if (path === '/' || path === N.vfs.TRASH) return N.notify({ title: 'Action impossible ici', body: 'Ouvrez un dossier pour y créer des éléments.' }); const p = k === 'newd' ? N.vfs.mkdir(path) : N.vfs.write(path, 'Nouveau document.txt', 'txt', '', false); sel = p; draw(); rename(p); }
        if (k === 'icons' || k === 'list') setView(k);
        if (k === 'empty') S().emptyTrash();
        return;
      }
      const it = e.target.closest('.nv-it'); if (it) { if (matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches) return open(it.dataset.p); sel = it.dataset.p; fz.querySelectorAll('.nv-it').forEach(b => { b.classList.toggle('sel', b === it); b.setAttribute('aria-selected', b === it); }); status(); }
      else if (e.target === fz) { sel = null; fz.querySelectorAll('.nv-it.sel').forEach(b => b.classList.remove('sel')); status(); }
    });
    win.body.addEventListener('dblclick', e => { const it = e.target.closest('.nv-it'); if (it && !e.target.closest('input')) open(it.dataset.p); });
    win.body.addEventListener('contextmenu', e => { e.preventDefault(); const it = e.target.closest('.nv-it'); if (it) { sel = it.dataset.p; fz.querySelectorAll('.nv-it').forEach(b => b.classList.toggle('sel', b === it)); S().menu(e, S().itemMenu(it.dataset.p, it, { rename: () => rename(it.dataset.p) })); } else if (e.target.closest('.nv-fz')) bgMenu(e); });
    fz.addEventListener('keydown', e => {
      if (e.target.closest('input')) return;
      if (e.key === 'Enter' && sel) open(sel); else if (e.key === 'F2' && sel) rename(sel); else if (e.key === 'Delete' && sel) S().del(sel); else if (e.key === 'Backspace') go(N.vfs.dirname(path));
      else if ((e.ctrlKey || e.metaKey) && sel && e.key.toLowerCase() === 'c') N.clip = { op: 'copy', path: sel }; else if ((e.ctrlKey || e.metaKey) && sel && e.key.toLowerCase() === 'x') N.clip = { op: 'cut', path: sel }; else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') S().paste(path);
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') { const its = [...fz.querySelectorAll('.nv-it')], i = its.findIndex(b => b.dataset.p === sel); const nx = its[Math.max(0, Math.min(its.length - 1, i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1)))]; if (nx) { e.preventDefault(); sel = nx.dataset.p; its.forEach(b => b.classList.toggle('sel', b === nx)); nx.focus(); } }
    });
    $('[data-q]').addEventListener('input', e => { q = e.target.value.trim(); draw(); });
    /* glisser-déposer natif */
    win.body.addEventListener('dragstart', e => { const it = e.target.closest('.nv-it'); if (!it) return; e.dataTransfer.setData('text/nova-path', it.dataset.p); e.dataTransfer.effectAllowed = 'copyMove'; });
    win.body.addEventListener('dragover', e => { const z = e.target.closest('[data-drop-dir]'); if (z && [...e.dataTransfer.types].includes('text/nova-path')) { e.preventDefault(); win.body.querySelectorAll('.nv-drop').forEach(x => x.classList.remove('nv-drop')); if (z !== fz) z.classList.add('nv-drop'); } });
    win.body.addEventListener('dragleave', e => { const z = e.target.closest('[data-drop-dir]'); if (z) z.classList.remove('nv-drop'); });
    win.body.addEventListener('drop', e => { const z = e.target.closest('[data-drop-dir]'), src = e.dataTransfer.getData('text/nova-path'); win.body.querySelectorAll('.nv-drop').forEach(x => x.classList.remove('nv-drop')); if (!z || !src) return; e.preventDefault(); e.stopPropagation(); const dst = z.dataset.dropDir; if (dst === src) return; try { if (dst === N.vfs.TRASH) N.vfs.remove(src); else if (e.ctrlKey || e.altKey) N.vfs.copy(src, dst); else N.vfs.move(src, dst); } catch (err) { N.notify({ title: 'Déplacement impossible', body: err.message }); } });
    const off = N.on('vfs', () => { if (!N.vfs.isDir(path)) path = '/Documents'; if (sel && !N.vfs.exists(sel)) sel = null; if (!win.body.querySelector('.nv-ren')) draw(); });
    win.on('close', off); win.on('args', a => { if (a && a.path) go(a.path); });
    draw();
  } });
}
