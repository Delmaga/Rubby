/* ==========================================================================
   RUBBY OS — « Ce PC » : les vrais fichiers de l'ordinateur
   • Ouvrir un dossier (API File System Access : lecture ET écriture, Chrome /
     Edge, quand la page n'est pas dans un cadre protégé).
   • Sinon : importer un dossier ou des fichiers (lecture seule, copie de session).
   • Glisser-déposer depuis l'ordinateur dans l'Explorateur ou sur le bureau.
   Les dossiers montés vivent sous /Ce PC et ne sont jamais copiés dans le
   stockage du navigateur.
   ========================================================================== */
{
const N = window.NOVA, esc = N.esc, V = N.vfs;
const ROOT = 'Ce PC', RP = '/' + ROOT;
const TEXT = /\.(txt|md|csv|json|js|ts|jsx|tsx|html?|css|xml|ya?ml|ini|cfg|conf|log|py|java|c|cpp|h|cs|php|rb|go|rs|sh|bat|ps1|sql|toml|env|gitignore|lua|kt|swift|vue|svelte)$/i;
const IMG = /\.(png|jpe?g|gif|webp|bmp|svg|ico|avif)$/i, AUD = /\.(mp3|wav|ogg|m4a|flac|aac|opus)$/i, VID = /\.(mp4|webm|mov|mkv|m4v|ogv)$/i;
const MAXTEXT = 2 * 1024 * 1024, MAXFILES = 4000;
const mounts = {}; // nom → { handle (dossier), writable, files: Map chemin → FileSystemFileHandle | File }
const canPick = () => 'showDirectoryPicker' in window && (() => { try { return window.self === window.top; } catch (e) { return false; } })();
const D = () => ({ t: 'd', ch: {}, m: Date.now() });

/* le dossier « Ce PC » n'est jamais enregistré */
const baseSave = V.save.bind(V);
V.save = function () { clearTimeout(this._t); this._t = setTimeout(() => { const r = this.root, pc = r.ch[ROOT]; delete r.ch[ROOT]; try { N.storage.set('vfs', r); } finally { if (pc) r.ch[ROOT] = pc; } }, 200); };
const ensure = () => { if (V.root && !V.root.ch[ROOT]) V.root.ch[ROOT] = D(); };
const baseLoad = V.load.bind(V); V.load = os => { baseLoad(os); ensure(); };
const baseReset = V.reset.bind(V); V.reset = os => { baseReset(os); ensure(); };
ensure();

const kind = n => IMG.test(n) ? 'img' : AUD.test(n) ? 'aud' : VID.test(n) ? 'vid' : TEXT.test(n) ? 'txt' : 'bin';
async function nodeFor(file, name) {
  const k = kind(name), n = { t: 'f', k: k === 'bin' ? 'pkg' : k, m: file.lastModified || Date.now(), real: true, sz: file.size };
  if (k === 'txt' && file.size <= MAXTEXT) n.c = await file.text();
  else if (k === 'txt') { n.c = '(Fichier trop volumineux pour être affiché ici : ' + V.fmtSize(file.size) + ')'; n.ro = true; }
  else if (k === 'img') n.c = { data: URL.createObjectURL(file) };
  else if (k === 'aud' || k === 'vid') n.c = { url: URL.createObjectURL(file), name };
  else n.c = { bin: true, type: file.type || 'Fichier', url: URL.createObjectURL(file) };
  return n;
}
/* taille : fichiers réels */
const baseSize = V.size.bind(V);
V.size = n => n && n.t === 'f' && n.real ? n.sz || 0 : baseSize(n);

/* ---------- montage via File System Access ---------- */
async function readDir(dh, node, rel, m, count) {
  for await (const [name, h] of dh.entries()) {
    if (count.n > MAXFILES) { count.cut = true; return; }
    if (h.kind === 'directory') { if (name.startsWith('.') || name === 'node_modules') continue; const sub = D(); node.ch[name] = sub; await readDir(h, sub, rel + '/' + name, m, count); }
    else { count.n++; try { const f = await h.getFile(); node.ch[name] = await nodeFor(f, name); m.files.set(rel + '/' + name, h); } catch (e) {} }
  }
}
async function openFolder() {
  if (!canPick()) return importFolder();
  let dh; try { dh = await window.showDirectoryPicker({ mode: 'readwrite' }); } catch (e) { if (e.name === 'AbortError') return; return importFolder(); }
  const name = V.unique(RP, dh.name), node = D(), m = mounts[name] = { handle: dh, writable: true, files: new Map() }, count = { n: 0 };
  N.notify({ title: 'Lecture de « ' + dh.name + ' »…', body: 'Rubby OS parcourt le dossier.', app: 'files' });
  await readDir(dh, node, '', m, count); V.node(RP).ch[name] = node; V.changed(RP);
  N.notify({ title: '« ' + dh.name + ' » est ouvert', body: `${count.n} fichier(s)${count.cut ? ' (limite de ' + MAXFILES + ' atteinte)' : ''}. Les modifications des fichiers texte sont enregistrées sur ton PC.`, app: 'files' });
  N.launch('files', { path: RP + '/' + name });
}
/* ---------- import (lecture seule) ---------- */
function pickInput(dir) {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; if (dir) i.webkitdirectory = true; i.style.display = 'none'; document.body.appendChild(i); i.onchange = () => { res([...i.files]); i.remove(); }; i.addEventListener('cancel', () => { res([]); i.remove(); }); i.click(); });
}
async function addFiles(files, label) {
  if (!files.length) return; const name = V.unique(RP, label), node = D(); mounts[name] = { writable: false, files: new Map() }; let n = 0;
  for (const f of files.slice(0, MAXFILES)) {
    const parts = (f.webkitRelativePath || f.name).split('/'); if (f.webkitRelativePath) parts.shift();
    let cur = node; parts.slice(0, -1).forEach(p => { cur = cur.ch[p] = cur.ch[p] || D(); });
    cur.ch[parts[parts.length - 1]] = await nodeFor(f, f.name); n++;
  }
  V.node(RP).ch[name] = node; V.changed(RP);
  N.notify({ title: '« ' + name + ' » ajouté à Ce PC', body: `${n} fichier(s) en lecture seule pour cette session.${canPick() ? '' : ' Pour modifier les vrais fichiers, utilise la version locale de Rubby OS dans Chrome ou Edge.'}`, app: 'files' });
  N.launch('files', { path: RP + '/' + name });
}
async function importFolder() { const fs = await pickInput(true); if (fs.length) addFiles(fs, (fs[0].webkitRelativePath || 'Dossier').split('/')[0]); }
async function importFiles() { const fs = await pickInput(false); if (fs.length) addFiles(fs, 'Fichiers importés'); }

