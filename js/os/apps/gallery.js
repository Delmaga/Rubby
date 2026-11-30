/* App : Galerie — images de /Images et du bureau, import d'images locales,
   visionneuse (précédent/suivant, zoom, rotation, diaporama), fond d'écran,
   suppression, création d'illustrations génératives. */
{
const N = window.NOVA, esc = N.esc;
N.app({ id: 'gallery', name: 'Galerie', icon: 'image', color: '#0891b2', cat: 'Multimédia', single: true, w: 860, h: 560, size: '9 Mo',
  desc: 'Parcourez, importez et affichez vos images ; définissez-les comme fond d’écran.',
  launch(win, args) {
    let cur = null, rot = 0, zoom = false, slide = 0;
    win.body.innerHTML = `<div class="nv-main" style="height:100%"><div class="nv-tbar" data-tb></div><div data-c style="flex:1;display:flex;flex-direction:column;min-height:0"></div></div>`;
    const tb = win.body.querySelector('[data-tb]'), c = win.body.querySelector('[data-c]');
    const imgs = () => N.vfs.ls('/Images').concat(N.vfs.ls('/Bureau')).filter(e => e.node.k === 'img');
    function grid() {
      cur = null; clearInterval(slide); win.setTitle('Galerie'); const L = imgs();
      tb.innerHTML = `<b style="flex:1">Images (${L.length})</b><button class="nv-btn sm" data-gen>${N.ic('palette', 16)}Créer une illustration</button><label class="nv-btn sm">${N.ic('upload', 16)}Importer<input type="file" accept="image/*" multiple data-file hidden></label>`;
      c.innerHTML = `<div class="nv-gal">${L.map(e => `<button data-open="${esc(e.path)}" aria-label="${esc(N.vfs.display(e.name, e.node))}"><img src="${N.shell.thumb(e.node)}" alt=""><span>${esc(N.vfs.display(e.name, e.node))}</span></button>`).join('') || '<p class="nv-empty">Aucune image. Importez-en ou créez une illustration.</p>'}</div>`;
    }
    function show(path) {
      const L = imgs(), i = L.findIndex(e => e.path === path); if (i < 0) return grid(); cur = path; rot = 0; zoom = false; const e = L[i];
      win.setTitle(N.vfs.display(e.name, e.node) + ' — Galerie');
      tb.innerHTML = `<button class="nv-ib" data-grid aria-label="Retour à la galerie">${N.ic('grid')}</button><button class="nv-ib" data-nav="-1" aria-label="Précédente">${N.ic('back')}</button><button class="nv-ib" data-nav="1" aria-label="Suivante">${N.ic('fwd')}</button><span style="flex:1;text-align:center;font-size:13px">${i + 1} / ${L.length} · ${esc(N.vfs.display(e.name, e.node))}</span>
        <button class="nv-ib" data-zoom aria-label="Zoom" aria-pressed="false">${N.ic('search')}</button><button class="nv-ib" data-rot aria-label="Pivoter">${N.ic('reload')}</button><button class="nv-ib" data-slide aria-label="Diaporama" aria-pressed="${!!slide}">${N.ic('play')}</button><button class="nv-btn sm" data-wall>Fond d’écran</button><button class="nv-ib" data-del aria-label="Supprimer">${N.ic('trash')}</button>`;
      c.innerHTML = `<div class="nv-view"><img src="${N.vfs.imgURL(e.node)}" alt="${esc(N.vfs.display(e.name, e.node))}"></div>`;
    }
    const nav = d => { const L = imgs(), i = L.findIndex(e => e.path === cur); if (!L.length) return grid(); show(L[(i + d + L.length) % L.length].path); };
    win.body.addEventListener('click', async e => {
      const o = e.target.closest('[data-open]'); if (o) return show(o.dataset.open);
      if (e.target.closest('[data-grid]')) return grid();
      const n = e.target.closest('[data-nav]'); if (n) return nav(+n.dataset.nav);
      if (e.target.closest('[data-zoom]')) { zoom = !zoom; c.querySelector('.nv-view').classList.toggle('zoom', zoom); e.target.closest('[data-zoom]').setAttribute('aria-pressed', zoom); return; }
      if (e.target.closest('[data-rot]')) { rot = (rot + 90) % 360; c.querySelector('.nv-view img').style.transform = `rotate(${rot}deg)`; return; }
      const sl = e.target.closest('[data-slide]'); if (sl) { if (slide) { clearInterval(slide); slide = 0; } else slide = setInterval(() => nav(1), 3000); sl.setAttribute('aria-pressed', !!slide); return; }
      if (e.target.closest('[data-wall]')) { N.settings.set('look.wall', { type: 'img', path: cur }); N.notify({ title: 'Fond d’écran modifié', app: 'gallery' }); return; }
      if (e.target.closest('[data-del]')) { const p = cur; nav(1); N.vfs.remove(p); if (!imgs().length) grid(); return; }
      if (e.target.closest('[data-gen]')) { const p = N.vfs.write('/Images', 'Illustration.img', 'img', { gen: 'art-' + Date.now() }, false); show(p); N.notify({ title: 'Illustration créée', body: 'Enregistrée dans Images.', app: 'gallery' }); }
    });
    win.body.addEventListener('change', e => {
      if (!e.target.matches('[data-file]')) return;
      [...e.target.files].forEach(f => { const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'), k = Math.min(1, 1280 / Math.max(im.width, im.height)); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); const data = cv.toDataURL('image/jpeg', .82); try { N.vfs.write('/Images', f.name.replace(/\.[^.]+$/, '') + '.img', 'img', { data }, false); } catch (er) { N.notify({ title: 'Import impossible', body: er.message }); } if (data.length > 900000) N.notify({ title: 'Image volumineuse', body: 'Elle pourrait ne pas être conservée si le stockage local est plein.', app: 'gallery' }); }; im.src = rd.result; }; rd.readAsDataURL(f); });
      e.target.value = '';
    });
    win.body.addEventListener('keydown', e => { if (!cur) return; if (e.key === 'ArrowRight') nav(1); if (e.key === 'ArrowLeft') nav(-1); if (e.key === 'Escape') grid(); });
    const off = N.on('vfs', () => { if (!cur) grid(); else if (!N.vfs.exists(cur)) grid(); });
    win.on('close', () => { off(); clearInterval(slide); }); win.on('args', a => { if (a && a.path) show(a.path); });
    args.path ? show(args.path) : grid();
  } });
}
