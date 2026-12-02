/* App : Paramètres — interface unique au-dessus de NOVA.settings.
   Chaque contrôle écrit un chemin de paramètre (data-path) ; le shell réagit
   à l'événement « settings » et applique immédiatement le changement. */
{
const N = window.NOVA, esc = N.esc;
const CATS = [['perso', 'Personnalisation', 'palette'], ['update', 'Rubby Update', 'reload'], ['display', 'Affichage', 'monitor'], ['sound', 'Son', 'vol'], ['system', 'Système', 'info'], ['apps', 'Applications', 'apps'], ['privacy', 'Confidentialité', 'shield']];
const g = p => N.settings.get(p);
const tg = (l, p, sub = '', dis = false) => `<div class="nv-sr"><span>${esc(l)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><label class="nv-tg"><input type="checkbox" data-path="${p}" ${g(p) ? 'checked' : ''} ${dis ? 'disabled' : ''} aria-label="${esc(l)}"></label></div>`;
const rg = (l, p, min, max, step, mult = 1, unit = '', sub = '') => `<div class="nv-sr"><span>${esc(l)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><span style="flex:0 1 auto;display:flex;gap:10px;align-items:center"><input type="range" min="${min}" max="${max}" step="${step}" value="${Math.round(g(p) * mult)}" data-path="${p}" data-mult="${mult}" aria-label="${esc(l)}"><b data-out="${p}" style="min-width:48px;text-align:right">${Math.round(g(p) * mult)}${unit}</b></span></div>`;
const sg = (l, p, opts, sub = '', dis = false) => `<div class="nv-sr"><span>${esc(l)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><div class="nv-seg" role="group" aria-label="${esc(l)}">${opts.map(([v, t]) => `<button data-set="${p}" data-v='${JSON.stringify(v)}' aria-pressed="${JSON.stringify(g(p)) === JSON.stringify(v)}" ${dis ? 'disabled' : ''}>${esc(t)}</button>`).join('')}</div></div>`;
const co = (l, p, sub = '') => `<div class="nv-sr"><span>${esc(l)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><input type="color" value="${g(p)}" data-path="${p}" aria-label="${esc(l)}"></div>`;

N.app({ id: 'settings', name: 'Paramètres', icon: 'gear', color: '#64748b', cat: 'Système', system: true, w: 880, h: 580, size: '6 Mo',
  desc: 'Personnalisation, affichage, son, système, applications et confidentialité.',
  launch(win, args) {
    let cat = args.cat || 'perso', self = false;
    win.body.innerHTML = `<div class="nv-app-split"><nav class="nv-side" aria-label="Catégories"></nav><div class="nv-set" role="region"></div></div>`;
    const side = win.body.querySelector('.nv-side'), main = win.body.querySelector('.nv-set');
    const VIEWS = {
      perso() {
        const L = g('look'), mode = L.mode, walls = N.os.theme.walls, imgs = N.vfs.find('.img', '/Images').concat(N.vfs.find('.img', '/Bureau')).filter(e => e.node.k === 'img');
        const W = L.wall;
        return `<h3>Personnalisation</h3>
        <div class="nv-card"><h4>Thèmes prédéfinis</h4><div class="nv-themes">${Object.entries(N.themes).map(([id, t]) => { const lk = t.fn ? t.fn(N.os).look : t.look, m = lk.mode === 'light' ? (lk.light || N.defaultsFor(N.os).look.light) : (lk.dark || N.defaultsFor(N.os).look.dark); return `<button data-theme="${id}" aria-pressed="${L.theme === id}"><i style="background:${N.shell.wallCSS(lk.wall)}"><b style="background:${m.sec};box-shadow:0 0 0 2px ${lk.acc}"></b></i><span>${esc(t.n)}</span></button>`; }).join('')}</div></div>
        <div class="nv-card"><h4>Fond d’écran</h4><div class="nv-walls">${walls.map((w, i) => `<button data-wall='${JSON.stringify({ type: 'preset', i })}' style="background:${w}" aria-label="Fond ${i + 1}" aria-pressed="${W.type === 'preset' && W.i === i}"></button>`).join('')}${imgs.map(e => `<button data-wall='${esc(JSON.stringify({ type: 'img', path: e.path }))}' style="background:url('${N.shell.thumb(e.node)}')" aria-label="${esc(N.vfs.display(e.name, e.node))}" aria-pressed="${W.type === 'img' && W.path === e.path}"></button>`).join('')}</div>
          <div class="nv-sr"><span>Dégradé personnalisé</span><span style="flex:0 1 auto;display:flex;gap:8px;align-items:center"><input type="color" id="wa" value="${W.a || '#1e3c72'}" aria-label="Couleur 1"><input type="color" id="wb" value="${W.b || '#ff6a88'}" aria-label="Couleur 2"><button class="nv-btn sm" data-grad>Appliquer</button></span></div></div>
        <div class="nv-card"><h4>Couleurs</h4>${sg('Mode', 'look.mode', [['dark', 'Sombre'], ['light', 'Clair']])}${co('Couleur principale', `look.${mode}.pri`, 'Barre des tâches, menus')}${co('Couleur secondaire', `look.${mode}.sec`, 'Fond des fenêtres')}${co('Couleur d’accentuation', 'look.acc', 'Boutons, sélection, indicateurs')}
          <div class="nv-sr"><span>Accents rapides</span><div class="nv-sw">${[N.os.theme.accent, '#e5484d', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6'].map(c => `<button data-acc="${c}" style="background:${c}" aria-label="Accent ${c}" aria-pressed="${L.acc === c}"></button>`).join('')}</div></div></div>
        <div class="nv-card"><h4>Fenêtres et effets</h4>${rg('Opacité des fenêtres et panneaux', 'look.alpha', 50, 100, 1, 100, ' %', 'Plus bas = plus transparent')}${tg('Effet de verre (flou)', 'look.blur')}${tg('Animations', 'look.anim', 'Ouverture des fenêtres, menus, transitions')}${sg('Couleur du liquide (thème Rubby)', 'look.liq', [['iface', 'Couleur de l’interface'], ['rubis', 'Rubis']])}${tg('Éclaboussure à l’ouverture des applis', 'look.splash', 'Thème Rubby : l’appli jaillit dans une éclaboussure')}${tg('Écran de lancement plein écran', 'look.splashscr', 'Thème Rubby : logo de l’appli en grand avant la fenêtre')}${tg('Ombres', 'look.shadow')}${rg('Arrondi des coins', 'look.radius', 0, 24, 1, 1, ' px')}${sg('Taille des icônes', 'look.icon', [['s', 'Petites'], ['m', 'Moyennes'], ['l', 'Grandes']])}</div>
        <div class="nv-card"><h4>Barre des tâches</h4>${sg('Disposition', 'bar.layout', [['flottant', 'Flottante'], ['centre', 'Centrée'], ['gauche', 'À gauche'], ['dock', 'Dock latéral'], ['mac', 'Barre de menus + Dock'], ['gnome', 'Activités + Dock'], ['ubuntu', 'Barre verticale à gauche']])}${sg('Position', 'bar.pos', [['bottom', 'En bas'], ['top', 'En haut']], '', g('bar.layout') === 'dock')}${sg('Taille', 'bar.size', [['s', 'Compacte'], ['m', 'Normale'], ['l', 'Grande']])}${tg('Masquer automatiquement', 'bar.autohide', 'Réapparaît en approchant du bord', g('bar.layout') === 'dock')}${tg('Bouton de recherche', 'bar.search')}</div>`;
      },
      display() {
        return `<h3>Affichage</h3><div class="nv-card">
          <div class="nv-sr"><span>Résolution simulée<small>L’écran virtuel est mis à l’échelle dans votre fenêtre.</small></span><select data-path="display.res" aria-label="Résolution">${[['auto', 'Automatique (taille de la fenêtre)'], ['1280x720', '1280 × 720'], ['1366x768', '1366 × 768'], ['1600x900', '1600 × 900'], ['1920x1080', '1920 × 1080']].map(([v, l]) => `<option value="${v}" ${g('display.res') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          ${sg('Mise à l’échelle', 'display.scale', [[.75, '75 %'], [1, '100 %'], [1.25, '125 %'], [1.5, '150 %']], 'Taille du texte et des éléments')}
          ${rg('Luminosité (simulée)', 'display.bright', 30, 100, 1, 100, ' %')}
          ${sg('Organisation du bureau', 'display.arrange', [['libre', 'Libre'], ['grille', 'Grille'], ['nom', 'Par nom'], ['type', 'Par type']])}
          <div class="nv-sr"><span>Icônes du bureau<small>Remet toutes les icônes dans l’ordre.</small></span><button class="nv-btn" data-act="rearrange">Réorganiser</button></div>
          <div class="nv-sr"><span>Plein écran<small>Utilise tout l’écran de votre appareil.</small></span><button class="nv-btn" data-act="fullscreen">${document.fullscreenElement ? 'Quitter le plein écran' : 'Passer en plein écran'}</button></div>
          <div class="nv-sr"><span>Écrans<small>${window.screen.isExtended ? 'Plusieurs écrans détectés' : 'Un écran détecté'} · choisis sur quel écran afficher Rubby OS en plein écran.</small></span><button class="nv-btn" data-act="screens">Gérer les écrans</button></div></div>
          <p class="nv-mut">Écran réel détecté : ${screen.width} × ${screen.height} px, densité ×${(devicePixelRatio || 1).toFixed(2)} · zone d’affichage ${N.W} × ${N.H} px logiques.</p>`;
      },
      sound() {
        return `<h3>Son</h3><div class="nv-card">${rg('Volume général (simulé)', 'sound.vol', 0, 100, 1, 100, ' %', 'S’applique aux sons système et au lecteur multimédia')}${tg('Sons système', 'sound.sys', 'Clics, démarrage, corbeille, erreurs')}${tg('Sons des notifications', 'sound.notif')}${tg('Ne pas déranger', 'sound.dnd', 'Les notifications restent dans le centre, sans fenêtre ni son')}
          <div class="nv-sr"><span>Tester</span><span style="flex:0 1 auto;display:flex;gap:6px;flex-wrap:wrap"><button class="nv-btn sm" data-snd="click">Clic</button><button class="nv-btn sm" data-snd="notify">Notification</button><button class="nv-btn sm" data-snd="startup">Démarrage</button><button class="nv-btn sm" data-snd="error">Erreur</button></span></div></div>`;
      },
      system() {
        const used = N.storage.usage(), quota = 5 * 1024 * 1024, files = N.vfs.total(), inst = Object.keys(N.apps).filter(id => N.isInstalled(id) && !N.apps[id].hidden);
        const mem = navigator.deviceMemory ? `≥ ${navigator.deviceMemory} Go (indiqué par le navigateur)` : 'non communiquée par le navigateur';
        return `<h3>Système</h3>
        <div class="nv-card"><h4>Identité</h4><div class="nv-sr"><label for="sHost">Nom de l’ordinateur<small>Affiché dans le terminal</small></label><input class="nv-in" id="sHost" style="max-width:240px" value="${esc(g('sys.host'))}" data-text="sys.host"></div><div class="nv-sr"><label for="sUser">Nom d’utilisateur<small>Session locale de démonstration</small></label><input class="nv-in" id="sUser" style="max-width:240px" value="${esc(g('sys.user'))}" data-text="sys.user"></div></div>
        <div class="nv-card"><h4>Système d’exploitation</h4><table class="nv-kv"><tbody>${[['Nom', N.os.name], ['Version', `${N.version} (${N.build})`], ['Nature', 'Simulation dans le navigateur — pas un système installé'], ['Interface', N.os.tagline]].map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>
        <div class="nv-card"><h4>Matériel</h4><table class="nv-kv"><tbody>${[['Processeur', `${navigator.hardwareConcurrency || '?'} threads logiques (indiqué par le navigateur)`], ['Mémoire', mem], ['Écran', `${screen.width} × ${screen.height} px`], ['Langue', navigator.language], ['Matériel simulé de référence', (N.os.minConfig || []).map(r => r[0] + ' : ' + r[1]).join(' · ') || '—']].map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>
        <div class="nv-card"><h4>Stockage</h4><p>Fichiers de démonstration : <b>${N.vfs.fmtSize(files)}</b></p><p>Stockage local utilisé par la simulation : <b>${N.vfs.fmtSize(used)}</b> sur environ 5 Mo autorisés par le navigateur</p><div class="nv-meter"><i style="width:${Math.min(100, used / quota * 100).toFixed(1)}%"></i></div><button class="nv-btn sm" data-goto="privacy">Gérer les données…</button></div>
        <div class="nv-card"><h4>Applications installées (${inst.length})</h4><p>${inst.map(id => esc(N.appName(id))).join(' · ')}</p></div>`;
      },
      apps() {
        const ids = Object.keys(N.apps).filter(id => !N.apps[id].hidden).sort((a, b) => N.appName(a).localeCompare(N.appName(b), 'fr')), start = g('apps.start'), pins = g('apps.pinned');
        const ord = start.filter(id => N.isInstalled(id));
        return `<h3>Applications</h3><div class="nv-card"><h4>Applications</h4>${ids.map(id => { const a = N.apps[id], inst = N.isInstalled(id), en = N.isEnabled(id);
          return `<div class="nv-approw">${N.appIcon(id, 34)}<span><b>${esc(N.appName(id))}</b><small class="nv-mut" style="display:block">${a.system ? 'Système' : inst ? 'Installée' : 'Non installée'} · ${esc(a.size)}</small></span><div class="nv-acts">
            ${inst ? `<button class="nv-chip" data-en="${id}" aria-pressed="${en}" ${a.id === 'settings' || a.id === 'store' ? 'disabled' : ''} title="Activer / désactiver">${en ? 'Activée' : 'Désactivée'}</button><button class="nv-chip" data-pin="${id}" aria-pressed="${pins.includes(id)}">Barre des tâches</button><button class="nv-chip" data-lnk="${id}" aria-pressed="${N.shell.hasShortcut(id)}">Bureau</button>${a.system ? '' : `<button class="nv-chip" data-un="${id}">Désinstaller</button>`}` : `<button class="nv-chip" data-inst="${id}">Installer…</button>`}</div></div>`; }).join('')}</div>
          <div class="nv-card"><h4>Organisation du menu démarrer</h4><p class="nv-mut">Ordre des applications épinglées.</p>${ord.map((id, i) => `<div class="nv-approw">${N.appIcon(id, 26)}<span>${esc(N.appName(id))}</span><div class="nv-acts"><button class="nv-ib" data-mv="${id}" data-d="-1" aria-label="Monter" ${i ? '' : 'disabled'}>${N.ic('up')}</button><button class="nv-ib" data-mv="${id}" data-d="1" aria-label="Descendre" ${i < ord.length - 1 ? '' : 'disabled'} style="transform:rotate(180deg)">${N.ic('up')}</button></div></div>`).join('')}</div>`;
      },
      privacy() {
        const keys = N.storage.keys();
        return `<h3>Confidentialité</h3><div class="nv-card"><h4>Préférences locales</h4>
          <div class="nv-sr"><span>Conserver mes données sur cet appareil<small>Paramètres, fichiers, applications installées et disposition du bureau. Désactivé : tout est effacé à la fermeture de la démo.</small></span><label class="nv-tg"><input type="checkbox" data-persist ${N.storage.persist ? 'checked' : ''} aria-label="Conserver mes données"></label></div>
          ${tg('Historique de navigation', 'privacy.history', 'Mémorise les pages visitées dans le Navigateur')}
          <div class="nv-sr"><span>Historique du navigateur et de YouTube</span><button class="nv-btn sm" data-act="clearhist">Effacer</button></div>
          <div class="nv-sr"><span>Données des applications sociales de démonstration<small>J’aime, commentaires et publications locales</small></span><button class="nv-btn sm" data-act="clearsocial">Effacer</button></div></div>
          <div class="nv-card"><h4>Ce qui est enregistré</h4><p class="nv-mut">Aucune donnée n’est envoyée sur Internet : tout reste dans le stockage local de votre navigateur.</p><table class="nv-kv"><tbody>${keys.map(k => { let n = 0; try { n = localStorage.getItem(k).length * 2; } catch (e) {} return `<tr><th>${esc(k.replace(N.storage.ns + '.', ''))}</th><td>${N.vfs.fmtSize(n)}</td></tr>`; }).join('') || '<tr><td>Rien pour l’instant.</td></tr>'}</tbody></table></div>
          <div class="nv-card"><h4>Réinitialisation</h4><p>Remet le simulateur dans son état d’origine : fichiers, paramètres, applications, bureau.</p><button class="nv-btn danger" data-act="reset">Réinitialiser toutes les données de démonstration</button></div>`;
      }
    };
    function render() {
      side.innerHTML = CATS.map(([k, l, ic]) => `<button data-cat="${k}" aria-current="${k === cat}">${N.ic(ic)}${esc(l)}</button>`).join('');
      const sc = main.scrollTop; main.innerHTML = VIEWS[cat](); main.scrollTop = sc;
      win.setTitle('Paramètres — ' + CATS.find(c => c[0] === cat)[1]);
    }
    const set = (p, v) => { self = true; N.settings.set(p, v); self = false; };
    win.body.addEventListener('click', async e => {
      const c = e.target.closest('[data-cat]'); if (c) { if (c.dataset.cat === 'update') { N.launch('update'); return; } cat = c.dataset.cat; main.scrollTop = 0; render(); return; }
      const go = e.target.closest('[data-goto]'); if (go) { cat = go.dataset.goto; render(); return; }
      const s = e.target.closest('[data-set]'); if (s && !s.disabled) { set(s.dataset.set, JSON.parse(s.dataset.v)); render(); return; }
      const th = e.target.closest('[data-theme]'); if (th) { N.applyTheme(th.dataset.theme); render(); return; }
      const wl = e.target.closest('[data-wall]'); if (wl) { set('look.wall', JSON.parse(wl.dataset.wall)); render(); return; }
      if (e.target.closest('[data-grad]')) { set('look.wall', { type: 'grad', a: main.querySelector('#wa').value, b: main.querySelector('#wb').value }); render(); return; }
      const ac = e.target.closest('[data-acc]'); if (ac) { set('look.acc', ac.dataset.acc); render(); return; }
      const sn = e.target.closest('[data-snd]'); if (sn) { const k = sn.dataset.snd; if (k === 'notify') N.notify({ title: 'Notification de test', body: 'Voici à quoi ressemble une notification.', app: 'settings' }); else N.sound.play(k); return; }
      const en = e.target.closest('[data-en]'); if (en && !en.disabled) { const id = en.dataset.en, d = g('apps.disabled'); set('apps.disabled', d.includes(id) ? d.filter(x => x !== id) : d.concat(id)); if (!d.includes(id)) N.wm.wins.filter(w => w.app.id === id).forEach(w => N.wm.close(w)); N.emit('apps'); render(); return; }
      const pn = e.target.closest('[data-pin]'); if (pn) { N.shell.togglePin(pn.dataset.pin); render(); return; }
      const lk = e.target.closest('[data-lnk]'); if (lk) { N.shell.toggleShortcut(lk.dataset.lnk); render(); return; }
      const un = e.target.closest('[data-un]'); if (un) { await N.shell.uninstall(un.dataset.un); render(); return; }
      const ins = e.target.closest('[data-inst]'); if (ins) { N.wm.open('store', { show: ins.dataset.inst }); return; }
      const mv = e.target.closest('[data-mv]'); if (mv) { const id = mv.dataset.mv, ord = g('apps.start').filter(x => N.isInstalled(x)), rest = g('apps.start').filter(x => !N.isInstalled(x)), i = ord.indexOf(id), j = i + +mv.dataset.d; if (j < 0 || j >= ord.length) return; [ord[i], ord[j]] = [ord[j], ord[i]]; set('apps.start', ord.concat(rest)); render(); return; }
      const a = e.target.closest('[data-act]'); if (a) {
        const k = a.dataset.act;
        if (k === 'fullscreen') { N.shell.fullscreen(); setTimeout(render, 400); }
        if (k === 'screens' && N.screens) N.screens.detect();
        if (k === 'rearrange') { N.shell.resetPos(); N.notify({ title: 'Icônes réorganisées', app: 'settings' }); }
        if (k === 'clearhist') { N.storage.set('browser', { history: [], bookmarks: (N.storage.get('browser', {}).bookmarks || []) }); N.storage.set('yt', { history: [] }); N.notify({ title: 'Historique effacé', app: 'settings' }); render(); }
        if (k === 'clearsocial') { N.storage.set('social', {}); N.storage.set('tiktok', {}); N.notify({ title: 'Données sociales effacées', app: 'settings' }); render(); }
        if (k === 'reset' && await N.ui.confirm('Tout réinitialiser ?', 'Fichiers, paramètres, applications installées et disposition du bureau reviendront à l’état d’origine.', 'Réinitialiser', true)) N.shell.reboot(true);
      }
    });
    win.body.addEventListener('input', e => {
      const el = e.target, p = el.dataset.path; if (!p) return;
      if (el.type === 'range') { const v = +el.value / +(el.dataset.mult || 1); set(p, v); const o = main.querySelector(`[data-out="${p}"]`); if (o) o.textContent = el.value + (o.textContent.match(/[^\d]+$/) || [''])[0]; }
      else if (el.type === 'color') set(p, el.value);
    });
    win.body.addEventListener('change', e => {
      const el = e.target;
      if (el.matches('[data-persist]')) { N.storage.setPersist(el.checked); if (el.checked) { N.settings.save(); N.vfs.save(); N.storage.set('desk', N.storage.get('desk', {})); } N.notify({ title: el.checked ? 'Données conservées sur cet appareil' : 'Mode éphémère activé', body: el.checked ? '' : 'Les données locales ont été effacées ; elles disparaîtront à la fermeture.', app: 'settings' }); render(); return; }
      if (el.dataset.text) { const v = el.value.trim().slice(0, 32); if (v) set(el.dataset.text, el.dataset.text === 'sys.host' ? v.replace(/[^\w.-]+/g, '-') : v); render(); return; }
      const p = el.dataset.path; if (!p) return;
      if (el.type === 'checkbox') { set(p, el.checked); render(); }
      else if (el.tagName === 'SELECT') { set(p, el.value); render(); }
      else if (el.type === 'color') render();
    });
    const off = N.on('settings', () => { if (!self && !main.contains(document.activeElement)) render(); });
    const off2 = N.on('apps', () => { if (cat === 'apps' || cat === 'system') render(); });
    win.on('close', () => { off(); off2(); });
    win.on('args', a => { if (a && a.cat) { cat = a.cat; render(); } });
    render();
  } });
}
