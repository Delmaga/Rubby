/* App : À propos — informations, architecture (simulé ↔ futur réel), feuille de route. */
{
const N = window.NOVA, esc = N.esc, R = window.RT;
N.app({ id: 'about', name: 'À propos', icon: 'info', color: '#6d28d9', cat: 'Système', single: true, w: 760, h: 560, size: '1 Mo',
  desc: 'Informations sur le système, architecture du simulateur et feuille de route vers un vrai OS.',
  launch(win) {
    let tab = 'sys';
    win.body.innerHTML = `<div class="nv-app-split"><nav class="nv-side">${[['sys', 'Système', 'info'], ['arch', 'Architecture', 'code'], ['road', 'Feuille de route', 'up']].map(([k, l, ic]) => `<button data-t="${k}">${N.ic(ic)}${l}</button>`).join('')}</nav><div class="nv-about" data-c></div></div>`;
    const c = win.body.querySelector('[data-c]');
    const V = {
      sys: () => `<div style="text-align:center;padding:10px 0 18px">${R.osLogo(N.os, 76)}<h2 style="margin:10px 0 2px;font-family:${N.os.font}">${esc(N.os.name)}</h2><p class="nv-mut" style="margin:0">${esc(N.os.tagline)}</p></div>
        <table><tbody><tr><th>Version du simulateur</th><td>${N.version} (${N.build})</td></tr><tr><th>Nature</th><td><b>Version web</b> de Rubby OS : l’interface tourne dans le navigateur. La version installable (base Linux) reprendra cette interface.</td></tr><tr><th>Applications</th><td>${Object.keys(N.apps).filter(N.isInstalled).length} installée(s) sur ${Object.keys(N.apps).length}</td></tr><tr><th>Données</th><td>Stockées localement dans votre navigateur (${N.vfs.fmtSize(N.storage.usage())})</td></tr></tbody></table>
        <div class="nv-row" style="margin-top:16px;flex-wrap:wrap"><button class="nv-btn pri" data-open-upd>Rechercher des mises à jour</button><button class="nv-btn" data-t="arch">Voir l’architecture</button></div>`,
      arch: () => `<h3 style="margin-top:0">Ce qui est simulé, ce qui deviendra réel</h3><p class="nv-mut">Le simulateur est découpé comme un vrai système : chaque service a une API que les applications utilisent. Dans le futur OS, ces mêmes contrats seront réimplémentés au-dessus d’un vrai noyau.</p>
        <table><thead><tr><th>Sous-système</th><th>Aujourd’hui (navigateur)</th><th>Futur OS installable</th></tr></thead><tbody>${N.capabilities.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table>
        <h4>Modules du code</h4><table><tbody>${[['js/os/core.js', 'Bus d’événements, stockage, paramètres, thèmes, sons, registre des applications'], ['js/os/vfs.js', 'Système de fichiers virtuel'], ['js/os/wm.js', 'Gestionnaire de fenêtres'], ['js/os/shell.js', 'Bureau, barre des tâches, menu démarrer, menus, dialogues'], ['js/os/apps/*.js', 'Une application par fichier, enregistrée via NOVA.app()']].map(r => `<tr><td><code>${r[0]}</code></td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>`,
      road: () => `<h3 style="margin-top:0">Feuille de route vers un vrai système</h3><ol>
        <li><b>Maquette fonctionnelle (ici)</b> — valider l’ergonomie, les applications et les réglages avec des utilisateurs.</li>
        <li><b>Base technique</b> — choisir entre un noyau Linux existant (voie réaliste : pilotes déjà disponibles) ou un noyau écrit de zéro (projet de recherche long).</li>
        <li><b>Environnement graphique</b> — compositeur Wayland et bureau natif reprenant ce shell (barre, menu, fenêtres, thèmes).</li>
        <li><b>Système de fichiers et comptes</b> — partitions, droits, utilisateurs, chiffrement.</li>
        <li><b>Applications natives</b> — portage des applications de la démo, gestionnaire de paquets et mises à jour.</li>
        <li><b>Installation</b> — image ISO amorçable, installateur graphique, installation à côté ou à la place de Windows, tests sur matériel réel.</li></ol>
        <p class="nv-mut">Le simulateur reste utile tout au long du projet : c’est le cahier des charges interactif du futur système.</p>`
    };
    const draw = () => { win.body.querySelectorAll('.nv-side [data-t]').forEach(b => b.setAttribute('aria-current', b.dataset.t === tab)); c.innerHTML = V[tab](); };
    win.body.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); return; } if (e.target.closest('[data-open-upd]')) { N.launch('update'); return; } if (false) { const o = N.os; R.closeOS(); R.contact({ subject: (o.status === 'dev' ? 'Intérêt pour ' : 'Demande d’acquisition — ') + o.name, body: `Bonjour,\n\nAprès avoir testé la démo, je souhaite ${o.status === 'dev' ? 'être prévenu(e) de la sortie de' : 'obtenir'} ${o.name}.\n` }); } });
    draw();
  } });
}
