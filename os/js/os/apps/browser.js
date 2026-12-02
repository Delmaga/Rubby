/* App : Navigateur — onglets, barre d'adresse, précédent/suivant/actualiser,
   page d'accueil, favoris, historique. Les sites publics sont affichés en
   intégration quand ils l'autorisent ; sinon un lien ouvre un vrai onglet.
   Pages internes nova:// (accueil, sites du studio, historique, favoris). */
{
const N = window.NOVA, esc = N.esc, R = window.RT;
const ENG = { google: ['Google', 'https://www.google.com/search?igu=1&q='], ddg: ['DuckDuckGo', 'https://duckduckgo.com/?q='], qwant: ['Qwant', 'https://www.qwant.com/?q='], wiki: ['Wikipédia', 'https://fr.wikipedia.org/w/index.php?search='] };
const DIAL = [['Wikipédia', 'https://fr.wikipedia.org', 'W', '#334155'], ['OpenStreetMap', 'https://www.openstreetmap.org', 'O', '#16a34a'], ['MDN Web Docs', 'https://developer.mozilla.org/fr/', 'M', '#1d4ed8'], ['Sites du studio', 'nova://sites', 'S', '#db2777'], ['Historique', 'nova://historique', 'H', '#7c3aed'], ['Favoris', 'nova://favoris', '★', '#d97706']];
const data = () => Object.assign({ history: [], bookmarks: [] }, N.storage.get('browser', {}));
const saveData = d => N.storage.set('browser', d);
function normalize(input) {
  const v = input.trim(); if (!v) return N.settings.get('browser.home');
  if (/^nova:\/\//i.test(v)) return v.toLowerCase();
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v) && !/\s/.test(v)) return 'https://' + v;
  const e = ENG[N.settings.get('browser.engine')] || ENG.google; return e[1] + encodeURIComponent(v);
}
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };

