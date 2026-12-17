/* ==========================================================================
   QUOI DE NEUF — s'ouvre une fois après une grosse mise à jour, pour découvrir
   (et essayer en un clic) tout ce qui a changé.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}; if (!N || !RN.pc) return;
  const esc = N.esc, ED = 'decembre-2026m';
  const L = [
    ['🦠', 'Antivirus dans Rubby Sécurité', 'Nouvel onglet Antivirus : état de Microsoft Defender, analyse rapide, mise à jour des définitions et menaces trouvées.', () => N.launch('rubbysecu')],
    ['🌌', 'Minuit tout neuf', 'Le thème Rubby / Minuit a une aurore qui bouge doucement, des étoiles, une barre en verre et des fenêtres qui s’ouvrent en douceur.', () => N.applyTheme('minuit')],
    ['🫧', 'macOS en verre', 'Le style macOS passe en « verre liquide » comme sur iPhone : dock, menus et fenêtres transparents.', () => N.applyTheme('mac')],
    ['🔒', 'Verrou Rubby au réveil', 'Après une veille, Rubby demande ton code devant le PC. Depuis ton téléphone relié, la prise en main passe sans code. Réglage dans l’appli Allumage.', () => N.launch('allumage')],
    ['🎨', 'Thèmes simplifiés', 'Rubby / Minuit (par défaut), Windows, macOS et Linux. Les thèmes Système et Rubby clair sont retirés.', () => N.launch('settings')],
    ['💻', 'Terminal = le vrai CMD', 'L’appli Terminal ouvre maintenant l’invite de commandes de Windows, avec onglets et Claude Code.', () => N.launch('pcterm', { kind: 'cmd' })],
    ['✳', 'Claude Code dans Rubby', 'Nouvelle Invite de commandes : un vrai terminal (PowerShell, CMD) avec onglets, et le bouton « Claude Code » (installation officielle en un clic). Clic droit sur un dossier › « Lancer Claude Code ici ».', () => N.launch('pcterm', { kind: 'claude' })],
    ['📌', 'Accès rapide et Récents', 'Explorateur : clic droit sur un dossier › « Épingler à l’accès rapide ». Tes derniers fichiers ouverts sont dans « Récents ».', () => N.launch('pcfiles')],
    ['🎞️', 'Fond d’écran animé', 'Ouvre une vidéo dans la Visionneuse › « Fond animé » : elle tourne en boucle sur ton bureau et se met en pause pendant tes jeux.', () => N.launch('visio')],
    ['🎮', 'Pilote de la carte graphique', 'Réglages du PC › Écran : Rubby te dit si ton pilote NVIDIA / AMD est vieux et t’aide à le mettre à jour.', () => N.launch('pcset', { tab: 'ecran' })],
    ['🔌', 'Allumer le PC avec une prise connectée', 'Appli Allumage : le chemin exact du réglage BIOS pour ta carte mère.', () => N.launch('allumage')],
    ['🗂️', 'Onglets dans l’Explorateur', 'Ctrl+T pour un nouvel onglet, Ctrl+W pour le fermer, clic molette sur un dossier pour l’ouvrir dans un onglet.', () => N.launch('pcfiles')],
    ['📂', 'Ouvrir avec…', 'Clic droit sur un fichier › « Ouvrir avec… » : choisis le logiciel (et coche « toujours ») sans passer par Windows.', () => N.launch('pcfiles')],
    ['🟨', 'Post-it sur le bureau', 'Colle des notes colorées sur ton fond d’écran, déplace-les, change leur couleur.', () => N.postit && N.postit.add()],
    ['🔁', 'Diaporama en fond d’écran', 'Dans la Visionneuse : « Dossier en fond » met toutes les photos d’un dossier en fond d’écran, qui changent toutes seules.', () => N.launch('visio')],
    ['🌤️', 'Widgets (Win+W)', 'Météo de ta ville, agenda du jour, état du PC, musique, bloc-notes et raccourcis. Clique sur la météo dans la barre.', () => N.widgets && N.widgets.open()],
    ['📅', 'Agenda', 'Rendez-vous, anniversaires (chaque année), jours fériés et rappels qui s’affichent à l’heure. Plus besoin du calendrier Windows.', () => N.launch('agenda')],
    ['🎬', 'Enregistreur d’écran', 'Filme ton écran avec le son du PC (Win+Maj+R, ou dis « Rubby, enregistre mon écran »). Les vidéos vont dans Vidéos › Rubby.', () => N.launch('rec')],
    ['🖼️', 'Visionneuse Rubby', 'Photos, vidéos, musiques et PDF du PC s’ouvrent dans Rubby : zoom, rotation, diaporama, fond d’écran en un clic.', () => N.launch('visio')],
    ['🗂️', 'Explorateur : aperçu et miniatures', 'Bouton « Aperçu » pour voir un fichier sans l’ouvrir, et les photos s’affichent en vraies miniatures.', () => N.launch('pcfiles')],
    ['🎚️', 'Volume par appli', 'Dans le Centre de contrôle : règle le son de chaque appli (jeu, Discord, musique…) séparément.', null],
    ['🎛️', 'Centre de contrôle', 'Wi-Fi, Bluetooth, Ne pas déranger, Mode jeu, volume, luminosité, éclairage nocturne… un clic sur l’icône curseurs de la barre.', () => { const b = document.querySelector('.pcs-qsb'); b && b.click(); }],
    ['⚙️', 'Réglages du PC', 'Wi-Fi, Bluetooth, son, écran, alimentation, imprimantes, applis au démarrage, stockage, mises à jour Windows. Plus besoin de Windows. (Win+X)', () => N.launch('pcset')],
    ['📦', 'Installer des applis', 'Claude, Discord, Steam, OBS… et des milliers d’autres, installées directement depuis Rubby. Tape juste le nom dans le menu Démarrer.', () => N.launch('pcset', { tab: 'applis' })],
    ['⚡', 'Allumer le PC depuis ton téléphone', 'Sans box ni matériel : la veille rallumable. Bouton « ⚡ Allumer mon PC » dans Rubby Mobile.', () => N.launch('allumage')],
    ['🌍', 'Prise en main de partout', 'En 4G ou avec une box stricte, le téléphone passe tout seul par le relais Rubby, chiffré.', null],
    ['⌨️', 'Les raccourcis Windows dans Rubby', 'Win+flèches (coller les fenêtres), Win+V (presse-papiers), Win+. (émojis), Win+P (écrans), Win+1…9, Win+M, Win+Tab.', () => window.__rbPanels && window.__rbPanels.clipPanel()],
    ['🔑', 'Démarrage direct dans Rubby', 'Saute l’écran de connexion de Windows (Réglages du PC → Alimentation).', () => N.launch('pcset', { tab: 'alim' })],
    ['🖼️', 'Fond d’écran du jour', 'Une nouvelle photo magnifique chaque jour.', () => N.launch('pcset', { tab: 'ecran' })],
    ['📊', 'Gestionnaire des tâches', 'Le vrai : programmes, processeur, mémoire, « Fin de tâche » et graphiques. (Ctrl+Maj+Échap)', () => N.launch('taskmgr')],
    ['🌅', 'Éclairage nocturne', 'Écran plus doux le soir, automatique de 21h à 7h si tu veux (Centre de contrôle).', () => { const b = document.querySelector('.pcs-qsb'); b && b.click(); }],
    ['🌌', 'Économiseur d’écran', 'Une grande horloge sur la photo du jour quand tu ne touches plus au PC.', () => window.__rbSaver && window.__rbSaver()],
    ['🗂️', 'Explorateur', '.zip, recherche dans les sous-dossiers, corbeille du PC, éjection des clés USB.', () => N.launch('pcfiles')],
    ['🎮', 'Tranquille en jeu', 'Les notifications attendent la fin de ta partie, et Rubby se fait discret.', null],
    ['🗣️', 'Rubby t’obéit', '« installe Discord », « mets le son sur le casque », « active le Bluetooth », « mode performance »…', () => N.apps.rubbyia && N.launch('rubbyia')]
  ];
  N.app({ id: 'nouveautes', name: 'Quoi de neuf', icon: 'star', color: '#e11d48', cat: 'Système', system: true, single: true, w: 760, h: 640, desc: 'Toutes les nouveautés de Rubby OS.',
    launch(win) {
      win.body.innerHTML = `<div class="rbw"><section class="rbw-hero ok" style="background:linear-gradient(135deg,color-mix(in srgb,var(--acc,#e11d48) 30%,transparent),transparent)"><div class="rbw-ic" style="font-size:30px">✨</div><div><h2>Rubby a fait peau neuve</h2><p class="nv-mut">Tout ce que tu faisais dans Windows se fait maintenant dans Rubby. Essaie !</p></div></section>
        <section class="rbs-card pcs-list">${L.map(([ic, t, d, f], i) => `<div class="pcs-it"><span class="pcs-ic" style="font-size:22px">${ic}</span><div class="pcs-n"><b>${esc(t)}</b><small style="white-space:normal;display:block">${esc(d)}</small></div>${f ? `<button class="nv-btn sm pri" data-nw="${i}">Essayer</button>` : ''}</div>`).join('')}</section></div>`;
      win.body.addEventListener('click', e => { const b = e.target.closest('[data-nw]'); if (b) { const f = L[+b.dataset.nw][3]; try { f && f(); } catch (er) {} } });
    } });
  /* ouverture automatique une seule fois */
  const tryOpen = (n = 0) => { if (N.secondary || N.storage.get('nouveautes.vu') === ED || n > 120) return; if (document.querySelector('.rba-gate')) return setTimeout(() => tryOpen(n + 1), 5000); N.storage.set('nouveautes.vu', ED); N.launch('nouveautes'); };
  N.on('booted', () => setTimeout(tryOpen, 6000));
})();
