/* App : Bloc-notes — ouvrir, enregistrer, enregistrer sous (dans le VFS),
   taille du texte, compteur, alerte si modifications non enregistrées. */
{
const N = window.NOVA, esc = N.esc;
N.app({ id: 'notes', name: 'Bloc-notes', icon: 'note', color: '#d97706', cat: 'Outils', single: false, w: 640, h: 460, size: '1 Mo',
  desc: 'Éditeur de texte simple : vos notes sont enregistrées dans les fichiers de la démonstration.',
  launch(win, args) {
    let path = args.path || null, dirty = false, fs = 15;
    win.body.innerHTML = `<div class="nv-notes"><div class="nv-tbar"><button class="nv-btn sm" data-a="new">Nouveau</button><button class="nv-btn sm" data-a="open">Ouvrir…</button><button class="nv-btn sm pri" data-a="save">Enregistrer</button><button class="nv-btn sm" data-a="saveas">Enregistrer sous…</button><span style="flex:1"></span><button class="nv-ib" data-a="minus" aria-label="Réduire le texte">A-</button><button class="nv-ib" data-a="plus" aria-label="Agrandir le texte">A+</button></div><textarea aria-label="Texte" spellcheck="true" data-ctx-native></textarea><div class="nv-status"><span data-st></span><span data-wc></span></div></div>`;
    const ta = win.body.querySelector('textarea'), st = win.body.querySelector('[data-st]');
    const title = () => win.setTitle((dirty ? '• ' : '') + (path ? N.vfs.basename(path) : 'Sans titre') + ' — Bloc-notes');
    const wc = () => { const t = ta.value; win.body.querySelector('[data-wc]').textContent = `${t.trim() ? t.trim().split(/\s+/).length : 0} mots · ${t.length} caractères`; };
    const loadPath = p => { const v = N.vfs.read(p); if (typeof v !== 'string') return N.notify({ title: 'Fichier illisible', app: 'notes' }); path = p; ta.value = v; dirty = false; st.textContent = p; title(); wc(); };
    async function saveAs() { const r = await N.ui.pick({ title: 'Enregistrer sous', folder: true, dir: path ? N.vfs.dirname(path) : '/Documents', name: path ? N.vfs.basename(path) : 'Note.txt' }); if (!r) return false; let nm = r.name.endsWith('.txt') ? r.name : r.name + '.txt';
      if (N.vfs.exists(N.vfs.join(r.dir, nm)) && !(await N.ui.confirm('Remplacer le fichier ?', `« ${nm} » existe déjà dans ${r.dir}.`, 'Remplacer'))) return false;
      try { path = N.vfs.write(r.dir, nm, 'txt', ta.value); } catch (e) { N.notify({ title: 'Enregistrement impossible', body: e.message }); return false; } dirty = false; st.textContent = 'Enregistré dans ' + path; title(); return true; }
    async function save() { if (!path || !N.vfs.exists(path)) return saveAs(); N.vfs.write(N.vfs.dirname(path), N.vfs.basename(path), 'txt', ta.value); dirty = false; st.textContent = 'Enregistré · ' + new Date().toLocaleTimeString('fr-FR'); title(); return true; }
    const guard = async () => !dirty || await N.ui.dialog({ title: 'Modifications non enregistrées', html: '<p>Voulez-vous enregistrer avant de continuer ?</p>', buttons: [{ l: 'Annuler', v: false }, { l: 'Ne pas enregistrer', v: true }, { l: 'Enregistrer', v: 'save', pri: true }] }).then(v => v === 'save' ? save() : v);
    win.body.addEventListener('click', async e => {
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'new' && await guard()) { path = null; ta.value = ''; dirty = false; st.textContent = 'Nouveau document'; title(); wc(); }
      if (k === 'open' && await guard()) { const p = await N.ui.pick({ title: 'Ouvrir un document', kinds: ['txt'], dir: path ? N.vfs.dirname(path) : '/Documents' }); if (p) loadPath(p); }
      if (k === 'save') save(); if (k === 'saveas') saveAs();
      if (k === 'plus' || k === 'minus') { fs = Math.max(11, Math.min(28, fs + (k === 'plus' ? 1 : -1))); ta.style.fontSize = fs + 'px'; }
    });
    ta.addEventListener('input', () => { if (!dirty) { dirty = true; title(); } wc(); });
    ta.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });
    const close = win.el.querySelector('[data-w=close]');
    close.addEventListener('click', async e => { if (!dirty) return; e.stopImmediatePropagation(); if (await guard()) { dirty = false; win.close(); } }, true);
    if (path) loadPath(path); else { st.textContent = 'Nouveau document'; title(); wc(); }
    ta.focus();
  } });
}