/* ---------- écriture sur le disque ---------- */
const mountOf = p => { const ps = V.parts(p); if (ps[0] !== ROOT || !ps[1]) return null; const m = mounts[ps[1]]; return m ? { m, rel: '/' + ps.slice(2).join('/'), name: ps[1] } : null; };
async function dirHandle(m, relDir, create) { let h = m.handle; for (const p of V.parts(relDir)) h = await h.getDirectoryHandle(p, { create }); return h; }
async function writeReal(p, text) {
  const mo = mountOf(p); if (!mo || !mo.m.writable) return;
  try { const dh = await dirHandle(mo.m, V.dirname(mo.rel), true), fh = await dh.getFileHandle(V.basename(p), { create: true }), w = await fh.createWritable(); await w.write(text); await w.close(); mo.m.files.set(mo.rel, fh); }
  catch (e) { N.notify({ title: 'Enregistrement sur le PC impossible', body: e.message, app: 'files' }); }
}
const baseWrite = V.write.bind(V);
V.write = (dir, name, k, content, ow) => {
  const mo = mountOf(V.join(dir, name)); if (mo && !mo.m.writable) throw new Error('Ce dossier est en lecture seule (import). Ouvre-le avec « Ouvrir un dossier » dans Chrome ou Edge pour le modifier.');
  const p = baseWrite(dir, name, k, content, ow); if (mo && typeof content === 'string') writeReal(p, content); return p;
};
const baseMkdir = V.mkdir.bind(V);
V.mkdir = (dir, name) => { const mo = mountOf(V.join(dir, 'x')); if (mo && !mo.m.writable) throw new Error('Dossier en lecture seule.'); const p = baseMkdir(dir, name); if (mo) dirHandle(mo.m, mountOf(p).rel, true).catch(() => {}); return p; };
const baseRemove = V.remove.bind(V);
V.remove = p => { const mo = mountOf(p); if (mo && V.parts(p).length > 2) { V.purge(p); N.notify({ title: 'Retiré de la vue', body: 'Par sécurité, Rubby OS web ne supprime jamais de fichier sur ton disque. Supprime-le depuis ton système si besoin.', app: 'files' }); return null; } if (mo && V.parts(p).length === 2) { delete mounts[mo.name]; V.purge(p); N.notify({ title: '« ' + mo.name + ' » fermé', app: 'files' }); return null; } return baseRemove(p); };

