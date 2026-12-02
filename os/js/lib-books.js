/* ==========================================================================
   Bibliothèque — livres : recherche mondiale, texte intégral, liseuse
   - Recherche : Open Library (40 M+ titres) puis Google Books en secours
   - Texte intégral : Project Gutenberg via Gutendex (domaine public)
     ou fichier personnel EPUB / TXT importé
   - Liseuse : double page, vraie animation de page qui tourne, marque-page,
     sommaire, taille du texte, papier / sépia / nuit, son de page
   ========================================================================== */
(() => {
const N = window.NOVA, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- réseau : passe par l'appli native si dispo (pas de blocage CORS) ---------- */
const NET = {
  async text(u) { const nat = window.rubbyNative; if (nat && nat.http) return nat.http(u, 'text'); const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); },
  async json(u) { return JSON.parse(await this.text(u)); },
  async blob(u) { const nat = window.rubbyNative; if (nat && nat.http) { const d = await nat.http(u, 'dataurl'); return (await fetch(d)).blob(); } const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }
};
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const sim = (a, b) => { const A = new Set(norm(a).split(' ').filter(w => w.length > 2)), B = new Set(norm(b).split(' ').filter(w => w.length > 2)); if (!A.size || !B.size) return 0; let n = 0; A.forEach(w => B.has(w) && n++); return n / Math.max(A.size, B.size); };

/* ---------- recherche de livres ---------- */
/* numéro de tome dans un titre : « Tome 12 », « T.12 », « Vol. 12 », « #12 », « n°12 », « One Piece 12 » */
const volOf = t => { const m = /(?:tome|t\.|vol(?:ume)?\.?|livre|book|n°|no\.?|#)\s*(\d{1,4})\b/i.exec(t) || /\b(\d{1,4})\s*$/.exec(String(t).replace(/\s*[—–-].*$/, '')); return m ? +m[1] : null; };
const seriesOf = t => norm(String(t).replace(/[—–:(,].*$/, '').replace(/(?:tome|t\.|vol(?:ume)?\.?|livre|book|n°|no\.?|#)\s*\d+.*$/i, '').replace(/\b\d{1,4}\s*$/, ''));
async function searchOL(q, page = 1) {
  const j = await NET.json(`https://openlibrary.org/search.json?limit=50&page=${page}&fields=key,title,subtitle,author_name,first_publish_year,cover_i,isbn,number_of_pages_median,language,edition_key,publisher&q=` + encodeURIComponent(q));
  return (j.docs || []).map(d => ({ src: 'Open Library', key: d.key, title: d.title + (d.subtitle && !d.title.includes(d.subtitle) ? ' — ' + d.subtitle : ''), author: (d.author_name || []).slice(0, 2).join(', '), year: d.first_publish_year || '', pages: d.number_of_pages_median || 0,
    cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '', thumb: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '', isbn: (d.isbn || [])[0] || '', lang: (d.language || []).slice(0, 3).join(', '), publisher: (d.publisher || [])[0] || '' }));
}
async function searchGB(q, start = 0, lang = '') {
  const j = await NET.json(`https://www.googleapis.com/books/v1/volumes?maxResults=40&startIndex=${start}&printType=books${lang ? '&langRestrict=' + lang : ''}&q=` + encodeURIComponent(q));
  return (j.items || []).map(it => { const v = it.volumeInfo || {}, im = v.imageLinks || {}; const c = (im.thumbnail || im.smallThumbnail || '').replace(/^http:/, 'https:').replace('&edge=curl', '');
    return { src: 'Google Books', key: it.id, title: v.title + (v.subtitle ? ' — ' + v.subtitle : ''), author: (v.authors || []).slice(0, 2).join(', '), year: (v.publishedDate || '').slice(0, 4), pages: v.pageCount || 0, cover: c ? c.replace('zoom=1', 'zoom=2') : '', thumb: c, isbn: ((v.industryIdentifiers || []).find(x => /13/.test(x.type)) || {}).identifier || '', lang: v.language || '', publisher: v.publisher || '' }; });
}
/* recherche large : Open Library + Google Books (français et toutes langues), plusieurs pages */
async function searchBooks(q, more = 0) {
  const jobs = [searchOL(q, 1 + more), searchGB(q, more * 40, 'fr'), searchGB(q, more * 40)];
  const res = await Promise.allSettled(jobs), out = []; let err = null;
  res.forEach(r => r.status === 'fulfilled' ? out.push(...r.value) : (err = err || r.reason));
  if (!out.length && err) throw err;
  return dedupe(out);
}
/* on ne fusionne que les vrais doublons : même ISBN, ou même titre + même tome + même auteur */
function dedupe(list) {
  const seen = new Map();
  for (const b of list) { b.vol = volOf(b.title); b.series = seriesOf(b.title);
    const k = b.isbn ? 'i' + b.isbn : norm(b.title) + '|' + (b.vol ?? '') + '|' + norm(b.author).split(' ')[0];
    const o = seen.get(k); if (!o) seen.set(k, b); else if (!o.cover && b.cover) seen.set(k, Object.assign(b, { pages: b.pages || o.pages })); }
  return [...seen.values()].sort((a, b) => (!!b.cover - !!a.cover));
}
/* toute une série : on parcourt plusieurs pages et on garde un exemplaire par tome, dans l'ordre */
async function seriesBooks(base, author, onProgress) {
  const q = base + (author ? ' ' + author.split(',')[0] : ''), target = norm(base), byVol = new Map();
  const take = list => { for (const b of list) { const v = volOf(b.title); if (v == null || seriesOf(b.title) !== target) continue; const o = byVol.get(v); if (!o || (!o.cover && b.cover) || (o.lang !== 'fr' && /fr/.test(b.lang) && b.cover)) byVol.set(v, b); } };
  for (let p = 0; p < 6; p++) {
    const r = await Promise.allSettled([searchGB(q, p * 40, 'fr'), searchGB(base + ' tome', p * 40, 'fr'), p < 3 ? searchOL(q, p + 1) : Promise.resolve([])]);
    const got = r.flatMap(x => x.status === 'fulfilled' ? x.value : []); take(got); onProgress && onProgress(byVol.size);
    if (!got.length) break;
  }
  return [...byVol.entries()].sort((a, b) => a[0] - b[0]).map(([v, b]) => Object.assign(b, { vol: v }));
}
/* domaine public : Gutendex (Project Gutenberg) */
async function findFullText(title, author) {
  const j = await NET.json('https://gutendex.com/books/?search=' + encodeURIComponent((title + ' ' + (author || '').split(',')[0]).trim()));
  const best = (j.results || []).map(b => ({ b, s: sim(b.title, title) * 2 + (author ? sim((b.authors || []).map(a => a.name).join(' '), author) : 0) })).filter(x => x.s >= 1).sort((a, b) => b.s - a.s)[0];
  if (!best) return null; const f = best.b.formats || {};
  const url = f['text/plain; charset=utf-8'] || f['text/plain; charset=us-ascii'] || f['text/plain'] || Object.entries(f).find(([k]) => k.startsWith('text/plain'))?.[1];
  return url ? { id: best.b.id, title: best.b.title, url, lang: (best.b.languages || []).join(',') } : null;
}
/* nettoyage d'un texte Gutenberg → paragraphes */
function cleanGutenberg(t) {
  t = t.replace(/\r/g, '');
  const s = t.search(/\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/i); if (s >= 0) t = t.slice(t.indexOf('\n', s) + 1);
  const e = t.search(/\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG/i); if (e >= 0) t = t.slice(0, e);
  return toParas(t);
}
const toParas = t => t.replace(/\r/g, '').split(/\n\s*\n+/).map(p => p.replace(/\s*\n\s*/g, ' ').replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n\n');
/* fichier perso : EPUB / TXT / HTML */
async function readFileText(file) {
  const n = file.name.toLowerCase();
  if (n.endsWith('.txt') || n.endsWith('.md')) return toParas(await file.text());
  if (n.endsWith('.html') || n.endsWith('.htm')) return htmlText(await file.text());
  if (n.endsWith('.epub')) {
    if (!window.JSZip) throw new Error('JSZip manquant');
    const z = await JSZip.loadAsync(file), cont = await z.file('META-INF/container.xml').async('text');
    const opfPath = /full-path="([^"]+)"/.exec(cont)[1], base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
    const opf = new DOMParser().parseFromString(await z.file(opfPath).async('text'), 'application/xml');
    const man = {}; opf.querySelectorAll('manifest item').forEach(i => man[i.getAttribute('id')] = i.getAttribute('href'));
    const parts = []; for (const r of opf.querySelectorAll('spine itemref')) { const h = man[r.getAttribute('idref')]; if (!h) continue; const f = z.file(decodeURIComponent(base + h)); if (f) parts.push(htmlText(await f.async('text'))); }
    return parts.filter(Boolean).join('\n\n');
  }
  throw new Error('Format non pris en charge (EPUB, TXT ou HTML)');
}
function htmlText(h) {
  const d = new DOMParser().parseFromString(h, 'text/html'); d.querySelectorAll('script,style,nav').forEach(x => x.remove());
  const out = []; d.body && d.body.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,pre,div:not(:has(p,div,h1,h2,h3,li))').forEach(el => { const t = el.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push(t); });
  return out.join('\n\n');
}
/* sommaire : lignes courtes qui ressemblent à des titres de chapitres */
function chapters(text) {
  const out = [], re = /(^|\n\n)((?:CHAPITRE|Chapitre|CHAPTER|Chapter|LIVRE|Livre|PARTIE|Partie|BOOK|PART|ACTE|Acte|SCÈNE|Scène)\b[^\n]{0,70}|[IVXLC]{1,7}\.?(?: [^\n]{0,60})?)(?=\n\n)/g; let m;
  while ((m = re.exec(text)) && out.length < 400) { const t = m[2].trim(); if (t.length < 80) out.push({ t, at: m.index + m[1].length }); }
  return out;
}

/* ---------- son de page (bruit filtré, rien de téléchargé) ---------- */
let AC = null;
function pageSound() {
  try { if (N.settings.get('sound.vol') === 0) return; AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const d = .32, b = AC.createBuffer(1, AC.sampleRate * d, AC.sampleRate), c = b.getChannelData(0);
    for (let i = 0; i < c.length; i++) { const t = i / c.length; c[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin(Math.PI * t), 1.6) * (1 - t * .5); }
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .6; g.gain.value = .16 * (N.settings.get('sound.vol') ?? 1);
    s.buffer = b; s.connect(f).connect(g).connect(AC.destination); s.start(); } catch (e) {}
}

/* ---------- liseuse ---------- */
function openReader(host, book, text, opts = {}) {
  const KEYP = 'lib.read.' + book.id, pref = Object.assign({ fs: 18, theme: 'papier', font: 'serif', sound: true }, N.storage.get('lib.readpref', {}));
  let pos = N.storage.get(KEYP, 0) || 0;
  const el = document.createElement('div'); el.className = 'lbr'; el.dataset.theme = pref.theme;
  el.innerHTML = `<header class="lbr-top"><button class="nv-ib" data-x title="Fermer (Échap)">${N.ic('x', 18)}</button><div class="lbr-ti"><b>${esc(book.name)}</b><small>${esc(book.author || '')}</small></div>
    <div class="lbr-tools"><button class="nv-btn sm" data-toc>Sommaire</button><button class="nv-btn sm" data-fs="-1">A−</button><button class="nv-btn sm" data-fs="1">A+</button>
    <select class="nv-in" data-theme>${[['papier', 'Papier'], ['sepia', 'Sépia'], ['nuit', 'Nuit']].map(([k, l]) => `<option value="${k}" ${pref.theme === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select class="nv-in" data-font>${[['serif', 'Classique'], ['sans', 'Moderne'], ['dys', 'Lisible']].map(([k, l]) => `<option value="${k}" ${pref.font === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <button class="nv-btn sm" data-snd title="Son des pages">${pref.sound ? '🔊' : '🔈'}</button></div></header>
    <div class="lbr-stage"><button class="lbr-nav prev" data-prev aria-label="Page précédente">‹</button>
      <div class="lbr-book"><div class="lbr-page left"><div class="lbr-run"></div><div class="lbr-txt"></div><div class="lbr-num"></div></div><div class="lbr-page right"><div class="lbr-run"></div><div class="lbr-txt"></div><div class="lbr-num"></div></div><i class="lbr-gutter"></i></div>
      <button class="lbr-nav next" data-next aria-label="Page suivante">›</button></div>
    <footer class="lbr-foot"><input type="range" min="0" max="1000" value="0" data-prog aria-label="Progression"><span data-pct></span></footer>
    <aside class="lbr-toc" hidden></aside><div class="lbr-meas lbr-page"><div class="lbr-txt"></div></div>`;
  host.appendChild(el);
  const $ = s => el.querySelector(s), meas = $('.lbr-meas .lbr-txt'), L = $('.lbr-page.left'), R = $('.lbr-page.right'), book3 = $('.lbr-book');
  const toc = chapters(text);
  let starts = [], two = true, busy = false;
  const applyPref = () => { el.dataset.theme = pref.theme; el.dataset.font = pref.font; el.style.setProperty('--fs', pref.fs + 'px'); N.storage.set('lib.readpref', pref); };
  const html = (a, b) => text.slice(a, b).split('\n\n').map((p, i) => `<p${i === 0 && a > 0 && text[a - 1] !== '\n' ? ' class="cont"' : ''}>${esc(p)}</p>`).join('');
  /* combien de caractères tiennent sur une page à partir de "a" (recherche binaire) */
  function fit(a) {
    if (a >= text.length) return a; const box = meas; let lo = a + 1, hi = Math.min(text.length, a + 6000), best = lo;
    box.innerHTML = html(a, hi); if (box.scrollHeight <= box.clientHeight + 1) return hi;
    while (lo <= hi) { const mid = (lo + hi) >> 1; box.innerHTML = html(a, mid); if (box.scrollHeight <= box.clientHeight + 1) { best = mid; lo = mid + 1; } else hi = mid - 1; }
    /* coupe proprement sur un espace */
    const sp = text.lastIndexOf(' ', best), nl = text.lastIndexOf('\n', best); const cut = Math.max(sp, nl); return cut > a + 20 ? cut + 1 : best;
  }
  /* pages calculées à la demande à partir d'un point d'ancrage */
  let anchor = 0;
  function pageAt(i) { while (starts.length <= i + 1) { const last = starts[starts.length - 1]; if (last >= text.length) break; starts.push(fit(last)); } return starts[i]; }
  function relayout(atChar) {
    two = el.clientWidth > 860; el.classList.toggle('one', !two);
    const tb = L.querySelector('.lbr-txt'); meas.parentElement.style.width = tb.clientWidth + 'px'; meas.parentElement.style.height = tb.clientHeight + 'px'; meas.style.height = tb.clientHeight + 'px';
    /* recale au début du paragraphe pour un découpage stable */
    let a = Math.max(0, Math.min(text.length - 1, atChar)); const pb = text.lastIndexOf('\n\n', a); a = pb < 0 ? 0 : pb + 2; anchor = a; starts = [a]; cur = 0; draw();
  }
  let cur = 0; /* index de la page de gauche (ou unique) dans starts */
  const estTotal = () => { const n = Math.max(1, starts.length - 1), per = (starts[starts.length - 1] - starts[0]) / n || 1400; return Math.max(1, Math.round(text.length / per)); };
  const pageNo = c => Math.round(c / ((starts[starts.length - 1] - starts[0]) / Math.max(1, starts.length - 1) || 1400)) + 1;
  function fill(page, i) {
    const a = pageAt(i), b = pageAt(i + 1);
    if (a === undefined || a >= text.length) { page.querySelector('.lbr-txt').innerHTML = i === cur + 1 || !two ? '<p class="lbr-end">— Fin —</p>' : ''; page.querySelector('.lbr-num').textContent = ''; page.querySelector('.lbr-run').textContent = ''; return; }
    page.querySelector('.lbr-txt').innerHTML = html(a, b ?? text.length); page.querySelector('.lbr-num').textContent = pageNo(a);
    const ch = toc.filter(c => c.at <= a).pop(); page.querySelector('.lbr-run').textContent = page === L || !two ? book.name : (ch ? ch.t : book.author || '');
  }
  function draw() {
    fill(L, cur); if (two) fill(R, cur + 1);
    pos = starts[cur]; N.storage.set(KEYP, pos);
    const p = pos / text.length; $('[data-prog]').value = Math.round(p * 1000); $('[data-pct]').textContent = `${Math.round(p * 100)} % · page ${pageNo(pos)} / ~${estTotal()}`;
    $('[data-prev]').disabled = pos <= 0; $('[data-next]').disabled = pageAt(cur + (two ? 2 : 1)) === undefined || pageAt(cur + (two ? 2 : 1)) >= text.length;
  }
  /* animation : une feuille se soulève et tourne autour de la reliure */
  function turn(dir) {
    if (busy) return; const step = two ? 2 : 1;
    if (dir > 0 && (pageAt(cur + step) === undefined || pageAt(cur + step) >= text.length)) return;
    if (dir < 0 && cur - step < 0) { if (starts[0] > 0) { const back = Math.max(0, starts[0] - 3000 * step); relayout(back); } return; }
    busy = true; pref.sound && pageSound();
    const leaf = document.createElement('div'); leaf.className = 'lbr-leaf ' + (dir > 0 ? 'fwd' : 'bwd') + (two ? '' : ' single');
    leaf.innerHTML = `<div class="lbr-page face front"><div class="lbr-run"></div><div class="lbr-txt"></div><div class="lbr-num"></div></div><div class="lbr-page face back"><div class="lbr-run"></div><div class="lbr-txt"></div><div class="lbr-num"></div></div><i class="lbr-shadow"></i>`;
    const F = leaf.querySelector('.front'), B = leaf.querySelector('.back');
    if (two) {
      if (dir > 0) { fill(F, cur + 1); fill(B, cur + 2); cur += 2; fill(R, cur + 1); }
      else { fill(F, cur); fill(B, cur - 1); cur -= 2; fill(L, cur); }
    } else { if (dir > 0) { fill(F, cur); cur += 1; fill(L, cur); } else { cur -= 1; fill(F, cur); } }
    book3.appendChild(leaf);
    requestAnimationFrame(() => requestAnimationFrame(() => leaf.classList.add('go')));
    const end = () => { leaf.remove(); busy = false; draw(); };
    leaf.addEventListener('transitionend', e => { if (e.propertyName === 'transform') end(); }, { once: false });
    setTimeout(() => { if (leaf.isConnected) end(); }, 1100);
  }
  function close() { el.classList.add('out'); window.removeEventListener('keydown', key, true); ro.disconnect(); setTimeout(() => el.remove(), 260); opts.onClose && opts.onClose(pos / text.length); }
  function key(e) { if (!el.isConnected) return; if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); turn(1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); e.stopPropagation(); turn(-1); } else if (e.key === 'Escape') { e.stopPropagation(); close(); } }
  window.addEventListener('keydown', key, true);
  el.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-x]')) return close();
    if (t.closest('[data-next]')) return turn(1);
    if (t.closest('[data-prev]')) return turn(-1);
    const f = t.closest('[data-fs]'); if (f) { pref.fs = Math.max(13, Math.min(30, pref.fs + +f.dataset.fs * 2)); applyPref(); return relayout(pos); }
    if (t.closest('[data-snd]')) { pref.sound = !pref.sound; t.closest('[data-snd]').textContent = pref.sound ? '🔊' : '🔈'; return applyPref(); }
    if (t.closest('[data-toc]')) { const a = $('.lbr-toc'); a.hidden = !a.hidden; a.innerHTML = `<h4>Sommaire</h4>${toc.length ? toc.map(c => `<button data-go="${c.at}">${esc(c.t)}</button>`).join('') : '<p class="nv-mut">Aucun chapitre détecté. Utilise la barre de progression en bas.</p>'}`; return; }
    const g = t.closest('[data-go]'); if (g) { $('.lbr-toc').hidden = true; return relayout(+g.dataset.go); }
    /* clic sur la page de droite = suivante, gauche = précédente */
    if (!t.closest('.lbr-toc') && t.closest('.lbr-page.right')) return turn(1);
    if (!t.closest('.lbr-toc') && t.closest('.lbr-page.left')) return two ? turn(-1) : turn(e.offsetX > L.clientWidth / 2 ? 1 : -1);
  });
  $('[data-theme]').addEventListener('change', e => { pref.theme = e.target.value; applyPref(); });
  $('[data-font]').addEventListener('change', e => { pref.font = e.target.value; applyPref(); relayout(pos); });
  $('[data-prog]').addEventListener('change', e => relayout(Math.round(e.target.value / 1000 * text.length)));
  /* glisser du doigt / souris pour tourner */
  let sx = null; book3.addEventListener('pointerdown', e => sx = e.clientX); book3.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 60) turn(e.clientX < sx ? 1 : -1); sx = null; });
  let lw = 0; const ro = new ResizeObserver(() => { const w = el.clientWidth + el.clientHeight * 3; if (Math.abs(w - lw) > 40) { lw = w; relayout(pos); } }); ro.observe(el);
  applyPref(); requestAnimationFrame(() => { el.classList.add('on'); relayout(pos); });
  return { close };
}

N.libBooks = { NET, searchBooks, seriesBooks, volOf, seriesOf, findFullText, cleanGutenberg, readFileText, openReader, norm };
})();
