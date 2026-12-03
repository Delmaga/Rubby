/* ==========================================================================
   RUBBY RH — gestion des ressources humaines
   Salariés, services, organigramme, congés et absences (demandes, validation,
   calendrier, soldes), entretiens, formations, recrutement (kanban),
   masse salariale, registre du personnel, alertes (fins d'essai, CDD…).
   ========================================================================== */
(function () {
  const B = window.RBIZ, N = window.NOVA; if (!B || !N) return;
  const { esc } = B, M = 'rh';
  const CONTRATS = ['CDI', 'CDD', 'Alternance', 'Stage', 'Intérim', 'Freelance'];
  const STATUTS = ['Actif', 'Suspendu', 'Sorti'];
  const ABS = ['Congés payés', 'RTT', 'Maladie', 'Sans solde', 'Formation', 'Télétravail', 'Événement familial', 'Accident du travail', 'Congé maternité/paternité'];
  const ETAPES = ['Candidature reçue', 'Présélection', 'Entretien 1', 'Entretien 2', 'Offre envoyée', 'Embauché', 'Refusé'];
  const nom = r => r ? ((r.prenom || '') + ' ' + (r.nom || '')).trim() || '(sans nom)' : '';
  const badge = (t, c) => `<span class="rbz-badge ${c || ''}">${esc(t)}</span>`;
  const stBadge = s => badge(s, { Validée: 'ok', Refusée: 'no', Demandée: 'wait', Actif: 'ok', Sorti: 'no', Suspendu: 'wait', Réalisé: 'ok', Planifié: 'info', Ouvert: 'info', Pourvu: 'ok', Fermé: 'no' }[s]);
  const salarieRef = { kind: 'salarie', label: nom };

  const F_SAL = () => [
    { k: 'matricule', l: 'Matricule', ro: true, hint: 'attribué automatiquement' }, { k: 'statut', l: 'Statut', t: 'select', o: STATUTS, def: 'Actif', empty: false },
    { k: 'prenom', l: 'Prénom', req: true }, { k: 'nom', l: 'Nom', req: true },
    { k: 'email', l: 'Adresse Rubby Mail', hint: 'ex. lucas.42@rubby' }, { k: 'tel', l: 'Téléphone', t: 'tel' },
    { k: 'poste', l: 'Poste', req: true }, { k: 'service', l: 'Service', t: 'ref', ref: { kind: 'service', label: 'nom' } },
    { k: 'manager', l: 'Responsable', t: 'ref', ref: salarieRef }, { k: 'contrat', l: 'Contrat', t: 'select', o: CONTRATS, def: 'CDI', empty: false },
    { k: 'entree', l: 'Date d’entrée', t: 'date', req: true, def: B.today }, { k: 'fin_essai', l: 'Fin de période d’essai', t: 'date' },
    { k: 'fin_contrat', l: 'Fin de contrat (CDD, stage…)', t: 'date' }, { k: 'temps', l: 'Temps de travail (%)', t: 'percent', def: 100 },
    { k: 'brut', l: 'Salaire brut mensuel', t: 'money' }, { k: 'rtt_an', l: 'Jours de RTT par an', t: 'number', def: 0 },
    { k: 'naissance', l: 'Date de naissance', t: 'date' }, { k: 'nationalite', l: 'Nationalité' },
    { k: 'adresse', l: 'Adresse', w: 2 }, { k: 'secu', l: 'N° de sécurité sociale', hint: 'donnée sensible : visible seulement par les RH' },
    { k: 'urgence', l: 'Contact d’urgence' }, { k: 'sortie', l: 'Date de sortie', t: 'date' }, { k: 'motif_sortie', l: 'Motif de sortie', t: 'select', o: ['Démission', 'Licenciement', 'Rupture conventionnelle', 'Fin de CDD', 'Fin de période d’essai', 'Retraite', 'Autre'] },
    { k: 'competences', l: 'Compétences', t: 'tags', w: 2 }, { k: 'notes', l: 'Notes RH', t: 'textarea' }];

  /* soldes de congés : 2,08 jours ouvrables… simplifié en 25 jours ouvrés / an au prorata depuis l'entrée (année de référence au 1er juin) */
  function soldes(s, conges) {
    const now = new Date(), y = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1, ref = new Date(y, 5, 1);
    const start = new Date(Math.max(ref, new Date(s.entree || ref))); const mois = Math.max(0, (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() + (now.getDate() >= start.getDate() ? 0 : -1) + 1);
    const acquis = Math.min(25, Math.round(mois * 25 / 12 * 10) / 10) * (Number(s.temps || 100) / 100);
    const mine = conges.filter(c => c.salarie === s._id && c.statut === 'Validée' && new Date(c.du) >= ref);
    const prisCP = mine.filter(c => c.type === 'Congés payés').reduce((a, c) => a + (Number(c.jours) || 0), 0);
    const prisRTT = mine.filter(c => c.type === 'RTT').reduce((a, c) => a + (Number(c.jours) || 0), 0);
    const attente = conges.filter(c => c.salarie === s._id && c.statut === 'Demandée').reduce((a, c) => a + (Number(c.jours) || 0), 0);
    return { acquis, prisCP, resteCP: Math.round((acquis - prisCP) * 10) / 10, rtt: Number(s.rtt_an || 0), prisRTT, resteRTT: Number(s.rtt_an || 0) - prisRTT, attente };
  }

  B.app({ id: 'rubbyrh', name: 'Rubby RH', module: M, color: '#ec4899', icon: 'users', tag: 'Ressources humaines', desc: 'Salariés, congés, entretiens, formations, recrutement, organigramme.',
    views: [['dash', 'Tableau de bord', '📊'], ['-', 'Personnel'], ['sal', 'Salariés', '👤'], ['svc', 'Services', '🏢'], ['org', 'Organigramme', '🌳'], ['reg', 'Registre du personnel', '📒'], ['doc', 'Documents RH', '🖨️'],
      ['-', 'Temps & absences'], ['dem', 'Demandes des salariés', '📥'], ['abs', 'Congés et absences', '🏖️'], ['cal', 'Calendrier', '📅'], ['sol', 'Soldes', '⚖️'],
      ['-', 'Développement'], ['ent', 'Entretiens', '💬'], ['frm', 'Formations', '🎓'], ['-', 'Recrutement'], ['pos', 'Postes ouverts', '📢'], ['cand', 'Candidats', '🧲'], ['-', 'Pilotage'], ['masse', 'Masse salariale', '💶']],
    render: {
      async dash(m, ctx) {
        const [sal, abs, ent, cand, svc] = await Promise.all([B.list(M, 'salarie'), B.list(M, 'conge'), B.list(M, 'entretien'), B.list(M, 'candidat'), B.list(M, 'service')]);
        const act = sal.filter(s => s.statut !== 'Sorti'), y = new Date().getFullYear(), td = B.today();
        const entrees = sal.filter(s => (s.entree || '').startsWith(y)), sorties = sal.filter(s => (s.sortie || '').startsWith(y));
        const absents = abs.filter(a => a.statut === 'Validée' && a.du <= td && a.au >= td);
        const attente = abs.filter(a => a.statut === 'Demandée');
        const masse = act.reduce((s, x) => s + (Number(x.brut) || 0), 0);
        const anc = act.length ? act.reduce((s, x) => s + Math.max(0, B.days(x.entree || td, td)), 0) / act.length / 365 : 0;
        const soon = d => d && d >= td && B.days(td, d) <= 45;
        const alerts = [...act.filter(s => soon(s.fin_essai)).map(s => `Fin de période d’essai de <b>${esc(nom(s))}</b> le ${B.date(s.fin_essai)}`), ...act.filter(s => soon(s.fin_contrat)).map(s => `Fin de contrat (${esc(s.contrat)}) de <b>${esc(nom(s))}</b> le ${B.date(s.fin_contrat)}`),
          ...act.filter(s => s.naissance && s.naissance.slice(5, 7) === td.slice(5, 7)).map(s => `🎂 Anniversaire de <b>${esc(nom(s))}</b> le ${B.date(s.naissance).slice(0, 5)}`),
          ...act.filter(s => !ent.some(e => e.salarie === s._id && e.type === 'Entretien annuel' && (e.date || '').startsWith(y)) && B.days(s.entree || td, td) > 300).slice(0, 8).map(s => `Entretien annuel ${y} à planifier pour <b>${esc(nom(s))}</b>`)];
        const byC = CONTRATS.map(c => ({ l: c, v: act.filter(s => s.contrat === c).length })).filter(x => x.v);
        const byS = svc.map(x => ({ l: x.nom, v: act.filter(s => s.service === x._id).length, c: x.couleur })).filter(x => x.v);
        m.innerHTML = `<h2>Tableau de bord RH</h2>${B.kpis([{ l: 'Effectif actif', v: act.length, s: sal.length + ' fiches au total' }, { l: 'Entrées ' + y, v: entrees.length, tone: 'good' }, { l: 'Sorties ' + y, v: sorties.length, tone: sorties.length ? 'bad' : '' }, { l: 'Turnover ' + y, v: act.length ? Math.round(sorties.length / act.length * 1000) / 10 + ' %' : '—' }, { l: 'Absents aujourd’hui', v: absents.length, tone: absents.length ? 'warn' : '' }, { l: 'Demandes à valider', v: attente.length, tone: attente.length ? 'warn' : 'good' }, { l: 'Masse salariale brute / mois', v: B.money(masse) }, { l: 'Ancienneté moyenne', v: anc.toFixed(1) + ' ans' }, { l: 'Candidats en cours', v: cand.filter(c => !['Embauché', 'Refusé'].includes(c.etape)).length }])}
          <div class="rbz-grid2"><div class="rbz-card"><h3>Alertes</h3>${alerts.length ? alerts.map(a => `<p style="margin:6px 0">• ${a}</p>`).join('') : '<p class="nv-mut">Rien à signaler.</p>'}</div>
          <div class="rbz-card"><h3>Absents aujourd’hui</h3>${absents.map(a => `<p style="margin:6px 0">${esc(nom(sal.find(s => s._id === a.salarie)))} — ${esc(a.type)} jusqu’au ${B.date(a.au)}</p>`).join('') || '<p class="nv-mut">Tout le monde est là.</p>'}
          <h3>Demandes en attente</h3>${attente.slice(0, 8).map(a => `<p style="margin:6px 0">${esc(nom(sal.find(s => s._id === a.salarie)))} — ${esc(a.type)} du ${B.date(a.du)} au ${B.date(a.au)} (${a.jours} j) <button class="nv-btn sm" data-go="abs">Voir</button></p>`).join('') || '<p class="nv-mut">Aucune.</p>'}</div>
          <div class="rbz-card"><h3>Contrats</h3>${byC.length ? B.donut(byC, { center: act.length + '' }) : '<p class="nv-mut">—</p>'}</div><div class="rbz-card"><h3>Effectif par service</h3>${byS.length ? B.bars(byS) : '<p class="nv-mut">Crée des services et rattache tes salariés.</p>'}</div></div>`;
        m.onclick = e => { const g = e.target.closest('[data-go]'); if (g) ctx.go(g.dataset.go); };
      },
      async sal(m, ctx) {
        const svc = await B.list(M, 'service'), sal = await B.list(M, 'salarie');
        await B.crud(m, ctx, { kind: 'salarie', title: 'Salariés', newLabel: 'Nouveau salarié', docs: true, fields: F_SAL, label: r => nom(r) + ' — ' + (r.poste || ''),
          filters: [{ k: 'statut', l: 'Statut', o: STATUTS }, { k: 'contrat', l: 'Contrat', o: CONTRATS }, { k: 'service', l: 'Service', o: svc.map(s => [s._id, s.nom]) }],
          cols: [{ k: 'matricule', l: 'Matr.' }, { k: 'nom', l: 'Nom', f: r => `<b>${esc(nom(r))}</b><br><small class="nv-mut">${esc(r.email || '')}</small>`, v: nom }, { k: 'poste', l: 'Poste' }, { k: 'service', l: 'Service', v: r => (svc.find(s => s._id === r.service) || {}).nom || '' },
            { k: 'manager', l: 'Responsable', v: r => nom(sal.find(s => s._id === r.manager)) }, { k: 'contrat', l: 'Contrat' }, { k: 'entree', l: 'Entrée', t: 'date' }, { k: 'brut', l: 'Brut / mois', t: 'money', sum: true }, { k: 'statut', l: 'Statut', f: r => stBadge(r.statut || 'Actif'), v: r => r.statut }],
          beforeSave: async (rec, old) => { if (!rec.matricule) rec.matricule = 'S' + String(await B.next(M, 'matricule')).padStart(4, '0'); if (rec.sortie && !old?.sortie) rec.statut = 'Sorti'; },
          detail: async r => { const s = soldes(r, await B.list(M, 'conge')); return `<p class="nv-mut" style="margin-top:10px">Congés payés : ${s.resteCP} j restants (${s.acquis} acquis, ${s.prisCP} pris) · RTT : ${s.resteRTT} j · Ancienneté : ${(B.days(r.entree || B.today(), B.today()) / 365).toFixed(1)} ans</p>`; } });
      },
      async svc(m, ctx) {
        const sal = await B.list(M, 'salarie');
        await B.crud(m, ctx, { kind: 'service', title: 'Services', newLabel: 'Nouveau service',
          fields: [{ k: 'nom', l: 'Nom du service', req: true }, { k: 'code', l: 'Code analytique' }, { k: 'resp', l: 'Responsable', t: 'ref', ref: salarieRef }, { k: 'budget', l: 'Budget annuel', t: 'money' }, { k: 'couleur', l: 'Couleur', t: 'color', def: '#7c3aed' }, { k: 'desc', l: 'Missions', t: 'textarea' }],
          cols: [{ k: 'nom', l: 'Service', f: r => `<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${esc(r.couleur || '#7c3aed')}"></span> <b>${esc(r.nom)}</b>` }, { k: 'code', l: 'Code' }, { k: 'resp', l: 'Responsable', v: r => nom(sal.find(s => s._id === r.resp)) },
            { k: 'eff', l: 'Effectif', t: 'number', v: r => sal.filter(s => s.service === r._id && s.statut !== 'Sorti').length }, { k: 'masse', l: 'Masse brute / mois', t: 'money', v: r => sal.filter(s => s.service === r._id && s.statut !== 'Sorti').reduce((a, s) => a + (Number(s.brut) || 0), 0), sum: true }, { k: 'budget', l: 'Budget annuel', t: 'money', sum: true }] });
      },
      async org(m) {
        const sal = (await B.list(M, 'salarie')).filter(s => s.statut !== 'Sorti'), svc = await B.list(M, 'service');
        const kids = id => sal.filter(s => (s.manager || null) === id && s._id !== id);
        const tree = (id, depth) => depth > 12 ? '' : `<ul>${kids(id).map(s => `<li><span class="p"><i style="background:${esc((svc.find(x => x._id === s.service) || {}).couleur || '#7c3aed')}">${esc((s.prenom || '?')[0])}</i><span><b>${esc(nom(s))}</b><br><small>${esc(s.poste || '')}${s.service ? ' · ' + esc((svc.find(x => x._id === s.service) || {}).nom || '') : ''}</small></span></span>${tree(s._id, depth + 1)}</li>`).join('')}</ul>`;
        const roots = sal.filter(s => !s.manager || !sal.some(x => x._id === s.manager));
        m.innerHTML = `<div class="rbz-toolbar"><h2>Organigramme</h2><span class="sp"></span><button class="nv-btn sm" data-p>🖨 Imprimer</button></div><div class="rbz-org">${roots.length ? `<ul>${roots.map(s => `<li><span class="p"><i>${esc((s.prenom || '?')[0])}</i><span><b>${esc(nom(s))}</b><br><small>${esc(s.poste || '')}</small></span></span>${tree(s._id, 1)}</li>`).join('')}</ul>` : '<p class="nv-mut">Ajoute des salariés et leur responsable pour voir l’organigramme.</p>'}</div>`;
        m.querySelector('[data-p]').onclick = () => B.print('Organigramme', '<h1>Organigramme</h1>' + m.querySelector('.rbz-org').innerHTML.replace(/<i[^>]*>.*?<\/i>/g, ''));
      },
      async doc(m) {
        const sal = await B.list(M, 'salarie'); const soc = (await B.list('compta', 'societe').catch(() => []))[0] || {};
        const DOCS = [['certificat', 'Certificat de travail'], ['attestation', 'Attestation d’emploi'], ['convocation', 'Convocation à un entretien'], ['avenant', 'Avenant (changement de poste ou de salaire)'], ['fin_essai', 'Confirmation de fin de période d’essai']];
        m.innerHTML = `<h2>Documents RH</h2><p class="nv-mut">Génère un document prérempli, puis imprime-le ou enregistre-le en PDF. Relis toujours avant signature.</p><div class="rbz-form" style="max-width:760px"><label class="rbz-f"><span>Salarié</span><select class="nv-in" data-s>${sal.map(x => `<option value="${x._id}">${esc(nom(x))}</option>`).join('')}</select></label><label class="rbz-f"><span>Document</span><select class="nv-in" data-d>${DOCS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label class="rbz-f"><span>Date (convocation / effet)</span><input class="nv-in" type="date" data-dt value="${B.today()}"></label><label class="rbz-f"><span>Signataire</span><input class="nv-in" data-sig value="${esc(N.account.profile.display_name)}"></label><label class="rbz-f w2"><span>Précisions (motif, nouveau poste, salaire, heure…)</span><textarea class="nv-in" rows="3" data-x></textarea></label></div><button class="nv-btn pri" data-go style="margin-top:10px">🖨 Générer</button>`;
        m.querySelector('[data-go]').onclick = () => { const s = sal.find(x => x._id === m.querySelector('[data-s]').value); if (!s) return; const k = m.querySelector('[data-d]').value, dt = m.querySelector('[data-dt]').value, sig = m.querySelector('[data-sig]').value, x = m.querySelector('[data-x]').value;
          const head = `<div class="grid"><div><b>${esc(soc.nom || 'L’entreprise')}</b><br><span class="muted">${esc(soc.adresse || '').replace(/\n/g, '<br>')}${soc.siret ? '<br>SIRET ' + esc(soc.siret) : ''}</span></div><div style="text-align:right">${esc(nom(s))}<br><span class="muted">${esc(s.adresse || '')}</span></div></div><p style="text-align:right;margin-top:20px">Le ${B.date(B.today())}</p>`;
          const foot = `<p style="margin-top:40px">${esc(sig)}<br><span class="muted">Pour ${esc(soc.nom || 'l’entreprise')}</span></p>`;
          const body = { certificat: `<h1 style="text-align:center;margin:30px 0">Certificat de travail</h1><p>Je soussigné(e) ${esc(sig)}, agissant pour le compte de ${esc(soc.nom || 'l’entreprise')}, certifie que <b>${esc(nom(s))}</b> a été employé(e) du <b>${B.date(s.entree)}</b> au <b>${B.date(s.sortie || dt)}</b> en qualité de <b>${esc(s.poste || '')}</b>.</p><p>${esc(nom(s))} nous quitte libre de tout engagement.</p><p>Ce certificat lui est remis pour servir et valoir ce que de droit.</p>${x ? '<p>' + esc(x) + '</p>' : ''}`,
            attestation: `<h1 style="text-align:center;margin:30px 0">Attestation d’emploi</h1><p>Je soussigné(e) ${esc(sig)} atteste que <b>${esc(nom(s))}</b> est employé(e) par ${esc(soc.nom || 'notre entreprise')} depuis le <b>${B.date(s.entree)}</b>, en ${esc(s.contrat || 'CDI')}, au poste de <b>${esc(s.poste || '')}</b>${s.temps && Number(s.temps) < 100 ? ' à ' + s.temps + ' %' : ' à temps plein'}.</p>${x ? '<p>' + esc(x) + '</p>' : ''}<p>Attestation délivrée pour servir et valoir ce que de droit.</p>`,
            convocation: `<p><b>Objet : convocation à un entretien</b></p><p>${esc(s.prenom || '')},</p><p>Nous vous prions de bien vouloir vous présenter le <b>${B.date(dt)}</b> ${esc(x || '')} pour un entretien.</p><p>Vous pouvez vous faire assister lors de cet entretien par une personne de votre choix appartenant au personnel de l’entreprise.</p><p>Veuillez agréer nos salutations distinguées.</p>`,
            avenant: `<h1 style="text-align:center;margin:30px 0">Avenant au contrat de travail</h1><p>Entre ${esc(soc.nom || 'l’entreprise')} et <b>${esc(nom(s))}</b>, salarié(e) depuis le ${B.date(s.entree)}, il est convenu de la modification suivante, à compter du <b>${B.date(dt)}</b> :</p><p>${esc(x || '(préciser le nouveau poste, la rémunération ou les horaires)').replace(/\n/g, '<br>')}</p><p>Les autres clauses du contrat restent inchangées.</p><div class="grid" style="margin-top:30px"><div class="box">L’employeur<br><br><br></div><div class="box">Le/la salarié(e) (« lu et approuvé »)<br><br><br></div></div>`,
            fin_essai: `<p><b>Objet : confirmation de votre embauche</b></p><p>${esc(s.prenom || '')},</p><p>Nous avons le plaisir de vous confirmer que votre période d’essai, ${s.fin_essai ? 'arrivant à terme le ' + B.date(s.fin_essai) : 'en cours'}, est concluante. Votre embauche au poste de <b>${esc(s.poste || '')}</b> est donc confirmée.</p>${x ? '<p>' + esc(x) + '</p>' : ''}<p>Nous vous souhaitons une bonne continuation parmi nous.</p>` }[k];
          B.print(DOCS.find(d => d[0] === k)[1] + ' — ' + nom(s), head + body + (k === 'avenant' ? '' : foot)); };
      },
      async reg(m) {
        const sal = (await B.list(M, 'salarie')).slice().sort((a, b) => (a.entree || '').localeCompare(b.entree || ''));
        const cols = [{ k: 'matricule', l: 'Matricule' }, { k: 'nom', l: 'Nom et prénom', v: nom }, { k: 'nationalite', l: 'Nationalité' }, { k: 'naissance', l: 'Naissance', t: 'date' }, { k: 'poste', l: 'Emploi' }, { k: 'contrat', l: 'Contrat' }, { k: 'entree', l: 'Entrée', t: 'date' }, { k: 'sortie', l: 'Sortie', t: 'date' }];
        B.table(m, { title: 'Registre unique du personnel', rows: sal, cols, exportName: 'registre-personnel', sort: 'entree', dir: 1, actions: '<button class="nv-btn sm" data-p>🖨 Imprimer</button>' });
        m.querySelector('[data-p]').onclick = () => B.print('Registre du personnel', `<h1>Registre unique du personnel</h1><p class="muted">Édité le ${B.date(new Date())}</p><table><tr>${cols.map(c => `<th>${c.l}</th>`).join('')}</tr>${sal.map(s => `<tr>${cols.map(c => `<td>${esc(c.t === 'date' ? B.date(s[c.k]) : c.v ? c.v(s) : s[c.k] || '')}</td>`).join('')}</tr>`).join('')}</table>`);
      },
      async dem(m, ctx) {
        const sal = await B.list(M, 'salarie');
        await B.req.view(m, ctx, 'conge', [{ k: 'type', l: 'Type', v: r => r.data.type }, { k: 'du', l: 'Du', v: r => r.data.du, f: r => B.date(r.data.du) }, { k: 'au', l: 'Au', v: r => r.data.au, f: r => B.date(r.data.au) }, { k: 'j', l: 'Jours', t: 'number', v: r => r.data.jours }, { k: 'motif', l: 'Commentaire', v: r => r.data.motif }],
          async r => { const { data: ppl } = await N.account.sb.rpc('mail_people'); const p = (ppl || []).find(x => x.id === r.owner) || {};
            let s = sal.find(x => p.mail_id && (x.email || '').split('@')[0].toLowerCase() === p.mail_id) || sal.find(x => (nom(x) || '').toLowerCase() === (r.owner_name || '').toLowerCase());
            if (!s) { const pick = await B.form('Quel salarié ?', [{ k: 'salarie', l: 'Fiche salarié de ' + (r.owner_name || 'cette personne'), t: 'ref', ref: salarieRef, req: true }], null, { mod: M, ok: 'Valider' }); if (!pick || pick === '__del') throw new Error('Choisis la fiche salarié'); s = sal.find(x => x._id === pick.salarie); if (s && p.mail_id && !s.email) await B.save(M, 'salarie', Object.assign({}, s, { email: p.mail_id + '@rubby' }), s._id); }
            const d = r.data; await B.save(M, 'conge', { salarie: s._id, type: d.type === 'Maladie (arrêt)' ? 'Maladie' : d.type, du: d.du, au: d.au, demi: d.demi || '', jours: d.jours, statut: 'Validée', motif: d.motif || '', valide_par: N.account.profile.display_name, valide_le: B.today(), demande: r.id }); });
      },
      async abs(m, ctx) {
        const sal = await B.list(M, 'salarie');
        const t = await B.crud(m, ctx, { kind: 'conge', title: 'Congés et absences', newLabel: 'Nouvelle demande', docs: true, sort: 'du', dir: -1,
          fields: [{ k: 'salarie', l: 'Salarié', t: 'ref', ref: salarieRef, req: true }, { k: 'type', l: 'Type', t: 'select', o: ABS, req: true, def: 'Congés payés' }, { k: 'du', l: 'Du', t: 'date', req: true }, { k: 'au', l: 'Au (inclus)', t: 'date', req: true }, { k: 'demi', l: 'Demi-journée', t: 'select', o: ['', 'Matin du premier jour', 'Après-midi du dernier jour'] }, { k: 'statut', l: 'Statut', t: 'select', o: ['Demandée', 'Validée', 'Refusée'], def: 'Demandée', empty: false }, { k: 'motif', l: 'Commentaire', t: 'textarea' }],
          filters: [{ k: 'statut', l: 'Statut', o: ['Demandée', 'Validée', 'Refusée'] }, { k: 'type', l: 'Type', o: ABS }],
          cols: [{ k: 'salarie', l: 'Salarié', v: r => nom(sal.find(s => s._id === r.salarie)) }, { k: 'type', l: 'Type' }, { k: 'du', l: 'Du', t: 'date' }, { k: 'au', l: 'Au', t: 'date' }, { k: 'jours', l: 'Jours ouvrés', t: 'number', sum: true }, { k: 'statut', l: 'Statut', f: r => stBadge(r.statut) + (r.statut === 'Demandée' ? ` <button class="nv-btn sm" data-ok="${r._id}">Valider</button> <button class="nv-btn sm" data-no="${r._id}">Refuser</button>` : ''), v: r => r.statut }],
          beforeSave: async rec => { if (rec.au < rec.du) throw new Error('La date de fin est avant la date de début'); rec.jours = B.workdays(rec.du, rec.au) - (rec.demi ? .5 : 0); const all = await B.list(M, 'conge'); if (all.some(c => c._id !== rec._id && c.salarie === rec.salarie && c.statut !== 'Refusée' && c.du <= rec.au && c.au >= rec.du)) throw new Error('Cette période chevauche une autre absence de ce salarié'); } });
        m.addEventListener('click', async e => { const ok = e.target.closest('[data-ok]'), no = e.target.closest('[data-no]'); if (!ok && !no) return; e.stopPropagation(); const id = (ok || no).dataset[ok ? 'ok' : 'no']; const r = (await B.list(M, 'conge')).find(x => x._id === id); if (!r) return;
          try { await B.save(M, 'conge', Object.assign({}, r, { statut: ok ? 'Validée' : 'Refusée', valide_par: N.account.profile.display_name, valide_le: B.today() }), id); N.notify({ title: 'Rubby RH', body: ok ? 'Absence validée.' : 'Absence refusée.' }); ctx.reload(); } catch (x) { N.notify({ title: 'Rubby RH', body: x.message }); } }, true);
      },
      async cal(m, ctx, a) {
        const [sal, abs] = await Promise.all([B.list(M, 'salarie'), B.list(M, 'conge')]);
        const base = a ? new Date(a) : new Date(); const y = base.getFullYear(), mo = base.getMonth(); const first = new Date(y, mo, 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
        const days = []; for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
        const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), td = B.today();
        const COL = { 'Congés payés': '#7c3aed', RTT: '#0ea5e9', Maladie: '#e11d48', Télétravail: '#10b981', Formation: '#f59e0b' };
        m.innerHTML = `<div class="rbz-toolbar"><button class="nv-btn sm" data-m="-1">‹</button><h2>${first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2><button class="nv-btn sm" data-m="1">›</button><span class="sp"></span>${Object.entries(COL).map(([k, c]) => `<span class="rbz-badge" style="background:${c}55">${k}</span>`).join('')}</div>
          <div class="rbz-cal">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(x => `<div class="h">${x}</div>`).join('')}${days.map(d => { const k = iso(d), ev = abs.filter(x => x.statut !== 'Refusée' && x.du <= k && x.au >= k);
            return `<div class="d ${d.getMonth() !== mo ? 'out' : ''} ${[0, 6].includes(d.getDay()) ? 'we' : ''} ${k === td ? 'td' : ''}"><b>${d.getDate()}</b>${ev.slice(0, 4).map(x => `<span class="ev" style="background:${COL[x.type] || '#64748b'}${x.statut === 'Demandée' ? '66' : 'cc'}" title="${esc(nom(sal.find(s => s._id === x.salarie)) + ' — ' + x.type + ' (' + x.statut + ')')}">${esc((sal.find(s => s._id === x.salarie) || {}).prenom || '?')}</span>`).join('')}${ev.length > 4 ? `<small>+${ev.length - 4}</small>` : ''}</div>`; }).join('')}</div>`;
        m.onclick = e => { const b = e.target.closest('[data-m]'); if (b) ctx.go('cal', new Date(y, mo + Number(b.dataset.m), 1).toISOString()); };
      },
      async sol(m) {
        const [sal, abs] = await Promise.all([B.list(M, 'salarie'), B.list(M, 'conge')]);
        B.table(m, { title: 'Soldes de congés (période en cours)', rows: sal.filter(s => s.statut !== 'Sorti').map(s => Object.assign({ _n: nom(s) }, s, soldes(s, abs))), exportName: 'soldes-conges',
          cols: [{ k: '_n', l: 'Salarié' }, { k: 'acquis', l: 'CP acquis', t: 'number' }, { k: 'prisCP', l: 'CP pris', t: 'number' }, { k: 'resteCP', l: 'CP restants', t: 'number', f: r => `<b style="color:${r.resteCP < 0 ? '#fca5a5' : '#86efac'}">${B.num(r.resteCP)}</b>` }, { k: 'rtt', l: 'RTT / an', t: 'number' }, { k: 'prisRTT', l: 'RTT pris', t: 'number' }, { k: 'resteRTT', l: 'RTT restants', t: 'number' }, { k: 'attente', l: 'En attente', t: 'number' }] });
        m.insertAdjacentHTML('beforeend', '<p class="nv-mut" style="margin-top:12px">Calcul : 25 jours ouvrés par an au prorata de la présence depuis le 1er juin (et du temps de travail). Les absences validées sont décomptées en jours ouvrés.</p>');
      },
      async ent(m, ctx) {
        const sal = await B.list(M, 'salarie');
        await B.crud(m, ctx, { kind: 'entretien', title: 'Entretiens', newLabel: 'Planifier un entretien', docs: true, sort: 'date',
          fields: [{ k: 'salarie', l: 'Salarié', t: 'ref', ref: salarieRef, req: true }, { k: 'type', l: 'Type', t: 'select', o: ['Entretien annuel', 'Entretien professionnel', 'Fin de période d’essai', 'Retour d’absence', 'Recadrage', 'Départ'], req: true }, { k: 'date', l: 'Date', t: 'date', req: true }, { k: 'manager', l: 'Mené par', t: 'ref', ref: salarieRef }, { k: 'statut', l: 'Statut', t: 'select', o: ['Planifié', 'Réalisé', 'Annulé'], def: 'Planifié', empty: false }, { k: 'note', l: 'Évaluation globale (1 à 5)', t: 'number' },
            { k: 'bilan', l: 'Bilan de la période', t: 'textarea', rows: 4 }, { k: 'objectifs', l: 'Objectifs fixés', t: 'textarea', rows: 4 }, { k: 'souhaits', l: 'Souhaits d’évolution / formation', t: 'textarea' }, { k: 'prochain', l: 'Prochain entretien', t: 'date' }],
          filters: [{ k: 'statut', l: 'Statut', o: ['Planifié', 'Réalisé', 'Annulé'] }],
          cols: [{ k: 'date', l: 'Date', t: 'date' }, { k: 'salarie', l: 'Salarié', v: r => nom(sal.find(s => s._id === r.salarie)) }, { k: 'type', l: 'Type' }, { k: 'manager', l: 'Mené par', v: r => nom(sal.find(s => s._id === r.manager)) }, { k: 'note', l: 'Note', f: r => r.note ? '★'.repeat(Math.round(r.note)) : '' }, { k: 'statut', l: 'Statut', f: r => stBadge(r.statut), v: r => r.statut }] });
      },
      async frm(m, ctx) {
        const sal = await B.list(M, 'salarie');
        await B.crud(m, ctx, { kind: 'formation', title: 'Plan de formation', newLabel: 'Nouvelle formation', docs: true,
          fields: [{ k: 'titre', l: 'Intitulé', req: true, w: 2 }, { k: 'organisme', l: 'Organisme' }, { k: 'modalite', l: 'Modalité', t: 'select', o: ['Présentiel', 'À distance', 'Mixte', 'Interne'] }, { k: 'debut', l: 'Début', t: 'date' }, { k: 'fin', l: 'Fin', t: 'date' }, { k: 'heures', l: 'Durée (heures)', t: 'number' }, { k: 'cout', l: 'Coût', t: 'money' },
            { k: 'participants', l: 'Participants (noms)', t: 'tags', w: 2 }, { k: 'statut', l: 'Statut', t: 'select', o: ['Prévue', 'En cours', 'Terminée', 'Annulée'], def: 'Prévue', empty: false }, { k: 'financement', l: 'Financement', t: 'select', o: ['Entreprise', 'OPCO', 'CPF', 'Autre'] }, { k: 'eval', l: 'Évaluation / retour', t: 'textarea' }],
          cols: [{ k: 'titre', l: 'Formation' }, { k: 'organisme', l: 'Organisme' }, { k: 'debut', l: 'Début', t: 'date' }, { k: 'heures', l: 'Heures', t: 'number', sum: true }, { k: 'participants', l: 'Participants', v: r => (r.participants || []).length }, { k: 'cout', l: 'Coût', t: 'money', sum: true }, { k: 'statut', l: 'Statut' }] });
      },
      async pos(m, ctx) {
        const svc = await B.list(M, 'service'), cand = await B.list(M, 'candidat');
        await B.crud(m, ctx, { kind: 'poste', title: 'Postes ouverts', newLabel: 'Ouvrir un poste',
          fields: [{ k: 'titre', l: 'Intitulé du poste', req: true, w: 2 }, { k: 'service', l: 'Service', t: 'ref', ref: { kind: 'service', label: 'nom' } }, { k: 'contrat', l: 'Contrat', t: 'select', o: CONTRATS }, { k: 'sal_min', l: 'Salaire brut annuel min', t: 'money' }, { k: 'sal_max', l: 'Salaire brut annuel max', t: 'money' }, { k: 'lieu', l: 'Lieu' }, { k: 'teletravail', l: 'Télétravail', t: 'select', o: ['Non', 'Partiel', 'Total'] }, { k: 'statut', l: 'Statut', t: 'select', o: ['Ouvert', 'Pourvu', 'Fermé'], def: 'Ouvert', empty: false }, { k: 'ouverture', l: 'Ouvert le', t: 'date', def: B.today }, { k: 'annonce', l: 'Annonce', t: 'textarea', rows: 6 }],
          cols: [{ k: 'titre', l: 'Poste' }, { k: 'service', l: 'Service', v: r => (svc.find(s => s._id === r.service) || {}).nom || '' }, { k: 'contrat', l: 'Contrat' }, { k: 'cand', l: 'Candidats', t: 'number', v: r => cand.filter(c => c.poste === r._id).length }, { k: 'ouverture', l: 'Ouvert le', t: 'date' }, { k: 'statut', l: 'Statut', f: r => stBadge(r.statut), v: r => r.statut }] });
      },
      async cand(m, ctx) {
        const [cand, pos] = await Promise.all([B.list(M, 'candidat'), B.list(M, 'poste')]);
        const F = [{ k: 'prenom', l: 'Prénom', req: true }, { k: 'nom', l: 'Nom', req: true }, { k: 'email', l: 'E-mail' }, { k: 'tel', l: 'Téléphone', t: 'tel' }, { k: 'poste', l: 'Poste', t: 'ref', ref: { kind: 'poste', label: 'titre' } }, { k: 'etape', l: 'Étape', t: 'select', o: ETAPES, def: ETAPES[0], empty: false }, { k: 'source', l: 'Source', t: 'select', o: ['Site', 'LinkedIn', 'Indeed', 'France Travail', 'Cooptation', 'Candidature spontanée', 'Autre'] }, { k: 'note', l: 'Note (1 à 5)', t: 'number' }, { k: 'pretentions', l: 'Prétentions salariales', t: 'money' }, { k: 'dispo', l: 'Disponible le', t: 'date' }, { k: 'commentaires', l: 'Commentaires des entretiens', t: 'textarea', rows: 4 }];
        const o = { kind: 'candidat', title: 'Candidats', fields: F, docs: true, label: r => nom(r) };
        m.innerHTML = `<div class="rbz-toolbar"><h2>Candidats</h2><span class="nv-mut">Glisse une carte pour changer d’étape</span><span class="sp"></span><button class="nv-btn sm pri" data-new>＋ Nouveau candidat</button></div><div class="rbz-kanban">${ETAPES.map(e => { const l = cand.filter(c => (c.etape || ETAPES[0]) === e); return `<div class="rbz-col" data-col="${esc(e)}"><h4>${esc(e)} <span>${l.length}</span></h4>${l.map(c => `<div class="rbz-card2" draggable="true" data-id="${c._id}"><b>${esc(nom(c))}</b><small>${esc((pos.find(p => p._id === c.poste) || {}).titre || '')}</small>${c.note ? '<small>' + '★'.repeat(Math.round(c.note)) + '</small>' : ''}</div>`).join('')}</div>`; }).join('')}</div>`;
        m.querySelector('[data-new]').onclick = () => B.editRec(ctx, o, null);
        m.querySelectorAll('.rbz-card2').forEach(c => { c.ondragstart = e => e.dataTransfer.setData('text', c.dataset.id); c.onclick = () => B.editRec(ctx, o, cand.find(x => x._id === c.dataset.id)); });
        m.querySelectorAll('.rbz-col').forEach(col => { col.ondragover = e => { e.preventDefault(); col.classList.add('over'); }; col.ondragleave = () => col.classList.remove('over');
          col.ondrop = async e => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text'), r = cand.find(x => x._id === id); if (!r || r.etape === col.dataset.col) return;
            try { await B.save(M, 'candidat', Object.assign({}, r, { etape: col.dataset.col }), id);
              if (col.dataset.col === 'Embauché' && await N.ui.confirm('Embauche', `Créer la fiche salarié de ${nom(r)} ?`, 'Créer la fiche')) { const p = pos.find(x => x._id === r.poste) || {}; await B.save(M, 'salarie', { prenom: r.prenom, nom: r.nom, email: r.email, tel: r.tel, poste: p.titre || '', service: p.service || '', contrat: p.contrat || 'CDI', entree: r.dispo || B.today(), statut: 'Actif', matricule: 'S' + String(await B.next(M, 'matricule')).padStart(4, '0'), brut: r.pretentions ? Math.round(r.pretentions / 12) : null }); if (p._id) await B.save(M, 'poste', Object.assign({}, p, { statut: 'Pourvu' }), p._id); N.notify({ title: 'Rubby RH', body: 'Fiche salarié créée.' }); }
              ctx.reload(); } catch (x) { N.notify({ title: 'Rubby RH', body: x.message }); } }; });
      },
      async masse(m) {
        const [sal, svc] = await Promise.all([B.list(M, 'salarie'), B.list(M, 'service')]); const act = sal.filter(s => s.statut !== 'Sorti');
        const TX = 0.42, NET = 0.78; const tot = act.reduce((a, s) => a + (Number(s.brut) || 0), 0);
        const rows = svc.map(x => { const l = act.filter(s => s.service === x._id), b = l.reduce((a, s) => a + (Number(s.brut) || 0), 0); return { nom: x.nom, eff: l.length, brut: b, charges: b * TX, cout: b * (1 + TX), an: b * (1 + TX) * 12, budget: Number(x.budget) || 0 }; });
        const sans = act.filter(s => !s.service), bs = sans.reduce((a, s) => a + (Number(s.brut) || 0), 0); if (sans.length) rows.push({ nom: 'Sans service', eff: sans.length, brut: bs, charges: bs * TX, cout: bs * (1 + TX), an: bs * (1 + TX) * 12, budget: 0 });
        m.innerHTML = `<h2>Masse salariale</h2>${B.kpis([{ l: 'Brut mensuel', v: B.money(tot) }, { l: 'Charges patronales estimées (42 %)', v: B.money(tot * TX) }, { l: 'Coût employeur mensuel', v: B.money(tot * (1 + TX)) }, { l: 'Coût employeur annuel', v: B.money(tot * (1 + TX) * 12) }, { l: 'Net estimé versé / mois', v: B.money(tot * NET) }, { l: 'Salaire brut moyen', v: B.money(act.length ? tot / act.length : 0) }])}<div class="rbz-card" style="margin-bottom:14px"><h3>Coût mensuel par service</h3>${B.bars(rows.map(r => ({ l: r.nom, v: r.cout })), { money: true })}</div><div class="tb"></div><p class="nv-mut">Estimations indicatives (taux moyens). Les bulletins de paie officiels restent faits par ton logiciel de paie ou ton expert-comptable.</p>`;
        B.table(m.querySelector('.tb'), { rows, exportName: 'masse-salariale', cols: [{ k: 'nom', l: 'Service' }, { k: 'eff', l: 'Effectif', t: 'number', sum: true }, { k: 'brut', l: 'Brut / mois', t: 'money', sum: true }, { k: 'charges', l: 'Charges / mois', t: 'money', sum: true }, { k: 'cout', l: 'Coût / mois', t: 'money', sum: true }, { k: 'an', l: 'Coût annuel', t: 'money', sum: true }, { k: 'budget', l: 'Budget annuel', t: 'money', sum: true }, { k: 'ecart', l: 'Écart budget', t: 'money', v: r => r.budget ? r.budget - r.an : null, f: r => r.budget ? `<b style="color:${r.budget - r.an < 0 ? '#fca5a5' : '#86efac'}">${B.money(r.budget - r.an)}</b>` : '' }] });
      }
    } });
})();