/* ---------- ouverture des fichiers réels ---------- */
const baseOpen = N.openPath;
N.openPath = p => {
  const n = V.node(p);
  if (n && n.real && (n.k === 'aud' || n.k === 'vid')) return N.launch('media', { url: n.c.url, name: V.basename(p), kind: n.k, sub: 'Ce PC' });
  if (n && n.real && n.c && n.c.bin && !/\.zip$/i.test(p)) return N.ui.dialog({ title: V.basename(p), html: `<p>Type : ${esc(n.c.type)} · ${V.fmtSize(n.sz || 0)}</p><p class="nv-mut">Rubby OS web ne peut pas exécuter ce type de fichier. La version installable ouvrira les programmes et documents avec la bonne application.</p>` });
  return baseOpen(p);
};

/* ---------- glisser-déposer depuis l'ordinateur ---------- */
async function dropInto(dir, files) {
  const mo = mountOf(V.join(dir, 'x'));
  if (mo && !mo.m.writable) return N.notify({ title: 'Dossier en lecture seule', app: 'files' });
  if (V.parts(dir)[0] === ROOT && !mo) return addFiles(files, 'Fichiers déposés');
  let ok = 0;
  for (const f of files) {
    const k = kind(f.name);
    try {
      if (k === 'txt' && f.size < 512 * 1024) { V.write(dir, f.name, 'txt', await f.text(), false); ok++; }
      else if (k === 'img' && f.size < 15e6) { const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => { const s = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); r(c.toDataURL('image/jpeg', .85)); }; im.onerror = () => r(null); im.src = fr.result; }; fr.readAsDataURL(f); }); if (url) { V.write(dir, f.name.replace(/\.[^.]+$/, '') + '.img', 'img', { data: url }, false); ok++; } }
      else { if (!V.node(RP).ch['Fichiers déposés']) V.node(RP).ch['Fichiers déposés'] = D(); V.node(RP + '/Fichiers déposés').ch[V.unique(RP + '/Fichiers déposés', f.name)] = await nodeFor(f, f.name); ok++; }
    } catch (e) { N.notify({ title: 'Import impossible : ' + f.name, body: e.message }); }
  }
  V.changed(dir, RP); if (ok) N.notify({ title: ok + ' fichier(s) ajouté(s)', body: 'Les fichiers lourds (vidéos, programmes) sont rangés dans Ce PC › Fichiers déposés pour cette session.', app: 'files' });
}
document.addEventListener('dragover', e => { if (!document.getElementById('nvScreen') || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }, true);
document.addEventListener('drop', e => {
  if (!document.getElementById('nvScreen') || !e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation();
  const z = e.target.closest && e.target.closest('[data-drop-dir]'), dir = z ? z.dataset.dropDir : '/Bureau';
  dropInto(V.isDir(dir) ? dir : '/Bureau', [...e.dataTransfer.files]);
}, true);

/* ---------- interface dans l'Explorateur ---------- */
N.pc = {
  mounts,
  sideHTML: path => `<h6>Ce PC</h6><button data-go="${RP}" data-drop-dir="${RP}" aria-current="${path === RP}">${N.ic('monitor')}Ce PC</button>${Object.keys(V.node(RP) ? V.node(RP).ch : {}).map(n => `<button data-go="${esc(RP + '/' + n)}" data-drop-dir="${esc(RP + '/' + n)}" aria-current="${path === RP + '/' + n}">${N.ic('folder')}${esc(n)}${mounts[n] && mounts[n].writable ? ' ✎' : ''}</button>`).join('')}<button data-pc="open">${N.ic('plus')}Ouvrir un dossier…</button><button data-pc="files">${N.ic('upload')}Importer des fichiers…</button>`,
  open: openFolder, importFiles, importFolder, canPick
};
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-pc]'); if (!b) return; e.stopPropagation(); if (b.dataset.pc === 'open') openFolder(); else importFiles(); }, true);
/* page d'accueil de Ce PC */
N.on('vfs', () => {});
const baseLs = V.ls.bind(V);
V.ls = p => baseLs(p);
}