N.app({ id: 'browser', name: 'Navigateur', icon: 'web', color: '#ea580c', cat: 'Internet', single: false, w: 980, h: 620, size: '58 Mo',
  desc: 'Navigateur à onglets inspiré de Firefox : barre d’adresse, favoris, historique et recherche sur Internet.',
  note: 'Certains sites refusent d’être affichés dans une autre page (protection anti-iframe) : un bouton les ouvre alors dans un vrai onglet de votre navigateur.',
  launch(win, args) {
    let tabs = [], cur = null, uid = 0;
    win.body.innerHTML = `<div class="nv-br"><div class="nv-tabs" role="tablist"></div>
      <div class="nv-tbar"><button class="nv-ib" data-a="back" aria-label="Précédent">${N.ic('back')}</button><button class="nv-ib" data-a="fwd" aria-label="Suivant">${N.ic('fwd')}</button><button class="nv-ib" data-a="reload" aria-label="Actualiser">${N.ic('reload')}</button><button class="nv-ib" data-a="home" aria-label="Accueil">${N.ic('home')}</button>
        <form class="nv-url" data-f>${N.ic('lock', 14)}<input data-addr aria-label="Adresse ou recherche" placeholder="Rechercher ou saisir une adresse" spellcheck="false"></form>
        <button class="nv-ib" data-a="star" aria-label="Ajouter aux favoris">${N.ic('star')}</button><a class="nv-ib" data-ext target="_blank" rel="noopener noreferrer" aria-label="Ouvrir dans un vrai onglet" title="Ouvrir dans un vrai onglet">${N.ic('ext')}</a></div>
      <div class="nv-info" data-info hidden></div><div class="nv-bv" data-view></div></div>`;
    const $ = s => win.body.querySelector(s), view = $('[data-view]');
    const newTab = (url = N.settings.get('browser.home'), act = true) => { const t = { id: ++uid, url, title: 'Nouvel onglet', back: [], fwd: [] }; tabs.push(t); if (act) { cur = t; load(t.url, false); } drawTabs(); return t; };
    function drawTabs() {
      $('.nv-tabs').innerHTML = tabs.map(t => `<button class="nv-tab${t === cur ? ' on' : ''}" data-tab="${t.id}" role="tab" aria-selected="${t === cur}" title="${esc(t.title)}"><span>${esc(t.title)}</span><i data-close="${t.id}" aria-label="Fermer l’onglet">${N.ic('x', 12)}</i></button>`).join('') + `<button class="nv-ib" data-a="newtab" aria-label="Nouvel onglet">${N.ic('plus')}</button>`;
      $('[data-a=back]').disabled = !cur.back.length; $('[data-a=fwd]').disabled = !cur.fwd.length;
      const bm = data().bookmarks.some(b => b.url === cur.url); $('[data-a=star]').setAttribute('aria-pressed', bm);
      win.setTitle(cur.title + ' — Navigateur');
    }
    function load(url, push = true) {
      url = normalize(url); if (push && cur.url !== url) { cur.back.push(cur.url); cur.fwd = []; } cur.url = url;
      $('[data-addr]').value = url.startsWith('nova://accueil') ? '' : url; const info = $('[data-info]'); info.hidden = true; view.innerHTML = '';
      const ext = $('[data-ext]');
      if (url.startsWith('nova://')) { ext.removeAttribute('href'); ext.style.opacity = .35; renderInternal(url); }
      else {
        ext.href = url; ext.style.opacity = 1; cur.title = host(url);
        info.hidden = false; info.innerHTML = `${N.ic('info', 16)}<span>Si la page reste vide, le site refuse l’affichage intégré.</span><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Ouvrir ${esc(host(url))} dans un vrai onglet ↗</a>`;
        const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'); fr.referrerPolicy = 'no-referrer'; fr.title = 'Page ' + host(url); fr.src = url; view.appendChild(fr);
        const origin = (() => { try { return new URL(url).origin; } catch (e) { return url; } })();
        const onV = e => { if (e.blockedURI && (e.blockedURI.startsWith(origin) || origin.startsWith(e.blockedURI)) && /frame|child|default/.test(e.violatedDirective || e.effectiveDirective || '')) blocked(url); };
        document.addEventListener('securitypolicyviolation', onV); fr.addEventListener('load', () => setTimeout(() => document.removeEventListener('securitypolicyviolation', onV), 1500));
        win.on('close', () => document.removeEventListener('securitypolicyviolation', onV));
        record(url, host(url));
      }
      drawTabs();
    }
    function blocked(url) { view.innerHTML = `<div class="nv-blocked">${N.ic('shield', 40)}<h3>Affichage intégré refusé</h3><p class="nv-mut">${esc(host(url))} ne peut pas être affiché à l’intérieur de cette page (protection du site ou de l’hébergement). Ce n’est pas une erreur de votre connexion.</p><a class="nv-btn pri" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Ouvrir dans un vrai onglet ↗</a></div>`; }
    function record(url, title) { if (!N.settings.get('privacy.history')) return; const d = data(); d.history = [{ url, title, t: Date.now() }].concat(d.history.filter(h => h.url !== url)).slice(0, 60); saveData(d); }
    function renderInternal(url) {
      const d = data(), page = url.replace('nova://', '');
      if (page.startsWith('site/')) { cur.title = 'Lumen'; const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-scripts'); fr.title = 'Lumen — site du studio web'; view.appendChild(fr);
        fetch('media/site-exemple.html').then(r => r.text()).then(t => { fr.srcdoc = t; }).catch(() => { fr.srcdoc = '<p style="font-family:sans-serif;padding:20px">Site indisponible.</p>'; }); record(url, 'Lumen'); return; }
      if (page === 'sites') { cur.title = 'Site du studio'; view.innerHTML = `<div class="nv-bhome" style="text-align:left"><h2>Le site du studio web</h2><p class="nv-mut">Le site dont le code complet est présenté dans le studio web, consultable ici comme un vrai site.</p><div class="nv-dial"><button data-go="nova://site/lumen"><i style="background:#1d1714;outline:3px solid #c8793a">L</i>Lumen<small class="nv-mut">Torréfacteur & café (fictif)</small></button></div></div>`; return; }
      if (page === 'historique') { cur.title = 'Historique'; view.innerHTML = `<div class="nv-bhome" style="text-align:left"><h2>Historique</h2>${N.settings.get('privacy.history') ? '' : '<p class="nv-mut">L’historique est désactivé dans Paramètres > Confidentialité.</p>'}${d.history.length ? `<button class="nv-btn sm" data-clearh>Effacer l’historique</button><div class="nv-sl" style="margin-top:10px">${d.history.map(h => `<button data-go="${esc(h.url)}">${N.ic('web', 18)}<span>${esc(h.title)}<small>${esc(h.url)} · ${new Date(h.t).toLocaleString('fr-FR')}</small></span></button>`).join('')}</div>` : '<p class="nv-mut">Aucune page visitée.</p>'}</div>`; return; }
      if (page === 'favoris') { cur.title = 'Favoris'; view.innerHTML = `<div class="nv-bhome" style="text-align:left"><h2>Favoris</h2>${d.bookmarks.length ? `<div class="nv-sl">${d.bookmarks.map((b, i) => `<div class="nv-row"><button class="nv-btn" style="flex:1;justify-content:flex-start" data-go="${esc(b.url)}">${N.ic('star', 16)}${esc(b.title)}</button><button class="nv-ib" data-unbm="${i}" aria-label="Retirer">${N.ic('trash')}</button></div>`).join('')}</div>` : '<p class="nv-mut">Ajoutez une page avec l’étoile de la barre d’adresse.</p>'}</div>`; return; }
      cur.title = 'Nouvel onglet'; const eng = N.settings.get('browser.engine');
      view.innerHTML = `<div class="nv-bhome">${N.appIcon('browser', 64)}<h2>Que cherchez-vous ?</h2><form class="nv-url" data-sf style="height:46px;max-width:560px;margin:0 auto">${N.ic('search', 18)}<input data-sq placeholder="Rechercher sur Internet" aria-label="Rechercher sur Internet"><select data-eng aria-label="Moteur de recherche" style="border:0;background:none;color:inherit;font:inherit">${Object.entries(ENG).map(([k, e]) => `<option value="${k}" ${k === eng ? 'selected' : ''}>${e[0]}</option>`).join('')}</select></form>
        <div class="nv-dial">${DIAL.map(([t, u, l, c]) => `<button data-go="${u}"><i style="background:${c}">${l}</i>${esc(t)}</button>`).join('')}${d.bookmarks.slice(0, 6).map(b => `<button data-go="${esc(b.url)}"><i style="background:var(--acc)">${esc(b.title[0] || '★')}</i>${esc(b.title)}</button>`).join('')}</div>
        <p class="nv-mut" style="margin-top:24px;font-size:12.5px">Les résultats de recherche et la plupart des grands sites s’ouvrent dans un vrai onglet de votre navigateur, car ils interdisent l’affichage intégré.</p></div>`;
    }
    win.body.addEventListener('submit', e => { e.preventDefault();
      if (e.target.matches('[data-f]')) load($('[data-addr]').value);
      if (e.target.matches('[data-sf]')) { const v = view.querySelector('[data-sq]').value.trim(); if (v) load((ENG[N.settings.get('browser.engine')] || ENG.google)[1] + encodeURIComponent(v)); } });
    win.body.addEventListener('change', e => { if (e.target.matches('[data-eng]')) N.settings.set('browser.engine', e.target.value); });
    win.body.addEventListener('click', e => {
      const cl = e.target.closest('[data-close]'); if (cl) { e.stopPropagation(); const i = tabs.findIndex(t => t.id === +cl.dataset.close); tabs.splice(i, 1); if (!tabs.length) return win.close(); if (!tabs.includes(cur)) { cur = tabs[Math.max(0, i - 1)]; load(cur.url, false); } drawTabs(); return; }
      const tb = e.target.closest('[data-tab]'); if (tb) { const t = tabs.find(x => x.id === +tb.dataset.tab); if (t !== cur) { cur = t; load(cur.url, false); } return; }
      const go = e.target.closest('[data-go]'); if (go) { load(go.dataset.go); return; }
      if (e.target.closest('[data-clearh]')) { const d = data(); d.history = []; saveData(d); load('nova://historique', false); return; }
      const ub = e.target.closest('[data-unbm]'); if (ub) { const d = data(); d.bookmarks.splice(+ub.dataset.unbm, 1); saveData(d); load('nova://favoris', false); return; }
      const a = e.target.closest('[data-a]'); if (!a || a.disabled) return; const k = a.dataset.a;
      if (k === 'newtab') newTab();
      if (k === 'back' && cur.back.length) { cur.fwd.push(cur.url); load(cur.back.pop(), false); }
      if (k === 'fwd' && cur.fwd.length) { cur.back.push(cur.url); load(cur.fwd.pop(), false); }
      if (k === 'reload') load(cur.url, false);
      if (k === 'home') load(N.settings.get('browser.home'));
      if (k === 'star') { const d = data(), i = d.bookmarks.findIndex(b => b.url === cur.url); if (i >= 0) d.bookmarks.splice(i, 1); else d.bookmarks.unshift({ url: cur.url, title: cur.title }); saveData(d); drawTabs(); N.notify({ title: i >= 0 ? 'Retiré des favoris' : 'Ajouté aux favoris', body: cur.title, app: 'browser' }); }
    });
    win.body.addEventListener('click', e => { const x = e.target.closest('[data-ext]'); if (x && !x.getAttribute('href')) e.preventDefault(); }, true);
    win.on('args', a => { if (a && a.url) newTab(a.url); });
    newTab(args.url || N.settings.get('browser.home'));
  } });
}
