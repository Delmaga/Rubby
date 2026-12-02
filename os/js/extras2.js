/* ==========================================================================
   RUBBY OS — archives ZIP, téléchargement vers le PC, écrans multiples
   ========================================================================== */
{
const N = window.NOVA, esc = N.esc, V = N.vfs;
const framed = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const TXT = /\.(txt|md|csv|json|js|ts|jsx|tsx|html?|css|xml|ya?ml|ini|cfg|log|py|java|c|cpp|h|cs|php|rb|go|rs|sh|bat|ps1|sql|toml|rdp|svg)$/i, IMG = /\.(png|jpe?g|gif|webp|bmp)$/i;
const isZip = p => /\.zip$/i.test(p);
const b64 = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); };
async function bytesOf(n) {
  if (!n || n.t !== 'f') return null;
  if (typeof n.c === 'string') return new TextEncoder().encode(n.c);
  const c = n.c || {};
  if (c.zip) return Uint8Array.from(atob(c.zip), ch => ch.charCodeAt(0));
  const url = c.data || c.url; if (url) { const r = await fetch(url); return new Uint8Array(await r.arrayBuffer()); }
  return null;
}
const outName = (p, n) => { let nm = V.basename(p); if (n.k === 'img' && /\.img$/.test(nm)) nm = nm.replace(/\.img$/, '.jpg'); return nm; };
async function compress(path) {
  if (!window.JSZip) return N.notify({ title: 'ZIP indisponible', body: 'La bibliothèque ZIP n’a pas pu se charger.' });
  const zip = new window.JSZip(), n = V.node(path); let count = 0;
  const add = async (p, folder) => { const x = V.node(p); if (x.t === 'd') { const f = folder.folder(V.basename(p)); for (const e of V.ls(p)) await add(e.path, f); } else { const b = await bytesOf(x); if (b) { folder.file(outName(p, x), b); count++; } } };
  N.notify({ title: 'Compression…', body: V.basename(path), app: 'files' });
  if (n.t === 'd') for (const e of V.ls(path)) await add(e.path, zip); else await add(path, zip);
  const data = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  const dir = V.dirname(path), name = V.basename(path).replace(/\.(img|txt|aud|vid)$/, '') + '.zip';
  try { if (data.length > 2.5e6) throw new Error('big'); V.write(dir, name, 'pkg', { zip: b64(data), size: data.length }, false); }
  catch (e) { const url = URL.createObjectURL(new Blob([data], { type: 'application/zip' })); const RP = '/Ce PC'; if (!V.node(RP + '/Archives')) V.node(RP).ch['Archives'] = { t: 'd', ch: {}, m: Date.now() }; V.node(RP + '/Archives').ch[V.unique(RP + '/Archives', name)] = { t: 'f', k: 'pkg', c: { bin: true, type: 'Archive ZIP', url }, real: true, sz: data.length, m: Date.now() }; V.changed(RP + '/Archives'); }
  N.notify({ title: 'Archive créée : ' + name, body: `${count} fichier(s) · ${V.fmtSize(data.length)}`, app: 'files' });
}
async function extract(path) {
  if (!window.JSZip) return; const n = V.node(path), b = await bytesOf(n); if (!b) return N.notify({ title: 'Archive illisible' });
  let zip; try { zip = await window.JSZip.loadAsync(b); } catch (e) { return N.notify({ title: 'Ce fichier n’est pas un ZIP valide', body: e.message }); }
  let dir = V.dirname(path); try { V.mkdir(dir, 'x'); V.purge(V.join(dir, 'x')); } catch (e) { dir = '/Documents'; }
  const root = V.mkdir(dir, V.basename(path).replace(/\.zip$/i, '')); let count = 0;
  for (const [name, f] of Object.entries(zip.files)) {
    if (f.dir) continue; const parts = name.split('/').filter(Boolean); let cur = root;
    for (const p of parts.slice(0, -1)) { const nx = V.join(cur, p); if (!V.exists(nx)) V.mkdir(cur, p); cur = nx; }
    const fn = parts[parts.length - 1];
    if (TXT.test(fn)) V.write(cur, fn, 'txt', await f.async('string'));
    else if (IMG.test(fn)) { const d = await f.async('base64'), ext = fn.split('.').pop().toLowerCase(); V.write(cur, fn.replace(/\.[^.]+$/, '') + '.img', 'img', { data: `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${d}` }); }
    else if (isZip(fn)) V.write(cur, fn, 'pkg', { zip: await f.async('base64') });
    else { const u = URL.createObjectURL(await f.async('blob')); V.node(cur).ch[V.unique(cur, fn)] = { t: 'f', k: 'pkg', c: { bin: true, type: 'Fichier', url: u }, real: true, m: Date.now() }; }
    count++;
  }
  V.changed(dir, root); N.notify({ title: count + ' fichier(s) extrait(s)', body: root, app: 'files' }); N.launch('files', { path: root });
}
async function download(path) {
  const n = V.node(path), b = await bytesOf(n); if (!b) return;
  if (framed) return N.notify({ title: 'Téléchargement bloqué ici', body: 'L’aperçu Claude interdit les téléchargements. Dans la version locale de Rubby OS, le fichier s’enregistre sur ton PC.' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b])); a.download = outName(path, n); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const baseMenu = N.shell.itemMenu;
