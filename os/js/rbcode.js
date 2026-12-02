/* ==========================================================================
   RUBBY CODE — éditeur de code façon Visual Studio Code
   Moteur : Monaco (l'éditeur de VS Code), embarqué dans Rubby OS.
   Explorateur (fichiers Rubby + Ce PC), onglets, coloration et complétion
   (JS/TS/HTML/CSS/JSON…), minimap, palette de commandes (F1), ouverture
   rapide (Ctrl+P), recherche globale, exécution (aperçu HTML, console JS,
   Markdown, JSON), terminal intégré, historique local (commits), réglages.
   ========================================================================== */
{
const N = window.NOVA, esc = N.esc, V = N.vfs;
const LANG = { js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', html: 'html', htm: 'html', css: 'css', scss: 'scss', less: 'less', json: 'json', md: 'markdown', py: 'python', java: 'java', c: 'c', h: 'c', cpp: 'cpp', cs: 'csharp', php: 'php', rb: 'ruby', go: 'go', rs: 'rust', sh: 'shell', bat: 'bat', ps1: 'powershell', sql: 'sql', xml: 'xml', yml: 'yaml', yaml: 'yaml', lua: 'lua', kt: 'kotlin', swift: 'swift', ini: 'ini', txt: 'plaintext', rdp: 'ini', csv: 'plaintext' };
const langOf = p => LANG[(p.split('.').pop() || '').toLowerCase()] || 'plaintext';
const LNAME = { javascript: 'JavaScript', typescript: 'TypeScript', html: 'HTML', css: 'CSS', json: 'JSON', markdown: 'Markdown', python: 'Python', plaintext: 'Texte brut' };
let monacoP = null;
function loadMonaco() {
  if (monacoP) return monacoP;
  monacoP = new Promise((res, rej) => {
    const base = new URL('lib/monaco/', location.href).href;
    window.MonacoEnvironment = { getWorkerUrl: () => URL.createObjectURL(new Blob([`self.MonacoEnvironment={baseUrl:'${base}'};importScripts('${base}vs/base/worker/workerMain.js');`], { type: 'text/javascript' })) };
    const s = document.createElement('script'); s.src = 'lib/monaco/vs/loader.js';
    s.onload = () => { try { window.require.config({ paths: { vs: base + 'vs' }, 'vs/nls': { availableLanguages: { '*': 'fr' } } }); window.require(['vs/editor/editor.main'], () => { defineThemes(window.monaco); res(window.monaco); }, rej); } catch (e) { rej(e); } };
    s.onerror = rej; document.head.appendChild(s); setTimeout(() => rej(new Error('délai dépassé')), 20000);
  });
  return monacoP;
}
function defineThemes(m) { m.editor.defineTheme('rubby', { base: 'vs-dark', inherit: true, rules: [{ token: 'keyword', foreground: 'ff5c8a' }, { token: 'string', foreground: 'f9c97a' }, { token: 'comment', foreground: '7f8aa3', fontStyle: 'italic' }, { token: 'number', foreground: 'c4a7ff' }], colors: { 'editor.background': '#15101a', 'editor.lineHighlightBackground': '#2a1625', 'editorCursor.foreground': '#ff3d6e', 'editor.selectionBackground': '#ff3d6e44' } }); }
const DEMO = { 'index.html': '<!DOCTYPE html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <title>Mon site</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Bonjour depuis Rubby Code 👋</h1>\n  <button id="btn">Clique-moi</button>\n  <p id="out"></p>\n  <script src="script.js"></script>\n</body>\n</html>\n', 'style.css': 'body {\n  font-family: system-ui, sans-serif;\n  background: #15101a;\n  color: #fff;\n  display: grid;\n  place-items: center;\n  height: 100vh;\n  margin: 0;\n}\n\nbutton {\n  padding: 12px 24px;\n  border: 0;\n  border-radius: 99px;\n  background: #ff3d6e;\n  color: #fff;\n  font-size: 16px;\n  cursor: pointer;\n}\n', 'script.js': "let n = 0;\ndocument.getElementById('btn').addEventListener('click', () => {\n  n++;\n  document.getElementById('out').textContent = `Tu as cliqué ${n} fois.`;\n  console.log('clic', n);\n});\n", 'README.md': '# Mon site\n\nProjet d’exemple créé par **Rubby Code**.\n\n- `index.html` : la page\n- `style.css` : le style\n- `script.js` : le comportement\n\nAppuie sur **Exécuter** (Ctrl+F5) pour voir l’aperçu.\n' };
function ensureDemo() { const root = '/Documents/Projets'; if (!V.isDir(root)) V.mkdir('/Documents', 'Projets'); if (!V.exists(root + '/mon-site')) { V.mkdir(root, 'mon-site'); Object.entries(DEMO).forEach(([n, c]) => V.write(root + '/mon-site', n, 'txt', c)); } return root + '/mon-site'; }

N.mountCode = (host, win, args = {}) => {
  const S = Object.assign({ theme: 'vs-dark', minimap: true, wrap: 'off', size: 14, tab: 2, autosave: false, fmt: false }, N.storage.get('codeset', {}));
  let roots = (N.storage.get('coderoots', null) || [N.storage.get('coderoot', null) || ensureDemo()]).filter(p => V.isDir(p)); if (args.root && V.isDir(args.root) && !roots.includes(args.root)) roots.unshift(args.root); if (!roots.length) roots = [ensureDemo()]; let root = args.root && V.isDir(args.root) ? args.root : roots[0], selDir = root; const saveRoots = () => N.storage.set('coderoots', roots);
  let side = 'explorer', panel = N.storage.get('codepanel', 'term'), panelOn = true, tabs = [], active = null, ed = null, monaco = null, open = new Set(roots), sq = '', termWin = null;
  host.innerHTML = `<div class="vc"><nav class="vc-act">${[['explorer', 'folder', 'Explorateur (Ctrl+Maj+E)'], ['search', 'search', 'Rechercher (Ctrl+Maj+F)'], ['git', 'reload', 'Historique local'], ['run', 'play', 'Exécuter (Ctrl+F5)'], ['ext', 'apps', 'Extensions et réglages']].map(([k, ic, t]) => `<button data-side="${k}" title="${t}" aria-label="${t}">${N.ic(ic)}</button>`).join('')}<span style="flex:1"></span><button data-act="palette" title="Palette de commandes (F1)" aria-label="Palette de commandes">${N.ic('term')}</button></nav>
    <aside class="vc-side"></aside><div class="vc-main"><div class="vc-tabs"></div><div class="vc-crumb"></div><div class="vc-ed"><div class="vc-load"><i class="nv-spin"></i> Chargement de l’éditeur…</div></div><div class="vc-panel"><div class="vc-ptabs">${[['term', 'TERMINAL'], ['out', 'SORTIE'], ['prev', 'APERÇU'], ['prob', 'PROBLÈMES']].map(([k, l]) => `<button data-panel="${k}">${l}</button>`).join('')}<span style="flex:1"></span><button data-act="panel" title="Masquer le panneau (Ctrl+ù)">✕</button></div><div class="vc-pbody"><div data-p="term"></div><pre data-p="out"></pre><div data-p="prev"><p class="vc-mut">Ouvre un fichier .html ou .md puis clique Exécuter.</p></div><div data-p="prob"></div></div></div></div>
    <footer class="vc-status"></footer></div>`;
  const $ = s => host.querySelector(s), sideEl = $('.vc-side');
  const log = (t, c = '') => { const o = $('[data-p="out"]'); const d = document.createElement('div'); d.className = c; d.textContent = t; o.appendChild(d); o.scrollTop = o.scrollHeight; };
  const tabOf = p => tabs.find(t => t.path === p);
  const nameOf = p => V.basename(p);
  const iconOf = p => { const e = (p.split('.').pop() || '').toLowerCase(); const C = { js: ['JS', '#f7df1e', '#000'], ts: ['TS', '#3178c6'], html: ['<>', '#e34c26'], css: ['#', '#264de4'], json: ['{}', '#cbcb41', '#000'], md: ['M↓', '#519aba'], py: ['Py', '#3572a5'], txt: ['≡', '#8a8a8a'] }[e] || ['•', '#8a8a8a']; return `<i class="vc-fi" style="background:${C[1]};color:${C[2] || '#fff'}">${C[0]}</i>`; };

  /* ---------- barre latérale ---------- */
  function drawSide() {
    host.querySelectorAll('[data-side]').forEach(b => b.setAttribute('aria-current', b.dataset.side === side));
    if (side === 'explorer') {
      const tree = (d, depth) => V.ls(d).filter(e => !e.name.startsWith('.')).map(e => { const isD = e.node.t === 'd', o = open.has(e.path); return `<button class="vc-it${active === e.path ? ' on' : ''}${isD && selDir === e.path ? ' sel' : ''}" draggable="true" style="padding-left:${10 + depth * 12}px" data-${isD ? 'dir' : 'file'}="${esc(e.path)}" ${isD ? `data-drop="${esc(e.path)}"` : ''} title="${esc(e.path)}">${isD ? `<span class="vc-chev">${o ? '▾' : '▸'}</span>${N.ic('folder', 15)}` : `<span class="vc-chev"></span>${iconOf(e.name)}`}<span>${esc(V.display(e.name, e.node))}</span>${tabOf(e.path) && tabOf(e.path).dirty ? '<b class="vc-dot">●</b>' : ''}</button>${isD && o ? tree(e.path, depth + 1) : ''}`; }).join('');
      sideEl.innerHTML = `<div class="vc-sh"><span>${roots.length > 1 ? 'ESPACE DE TRAVAIL' : 'EXPLORATEUR'}</span><button data-act="newf" title="Nouveau fichier (dans le dossier sélectionné)">${N.ic('plus', 15)}</button><button data-act="newd" title="Nouveau dossier">${N.ic('folder', 15)}</button><button data-act="addroot" title="Ajouter un dossier à l’espace de travail">${N.ic('apps', 15)}</button><button data-act="refresh" title="Actualiser">${N.ic('reload', 15)}</button><button data-act="collapse" title="Tout réduire">${N.ic('up', 15)}</button></div>
        <div class="vc-tree">${roots.map(rt => `<div class="vc-rootsec"><button class="vc-roothd${selDir === rt ? ' sel' : ''}" data-rootsel="${esc(rt)}" data-drop="${esc(rt)}" title="${esc(rt)}"><span class="vc-chev">${open.has(rt) ? '▾' : '▸'}</span><b>${esc((V.basename(rt) || 'RACINE').toUpperCase())}</b><span class="vc-rootact"><i data-rootnew="${esc(rt)}" title="Nouveau fichier ici">+</i>${roots.length > 1 ? `<i data-rootrm="${esc(rt)}" title="Retirer de l’espace de travail">✕</i>` : ''}</span></button>${open.has(rt) ? tree(rt, 1) || '<p class="vc-mut">Dossier vide — glisse des fichiers ici.</p>' : ''}</div>`).join('')}</div>
        <div class="vc-sh"><span>ÉDITEURS OUVERTS</span></div>${tabs.map(t => `<button class="vc-it${t.path === active ? ' on' : ''}" data-file="${esc(t.path)}">${iconOf(t.path)}<span>${esc(nameOf(t.path))}</span>${t.dirty ? '<b class="vc-dot">●</b>' : ''}</button>`).join('') || '<p class="vc-mut">Aucun.</p>'}
        <p class="vc-mut vc-hint">Astuce : glisse un fichier sur un dossier pour l’y déplacer (Ctrl pour copier). Tu peux aussi déposer des fichiers depuis ton PC.</p>`;
    } else if (side === 'search') {
      let res = []; if (sq.length > 1) { const walk = d => V.ls(d).forEach(e => { if (e.node.t === 'd') return walk(e.path); if (typeof e.node.c !== 'string') return; const L = e.node.c.split('\n'), hits = []; L.forEach((l, i) => { if (l.toLowerCase().includes(sq.toLowerCase())) hits.push([i + 1, l.trim().slice(0, 120)]); }); if (hits.length) res.push([e.path, hits]); }); roots.forEach(walk); }
      sideEl.innerHTML = `<div class="vc-sh"><span>RECHERCHER</span></div><div class="vc-pad"><input class="vc-in" data-sq placeholder="Rechercher dans l’espace de travail" value="${esc(sq)}"></div><div class="vc-tree">${res.map(([p, h]) => `<div class="vc-sres"><b>${iconOf(p)} ${esc(nameOf(p))} <small>${h.length}</small></b>${h.slice(0, 30).map(([n, l]) => `<button data-file="${esc(p)}" data-line="${n}"><small>${n}</small> ${esc(l)}</button>`).join('')}</div>`).join('') || (sq.length > 1 ? '<p class="vc-mut">Aucun résultat.</p>' : '<p class="vc-mut">Tape au moins 2 caractères.</p>')}</div>`;
      const i = sideEl.querySelector('[data-sq]'); i.focus(); i.setSelectionRange(sq.length, sq.length);
    } else if (side === 'git') {
      const H = N.storage.get('codehist:' + root, []);
      sideEl.innerHTML = `<div class="vc-sh"><span>HISTORIQUE LOCAL</span></div><div class="vc-pad"><input class="vc-in" data-cmsg placeholder="Message (ex. : ajout du formulaire)"><button class="vc-btn" data-act="commit">✓ Valider l’état du projet</button><p class="vc-mut">Chaque validation garde une copie de tous les fichiers du dossier. Tu peux revenir à n’importe quelle version. Git complet arrive avec la version installable.</p></div><div class="vc-tree">${H.slice().reverse().map((c, i) => `<div class="vc-commit"><b>${esc(c.m)}</b><small>${new Date(c.t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })} · ${Object.keys(c.f).length} fichier(s)</small><button class="vc-btn sm" data-restore="${H.length - 1 - i}">Restaurer</button></div>`).join('') || '<p class="vc-mut">Aucune validation pour l’instant.</p>'}</div>`;
    } else if (side === 'run') {
      sideEl.innerHTML = `<div class="vc-sh"><span>EXÉCUTER</span></div><div class="vc-pad"><button class="vc-btn" data-act="run">▶ Exécuter le fichier actif</button><p class="vc-mut"><b>HTML</b> : aperçu en direct avec ses fichiers CSS et JS.<br><b>JavaScript</b> : exécution isolée, console dans Sortie.<br><b>Markdown</b> : rendu.<br><b>JSON</b> : vérification.</p><label class="vc-chk"><input type="checkbox" data-live ${S.live ? 'checked' : ''}> Aperçu en direct pendant la frappe</label></div>`;
    } else if (side === 'ext') {
      const opt = (k, l, o) => `<label class="vc-row"><span>${l}</span><select class="vc-in" data-set="${k}">${o.map(([v, t]) => `<option value="${v}" ${String(S[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
      sideEl.innerHTML = `<div class="vc-sh"><span>EXTENSIONS ET RÉGLAGES</span></div><div class="vc-pad">${opt('theme', 'Thème de couleurs', [['vs-dark', 'Sombre+ (par défaut)'], ['vs', 'Clair+'], ['hc-black', 'Contraste élevé'], ['rubby', 'Rubby']])}${opt('size', 'Taille de police', [[12, '12'], [13, '13'], [14, '14'], [16, '16'], [18, '18'], [20, '20']])}${opt('tab', 'Tabulation', [[2, '2 espaces'], [4, '4 espaces']])}${opt('wrap', 'Retour à la ligne', [['off', 'Désactivé'], ['on', 'Activé']])}
        <label class="vc-chk"><input type="checkbox" data-setb="minimap" ${S.minimap ? 'checked' : ''}> Minimap</label><label class="vc-chk"><input type="checkbox" data-setb="autosave" ${S.autosave ? 'checked' : ''}> Enregistrement automatique</label><label class="vc-chk"><input type="checkbox" data-setb="fmt" ${S.fmt ? 'checked' : ''}> Formater à l’enregistrement</label>
        <h5>Extensions intégrées</h5>${['Coloration syntaxique (80 langages)', 'IntelliSense JavaScript / TypeScript', 'Emmet et complétion HTML / CSS', 'Validation JSON', 'Aperçu Markdown', 'Recherche dans les fichiers', 'Historique local'].map(x => `<div class="vc-ext"><b>${x}</b><small>Activée</small></div>`).join('')}</div>`;
    }
  }
  /* ---------- onglets et éditeur ---------- */
  function drawTabs() {
    $('.vc-tabs').innerHTML = tabs.map(t => `<div class="vc-tab${t.path === active ? ' on' : ''}" data-tab="${esc(t.path)}" title="${esc(t.path)}">${iconOf(t.path)}<span>${esc(nameOf(t.path))}</span><button data-close="${esc(t.path)}" aria-label="Fermer">${t.dirty ? '●' : '✕'}</button></div>`).join('');
    $('.vc-crumb').innerHTML = active ? V.parts(active).map(esc).join(' <i>›</i> ') : '';
    status();
  }
  function status() {
    const t = tabOf(active), pos = ed && active ? ed.getPosition() : null; let errs = 0, warns = 0;
    if (monaco && t && t.model) monaco.editor.getModelMarkers({ resource: t.model.uri }).forEach(m => m.severity >= 8 ? errs++ : warns++);
    $('.vc-status').innerHTML = `<span>⎇ main</span><span data-act="probs">⊗ ${errs}  ⚠ ${warns}</span><span style="flex:1"></span>${pos ? `<span>Ln ${pos.lineNumber}, Col ${pos.column}</span>` : ''}<span>Espaces : ${S.tab}</span><span>UTF-8</span><span>${active ? LNAME[langOf(active)] || langOf(active) : ''}</span><span>Rubby Code</span>`;
    const pr = $('[data-p="prob"]'); if (pr && monaco) { const M = monaco.editor.getModelMarkers({}); pr.innerHTML = M.length ? M.map(m => `<button data-file="${esc(m.resource.path.replace(/^\//, '/'))}" data-line="${m.startLineNumber}">${m.severity >= 8 ? '⊗' : '⚠'} ${esc(m.message)} <small>${esc(V.basename(m.resource.path))} [${m.startLineNumber}, ${m.startColumn}]</small></button>`).join('') : '<p class="vc-mut">Aucun problème détecté.</p>'; }
  }
  async function openFile(p, line) {
    const n = V.node(p); if (!n || n.t !== 'f') return;
    if (typeof n.c !== 'string') return N.openPath(p);
    let t = tabOf(p);
    if (!t) { t = { path: p, dirty: false }; tabs.push(t); if (monaco) { const uri = monaco.Uri.file(p); t.model = monaco.editor.getModel(uri) || monaco.editor.createModel(n.c, langOf(p), uri); t.saved = t.model.getAlternativeVersionId(); t.model.onDidChangeContent(() => { t.dirty = t.model.getAlternativeVersionId() !== t.saved; drawTabs(); if (S.autosave) { clearTimeout(t.as); t.as = setTimeout(() => save(t), 900); } if (S.live && /\.html?$/.test(t.path)) { clearTimeout(t.lv); t.lv = setTimeout(run, 600); } }); } }
    active = p; win.setTitle(nameOf(p) + ' — Rubby Code');
    if (ed && t.model) { ed.setModel(t.model); if (line) { ed.revealLineInCenter(line); ed.setPosition({ lineNumber: line, column: 1 }); } ed.focus(); }
    else if (!monaco) { $('.vc-ed').innerHTML = `<textarea class="vc-fallback" spellcheck="false">${esc(n.c)}</textarea>`; const ta = $('.vc-fallback'); ta.oninput = () => { t.text = ta.value; t.dirty = true; drawTabs(); }; }
    drawTabs(); drawSide();
  }
  async function save(t = tabOf(active)) {
    if (!t) return; let txt = t.model ? t.model.getValue() : t.text;
    if (S.fmt && ed && t.path === active) { try { await ed.getAction('editor.action.formatDocument').run(); txt = t.model.getValue(); } catch (e) {} }
    try { V.write(V.dirname(t.path), V.basename(t.path), 'txt', txt); if (N.onCodeSave) N.onCodeSave(t.path, txt); if (t.model) t.saved = t.model.getAlternativeVersionId(); t.dirty = false; drawTabs(); drawSide(); } catch (e) { N.notify({ title: 'Enregistrement impossible', body: e.message, app: 'code' }); }
  }
  async function closeTab(p) { const t = tabOf(p); if (!t) return; if (t.dirty) { const r = await N.ui.dialog({ title: 'Enregistrer les modifications ?', html: `<p>Voulez-vous enregistrer les modifications de ${esc(nameOf(p))} ?</p>`, buttons: [{ l: 'Ne pas enregistrer', v: 'no' }, { l: 'Annuler', v: null }, { l: 'Enregistrer', pri: true, v: 'yes' }] }); if (!r) return; if (r === 'yes') await save(t); } if (t.model) t.model.dispose(); tabs = tabs.filter(x => x !== t); if (active === p) { active = tabs.length ? tabs[tabs.length - 1].path : null; if (active) openFile(active); else { if (ed) ed.setModel(null); welcome(); } } drawTabs(); drawSide(); }
  function welcome() { if (ed) { ed.setModel(monaco.editor.createModel('// Bienvenue dans Rubby Code\n// Ouvre un fichier dans l’Explorateur, ou Ctrl+P pour l’ouverture rapide.\n// F1 : palette de commandes · Ctrl+S : enregistrer · Ctrl+F5 : exécuter\n', 'javascript')); } }
  /* ---------- exécution ---------- */
  const consoleShim = `<script>(function(){const s=(k,a)=>parent.postMessage({rbcode:1,k,a:a.map(x=>{try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}})},'*');['log','info','warn','error'].forEach(k=>{const o=console[k];console[k]=(...a)=>{s(k,a);o.apply(console,a)}});addEventListener('error',e=>s('error',[e.message+' (ligne '+e.lineno+')']));})();<\/script>`;
  function run() {
    if (!active) return N.notify({ title: 'Aucun fichier ouvert', app: 'code' }); const t = tabOf(active), src = t && t.model ? t.model.getValue() : V.read(active), lang = langOf(active);
    panelOn = true; host.querySelector('.vc').classList.remove('nopanel');
    if (lang === 'html') { showPanel('prev'); $('[data-p="prev"]').innerHTML = `<div class="vc-pbar"><span>Aperçu — ${esc(nameOf(active))}</span><button class="vc-btn sm" data-act="run">↻ Recharger</button></div><iframe class="vc-frame" sandbox="allow-scripts allow-modals allow-forms" title="Aperçu"></iframe>`; $('[data-p="prev"] iframe').srcdoc = consoleShim + bundleLive(active); log(`▶ Aperçu de ${nameOf(active)}`, 'vc-ok'); }
    else if (lang === 'javascript') { showPanel('out'); log(`▶ node ${nameOf(active)}`, 'vc-ok'); const f = document.createElement('iframe'); f.sandbox = 'allow-scripts'; f.style.display = 'none'; f.srcdoc = consoleShim + `<script>${src.replace(/<\/script/gi, '<\\/script')}<\/script>`; host.appendChild(f); setTimeout(() => { f.remove(); log('— fin d’exécution', 'vc-mut'); }, 4000); }
    else if (lang === 'markdown') { showPanel('prev'); $('[data-p="prev"]').innerHTML = `<div class="vc-md">${md(src)}</div>`; }
    else if (lang === 'json') { showPanel('out'); try { JSON.parse(src); log('✓ JSON valide', 'vc-ok'); } catch (e) { log('✗ JSON invalide : ' + e.message, 'vc-err'); } }
    else { showPanel('out'); log(`Exécution non disponible pour ${LNAME[lang] || lang} dans la version web. HTML, JavaScript, Markdown et JSON sont pris en charge.`, 'vc-mut'); }
  }
  function bundleLive(p) { const dir = V.dirname(p); const get = f => { const full = f.startsWith('/') ? f : V.join(dir, f); const t = tabOf(full); return t && t.model ? t.model.getValue() : V.read(full); }; let html = get(p) || '';
    return html.replace(/<link[^>]+href=["']([^"':]+\.css)["'][^>]*>/gi, (m, f) => { const c = get(f); return c != null ? `<style>${c}</style>` : m; }).replace(/<script([^>]*)src=["']([^"':]+\.js)["']([^>]*)><\/script>/gi, (m, a, f, b) => { const c = get(f); return c != null ? `<script${a}${b}>${c.replace(/<\/script/gi, '<\\/script')}<\/script>` : m; }); }
  const md = s => esc(s).replace(/^### (.*)$/gm, '<h3>$1</h3>').replace(/^## (.*)$/gm, '<h2>$1</h2>').replace(/^# (.*)$/gm, '<h1>$1</h1>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/^- (.*)$/gm, '<li>$1</li>').replace(/\n{2,}/g, '<br><br>');
  const onMsg = e => { if (e.data && e.data.rbcode) log((e.data.k === 'log' ? '' : `[${e.data.k}] `) + e.data.a.join(' '), e.data.k === 'error' ? 'vc-err' : e.data.k === 'warn' ? 'vc-warn' : ''); };
  window.addEventListener('message', onMsg);
  function showPanel(k) { panel = k; N.storage.set('codepanel', k); host.querySelectorAll('[data-panel]').forEach(b => b.setAttribute('aria-current', b.dataset.panel === k)); host.querySelectorAll('[data-p]').forEach(d => d.hidden = d.dataset.p !== k); if (k === 'term' && !termWin) mountTerm(); if (ed) setTimeout(() => ed.layout(), 30); }
  function mountTerm() { const box = $('[data-p="term"]'); termWin = { body: box, el: box, H: {}, setTitle() {}, on(t, f) { (this.H[t] = this.H[t] || []).push(f); }, emit(t, d) { (this.H[t] || []).forEach(f => f(d)); }, close() {} }; try { N.apps.terminal.launch(termWin, { cwd: root, mode: 'bash' }); } catch (e) { box.textContent = 'Terminal indisponible : ' + e.message; } }
  /* ---------- ouverture rapide ---------- */
  async function quickOpen() { const all = []; const walk = d => V.ls(d).forEach(e => e.node.t === 'd' ? walk(e.path) : typeof e.node.c === 'string' && all.push(e.path)); roots.forEach(walk);
    const r = await N.ui.dialog({ title: 'Aller au fichier (Ctrl+P)', wide: true, html: `<input class="nv-in" id="qo" placeholder="Nom du fichier…" autocomplete="off"><div class="vc-qo" id="qol"></div>`, buttons: [{ l: 'Fermer', v: null }], onOpen: o => { const i = o.querySelector('#qo'), l = o.querySelector('#qol'); const draw = () => { const q = i.value.toLowerCase(); l.innerHTML = all.filter(p => p.toLowerCase().includes(q)).slice(0, 14).map(p => `<button data-qo="${esc(p)}">${iconOf(p)} <b>${esc(nameOf(p))}</b> <small>${esc(V.dirname(p))}</small></button>`).join(''); }; i.oninput = draw; draw(); l.onclick = e => { const b = e.target.closest('[data-qo]'); if (b) { o.querySelector('.nv-btn').click(); openFile(b.dataset.qo); } }; i.onkeydown = e => { if (e.key === 'Enter') { const b = l.querySelector('[data-qo]'); if (b) b.click(); } }; } }); }
  async function addRoot() {
    const dirs = []; const walk = (d, dep) => { if (dep > 3) return; V.ls(d).filter(x => x.node.t === 'd' && x.path !== V.TRASH).forEach(x => { dirs.push(x.path); walk(x.path, dep + 1); }); }; walk('/', 0);
    const r = await N.ui.dialog({ title: 'Ajouter un dossier à l’espace de travail', html: `<select class="nv-in" id="rd" size="12" style="width:100%">${dirs.filter(d => !roots.includes(d)).map(d => `<option>${esc(d)}</option>`).join('')}</select><label class="nv-lbl">Ou crée un nouveau dossier de projet<input class="nv-in" id="rn" placeholder="Nom du projet (créé dans Documents/Projets)"></label><p class="nv-mut small">Astuce : ouvre un vrai dossier de ton PC dans Fichiers › Ce PC, il apparaît dans cette liste.</p>`, buttons: [{ l: 'Annuler', v: null }, { l: 'Ajouter', pri: true, v: o => ({ sel: o.querySelector('#rd').value, nw: o.querySelector('#rn').value.trim() }) }] });
    if (!r) return; let p = r.sel; if (r.nw) { if (!V.isDir('/Documents/Projets')) V.mkdir('/Documents', 'Projets'); p = V.mkdir('/Documents/Projets', r.nw); V.write(p, 'README.md', 'txt', '# ' + r.nw + '\n'); }
    if (!p || roots.includes(p)) return; roots.push(p); open.add(p); selDir = p; saveRoots(); drawSide();
  }
  const retarget = (from, to) => tabs.forEach(t => { if (t.path === from || t.path.startsWith(from + '/')) { const np = to + t.path.slice(from.length); if (t.model && monaco) { const m2 = monaco.editor.createModel(t.model.getValue(), langOf(np), monaco.Uri.file(np)); const dirty = t.dirty; t.model.dispose(); t.model = m2; t.saved = dirty ? -1 : m2.getAlternativeVersionId(); m2.onDidChangeContent(() => { t.dirty = m2.getAlternativeVersionId() !== t.saved; drawTabs(); }); if (active === t.path && ed) ed.setModel(m2); } if (active === t.path) active = np; t.path = np; } });
  let dragSrc = null;
  sideEl.addEventListener('dragstart', e => { const b = e.target.closest('[data-file],[data-dir]'); if (!b) return; dragSrc = b.dataset.file || b.dataset.dir; e.dataTransfer.setData('text/rbcode', dragSrc); e.dataTransfer.effectAllowed = 'copyMove'; });
  sideEl.addEventListener('dragover', e => { const z = e.target.closest('[data-drop]'); if (!z) return; const files = [...e.dataTransfer.types].includes('Files'); if (!dragSrc && !files) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move'; sideEl.querySelectorAll('.drop').forEach(x => x.classList.remove('drop')); z.classList.add('drop'); });
  sideEl.addEventListener('dragleave', e => { const z = e.target.closest('[data-drop]'); if (z) z.classList.remove('drop'); });
  sideEl.addEventListener('drop', async e => { const z = e.target.closest('[data-drop]'); sideEl.querySelectorAll('.drop').forEach(x => x.classList.remove('drop')); if (!z) return; e.preventDefault(); e.stopPropagation(); const dst = z.dataset.drop;
    if (e.dataTransfer.files.length && !dragSrc) { for (const f of e.dataTransfer.files) { try { V.write(dst, f.name, 'txt', await f.text(), false); } catch (er) {} } open.add(dst); drawSide(); return; }
    const src = dragSrc; dragSrc = null; if (!src || src === dst || V.dirname(src) === dst && !e.ctrlKey) return; if (dst.startsWith(src + '/')) return N.notify({ title: 'Impossible de déplacer un dossier dans lui-même' });
    try { if (e.ctrlKey) V.copy(src, dst); else { const np = V.move(src, dst); retarget(src, np); } open.add(dst); drawSide(); drawTabs(); } catch (er) { N.notify({ title: 'Déplacement impossible', body: er.message }); } });
  sideEl.addEventListener('dragend', () => { dragSrc = null; sideEl.querySelectorAll('.drop').forEach(x => x.classList.remove('drop')); });
  /* ---------- événements ---------- */
  host.addEventListener('click', async e => {
    const t = e.target, q = s => t.closest(s); let b;
    if ((b = q('[data-close]'))) { e.stopPropagation(); return closeTab(b.dataset.close); }
    if ((b = q('[data-tab]'))) return openFile(b.dataset.tab);
    if ((b = q('[data-side]'))) { side = side === b.dataset.side && !host.querySelector('.vc').classList.contains('noside') ? side : b.dataset.side; if (side === b.dataset.side && host.querySelector('.vc').dataset.lastSide === side) host.querySelector('.vc').classList.toggle('noside'); else host.querySelector('.vc').classList.remove('noside'); host.querySelector('.vc').dataset.lastSide = side; drawSide(); if (ed) setTimeout(() => ed.layout(), 30); return; }
    if ((b = q('[data-rootnew]'))) { e.stopPropagation(); selDir = b.dataset.rootnew; return host.querySelector('[data-act="newf"]').click(); }
    if ((b = q('[data-rootrm]'))) { e.stopPropagation(); roots = roots.filter(x => x !== b.dataset.rootrm); if (root === b.dataset.rootrm) root = roots[0]; selDir = root; saveRoots(); drawSide(); return; }
    if ((b = q('[data-rootsel]'))) { const p = b.dataset.rootsel; selDir = p; root = p; open.has(p) ? open.delete(p) : open.add(p); drawSide(); return; }
    if ((b = q('[data-dir]'))) { const p = b.dataset.dir; selDir = p; open.has(p) ? open.delete(p) : open.add(p); drawSide(); return; }
    if ((b = q('[data-file]'))) { selDir = V.dirname(b.dataset.file); return openFile(b.dataset.file, +b.dataset.line || 0); }
    if ((b = q('[data-panel]'))) return showPanel(b.dataset.panel);
    if ((b = q('[data-restore]'))) { const H = N.storage.get('codehist:' + root, []), c = H[+b.dataset.restore]; if (!c || !(await N.ui.confirm('Restaurer cette version ?', `« ${c.m} » — les fichiers du projet seront remplacés par cette version.`, 'Restaurer'))) return; Object.entries(c.f).forEach(([rel, txt]) => { const p = root + rel; let cur = root; V.parts(V.dirname(rel)).forEach(x => { const nx = V.join(cur, x); if (!V.exists(nx)) V.mkdir(cur, x); cur = nx; }); V.write(V.dirname(p), V.basename(p), 'txt', txt); const tb = tabOf(p); if (tb && tb.model) { tb.model.setValue(txt); tb.saved = tb.model.getAlternativeVersionId(); tb.dirty = false; } }); drawTabs(); drawSide(); N.notify({ title: 'Version restaurée', body: c.m, app: 'code' }); return; }
    if (!(b = q('[data-act]'))) return; const a = b.dataset.act;
    if (a === 'newf' || a === 'newd') { const r = await N.ui.prompt(a === 'newf' ? 'Nouveau fichier' : 'Nouveau dossier', 'Nom' + (a === 'newf' ? ' (ex. : app.js)' : ''), a === 'newf' ? 'nouveau.js' : 'dossier'); if (!r) return; const dir = V.isDir(selDir) ? selDir : root; try { if (a === 'newf') { const p = V.write(dir, r, 'txt', '', false); open.add(dir); openFile(p); } else { V.mkdir(dir, r); open.add(dir); drawSide(); } } catch (er) { N.notify({ title: 'Impossible', body: er.message }); } }
    if (a === 'refresh') drawSide(); if (a === 'collapse') { open = new Set(roots); drawSide(); }
    if (a === 'addroot') return addRoot();
    if (a === 'root') return addRoot();
    if (a === 'commit') { const m = (sideEl.querySelector('[data-cmsg]').value || 'Validation').trim(); for (const tb of tabs.filter(x => x.dirty)) await save(tb); const f = {}; const walk = d => V.ls(d).forEach(e => e.node.t === 'd' ? walk(e.path) : typeof e.node.c === 'string' && (f[e.path.slice(root.length)] = e.node.c)); walk(root); const H = N.storage.get('codehist:' + root, []); H.push({ m, t: Date.now(), f }); N.storage.set('codehist:' + root, H.slice(-30)); drawSide(); N.notify({ title: 'Validé : ' + m, body: Object.keys(f).length + ' fichier(s) sauvegardé(s)', app: 'code' }); }
    if (a === 'run') run(); if (a === 'panel') { host.querySelector('.vc').classList.toggle('nopanel'); if (ed) setTimeout(() => ed.layout(), 30); }
    if (a === 'palette') { if (ed) { ed.focus(); ed.trigger('kbd', 'editor.action.quickCommand'); } }
    if (a === 'probs') showPanel('prob');
  });
  host.addEventListener('input', e => { if (e.target.matches('[data-sq]')) { sq = e.target.value; drawSide(); } });
  host.addEventListener('change', e => { const t = e.target;
    if (t.matches('[data-set]')) { S[t.dataset.set] = /^\d+$/.test(t.value) ? +t.value : t.value; N.storage.set('codeset', S); applySet(); }
    if (t.matches('[data-setb]')) { S[t.dataset.setb] = t.checked; N.storage.set('codeset', S); applySet(); }
    if (t.matches('[data-live]')) { S.live = t.checked; N.storage.set('codeset', S); } });
  let clip = null;
  host.addEventListener('contextmenu', e => { const b = e.target.closest('[data-file],[data-dir],[data-rootsel]'); if (!b || !b.closest('.vc-tree')) return; e.preventDefault(); const p = b.dataset.file || b.dataset.dir || b.dataset.rootsel, isD = !b.dataset.file, dir = isD ? p : V.dirname(p), isRoot = !!b.dataset.rootsel;
    const mk = async kind => { selDir = dir; const r = await N.ui.prompt(kind === 'f' ? 'Nouveau fichier' : 'Nouveau dossier', 'Nom', kind === 'f' ? 'nouveau.js' : 'dossier'); if (!r) return; try { if (kind === 'f') { const np = V.write(dir, r, 'txt', '', false); open.add(dir); openFile(np); } else { V.mkdir(dir, r); open.add(dir); drawSide(); } } catch (er) { N.notify({ title: 'Impossible', body: er.message }); } };
    N.shell.menu(e, [{ l: 'Nouveau fichier…', ic: 'plus', f: () => mk('f') }, { l: 'Nouveau dossier…', ic: 'folder', f: () => mk('d') }, '-',
      { l: isD ? 'Ouvrir dans Fichiers' : 'Ouvrir', ic: 'ext', f: () => isD ? N.launch('files', { path: p }) : b.click() }, { l: 'Couper', ic: 'cut', dis: isRoot, f: () => { clip = { op: 'cut', p }; } }, { l: 'Copier', ic: 'copy', f: () => { clip = { op: 'copy', p }; } }, { l: 'Coller', ic: 'paste', dis: !clip, f: () => { try { if (clip.op === 'cut') { const np = V.move(clip.p, dir); retarget(clip.p, np); clip = null; } else V.copy(clip.p, dir); open.add(dir); drawSide(); drawTabs(); } catch (er) { N.notify({ title: 'Impossible', body: er.message }); } } }, '-',
      { l: 'Renommer…', ic: 'pen', dis: isRoot, f: async () => { const r = await N.ui.prompt('Renommer', 'Nouveau nom', V.basename(p)); if (r) { try { const np = V.rename(p, r); retarget(p, np); drawTabs(); drawSide(); } catch (er) { N.notify({ title: 'Impossible', body: er.message }); } } } }, { l: 'Copier le chemin', ic: 'copy', f: () => navigator.clipboard && navigator.clipboard.writeText(p).catch(() => {}) },
      isD && !roots.includes(p) ? { l: 'Ajouter à l’espace de travail', ic: 'apps', f: () => { roots.push(p); saveRoots(); drawSide(); } } : null, isRoot && roots.length > 1 ? { l: 'Retirer de l’espace de travail', ic: 'x', f: () => { roots = roots.filter(x => x !== p); root = roots[0]; saveRoots(); drawSide(); } } : null, '-',
      { l: 'Supprimer', ic: 'trash', dis: isRoot, f: async () => { if (await N.ui.confirm('Supprimer ?', V.basename(p) + ' ira dans la corbeille.', 'Supprimer', true)) { for (const t of tabs.filter(t => t.path === p || t.path.startsWith(p + '/'))) await closeTab(t.path); V.remove(p); drawSide(); } } }].filter(Boolean)); });
  const keys = e => { if (!host.isConnected) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (c && k === 's') { e.preventDefault(); save(); } else if (c && k === 'p' && !e.shiftKey) { e.preventDefault(); quickOpen(); } else if (e.key === 'F5' && c || e.key === 'F5') { e.preventDefault(); run(); } else if (c && e.shiftKey && k === 'f') { e.preventDefault(); side = 'search'; drawSide(); } else if (c && e.shiftKey && k === 'e') { e.preventDefault(); side = 'explorer'; drawSide(); } else if (c && (k === 'ù' || k === '`' || k === "'")) { e.preventDefault(); host.querySelector('.vc').classList.toggle('nopanel'); if (ed) ed.layout(); } else if (c && k === 'w') { e.preventDefault(); if (active) closeTab(active); } };
  host.addEventListener('keydown', keys, true);
  function applySet() { if (!monaco) return; monaco.editor.setTheme(S.theme); ed.updateOptions({ minimap: { enabled: S.minimap }, wordWrap: S.wrap, fontSize: S.size, tabSize: S.tab }); tabs.forEach(t => t.model && t.model.updateOptions({ tabSize: S.tab })); status(); }
  const offV = N.on('vfs', () => { if (side === 'explorer') drawSide(); });
  const ro = new ResizeObserver(() => ed && ed.layout()); ro.observe($('.vc-ed'));
  win.on('close', () => { offV(); ro.disconnect(); window.removeEventListener('message', onMsg); tabs.forEach(t => t.model && t.model.dispose()); if (ed) ed.dispose(); if (termWin) termWin.emit('close'); });
  win.on('resize', () => ed && ed.layout());
  drawSide(); drawTabs(); showPanel(panel);
  loadMonaco().then(m => { if (!host.isConnected) return; monaco = m; $('.vc-ed').innerHTML = '';
    ed = m.editor.create($('.vc-ed'), { theme: S.theme, automaticLayout: false, minimap: { enabled: S.minimap }, wordWrap: S.wrap, fontSize: S.size, tabSize: S.tab, fontFamily: "'Cascadia Code', Consolas, 'Courier New', monospace", fontLigatures: true, smoothScrolling: true, cursorBlinking: 'smooth', cursorSmoothCaretAnimation: 'on', bracketPairColorization: { enabled: true }, guides: { bracketPairs: true }, renderWhitespace: 'selection', scrollBeyondLastLine: false, mouseWheelZoom: true, padding: { top: 8 } });
    ed.onDidChangeCursorPosition(status); m.editor.onDidChangeMarkers(status);
    ed.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyS, () => save()); ed.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyP, () => quickOpen()); ed.addCommand(m.KeyCode.F5, () => run());
    const list = tabs.map(t => t.path).concat(args.open && V.exists(args.open) ? [args.open] : []); tabs = []; if (args.open) { let d = V.dirname(args.open); while (d.startsWith(root) && d !== root) { open.add(d); d = V.dirname(d); } } if (list.length) list.forEach(p => openFile(p)); else { const first = V.exists(root + '/index.html') ? root + '/index.html' : null; if (first) { open.add(root); openFile(first); } else welcome(); }
    setTimeout(() => ed.layout(), 50);
  }).catch(err => { $('.vc-ed').innerHTML = `<div class="vc-load">L’éditeur avancé n’a pas pu se charger (${esc(err.message || 'erreur')}). Mode simple activé.</div>`; monaco = null; if (tabs[0]) openFile(tabs[0].path); });
};
N.app({ id: 'code', name: 'Rubby Code', icon: 'term', color: '#0078d4', cat: 'Développement', system: true, single: false, w: 1180, h: 720, size: '48 Mo',
  desc: 'Éditeur de code façon Visual Studio Code : moteur Monaco, IntelliSense, terminal, aperçu en direct, recherche, historique.',
  launch(win, args) { win.body.style.padding = '0'; N.mountCode(win.body, win, args); } });
}
