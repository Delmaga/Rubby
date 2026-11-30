/* App : Boutique — parcourir, installer (avec progression), lancer, désinstaller. */
{
const N = window.NOVA, esc = N.esc;
const CATS = ['Toutes', 'Système', 'Internet', 'Multimédia', 'Social', 'Outils'];
const busy = {};
N.app({ id: 'store', name: 'Boutique', icon: 'store', color: '#db2777', cat: 'Système', system: true, w: 860, h: 560, size: '3 Mo',
  desc: 'Installe et gère les applications de Rubby OS.',
  launch(win, args) {
    let cat = 'Toutes', q = '', show = args.show || null;
    win.body.innerHTML = `<div class="nv-store"></div>`; const box = win.body.firstElementChild;
    const list = () => Object.values(N.apps).filter(a => !a.hidden && (cat === 'Toutes' || a.cat === cat) && (!q || (a.name + ' ' + a.desc).toLowerCase().includes(q)));
    const btn = a => busy[a.id] != null ? `<button class="nv-btn" disabled>Installation…</button>` : N.isInstalled(a.id) ? `<button class="nv-btn pri" data-open="${a.id}">Ouvrir</button>${a.system ? '' : `<button class="nv-btn" data-un="${a.id}">Désinstaller</button>`}` : `<button class="nv-btn pri" data-inst="${a.id}">Installer</button>`;
    function draw() {
      if (show) { const a = N.apps[show]; win.setTitle(a.name + ' — Boutique');
        box.innerHTML = `<button class="nv-link" data-back>‹ Toutes les applications</button><div class="nv-hero">${N.appIcon(a.id, 84)}<div style="flex:1;min-width:200px"><h3 style="margin:0 0 4px;font-size:24px">${esc(a.name)}</h3><p class="nv-mut" style="margin:0">${esc(a.cat)} · ${esc(a.size)} · ${a.system ? 'Application système' : 'Application Rubby OS'}</p><div class="nv-row" style="margin-top:12px;flex-wrap:wrap">${btn(a)}</div><div class="nv-prog" ${busy[a.id] != null ? '' : 'hidden'}><i style="width:${busy[a.id] || 0}%"></i></div><small class="nv-mut" data-st></small></div></div>
          <div class="nv-card"><h4>Description</h4><p>${esc(a.desc)}</p>${a.note ? `<p class="nv-mut">${esc(a.note)}</p>` : ''}</div>
          <div class="nv-card"><h4>Informations</h4><table class="nv-kv"><tbody><tr><th>Éditeur</th><td>Rubby</td></tr><tr><th>Taille</th><td>${esc(a.size)}</td></tr><tr><th>Statut</th><td>${N.isInstalled(a.id) ? (N.isEnabled(a.id) ? 'Installée' : 'Installée, désactivée') : 'Non installée'}</td></tr><tr><th>Fonctionnement</th><td>Version web de Rubby OS</td></tr></tbody></table></div>`; return; }
      win.setTitle('Boutique');
      const L = list(), inst = L.filter(a => N.isInstalled(a.id)).length;
      box.innerHTML = `<div class="nv-hero">${N.appIcon('store', 64)}<div style="flex:1;min-width:200px"><h3 style="margin:0;font-size:22px">Boutique</h3><p class="nv-mut" style="margin:2px 0 0">Installez des applications dans la simulation. Rien n’est téléchargé depuis Internet.</p></div><div class="nv-url" style="flex:0 1 240px">${N.ic('search', 16)}<input data-q placeholder="Rechercher une application" value="${esc(q)}" aria-label="Rechercher une application"></div></div>
        <div class="nv-row" style="flex-wrap:wrap;margin-bottom:12px">${CATS.map(c => `<button class="nv-chip" data-cat="${c}" aria-pressed="${c === cat}">${c}</button>`).join('')}<span class="nv-mut" style="margin-left:auto;font-size:12.5px">${inst} / ${L.length} installée(s)</span></div>
        <div class="nv-sgrid">${L.map(a => `<div class="nv-sapp" data-show="${a.id}" tabindex="0" role="button" aria-label="${esc(a.name)}">${N.appIcon(a.id, 48)}<div style="flex:1"><b>${esc(a.name)}</b><small>${esc(a.cat)} · ${esc(a.size)}</small><small style="margin:4px 0 8px">${esc(a.desc)}</small><div class="nv-row" style="flex-wrap:wrap;margin:0">${btn(a)}</div><div class="nv-prog" ${busy[a.id] != null ? '' : 'hidden'}><i style="width:${busy[a.id] || 0}%"></i></div></div></div>`).join('') || '<p class="nv-mut">Aucune application ne correspond.</p>'}</div>`;
      const qi = box.querySelector('[data-q]'); qi.oninput = () => { q = qi.value.trim().toLowerCase(); draw(); const n = box.querySelector('[data-q]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
    }
    function install(id) {
      if (busy[id] != null) return; busy[id] = 0; draw(); const a = N.apps[id]; let p = 0, phase = 'Téléchargement';
      const iv = setInterval(() => {
        p += 4 + Math.random() * 9; if (p > 60) phase = 'Installation'; if (p > 92) phase = 'Configuration';
        busy[id] = Math.min(100, p);
        box.querySelectorAll(`[data-show="${id}"] .nv-prog i, .nv-hero .nv-prog i`).forEach(i => { i.style.width = busy[id] + '%'; });
        const st = box.querySelector('[data-st]'); if (st) st.textContent = `${phase}… ${Math.round(busy[id])} %`;
        if (p >= 100) { clearInterval(iv); delete busy[id]; N.install(id); if (!N.settings.get('apps.start').includes(id)) N.settings.set('apps.start', N.settings.get('apps.start').concat(id)); N.notify({ title: a.name + ' est installée', body: 'Retrouvez-la dans le menu démarrer.', app: id }); if (win.el.isConnected) draw(); }
      }, R0());
      win.on('close', () => { /* l'installation continue en arrière-plan, comme un vrai gestionnaire de paquets */ });
    }
    const R0 = () => window.RT.reduced ? 30 : 130;
    win.body.addEventListener('click', async e => {
      const b = e.target.closest('[data-inst],[data-open],[data-un],[data-back],[data-cat]');
      if (b) { e.stopPropagation();
        if (b.dataset.inst) install(b.dataset.inst);
        if (b.dataset.open) N.launch(b.dataset.open);
        if (b.dataset.un) { await N.shell.uninstall(b.dataset.un); draw(); }
        if (b.hasAttribute('data-back')) { show = null; draw(); }
        if (b.dataset.cat) { cat = b.dataset.cat; draw(); }
        return; }
      const s = e.target.closest('[data-show]'); if (s) { show = s.dataset.show; draw(); box.scrollTop = 0; }
    });
    win.body.addEventListener('keydown', e => { const s = e.target.closest('[data-show]'); if (s && e.key === 'Enter' && e.target === s) { show = s.dataset.show; draw(); } });
    const off = N.on('apps', () => { if (win.el.isConnected) draw(); }); win.on('close', off);
    win.on('args', a => { if (a && a.show) { show = a.show; draw(); } });
    draw();
  } });
}