N.shell.itemMenu = (path, el, opts) => {
  const items = baseMenu(path, el, opts), n = V.node(path); if (!n || V.parts(path).length < 2 || V.inside(V.TRASH, path)) return items;
  const extra = [];
  if (isZip(path)) extra.push({ l: 'Extraire tout…', ic: 'folder', f: () => extract(path) });
  extra.push({ l: 'Compresser dans un dossier ZIP', ic: 'box', f: () => compress(path) });
  if (n.t === 'f' && typeof n.c === 'string') extra.push({ l: 'Ouvrir avec Rubby Code', ic: 'term', f: () => N.launch('code', { root: V.dirname(path) }) });
  if (n.t === 'f') extra.push({ l: 'Télécharger sur mon PC', ic: 'upload', f: () => download(path) });
  const i = items.findIndex(x => x && x.l === 'Propriétés'); items.splice(i > 0 ? i - 1 : items.length, 0, '-', ...extra);
  return items;
};
/* ouvrir un .zip = proposer l'extraction */
const baseOpen = N.openPath;
N.openPath = p => { if (/\.(js|mjs|ts|tsx|jsx|html?|css|scss|json|py|java|c|cpp|cs|php|go|rs|sh|sql|xml|ya?ml|lua|kt|swift)$/i.test(p) && typeof V.read(p) === 'string') return N.launch('code', { root: V.dirname(p), open: p }); if (isZip(p)) return N.ui.confirm('Archive ZIP', `Extraire « ${V.basename(p)} » dans un nouveau dossier ?`, 'Extraire').then(ok => ok && extract(p)); return baseOpen(p); };
N.zip = { compress, extract };

/* ---------- écrans ---------- */
N.screens = {
  async detect() {
    const cur = `${screen.width} × ${screen.height}${devicePixelRatio > 1 ? ' (×' + devicePixelRatio.toFixed(2) + ')' : ''}`;
    let list = null, err = '';
    if ('getScreenDetails' in window) { try { const d = await window.getScreenDetails(); list = d.screens; } catch (e) { err = e.message; } }
    const html = list ? `<p>${list.length} écran(s) détecté(s) :</p>${list.map((s, i) => `<div class="nv-sr"><span><b>${esc(s.label || 'Écran ' + (i + 1))}</b><small>${s.width} × ${s.height}${s.isPrimary ? ' · principal' : ''}${s.isInternal ? ' · intégré' : ''}</small></span><button class="nv-btn" data-scr="${i}">Plein écran ici</button></div>`).join('')}<p class="nv-mut small">Un navigateur ne peut pas étendre une seule fenêtre sur deux écrans. La version installable de Rubby OS gérera plusieurs écrans comme un vrai bureau étendu (une barre par écran, fenêtres déplaçables de l’un à l’autre).</p>`
      : `<p>Écran actuel : <b>${cur}</b>${window.screen.isExtended ? ' · plusieurs écrans branchés' : ''}.</p><p class="nv-mut">${framed ? 'Dans l’aperçu Claude, la page n’a pas le droit de lister tes écrans.' : err ? 'Autorisation refusée : ' + esc(err) : 'Ce navigateur ne sait pas lister les écrans (utilise Chrome ou Edge).'} Rubby OS s’adapte déjà automatiquement à la taille et à la densité de ton écran. Dans la version locale ouverte avec Chrome ou Edge, tu peux choisir l’écran où l’afficher en plein écran. Le bureau étendu sur plusieurs écrans arrive avec la version installable.</p>`;
    N.ui.dialog({ title: 'Écrans', wide: true, html, onOpen: o => o.addEventListener('click', async e => { const b = e.target.closest('[data-scr]'); if (!b) return; try { await document.getElementById('osx').requestFullscreen({ screen: list[+b.dataset.scr] }); } catch (er) { N.notify({ title: 'Plein écran impossible', body: er.message }); } }) });
  }
};
}
