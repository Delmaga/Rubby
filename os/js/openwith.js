/* Rubby OS — « Ouvrir avec… » : choisir le logiciel du PC qui ouvre un fichier, sans la fenêtre de Windows */
(() => {
  const N = window.NOVA, RN = window.rubbyNative; if (!N || !RN || !RN.fs || !RN.fs.openWith || !RN.apps) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ext = p => ((String(p).match(/\.([^.\\/]+)$/) || [])[1] || '').toLowerCase();
  const RUBBY = [['visio', '🖼️ Visionneuse Rubby', p => N.visio && N.visio.can(p)], ['code', '💻 Rubby Code', p => /\.(js|ts|py|html?|css|json|md|txt|c|cpp|cs|java|rs|go|php|rb|lua|sh|ps1|xml|ya?ml|ini|cfg|log)$/i.test(p)]];
  async function openWith(p) {
    let apps = []; try { apps = (await RN.apps.list()) || []; } catch (e) {}
    const rub = RUBBY.filter(([id, , ok]) => N.apps[id] && ok(p));
    const pref = (N.storage.get('openwith') || {})[ext(p)];
    const html = `<p class="nv-mut" style="margin:0 0 8px">« ${esc(String(p).split(/[\\/]/).pop())} »</p><input class="nv-in" data-q placeholder="Chercher un logiciel…" style="width:100%;box-sizing:border-box;margin-bottom:8px">
      <div class="ow-list" data-l>${rub.map(([id, l]) => `<button class="ow-it" data-r="${id}">${l}</button>`).join('')}${apps.filter(a => a.kind !== 'game' || true).sort((a, b) => (b.id === pref) - (a.id === pref) || a.name.localeCompare(b.name, 'fr')).map(a => `<button class="ow-it" data-a="${esc(a.id)}" data-n="${esc(a.name.toLowerCase())}"><img data-ic="${esc(a.id)}" alt="">${esc(a.name)}${a.id === pref ? ' <small>(habituel)</small>' : ''}</button>`).join('')}<button class="ow-it" data-def="1">🪟 Appli par défaut de Windows</button></div>
      <label style="display:flex;gap:6px;align-items:center;margin-top:8px;font-size:13px"><input type="checkbox" data-always> Toujours utiliser ce logiciel pour les fichiers .${esc(ext(p) || '?')}</label>`;
    let pick = null;
    await N.ui.dialog({ title: 'Ouvrir avec…', wide: true, html, buttons: [{ l: 'Annuler', v: null }], onOpen: o => {
      const q = o.querySelector('[data-q]'); q.addEventListener('input', () => { const v = q.value.toLowerCase().trim(); o.querySelectorAll('[data-a]').forEach(b => { b.hidden = v && !b.dataset.n.includes(v); }); });
      o.querySelectorAll('img[data-ic]').forEach(async (im, i) => { if (i > 80) return; try { const d = await RN.apps.icon(im.dataset.ic); if (d) im.src = d; else im.remove(); } catch (e) { im.remove(); } });
      o.querySelector('[data-l]').addEventListener('click', async e => { const b = e.target.closest('.ow-it'); if (!b) return; const always = o.querySelector('[data-always]').checked;
        try { if (b.dataset.r) (b.dataset.r === 'code' ? N.openInCode(p) : N.launch('visio', { path: p }));
          else if (b.dataset.def) await RN.fs.open(p);
          else { await RN.fs.openWith(b.dataset.a, p); if (always && ext(p)) { const m = N.storage.get('openwith') || {}; m[ext(p)] = b.dataset.a; N.storage.set('openwith', m); } }
          o.querySelector('.nv-dlgf .nv-btn').click(); } catch (er) { N.notify({ title: 'Ouverture impossible', body: er.message }); } });
    } });
  }
  /* « toujours utiliser » : appelé par l’Explorateur avant l’appli par défaut de Windows */
  N.openWith = { open: openWith, pref: p => (N.storage.get('openwith') || {})[ext(p)] || null, forget: x => { const m = N.storage.get('openwith') || {}; delete m[x]; N.storage.set('openwith', m); } };
})();
