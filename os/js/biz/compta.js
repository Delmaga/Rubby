/* ==========================================================================
   RUBBY COMPTA — comptabilité et facturation
   Clients, fournisseurs, catalogue, devis, factures (numérotation, TVA, remises,
   paiements, relances, impression PDF), dépenses avec justificatifs, banque,
   écritures automatiques en partie double (plan comptable général), journal,
   grand livre, balance, déclaration de TVA, compte de résultat, export FEC.
   ========================================================================== */
(function () {
  const B = window.RBIZ, N = window.NOVA; if (!B || !N) return;
  const { esc } = B, M = 'compta';
  const PCG = [['101', 'Capital'], ['164', 'Emprunts'], ['2183', 'Matériel informatique'], ['2184', 'Mobilier'], ['401', 'Fournisseurs'], ['411', 'Clients'], ['421', 'Personnel - rémunérations dues'], ['431', 'Sécurité sociale'], ['44566', 'TVA déductible'], ['44571', 'TVA collectée'], ['44551', 'TVA à décaisser'], ['512', 'Banque'], ['530', 'Caisse'],
    ['601', 'Achats de matières premières'], ['606', 'Achats non stockés (fournitures)'], ['6063', 'Petit équipement'], ['6064', 'Fournitures administratives'], ['611', 'Sous-traitance'], ['613', 'Locations'], ['615', 'Entretien et réparations'], ['616', 'Assurances'], ['622', 'Honoraires'], ['623', 'Publicité'], ['625', 'Déplacements, missions'], ['6251', 'Voyages et déplacements'], ['6257', 'Réceptions'], ['626', 'Frais postaux et télécoms'], ['627', 'Services bancaires'], ['635', 'Impôts et taxes'], ['641', 'Salaires'], ['645', 'Charges sociales'], ['651', 'Licences et logiciels'], ['661', 'Charges d’intérêts'], ['681', 'Dotations aux amortissements'],
    ['701', 'Ventes de produits finis'], ['706', 'Prestations de services'], ['707', 'Ventes de marchandises'], ['708', 'Produits des activités annexes'], ['758', 'Produits divers'], ['768', 'Produits financiers']];
  const CHARGES = PCG.filter(([c]) => c[0] === '6'), PRODUITS = PCG.filter(([c]) => c[0] === '7');
  const lib = c => (PCG.find(x => x[0] === c) || [c, c])[1];
  const TVA = [20, 10, 5.5, 2.1, 0];
  const ST_F = ['Brouillon', 'Envoyée', 'Payée partiellement', 'Payée', 'Annulée'];
  const badge = (t, c) => `<span class="rbz-badge ${c || ''}">${esc(t)}</span>`;
  const stF = (s, late) => late ? badge('En retard', 'no') : badge(s, { Payée: 'ok', 'Payée partiellement': 'wait', Envoyée: 'info', Annulée: 'no', Accepté: 'ok', Refusé: 'no', Envoyé: 'info' }[s]);
  const round = v => Math.round((Number(v) || 0) * 100) / 100;
  const totals = d => { let ht = 0; const tv = {}; for (const l of d.lignes || []) { const lh = round((Number(l.qte) || 0) * (Number(l.pu) || 0) * (1 - (Number(l.remise) || 0) / 100)); ht += lh; tv[l.tva ?? 20] = (tv[l.tva ?? 20] || 0) + lh; }
    const rem = Number(d.remise) || 0; ht = round(ht * (1 - rem / 100)); let tva = 0; const det = Object.entries(tv).map(([t, b]) => { const base = round(b * (1 - rem / 100)), m = round(base * Number(t) / 100); tva += m; return { taux: Number(t), base, montant: m }; });
    return { ht, tva: round(tva), ttc: round(ht + tva), det }; };
  const paid = f => round((f.paiements || []).reduce((s, p) => s + (Number(p.montant) || 0), 0));
  const late = f => f.statut !== 'Payée' && f.statut !== 'Annulée' && f.statut !== 'Brouillon' && f.echeance && f.echeance < B.today();
  let SOCV = null; const loadSoc = async () => { try { const l = await B.list(M, 'societe'); SOCV = l[0] || null; } catch (e) {} return SOCV; };
  const SOC = () => SOCV || ({ nom: 'Mon entreprise', adresse: '', siret: '', tva: '', iban: '', mentions: 'En cas de retard de paiement, pénalités au taux de 3 fois le taux d’intérêt légal et indemnité forfaitaire de 40 € pour frais de recouvrement.' });

  /* écritures automatiques (partie double) — remplacées à chaque modification de la pièce */
  async function postEntries(source, kind, id, entries) {
    const all = await B.list(M, 'ecriture', true); for (const e of all.filter(e => e.source && e.source.id === id)) await B.remove(M, 'ecriture', e._id);
    for (const e of entries) { const d = e.lignes.reduce((s, l) => s + (Number(l.debit) || 0), 0), c = e.lignes.reduce((s, l) => s + (Number(l.credit) || 0), 0); if (Math.abs(d - c) > 0.01) throw new Error('Écriture déséquilibrée'); await B.save(M, 'ecriture', Object.assign({ source: { kind, id } }, e)); }
  }
  const factureEntries = (f, cli) => { if (['Brouillon', 'Annulée'].includes(f.statut)) return []; const t = totals(f), avoir = f.type === 'Avoir', s = avoir ? -1 : 1;
    const L = [{ compte: '411', libelle: cli, debit: s > 0 ? t.ttc : 0, credit: s < 0 ? t.ttc : 0 }, { compte: f.compte_produit || '706', libelle: 'Facture ' + f.numero, debit: s < 0 ? t.ht : 0, credit: s > 0 ? t.ht : 0 }];
    if (t.tva) L.push({ compte: '44571', libelle: 'TVA collectée', debit: s < 0 ? t.tva : 0, credit: s > 0 ? t.tva : 0 });
    const E = [{ date: f.date, journal: 'VT', piece: f.numero, libelle: (avoir ? 'Avoir ' : 'Facture ') + f.numero + ' — ' + cli, lignes: L }];
    for (const p of f.paiements || []) E.push({ date: p.date, journal: 'BQ', piece: f.numero, libelle: 'Règlement ' + f.numero + ' — ' + cli, lignes: [{ compte: '512', libelle: p.mode || 'Règlement', debit: Number(p.montant), credit: 0 }, { compte: '411', libelle: cli, debit: 0, credit: Number(p.montant) }] });
    return E; };
  const depenseEntries = (d, four) => { const ht = round(d.ht), tva = round(d.tva), ttc = round(ht + tva), tiers = d.ndf ? '421' : '401', L = [{ compte: d.compte || '606', libelle: d.libelle || four, debit: ht, credit: 0 }];
    if (tva) L.push({ compte: '44566', libelle: 'TVA déductible', debit: tva, credit: 0 }); L.push({ compte: tiers, libelle: four, debit: 0, credit: ttc });
    const E = [{ date: d.date, journal: 'AC', piece: d.ref || 'DEP', libelle: (d.libelle || 'Dépense') + ' — ' + four, lignes: L }];
    if (d.paye) E.push({ date: d.date_paiement || d.date, journal: 'BQ', piece: d.ref || 'DEP', libelle: 'Paiement ' + four, lignes: [{ compte: tiers, libelle: four, debit: ttc, credit: 0 }, { compte: '512', libelle: d.mode || 'Paiement', debit: 0, credit: ttc }] });
    return E; };

  /* ---------- éditeur de facture / devis (lignes) ---------- */
  async function editDoc(ctx, kind, r, pre) {
    const [cli, art] = await Promise.all([B.list(M, 'client'), B.list(M, 'article'), loadSoc()]); const isF = kind === 'facture';
    const d = r ? JSON.parse(JSON.stringify(r)) : pre ? pre : { date: B.today(), lignes: [{ designation: '', qte: 1, pu: 0, tva: 20, remise: 0 }], statut: isF ? 'Brouillon' : 'Brouillon', type: 'Facture', paiements: [] };
    const box = document.createElement('div'); box.className = 'rml-comp'; ctx.win.body.appendChild(box);
    const draw = () => { const t = totals(d), p = paid(d);
      box.innerHTML = `<div class="rml-cbox" style="width:min(1000px,96%)"><header><b>${isF ? (d.type === 'Avoir' ? 'Avoir' : 'Facture') : 'Devis'} ${esc(d.numero || '(nouveau)')}</b><button data-c="x">✕</button></header>
        <div class="rbz-form" style="grid-template-columns:repeat(4,1fr)">
          <label class="rbz-f w2"><span>Client *</span><select class="nv-in" data-k="client"><option value=""></option>${cli.map(c => `<option value="${c._id}" ${c._id === d.client ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}</select></label>
          <label class="rbz-f"><span>Date</span><input class="nv-in" type="date" data-k="date" value="${esc(d.date || '')}"></label>
          <label class="rbz-f"><span>${isF ? 'Échéance' : 'Valable jusqu’au'}</span><input class="nv-in" type="date" data-k="echeance" value="${esc(d.echeance || '')}"></label>
          <label class="rbz-f"><span>Statut</span><select class="nv-in" data-k="statut">${(isF ? ST_F : ['Brouillon', 'Envoyé', 'Accepté', 'Refusé']).map(s => `<option ${s === d.statut ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
          ${isF ? `<label class="rbz-f"><span>Type</span><select class="nv-in" data-k="type">${['Facture', 'Avoir'].map(s => `<option ${s === d.type ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : ''}
          <label class="rbz-f"><span>Compte de produit</span><select class="nv-in" data-k="compte_produit">${PRODUITS.map(([c, l]) => `<option value="${c}" ${c === (d.compte_produit || '706') ? 'selected' : ''}>${c} ${l}</option>`).join('')}</select></label>
          <label class="rbz-f"><span>Remise globale (%)</span><input class="nv-in" type="number" step="any" data-k="remise" value="${esc(d.remise || 0)}"></label>
          <label class="rbz-f w2"><span>Objet</span><input class="nv-in" data-k="objet" value="${esc(d.objet || '')}"></label></div>
        <table class="rbz-lines"><tr><th style="width:42%">Désignation</th><th>Qté</th><th>PU HT</th><th>TVA %</th><th>Remise %</th><th class="r">Total HT</th><th></th></tr>
          ${d.lignes.map((l, i) => `<tr data-l="${i}"><td><input class="nv-in" list="rbzArt" data-lk="designation" value="${esc(l.designation)}"></td><td><input class="nv-in" type="number" step="any" data-lk="qte" value="${esc(l.qte)}"></td><td><input class="nv-in" type="number" step="0.01" data-lk="pu" value="${esc(l.pu)}"></td><td><select class="nv-in" data-lk="tva">${TVA.map(x => `<option ${Number(l.tva) === x ? 'selected' : ''}>${x}</option>`).join('')}</select></td><td><input class="nv-in" type="number" step="any" data-lk="remise" value="${esc(l.remise || 0)}"></td><td class="r" data-lt="${i}">${B.money((Number(l.qte) || 0) * (Number(l.pu) || 0) * (1 - (Number(l.remise) || 0) / 100))}</td><td><button class="nv-btn sm" data-rl="${i}">✕</button></td></tr>`).join('')}</table>
        <datalist id="rbzArt">${art.map(a => `<option value="${esc(a.designation)}">${B.money(a.pu)} HT</option>`).join('')}</datalist>
        <div class="rbz-toolbar"><button class="nv-btn sm" data-c="add">＋ Ligne</button><span class="sp"></span><div style="text-align:right" class="rbz-tot">Total HT : <b>${B.money(t.ht)}</b><br>${t.det.map(x => `TVA ${x.taux} % : ${B.money(x.montant)}`).join('<br>')}<br>Total TTC : <b style="font-size:18px">${B.money(t.ttc)}</b>${isF ? `<br>Déjà payé : ${B.money(p)} · Reste : <b>${B.money(t.ttc - p)}</b>` : ''}</div></div>
        ${isF ? `<h3 style="margin:6px 0">Paiements</h3>${(d.paiements || []).map((x, i) => `<div class="rbz-toolbar"><span>${B.date(x.date)} — ${esc(x.mode || '')} — <b>${B.money(x.montant)}</b></span><button class="nv-btn sm" data-rp="${i}">✕</button></div>`).join('') || '<p class="nv-mut">Aucun paiement.</p>'}<button class="nv-btn sm" data-c="pay">＋ Enregistrer un paiement</button>` : ''}
        <label class="rbz-f w2" style="margin-top:8px"><span>Notes (imprimées)</span><textarea class="nv-in" rows="2" data-k="notes">${esc(d.notes || '')}</textarea></label>
        <footer><button class="nv-btn pri" data-c="save">Enregistrer</button><button class="nv-btn" data-c="print">🖨 Imprimer / PDF</button>${!isF && r ? '<button class="nv-btn" data-c="conv">➜ Transformer en facture</button>' : ''}${r ? '<button class="nv-btn danger" data-c="del">Supprimer</button>' : ''}<span class="sp"></span></footer></div>`; };
    const sync = () => { box.querySelectorAll('[data-k]').forEach(i => { d[i.dataset.k] = i.value; }); box.querySelectorAll('[data-l]').forEach(tr => { const l = d.lignes[+tr.dataset.l]; tr.querySelectorAll('[data-lk]').forEach(i => { l[i.dataset.lk] = ['qte', 'pu', 'tva', 'remise'].includes(i.dataset.lk) ? Number(i.value) : i.value; }); const a = art.find(x => x.designation === l.designation); if (a && !l._a) { l._a = 1; l.pu = Number(a.pu); l.tva = Number(a.tva ?? 20); const pu = tr.querySelector('[data-lk="pu"]'), tv = tr.querySelector('[data-lk="tva"]'); if (pu) pu.value = l.pu; if (tv) tv.value = l.tva; } }); };
    /* recalcul sans redessiner les champs (on garde la saisie et le curseur) */
    const refresh = () => { const t = totals(d), p = paid(d); d.lignes.forEach((l, i) => { const c = box.querySelector(`[data-lt="${i}"]`); if (c) c.textContent = B.money((Number(l.qte) || 0) * (Number(l.pu) || 0) * (1 - (Number(l.remise) || 0) / 100)); });
      const tt = box.querySelector('.rbz-tot'); if (tt) tt.innerHTML = `Total HT : <b>${B.money(t.ht)}</b><br>${t.det.map(x => `TVA ${x.taux} % : ${B.money(x.montant)}`).join('<br>')}<br>Total TTC : <b style="font-size:18px">${B.money(t.ttc)}</b>${isF ? `<br>Déjà payé : ${B.money(p)} · Reste : <b>${B.money(t.ttc - p)}</b>` : ''}`; };
    draw();
    box.addEventListener('input', () => { sync(); refresh(); }); box.addEventListener('change', () => { sync(); refresh(); });
    box.onclick = async e => {
      const rl = e.target.closest('[data-rl]'), rp = e.target.closest('[data-rp]'), b = e.target.closest('[data-c]');
      if (rl) { sync(); d.lignes.splice(+rl.dataset.rl, 1); return draw(); } if (rp) { sync(); d.paiements.splice(+rp.dataset.rp, 1); return draw(); } if (!b) return; const k = b.dataset.c; sync();
      try {
        if (k === 'x') return box.remove();
        if (k === 'add') { d.lignes.push({ designation: '', qte: 1, pu: 0, tva: 20, remise: 0 }); return draw(); }
        if (k === 'pay') { const t = totals(d); const r2 = await B.form('Paiement', [{ k: 'date', l: 'Date', t: 'date', def: B.today, req: true }, { k: 'montant', l: 'Montant', t: 'money', def: round(t.ttc - paid(d)), req: true }, { k: 'mode', l: 'Mode', t: 'select', o: ['Virement', 'Carte', 'Chèque', 'Espèces', 'Prélèvement'], def: 'Virement' }], null); if (!r2 || r2 === '__del') return; d.paiements = (d.paiements || []).concat(r2); const t2 = totals(d); d.statut = paid(d) >= t2.ttc - 0.01 ? 'Payée' : 'Payée partiellement'; return draw(); }
        if (k === 'print') return printDoc(kind, d, cli.find(c => c._id === d.client));
        if (k === 'del') { if (!await N.ui.confirm('Supprimer', 'Supprimer définitivement ce document et ses écritures ?', 'Supprimer', true)) return; await B.remove(M, kind, r._id); if (isF) await postEntries(null, kind, r._id, []); box.remove(); return ctx.reload(); }
        if (k === 'save' || k === 'conv') {
          if (!d.client) throw new Error('Choisis un client'); d.lignes = d.lignes.filter(l => l.designation || l.pu); d.lignes.forEach(l => delete l._a); if (!d.lignes.length) throw new Error('Ajoute au moins une ligne');
          if (!d.numero) { const y = (d.date || B.today()).slice(0, 4); d.numero = (isF ? (d.type === 'Avoir' ? 'AV' : 'F') : 'D') + '-' + y + '-' + String(await B.next(M, (isF ? (d.type === 'Avoir' ? 'avoir' : 'facture') : 'devis') + y)).padStart(4, '0'); }
          if (isF && !d.echeance) { const c = cli.find(x => x._id === d.client) || {}; const dt = new Date(d.date); dt.setDate(dt.getDate() + (Number(c.delai) || 30)); d.echeance = dt.toISOString().slice(0, 10); }
          const t = totals(d); Object.assign(d, { total_ht: t.ht, total_tva: t.tva, total_ttc: t.ttc });
          const id = await B.save(M, kind, d, r && r._id);
          if (isF) await postEntries(null, kind, id, factureEntries(d, (cli.find(c => c._id === d.client) || {}).nom || 'Client'));
          if (k === 'conv') { const f = { client: d.client, date: B.today(), objet: d.objet, lignes: d.lignes, remise: d.remise, statut: 'Brouillon', type: 'Facture', paiements: [], devis: d.numero, compte_produit: d.compte_produit }; await B.save(M, 'devis', Object.assign({}, d, { statut: 'Accepté' }), id); box.remove(); return editDoc(ctx, 'facture', null, f); }
          box.remove(); N.notify({ title: 'Rubby Compta', body: (isF ? 'Facture ' : 'Devis ') + d.numero + ' enregistré(e).' }); ctx.reload();
        }
      } catch (x) { N.notify({ title: 'Rubby Compta', body: x.message || String(x) }); }
    };
  }
  function printDoc(kind, d, c) {
    const s = SOC(), t = totals(d), isF = kind === 'facture';
    B.print((isF ? 'Facture ' : 'Devis ') + (d.numero || ''), `<div class="grid"><div><h1>${esc(s.nom)}</h1><div class="muted">${esc(s.adresse).replace(/\n/g, '<br>')}${s.siret ? '<br>SIRET ' + esc(s.siret) : ''}${s.tva ? '<br>TVA ' + esc(s.tva) : ''}</div></div><div class="box"><b>${esc((c || {}).nom || '')}</b><br>${esc((c || {}).adresse || '').replace(/\n/g, '<br>')}${c && c.tva ? '<br>TVA ' + esc(c.tva) : ''}</div></div>
      <h1 style="margin-top:24px">${isF ? (d.type === 'Avoir' ? 'AVOIR' : 'FACTURE') : 'DEVIS'} ${esc(d.numero || '')}</h1><p class="muted">Date : ${B.date(d.date)}${d.echeance ? ' · ' + (isF ? 'Échéance' : 'Valable jusqu’au') + ' : ' + B.date(d.echeance) : ''}${d.devis ? ' · Devis ' + esc(d.devis) : ''}</p>${d.objet ? '<p><b>Objet :</b> ' + esc(d.objet) + '</p>' : ''}
      <table><tr><th>Désignation</th><th class="r">Qté</th><th class="r">PU HT</th><th class="r">TVA</th><th class="r">Total HT</th></tr>${(d.lignes || []).map(l => `<tr><td>${esc(l.designation)}</td><td class="r">${B.num(l.qte)}</td><td class="r">${B.money(l.pu)}</td><td class="r">${l.tva} %</td><td class="r">${B.money((l.qte || 0) * (l.pu || 0) * (1 - (l.remise || 0) / 100))}</td></tr>`).join('')}
      ${d.remise ? `<tr><td colspan="4">Remise ${d.remise} %</td><td></td></tr>` : ''}<tr class="tot"><td colspan="4">Total HT</td><td class="r">${B.money(t.ht)}</td></tr>${t.det.map(x => `<tr><td colspan="4">TVA ${x.taux} % sur ${B.money(x.base)}</td><td class="r">${B.money(x.montant)}</td></tr>`).join('')}<tr class="tot"><td colspan="4">Total TTC</td><td class="r">${B.money(t.ttc)}</td></tr>${isF && paid(d) ? `<tr><td colspan="4">Déjà réglé</td><td class="r">${B.money(paid(d))}</td></tr><tr class="tot"><td colspan="4">Reste à payer</td><td class="r">${B.money(t.ttc - paid(d))}</td></tr>` : ''}</table>
      ${d.notes ? '<p>' + esc(d.notes).replace(/\n/g, '<br>') + '</p>' : ''}${isF && s.iban ? '<p><b>Règlement par virement :</b> IBAN ' + esc(s.iban) + '</p>' : ''}<p class="muted" style="font-size:11px">${esc(s.mentions || '')}</p>`);
  }

  /* ---------- calculs de synthèse ---------- */
  const lignesAll = async () => { const E = await B.list(M, 'ecriture'); const L = []; for (const e of E) for (const l of e.lignes || []) L.push({ date: e.date, journal: e.journal, piece: e.piece, libelle: l.libelle || e.libelle, compte: String(l.compte), debit: Number(l.debit) || 0, credit: Number(l.credit) || 0, ecriture: e }); return L.sort((a, b) => (a.date || '').localeCompare(b.date || '')); };
  const inP = (d, a, b) => (!a || d >= a) && (!b || d <= b);
  const periodBar = (ctx, view, a) => { const y = new Date().getFullYear(); const du = (a && a.du) || y + '-01-01', au = (a && a.au) || y + '-12-31';
    return { du, au, html: `<label>Du <input class="nv-in" type="date" data-pd value="${du}"></label><label>au <input class="nv-in" type="date" data-pa value="${au}"></label><button class="nv-btn sm" data-pp>Appliquer</button>`, bind: m => { const b = m.querySelector('[data-pp]'); if (b) b.onclick = () => ctx.go(view, { du: m.querySelector('[data-pd]').value, au: m.querySelector('[data-pa]').value }); } }; };

  B.app({ id: 'rubbycompta', name: 'Rubby Compta', module: M, color: '#10b981', icon: 'calc', tag: 'Comptabilité & facturation', desc: 'Factures, devis, dépenses, banque, TVA, grand livre, bilan.',
    views: [['dash', 'Tableau de bord', '📊'], ['-', 'Ventes'], ['fac', 'Factures', '🧾'], ['dev', 'Devis', '📝'], ['cli', 'Clients', '🤝'], ['art', 'Catalogue', '📦'], ['-', 'Achats'], ['ndf', 'Notes de frais', '🧾'], ['dep', 'Dépenses', '🛒'], ['fou', 'Fournisseurs', '🏭'], ['-', 'Trésorerie'], ['bq', 'Banque', '🏦'],
      ['-', 'Comptabilité'], ['jnl', 'Journal', '📚'], ['od', 'Écriture manuelle', '✍️'], ['gl', 'Grand livre', '📖'], ['bal', 'Balance', '⚖️'], ['tva', 'TVA', '🧮'], ['res', 'Compte de résultat', '📈'], ['-', 'Réglages'], ['soc', 'Mon entreprise', '⚙️']],
    render: {
      async dash(m, ctx) {
        const [fac, dep, L, bq] = await Promise.all([B.list(M, 'facture'), B.list(M, 'depense'), lignesAll(), B.list(M, 'banque')]);
        const y = String(new Date().getFullYear()), mo = B.today().slice(0, 7);
        const ca = L.filter(l => l.compte[0] === '7' && l.date?.startsWith(y)).reduce((s, l) => s + l.credit - l.debit, 0), ch = L.filter(l => l.compte[0] === '6' && l.date?.startsWith(y)).reduce((s, l) => s + l.debit - l.credit, 0);
        const caM = L.filter(l => l.compte[0] === '7' && l.date?.startsWith(mo)).reduce((s, l) => s + l.credit - l.debit, 0);
        const tres = L.filter(l => l.compte === '512' || l.compte === '530').reduce((s, l) => s + l.debit - l.credit, 0) + bq.reduce((s, b) => s + (Number(b.solde_initial) || 0), 0);
        const open = fac.filter(f => !['Payée', 'Annulée', 'Brouillon'].includes(f.statut)); const du = open.reduce((s, f) => s + (Number(f.total_ttc) || 0) - paid(f), 0), retard = open.filter(late);
        const tvaDue = L.filter(l => l.date?.startsWith(mo)).reduce((s, l) => s + (l.compte === '44571' ? l.credit - l.debit : l.compte === '44566' ? -(l.debit - l.credit) : 0), 0);
        const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setMonth(d.getMonth() - 11 + i); return d.toISOString().slice(0, 7); });
        const chart = months.map(k => ({ l: k.slice(5) + '/' + k.slice(2, 4), v: L.filter(l => l.compte[0] === '7' && l.date?.startsWith(k)).reduce((s, l) => s + l.credit - l.debit, 0) }));
        const chartD = months.map(k => ({ l: k.slice(5) + '/' + k.slice(2, 4), v: L.filter(l => l.compte[0] === '6' && l.date?.startsWith(k)).reduce((s, l) => s + l.debit - l.credit, 0), c: 'b' }));
        const parCompte = CHARGES.map(([c, l]) => ({ l, v: L.filter(x => x.compte === c && x.date?.startsWith(y)).reduce((s, x) => s + x.debit - x.credit, 0) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 6);
        m.innerHTML = `<h2>Tableau de bord ${y}</h2>${B.kpis([{ l: 'Chiffre d’affaires ' + y, v: B.money(ca), tone: 'good' }, { l: 'CA du mois', v: B.money(caM) }, { l: 'Charges ' + y, v: B.money(ch) }, { l: 'Résultat ' + y, v: B.money(ca - ch), tone: ca - ch >= 0 ? 'good' : 'bad' }, { l: 'Trésorerie', v: B.money(tres), tone: tres >= 0 ? '' : 'bad' }, { l: 'À encaisser', v: B.money(du), s: open.length + ' facture(s)' }, { l: 'En retard', v: B.money(retard.reduce((s, f) => s + (Number(f.total_ttc) || 0) - paid(f), 0)), s: retard.length + ' facture(s)', tone: retard.length ? 'bad' : 'good' }, { l: 'TVA nette du mois', v: B.money(tvaDue), tone: 'warn' }])}
          <div class="rbz-grid2"><div class="rbz-card"><h3>Chiffre d’affaires (12 mois)</h3>${B.bars(chart, { money: true })}</div><div class="rbz-card"><h3>Charges (12 mois)</h3>${B.bars(chartD, { money: true })}</div>
          <div class="rbz-card"><h3>Principales charges ${y}</h3>${parCompte.length ? B.donut(parCompte, { money: true }) : '<p class="nv-mut">—</p>'}</div><div class="rbz-card"><h3>Factures en retard</h3>${retard.map(f => `<p style="margin:6px 0">${esc(f.numero)} — échue le ${B.date(f.echeance)} — <b>${B.money((f.total_ttc || 0) - paid(f))}</b></p>`).join('') || '<p class="nv-mut">Aucune. 👍</p>'}</div></div>`;
      },
      async fac(m, ctx) {
        const [fac, cli] = await Promise.all([B.list(M, 'facture'), B.list(M, 'client')]);
        B.table(m, { title: 'Factures', rows: fac, exportName: 'factures', sort: 'numero', dir: -1, filters: [{ k: 'statut', l: 'Statut', o: ST_F }],
          actions: '<button class="nv-btn sm" data-relance>✉️ Relances</button><button class="nv-btn sm pri" data-new>＋ Nouvelle facture</button>', onOpen: r => editDoc(ctx, 'facture', r), rowClass: r => late(r) ? 'late' : '',
          cols: [{ k: 'numero', l: 'N°' }, { k: 'date', l: 'Date', t: 'date' }, { k: 'client', l: 'Client', v: r => (cli.find(c => c._id === r.client) || {}).nom || '' }, { k: 'objet', l: 'Objet' }, { k: 'total_ht', l: 'HT', t: 'money', sum: true }, { k: 'total_ttc', l: 'TTC', t: 'money', sum: true }, { k: 'reste', l: 'Reste dû', t: 'money', v: r => r.statut === 'Annulée' ? 0 : round((r.total_ttc || 0) - paid(r)), sum: true }, { k: 'echeance', l: 'Échéance', t: 'date' }, { k: 'statut', l: 'Statut', f: r => stF(r.statut, late(r)), v: r => r.statut }] });
        m.querySelector('[data-new]').onclick = () => editDoc(ctx, 'facture', null);
        m.querySelector('[data-relance]').onclick = async () => { await loadSoc(); const s = SOC(), lt = fac.filter(late); if (!lt.length) return N.notify({ title: 'Rubby Compta', body: 'Aucune facture en retard.' });
          B.print('Relances', lt.map(f => { const c = cli.find(x => x._id === f.client) || {}, j = B.days(f.echeance, B.today()), niv = j > 45 ? 'Mise en demeure' : j > 15 ? 'Deuxième relance' : 'Relance amiable';
            return `<div style="page-break-after:always"><div class="grid"><div><b>${esc(s.nom)}</b><br><span class="muted">${esc(s.adresse || '').replace(/\n/g, '<br>')}</span></div><div class="box"><b>${esc(c.nom || '')}</b><br>${esc(c.adresse || '').replace(/\n/g, '<br>')}</div></div><p style="text-align:right;margin-top:20px">Le ${B.date(B.today())}</p><p><b>Objet : ${niv} — facture ${esc(f.numero)}</b></p><p>Madame, Monsieur,</p><p>Sauf erreur de notre part, la facture <b>${esc(f.numero)}</b> du ${B.date(f.date)}, d’un montant de <b>${B.money(f.total_ttc)}</b>, arrivée à échéance le ${B.date(f.echeance)} (il y a ${j} jours), reste impayée pour un montant de <b>${B.money((f.total_ttc || 0) - paid(f))}</b>.</p><p>${j > 45 ? 'Faute de règlement sous 8 jours, nous serons contraints d’engager une procédure de recouvrement. Des pénalités de retard et une indemnité forfaitaire de 40 € sont exigibles.' : 'Nous vous remercions de bien vouloir procéder à son règlement dans les meilleurs délais. Si votre paiement a été effectué entre-temps, merci de ne pas tenir compte de ce courrier.'}</p>${s.iban ? '<p>IBAN : ' + esc(s.iban) + '</p>' : ''}<p>Veuillez agréer nos salutations distinguées.</p><p style="margin-top:30px">${esc(s.nom)}</p></div>`; }).join('')); };
      },
      async dev(m, ctx) {
        const [dv, cli] = await Promise.all([B.list(M, 'devis'), B.list(M, 'client')]);
        B.table(m, { title: 'Devis', rows: dv, exportName: 'devis', sort: 'numero', dir: -1, filters: [{ k: 'statut', l: 'Statut', o: ['Brouillon', 'Envoyé', 'Accepté', 'Refusé'] }], actions: '<button class="nv-btn sm pri" data-new>＋ Nouveau devis</button>', onOpen: r => editDoc(ctx, 'devis', r),
          cols: [{ k: 'numero', l: 'N°' }, { k: 'date', l: 'Date', t: 'date' }, { k: 'client', l: 'Client', v: r => (cli.find(c => c._id === r.client) || {}).nom || '' }, { k: 'objet', l: 'Objet' }, { k: 'total_ht', l: 'HT', t: 'money', sum: true }, { k: 'total_ttc', l: 'TTC', t: 'money', sum: true }, { k: 'echeance', l: 'Validité', t: 'date' }, { k: 'statut', l: 'Statut', f: r => stF(r.statut), v: r => r.statut }] });
        m.querySelector('[data-new]').onclick = () => editDoc(ctx, 'devis', null);
      },
      async cli(m, ctx) {
        const fac = await B.list(M, 'facture');
        await B.crud(m, ctx, { kind: 'client', title: 'Clients', newLabel: 'Nouveau client', docs: true,
          fields: [{ k: 'nom', l: 'Nom / raison sociale', req: true, w: 2 }, { k: 'type', l: 'Type', t: 'select', o: ['Entreprise', 'Particulier', 'Administration', 'Association'] }, { k: 'siret', l: 'SIRET' }, { k: 'tva', l: 'N° TVA intracommunautaire' }, { k: 'contact', l: 'Contact' }, { k: 'email', l: 'E-mail', t: 'email' }, { k: 'tel', l: 'Téléphone', t: 'tel' }, { k: 'adresse', l: 'Adresse de facturation', t: 'textarea' }, { k: 'delai', l: 'Délai de paiement (jours)', t: 'number', def: 30 }, { k: 'notes', l: 'Notes', t: 'textarea' }],
          cols: [{ k: 'nom', l: 'Client' }, { k: 'type', l: 'Type' }, { k: 'email', l: 'E-mail' }, { k: 'tel', l: 'Téléphone' }, { k: 'ca', l: 'CA facturé', t: 'money', sum: true, v: r => fac.filter(f => f.client === r._id && !['Annulée', 'Brouillon'].includes(f.statut)).reduce((s, f) => s + (Number(f.total_ht) || 0) * (f.type === 'Avoir' ? -1 : 1), 0) }, { k: 'du', l: 'Reste dû', t: 'money', sum: true, v: r => fac.filter(f => f.client === r._id && !['Annulée', 'Brouillon', 'Payée'].includes(f.statut)).reduce((s, f) => s + (Number(f.total_ttc) || 0) - paid(f), 0) }] });
      },
      async art(m, ctx) {
        await B.crud(m, ctx, { kind: 'article', title: 'Catalogue (produits et prestations)', newLabel: 'Nouvel article',
          fields: [{ k: 'designation', l: 'Désignation', req: true, w: 2 }, { k: 'ref', l: 'Référence' }, { k: 'unite', l: 'Unité', t: 'select', o: ['unité', 'heure', 'jour', 'forfait', 'mois', 'm²', 'kg'] }, { k: 'pu', l: 'Prix unitaire HT', t: 'money', req: true }, { k: 'tva', l: 'Taux de TVA', t: 'select', o: TVA.map(x => [x, x + ' %']), def: 20, empty: false }, { k: 'achat', l: 'Coût d’achat HT', t: 'money' }, { k: 'desc', l: 'Description', t: 'textarea' }],
          cols: [{ k: 'ref', l: 'Réf.' }, { k: 'designation', l: 'Désignation' }, { k: 'unite', l: 'Unité' }, { k: 'pu', l: 'PU HT', t: 'money' }, { k: 'tva', l: 'TVA', f: r => (r.tva ?? 20) + ' %' }, { k: 'marge', l: 'Marge', f: r => r.achat ? Math.round((r.pu - r.achat) / r.pu * 100) + ' %' : '', v: r => r.achat ? (r.pu - r.achat) / r.pu : null }] });
      },
      async ndf(m, ctx) {
        await B.req.view(m, ctx, 'frais', [{ k: 'date', l: 'Date', v: r => r.data.date, f: r => B.date(r.data.date) }, { k: 'cat', l: 'Catégorie', v: r => lib(r.data.categorie) }, { k: 'desc', l: 'Description', v: r => r.data.description }, { k: 'ttc', l: 'TTC', t: 'money', v: r => r.data.ttc, sum: true }, { k: 'pj', l: 'Justificatif', f: r => r.data.justificatif ? `<button class="nv-btn sm" data-file="${esc(r.data.justificatif)}">📎 Voir</button>` : '<span class="rbz-badge no">aucun</span>' }],
          async r => { const d = r.data, ttc = round(d.ttc), tva = round(d.tva || 0); const rec = { date: d.date, libelle: 'Note de frais — ' + (r.owner_name || ''), compte: d.categorie || '625', ht: round(ttc - tva), tva, ndf: true, beneficiaire: r.owner_name, notes: d.description, demande: r.id, paye: false };
            const id = await B.save(M, 'depense', rec); await postEntries(null, 'depense', id, depenseEntries(rec, r.owner_name || 'Salarié')); });
        m.insertAdjacentHTML('beforeend', '<p class="nv-mut" style="margin-top:10px">Une note de frais acceptée devient une dépense (compte 421 « dû au salarié ») ; coche « Payée » dans Dépenses quand tu la rembourses.</p>');
      },
      async dep(m, ctx) {
        const fou = await B.list(M, 'fournisseur');
        await B.crud(m, ctx, { kind: 'depense', title: 'Dépenses et factures fournisseurs', newLabel: 'Nouvelle dépense', docs: true, sort: 'date', dir: -1,
          fields: [{ k: 'date', l: 'Date', t: 'date', req: true, def: B.today }, { k: 'fournisseur', l: 'Fournisseur', t: 'ref', ref: { kind: 'fournisseur', label: 'nom' }, req: true }, { k: 'ref', l: 'N° de facture fournisseur' }, { k: 'libelle', l: 'Libellé', req: true }, { k: 'compte', l: 'Catégorie (compte)', t: 'select', o: CHARGES.map(([c, l]) => [c, c + ' ' + l]), def: '606', empty: false }, { k: 'ht', l: 'Montant HT', t: 'money', req: true }, { k: 'tva', l: 'TVA', t: 'money', def: 0 }, { k: 'echeance', l: 'Échéance', t: 'date' }, { k: 'paye', l: 'Payée', t: 'check' }, { k: 'date_paiement', l: 'Date de paiement', t: 'date' }, { k: 'mode', l: 'Mode', t: 'select', o: ['Virement', 'Carte', 'Chèque', 'Espèces', 'Prélèvement'] }, { k: 'notes', l: 'Notes', t: 'textarea' }],
          filters: [{ k: 'compte', l: 'Catégorie', o: CHARGES.map(([c, l]) => [c, l]) }],
          cols: [{ k: 'date', l: 'Date', t: 'date' }, { k: 'fournisseur', l: 'Fournisseur / salarié', v: r => r.ndf ? '🧾 ' + (r.beneficiaire || 'Note de frais') : (fou.find(f => f._id === r.fournisseur) || {}).nom || '' }, { k: 'libelle', l: 'Libellé' }, { k: 'compte', l: 'Catégorie', v: r => lib(r.compte) }, { k: 'ht', l: 'HT', t: 'money', sum: true }, { k: 'tva', l: 'TVA', t: 'money', sum: true }, { k: 'ttc', l: 'TTC', t: 'money', sum: true, v: r => round((r.ht || 0) + (r.tva || 0)) }, { k: 'paye', l: 'Payée', f: r => r.paye ? badge('Payée', 'ok') : late({ statut: 'Envoyée', echeance: r.echeance }) ? badge('En retard', 'no') : badge('À payer', 'wait'), v: r => r.paye ? 1 : 0 }],
          afterSave: async (rec, id) => postEntries(null, 'depense', id, depenseEntries(rec, rec.ndf ? rec.beneficiaire || 'Salarié' : (fou.find(f => f._id === rec.fournisseur) || {}).nom || 'Fournisseur')) });
      },
      async fou(m, ctx) {
        const dep = await B.list(M, 'depense');
        await B.crud(m, ctx, { kind: 'fournisseur', title: 'Fournisseurs', newLabel: 'Nouveau fournisseur', docs: true,
          fields: [{ k: 'nom', l: 'Nom', req: true, w: 2 }, { k: 'siret', l: 'SIRET' }, { k: 'tva', l: 'N° TVA' }, { k: 'contact', l: 'Contact' }, { k: 'email', l: 'E-mail', t: 'email' }, { k: 'tel', l: 'Téléphone', t: 'tel' }, { k: 'iban', l: 'IBAN' }, { k: 'adresse', l: 'Adresse', t: 'textarea' }, { k: 'compte', l: 'Catégorie par défaut', t: 'select', o: CHARGES.map(([c, l]) => [c, c + ' ' + l]) }],
          cols: [{ k: 'nom', l: 'Fournisseur' }, { k: 'contact', l: 'Contact' }, { k: 'email', l: 'E-mail' }, { k: 'achats', l: 'Achats HT', t: 'money', sum: true, v: r => dep.filter(d => d.fournisseur === r._id).reduce((s, d) => s + (Number(d.ht) || 0), 0) }, { k: 'du', l: 'À payer', t: 'money', sum: true, v: r => dep.filter(d => d.fournisseur === r._id && !d.paye).reduce((s, d) => s + (Number(d.ht) || 0) + (Number(d.tva) || 0), 0) }] });
      },
      async bq(m, ctx) {
        const [bq, L, mv] = await Promise.all([B.list(M, 'banque'), lignesAll(), B.list(M, 'mouvement')]);
        const solde = b => (Number(b.solde_initial) || 0) + (b.principal ? L.filter(l => l.compte === '512').reduce((s, l) => s + l.debit - l.credit, 0) : 0) + mv.filter(x => x.banque === b._id).reduce((s, x) => s + (Number(x.montant) || 0), 0);
        m.innerHTML = `<div class="rbz-toolbar"><h2>Banque</h2><span class="sp"></span><button class="nv-btn sm" data-nb>＋ Compte bancaire</button><button class="nv-btn sm pri" data-nm>＋ Mouvement</button></div>${B.kpis(bq.map(b => ({ l: b.nom + (b.principal ? ' (principal)' : ''), v: B.money(solde(b)), s: esc(b.iban || ''), tone: solde(b) < 0 ? 'bad' : '' })).concat(bq.length ? [] : [{ l: 'Aucun compte', v: '—', s: 'ajoute ton compte bancaire' }]))}<div class="tb"></div><p class="nv-mut">Les règlements des factures et dépenses passent automatiquement sur le compte principal (512). Ajoute ici les autres mouvements (frais bancaires, apports, virements internes…).</p>`;
        const FB = [{ k: 'nom', l: 'Nom du compte', req: true }, { k: 'banque', l: 'Banque' }, { k: 'iban', l: 'IBAN' }, { k: 'bic', l: 'BIC' }, { k: 'solde_initial', l: 'Solde initial', t: 'money', def: 0 }, { k: 'principal', l: 'Compte principal (512)', t: 'check' }];
        const FM = [{ k: 'banque', l: 'Compte', t: 'ref', ref: { kind: 'banque', label: 'nom' }, req: true }, { k: 'date', l: 'Date', t: 'date', def: B.today, req: true }, { k: 'libelle', l: 'Libellé', req: true }, { k: 'montant', l: 'Montant (+ entrée, − sortie)', t: 'money', req: true }, { k: 'compte', l: 'Contrepartie', t: 'select', o: PCG.map(([c, l]) => [c, c + ' ' + l]), def: '627' }, { k: 'rapproche', l: 'Rapproché avec le relevé', t: 'check' }];
        const oM = { kind: 'mouvement', title: 'Mouvement', fields: FM, docs: true };
        B.table(m.querySelector('.tb'), { rows: mv, exportName: 'mouvements', sort: 'date', dir: -1, onOpen: r => B.editRec(ctx, oM, r),
          cols: [{ k: 'date', l: 'Date', t: 'date' }, { k: 'banque', l: 'Compte', v: r => (bq.find(b => b._id === r.banque) || {}).nom || '' }, { k: 'libelle', l: 'Libellé' }, { k: 'compte', l: 'Contrepartie', v: r => r.compte ? r.compte + ' ' + lib(r.compte) : '' }, { k: 'montant', l: 'Montant', t: 'money', sum: true }, { k: 'rapproche', l: 'Rapproché', f: r => r.rapproche ? '✔' : '' }] });
        m.querySelector('[data-nb]').onclick = () => B.editRec(ctx, { kind: 'banque', title: 'Compte bancaire', fields: FB, newLabel: 'Nouveau compte bancaire' }, null);
        m.querySelector('[data-nm]').onclick = () => B.editRec(ctx, Object.assign({}, oM, { newLabel: 'Nouveau mouvement' }), null);
      },
      async jnl(m, ctx, a) {
        const p = periodBar(ctx, 'jnl', a); const L = (await lignesAll()).filter(l => inP(l.date, p.du, p.au));
        B.table(m, { title: 'Journal', rows: L, exportName: 'journal', sort: 'date', dir: 1, filters: [{ k: 'journal', l: 'Journal', o: [['VT', 'Ventes'], ['AC', 'Achats'], ['BQ', 'Banque'], ['OD', 'Opérations diverses']] }], actions: p.html + '<button class="nv-btn sm" data-fec>⬇ Export FEC</button>',
          cols: [{ k: 'date', l: 'Date', t: 'date' }, { k: 'journal', l: 'Jnl' }, { k: 'piece', l: 'Pièce' }, { k: 'compte', l: 'Compte', f: r => `<b>${esc(r.compte)}</b> <small class="nv-mut">${esc(lib(r.compte))}</small>` }, { k: 'libelle', l: 'Libellé' }, { k: 'debit', l: 'Débit', t: 'money', sum: true }, { k: 'credit', l: 'Crédit', t: 'money', sum: true }],
          onOpen: r => r.ecriture.journal === 'OD' && !r.ecriture.source ? ctx.go('od', r.ecriture._id) : N.notify({ title: 'Rubby Compta', body: 'Écriture générée automatiquement : modifie la facture ou la dépense d’origine.' }) });
        p.bind(m);
        m.querySelector('[data-fec]').onclick = () => { const cols = [['JournalCode', r => r.journal], ['JournalLib', r => ({ VT: 'Ventes', AC: 'Achats', BQ: 'Banque', OD: 'Opérations diverses' }[r.journal])], ['EcritureNum', r => r.piece], ['EcritureDate', r => (r.date || '').replace(/-/g, '')], ['CompteNum', r => r.compte], ['CompteLib', r => lib(r.compte)], ['PieceRef', r => r.piece], ['PieceDate', r => (r.date || '').replace(/-/g, '')], ['EcritureLib', r => r.libelle], ['Debit', r => r.debit.toFixed(2).replace('.', ',')], ['Credit', r => r.credit.toFixed(2).replace('.', ',')]];
          const txt = cols.map(c => c[0]).join('\t') + '\n' + L.map(r => cols.map(c => String(c[1](r) ?? '').replace(/\t/g, ' ')).join('\t')).join('\n'); const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); el.download = 'FEC-' + p.du.slice(0, 4) + '.txt'; el.click(); };
      },
      async od(m, ctx, id) {
        const E = id ? (await B.list(M, 'ecriture')).find(e => e._id === id) : null; const e = E ? JSON.parse(JSON.stringify(E)) : { date: B.today(), journal: 'OD', piece: '', libelle: '', lignes: [{ compte: '', debit: 0, credit: 0 }, { compte: '', debit: 0, credit: 0 }] };
        const eqTxt = () => { const d = e.lignes.reduce((s, l) => s + (Number(l.debit) || 0), 0), c = e.lignes.reduce((s, l) => s + (Number(l.credit) || 0), 0); return `Débit ${B.money(d)} · Crédit ${B.money(c)} ${Math.abs(d - c) < 0.01 ? badge('Équilibrée', 'ok') : badge('Écart ' + B.money(d - c), 'no')}`; };
        const draw = () => {
          m.innerHTML = `<h2>${E ? 'Modifier l’écriture' : 'Écriture manuelle (opérations diverses)'}</h2><div class="rbz-form" style="max-width:820px;grid-template-columns:1fr 1fr 2fr"><label class="rbz-f"><span>Date</span><input class="nv-in" type="date" data-k="date" value="${esc(e.date)}"></label><label class="rbz-f"><span>Pièce</span><input class="nv-in" data-k="piece" value="${esc(e.piece || '')}"></label><label class="rbz-f"><span>Libellé</span><input class="nv-in" data-k="libelle" value="${esc(e.libelle || '')}"></label></div>
            <datalist id="rbzPcg">${PCG.map(([c, l]) => `<option value="${c}">${esc(l)}</option>`).join('')}</datalist>
            <table class="rbz-lines" style="max-width:820px"><tr><th>Compte</th><th>Libellé</th><th class="r">Débit</th><th class="r">Crédit</th><th></th></tr>${e.lignes.map((l, i) => `<tr data-l="${i}"><td><input class="nv-in" list="rbzPcg" data-lk="compte" value="${esc(l.compte)}"></td><td><input class="nv-in" data-lk="libelle" value="${esc(l.libelle || '')}"></td><td><input class="nv-in" type="number" step="0.01" data-lk="debit" value="${esc(l.debit || 0)}"></td><td><input class="nv-in" type="number" step="0.01" data-lk="credit" value="${esc(l.credit || 0)}"></td><td><button class="nv-btn sm" data-rl="${i}">✕</button></td></tr>`).join('')}</table>
            <div class="rbz-toolbar" style="max-width:820px"><button class="nv-btn sm" data-add>＋ Ligne</button><span class="sp"></span><span class="rbz-eq">${eqTxt()}</span></div>
            <div class="rbz-toolbar"><button class="nv-btn pri" data-save>Enregistrer</button>${E ? '<button class="nv-btn danger" data-del>Supprimer</button>' : ''}</div>`; };
        const sync = () => { m.querySelectorAll('[data-k]').forEach(i => e[i.dataset.k] = i.value); m.querySelectorAll('[data-l]').forEach(tr => { const l = e.lignes[+tr.dataset.l]; tr.querySelectorAll('[data-lk]').forEach(i => l[i.dataset.lk] = ['debit', 'credit'].includes(i.dataset.lk) ? Number(i.value) || 0 : i.value); }); };
        draw(); m.oninput = m.onchange = () => { sync(); const q = m.querySelector('.rbz-eq'); if (q) q.innerHTML = eqTxt(); };
        m.onclick = async ev => { const rl = ev.target.closest('[data-rl]'); sync(); if (rl) { e.lignes.splice(+rl.dataset.rl, 1); return draw(); } if (ev.target.closest('[data-add]')) { e.lignes.push({ compte: '', debit: 0, credit: 0 }); return draw(); }
          try { if (ev.target.closest('[data-del]')) { if (await N.ui.confirm('Supprimer', 'Supprimer cette écriture ?', 'Supprimer', true)) { await B.remove(M, 'ecriture', E._id); ctx.go('jnl'); } return; }
            if (ev.target.closest('[data-save]')) { e.lignes = e.lignes.filter(l => l.compte && (l.debit || l.credit)); const d = e.lignes.reduce((s, l) => s + l.debit, 0), c = e.lignes.reduce((s, l) => s + l.credit, 0); if (e.lignes.length < 2 || Math.abs(d - c) > 0.01) throw new Error('L’écriture doit avoir au moins 2 lignes et être équilibrée'); e.journal = 'OD'; if (!e.piece) e.piece = 'OD-' + String(await B.next(M, 'od')).padStart(4, '0'); await B.save(M, 'ecriture', e, E && E._id); N.notify({ title: 'Rubby Compta', body: 'Écriture enregistrée.' }); ctx.go('jnl'); } } catch (x) { N.notify({ title: 'Rubby Compta', body: x.message }); } };
      },
      async gl(m, ctx, a) {
        const p = periodBar(ctx, 'gl', a); const L = (await lignesAll()).filter(l => inP(l.date, p.du, p.au)); const comptes = [...new Set(L.map(l => l.compte))].sort();
        m.innerHTML = `<div class="rbz-toolbar"><h2>Grand livre</h2>${p.html}<span class="sp"></span><button class="nv-btn sm" data-print>🖨 Imprimer</button></div><div class="gl">${comptes.map(c => { let s = 0; const ls = L.filter(l => l.compte === c); return `<h3>${esc(c)} — ${esc(lib(c))}</h3><table class="rbz-t"><thead><tr><th>Date</th><th>Pièce</th><th>Libellé</th><th class="r">Débit</th><th class="r">Crédit</th><th class="r">Solde</th></tr></thead><tbody>${ls.map(l => { s += l.debit - l.credit; return `<tr><td>${B.date(l.date)}</td><td>${esc(l.piece)}</td><td>${esc(l.libelle)}</td><td class="r">${l.debit ? B.money(l.debit) : ''}</td><td class="r">${l.credit ? B.money(l.credit) : ''}</td><td class="r">${B.money(s)}</td></tr>`; }).join('')}</tbody></table>`; }).join('') || '<p class="nv-mut">Aucune écriture sur la période.</p>'}</div>`;
        p.bind(m); m.querySelector('[data-print]').onclick = () => B.print('Grand livre', `<h1>Grand livre</h1><p class="muted">Du ${B.date(p.du)} au ${B.date(p.au)}</p>` + m.querySelector('.gl').innerHTML);
      },
      async bal(m, ctx, a) {
        const p = periodBar(ctx, 'bal', a); const L = (await lignesAll()).filter(l => inP(l.date, p.du, p.au)); const comptes = [...new Set(L.map(l => l.compte))].sort();
        const rows = comptes.map(c => { const d = L.filter(l => l.compte === c).reduce((s, l) => s + l.debit, 0), cr = L.filter(l => l.compte === c).reduce((s, l) => s + l.credit, 0); return { compte: c, libelle: lib(c), debit: d, credit: cr, sd: d > cr ? d - cr : 0, sc: cr > d ? cr - d : 0 }; });
        B.table(m, { title: 'Balance générale', rows, exportName: 'balance', sort: 'compte', dir: 1, actions: p.html, cols: [{ k: 'compte', l: 'Compte' }, { k: 'libelle', l: 'Libellé' }, { k: 'debit', l: 'Total débit', t: 'money', sum: true }, { k: 'credit', l: 'Total crédit', t: 'money', sum: true }, { k: 'sd', l: 'Solde débiteur', t: 'money', sum: true }, { k: 'sc', l: 'Solde créditeur', t: 'money', sum: true }] });
        p.bind(m);
      },
      async tva(m, ctx, a) {
        const L = await lignesAll(); const y = (a && a.y) || new Date().getFullYear(), mode = (a && a.mode) || 'mois';
        const periods = mode === 'mois' ? Array.from({ length: 12 }, (_, i) => [`${y}-${String(i + 1).padStart(2, '0')}-01`, new Date(y, i + 1, 0).toISOString().slice(0, 10), new Date(y, i, 1).toLocaleDateString('fr-FR', { month: 'long' })]) : [1, 2, 3, 4].map(q => [`${y}-${String(q * 3 - 2).padStart(2, '0')}-01`, new Date(y, q * 3, 0).toISOString().slice(0, 10), 'T' + q]);
        const rows = periods.map(([du, au, l]) => { const P = L.filter(x => inP(x.date, du, au)); const col = P.filter(x => x.compte === '44571').reduce((s, x) => s + x.credit - x.debit, 0), ded = P.filter(x => x.compte === '44566').reduce((s, x) => s + x.debit - x.credit, 0), ca = P.filter(x => x.compte[0] === '7').reduce((s, x) => s + x.credit - x.debit, 0); return { periode: l, du, ca, col, ded, net: col - ded }; });
        B.table(m, { title: 'TVA ' + y, rows, exportName: 'tva-' + y, actions: `<select class="nv-in" data-y>${[y - 1, y, y + 1].map(v => `<option ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select><select class="nv-in" data-mo><option value="mois" ${mode === 'mois' ? 'selected' : ''}>Mensuelle</option><option value="trim" ${mode === 'trim' ? 'selected' : ''}>Trimestrielle</option></select>`,
          cols: [{ k: 'periode', l: 'Période' }, { k: 'ca', l: 'CA HT', t: 'money', sum: true }, { k: 'col', l: 'TVA collectée', t: 'money', sum: true }, { k: 'ded', l: 'TVA déductible', t: 'money', sum: true }, { k: 'net', l: 'À payer (crédit si négatif)', t: 'money', sum: true, f: r => `<b style="color:${r.net > 0 ? '#fcd34d' : '#86efac'}">${B.money(r.net)}</b>` }] });
        m.querySelector('[data-y]').onchange = e => ctx.go('tva', { y: Number(e.target.value), mode }); m.querySelector('[data-mo]').onchange = e => ctx.go('tva', { y, mode: e.target.value });
        m.insertAdjacentHTML('beforeend', '<p class="nv-mut" style="margin-top:12px">Montants calculés à partir des factures et dépenses enregistrées (TVA sur les débits). À reporter sur ta déclaration CA3 / CA12 (impots.gouv.fr).</p>');
      },
      async res(m, ctx, a) {
        const p = periodBar(ctx, 'res', a); const L = (await lignesAll()).filter(l => inP(l.date, p.du, p.au));
        const grp = cls => { const cs = [...new Set(L.filter(l => l.compte[0] === cls).map(l => l.compte))].sort(); return cs.map(c => ({ c, l: lib(c), v: L.filter(l => l.compte === c).reduce((s, l) => s + (cls === '7' ? l.credit - l.debit : l.debit - l.credit), 0) })); };
        const pr = grp('7'), ch = grp('6'), tp = pr.reduce((s, x) => s + x.v, 0), tc = ch.reduce((s, x) => s + x.v, 0);
        const tbl = (t, l, tot) => `<div class="rbz-card"><h3>${t}</h3><table class="rbz-t"><tbody>${l.map(x => `<tr><td>${esc(x.c)} ${esc(x.l)}</td><td class="r">${B.money(x.v)}</td></tr>`).join('') || '<tr><td class="nv-mut">—</td></tr>'}</tbody><tfoot><tr><td>Total</td><td class="r">${B.money(tot)}</td></tr></tfoot></table></div>`;
        m.innerHTML = `<div class="rbz-toolbar"><h2>Compte de résultat</h2>${p.html}<span class="sp"></span><button class="nv-btn sm" data-print>🖨 Imprimer</button></div>${B.kpis([{ l: 'Produits', v: B.money(tp), tone: 'good' }, { l: 'Charges', v: B.money(tc) }, { l: tp - tc >= 0 ? 'Bénéfice' : 'Perte', v: B.money(tp - tc), tone: tp - tc >= 0 ? 'good' : 'bad' }, { l: 'Marge', v: tp ? Math.round((tp - tc) / tp * 1000) / 10 + ' %' : '—' }])}<div class="rbz-grid2 cr">${tbl('Produits', pr, tp)}${tbl('Charges', ch, tc)}</div>`;
        p.bind(m); m.querySelector('[data-print]').onclick = () => B.print('Compte de résultat', `<h1>Compte de résultat</h1><p class="muted">Du ${B.date(p.du)} au ${B.date(p.au)}</p>${m.querySelector('.cr').innerHTML}<h2>Résultat : ${B.money(tp - tc)}</h2>`);
      },
      async soc(m) {
        await loadSoc(); const s = SOC(); const F = [{ k: 'nom', l: 'Raison sociale', req: true }, { k: 'forme', l: 'Forme juridique', t: 'select', o: ['Micro-entreprise', 'EI', 'EURL', 'SARL', 'SAS', 'SASU', 'SA', 'Association'] }, { k: 'siret', l: 'SIRET' }, { k: 'tva', l: 'N° TVA intracommunautaire' }, { k: 'adresse', l: 'Adresse', t: 'textarea' }, { k: 'iban', l: 'IBAN (affiché sur les factures)' }, { k: 'mentions', l: 'Mentions légales (bas des factures)', t: 'textarea', rows: 4 }];
        m.innerHTML = `<h2>Mon entreprise</h2><p class="nv-mut">Ces informations apparaissent sur tes devis et factures.</p><div class="rbz-form" style="max-width:820px">${F.map(f => B.fieldHTML(f, s[f.k], {})).join('')}</div><button class="nv-btn pri" data-save style="margin-top:12px">Enregistrer</button>`;
        m.querySelector('[data-save]').onclick = async () => { try { await B.save(M, 'societe', B.readForm(m, F), SOCV && SOCV._id); await loadSoc(); N.notify({ title: 'Rubby Compta', body: 'Informations enregistrées (en ligne).' }); } catch (x) { N.notify({ title: 'Rubby Compta', body: x.message }); } };
      }
    } });
})();
