/* ==========================================================================
   NOVA VFS — système de fichiers virtuel
   Simulé : arborescence d'objets JSON persistée via NOVA.storage.
   Futur : même API (ls, mkdir, write, rename, move, copy, remove…) branchée
   sur un vrai système de fichiers par l'intermédiaire d'appels système.
   Nœud dossier : { t:'d', ch:{nom: nœud}, m }
   Nœud fichier : { t:'f', k:type, c:contenu, m }   types : txt img aud vid lnk pkg
   ========================================================================== */
{
const N = window.NOVA;
const now = () => Date.now();
const D = (ch = {}) => ({ t: 'd', ch, m: now() });
const F = (k, c) => ({ t: 'f', k, c, m: now() });
const TRASH = '/Corbeille';

function seed(os) {
  return D({
    'Bureau': D({ 'Fichiers.lnk': F('lnk', 'files'), 'Navigateur.lnk': F('lnk', 'browser'), 'Boutique.lnk': F('lnk', 'store'), 'Paramètres.lnk': F('lnk', 'settings'), 'Terminal.lnk': F('lnk', 'terminal'),
      'À lire.txt': F('txt', `Bienvenue sur ${os.name} (simulation).\n\n• Glissez les icônes du bureau pour les déplacer.\n• Clic droit (ou appui long) pour les menus contextuels.\n• La Boutique installe YouTube, Instagram (démo) et TikTok (démo).\n• Tout est enregistré sur cet appareil : Paramètres > Confidentialité pour réinitialiser.`), 'Mes projets': D({ 'Idées.txt': F('txt', '- Site pour la boulangerie\n- Plugin GTA\n- Thème sombre personnalisé') }) }),
    'Documents': D({ 'Bienvenue.txt': F('txt', `Ce système est une simulation de ${os.name} qui fonctionne dans votre navigateur.\nLes fichiers que vous créez ici sont conservés localement sur cet appareil.`), 'Projets': D({ 'site-vitrine.txt': F('txt', 'Maquette du site vitrine : 5 pages, formulaire de contact.'), 'todo.txt': F('txt', '- Tester les fenêtres\n- Changer le fond d’écran\n- Installer une application') }), 'Notes de version.txt': F('txt', `${os.name} — simulateur ${N.version}\n- Bureau personnalisable\n- Gestionnaire de fichiers complet\n- Boutique d’applications\n- Paramètres centralisés`) }),
    'Images': D({ 'Aurore.img': F('img', { gen: 'aurore' }), 'Lagune.img': F('img', { gen: 'lagune' }), 'Montagne.img': F('img', { gen: 'montagne-3' }), 'Nébuleuse.img': F('img', { gen: 'nebula-7' }), 'Pastel.img': F('img', { gen: 'pastel-2' }) }),
    'Musique': D({ 'Démo synthé — Aube.aud': F('aud', { gen: 0 }), 'Démo synthé — Néon.aud': F('aud', { gen: 1 }), 'Démo synthé — Marée.aud': F('aud', { gen: 2 }) }),
    'Vidéos': D({ 'Lisez-moi.txt': F('txt', 'Importez vos propres vidéos depuis le Lecteur multimédia (bouton « Importer »). Elles sont lues localement, sans envoi sur Internet.') }),
    'Téléchargements': D({ 'installateur.pkg': F('pkg', null) }),
    'Corbeille': D({})
  });
}

const V = N.vfs = {
  root: null, TRASH,
  load(os) { this.root = N.storage.get('vfs', null) || seed(os); if (!this.root.ch.Corbeille) this.root.ch.Corbeille = D(); },
  reset(os) { this.root = seed(os); this.save(); N.emit('vfs', { all: true }); },
  _t: 0,
  save() { clearTimeout(this._t); this._t = setTimeout(() => N.storage.set('vfs', this.root), 200); },
  changed(...dirs) { this.save(); N.emit('vfs', { dirs }); },
  parts: p => String(p || '/').split('/').filter(Boolean),
  join: (dir, name) => (dir === '/' ? '' : dir.replace(/\/$/, '')) + '/' + name,
  dirname: p => { const a = V.parts(p); a.pop(); return '/' + a.join('/'); },
  basename: p => V.parts(p).pop() || '/',
  node(p) { return this.parts(p).reduce((n, k) => n && n.t === 'd' ? n.ch[k] : undefined, this.root); },
  exists(p) { return !!this.node(p); },
  isDir(p) { const n = this.node(p); return !!n && n.t === 'd'; },
  ls(p) { const n = this.node(p); if (!n || n.t !== 'd') return []; return Object.entries(n.ch).map(([name, node]) => ({ name, node, path: this.join(p, name) })).sort((a, b) => (a.node.t === b.node.t ? 0 : a.node.t === 'd' ? -1 : 1) || a.name.localeCompare(b.name, 'fr')); },
  display(name, node) { return node && node.k === 'lnk' ? name.replace(/\.lnk$/, '') : name.replace(/\.(img|aud|vid)$/, m => ({ '.img': '.png', '.aud': '.wav', '.vid': '.mp4' })[m]); },
  kindOf(name) { const e = (name.split('.').pop() || '').toLowerCase(); return { txt: 'txt', md: 'txt', img: 'img', png: 'img', jpg: 'img', aud: 'aud', vid: 'vid', lnk: 'lnk', pkg: 'pkg' }[e] || 'txt'; },
  typeLabel(node) { return node.t === 'd' ? 'Dossier' : { txt: 'Document texte', img: 'Image', aud: 'Audio', vid: 'Vidéo', lnk: 'Raccourci', pkg: 'Paquet' }[node.k] || 'Fichier'; },
  size(node) { if (!node) return 0; if (node.t === 'd') return Object.values(node.ch).reduce((a, n) => a + this.size(n), 0); const c = node.c; return typeof c === 'string' ? new Blob([c]).size : c && c.data ? Math.round(c.data.length * .75) : c && c.gen != null ? 48000 : 0; },
  fmtSize(b) { return b < 1024 ? b + ' o' : b < 1048576 ? (b / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Ko' : (b / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo'; },
  unique(dir, name) {
    const n = this.node(dir); if (!n.ch[name]) return name;
    const m = /^(.*?)(\.[^.]+)?$/.exec(name), base = m[1], ext = m[2] || ''; let i = 2;
    while (n.ch[`${base} (${i})${ext}`]) i++; return `${base} (${i})${ext}`;
  },
  validName(name) { if (!name || !name.trim()) throw new Error('Le nom ne peut pas être vide.'); if (/[\/\\:*?"<>|]/.test(name)) throw new Error('Caractères interdits : / \\ : * ? " < > |'); if (name.length > 80) throw new Error('Nom trop long (80 caractères max).'); return name.trim(); },
  mkdir(dir, name = 'Nouveau dossier') { const d = this.node(dir); if (!d || d.t !== 'd') throw new Error('Dossier introuvable'); const nm = this.unique(dir, this.validName(name)); d.ch[nm] = D(); d.m = now(); this.changed(dir); return this.join(dir, nm); },
  write(dir, name, kind, content, overwrite = true) { const d = this.node(dir); if (!d || d.t !== 'd') throw new Error('Dossier introuvable'); let nm = this.validName(name); if (!overwrite) nm = this.unique(dir, nm); d.ch[nm] = F(kind || this.kindOf(nm), content); d.m = now(); this.changed(dir); return this.join(dir, nm); },
  read(p) { const n = this.node(p); return n && n.t === 'f' ? n.c : null; },
  rename(p, newName) {
    const dir = this.dirname(p), old = this.basename(p), d = this.node(dir), n = d && d.ch[old]; if (!n) throw new Error('Élément introuvable');
    let nm = this.validName(newName); if (n.k === 'lnk' && !nm.endsWith('.lnk')) nm += '.lnk';
    if (n.k === 'img' && !/\.img$/.test(nm)) nm = nm.replace(/\.(png|jpg)$/i, '') + '.img';
    if (nm === old) return p; if (d.ch[nm]) throw new Error('Un élément porte déjà ce nom.');
    if (p === TRASH || ['/Bureau', '/Documents', '/Images', '/Musique', '/Vidéos', '/Téléchargements'].includes(p)) throw new Error('Ce dossier système ne peut pas être renommé.');
    const ch = {}; Object.keys(d.ch).forEach(k => { ch[k === old ? nm : k] = d.ch[k]; }); d.ch = ch; n.m = now(); this.changed(dir); N.emit('vfs:rename', { from: p, to: this.join(dir, nm) }); return this.join(dir, nm);
  },
  inside(p, dir) { return dir === p || dir.startsWith(p + '/'); },
  move(src, dstDir) {
    const n = this.node(src), dst = this.node(dstDir); if (!n || !dst || dst.t !== 'd') throw new Error('Destination invalide');
    if (this.dirname(src) === dstDir) return src;
    if (n.t === 'd' && this.inside(src, dstDir)) throw new Error('Impossible de déplacer un dossier dans lui-même.');
    if (this.parts(src).length === 1) throw new Error('Les dossiers système ne peuvent pas être déplacés.');
    const from = this.dirname(src), nm = this.unique(dstDir, this.basename(src));
    delete this.node(from).ch[this.basename(src)]; dst.ch[nm] = n; n.m = now(); this.changed(from, dstDir); return this.join(dstDir, nm);
  },
  copy(src, dstDir) { const n = this.node(src), dst = this.node(dstDir); if (!n || !dst || dst.t !== 'd') throw new Error('Destination invalide'); if (n.t === 'd' && this.inside(src, dstDir)) throw new Error('Impossible de copier un dossier dans lui-même.'); let nm = this.basename(src); if (dst.ch[nm]) nm = this.unique(dstDir, nm.replace(/(\.[^.]+)?$/, ' - copie$1')); dst.ch[nm] = JSON.parse(JSON.stringify(n)); this.changed(dstDir); return this.join(dstDir, nm); },
  /* suppression : vers la corbeille, ou définitive si déjà dans la corbeille */
  remove(p) {
    if (this.parts(p).length === 1) throw new Error('Les dossiers système ne peuvent pas être supprimés.');
    if (this.inside(TRASH, p)) return this.purge(p);
    const n = this.node(p); if (!n) return; n.o = this.dirname(p); n.dt = now();
    const from = this.dirname(p), nm = this.unique(TRASH, this.basename(p));
    delete this.node(from).ch[this.basename(p)]; this.node(TRASH).ch[nm] = n; this.changed(from, TRASH); N.sound.play('trash'); return this.join(TRASH, nm);
  },
  purge(p) { const from = this.dirname(p), d = this.node(from); if (!d) return; delete d.ch[this.basename(p)]; this.changed(from); },
  restore(p) { const n = this.node(p); if (!n) return; const to = n.o && this.isDir(n.o) ? n.o : '/Documents'; const nm = this.unique(to, this.basename(p)); delete this.node(TRASH).ch[this.basename(p)]; delete n.o; delete n.dt; this.node(to).ch[nm] = n; this.changed(TRASH, to); return this.join(to, nm); },
  emptyTrash() { this.node(TRASH).ch = {}; this.changed(TRASH); N.sound.play('trash'); },
  find(q, base = '/') { q = q.toLowerCase(); const out = []; const walk = p => this.ls(p).forEach(e => { if (this.display(e.name, e.node).toLowerCase().includes(q)) out.push(e); if (e.node.t === 'd') walk(e.path); }); walk(base); return out; },
  /* URL affichable pour une image du VFS */
  imgURL(node) { if (!node || !node.c) return ''; return node.c.data ? node.c.data : N.svgURL(N.art(node.c.gen, 800, 520)); },
  total() { return this.size(this.root); }
};
}
