/* ==========================================================================
   MON ESPACE — le libre-service de chaque compte Rubby
   Demandes de congés (→ RH), notes de frais avec justificatif (→ Compta),
   demandes de matériel ou d'accès (→ Informatique), suivi en direct.
   + helpers partagés par les applis qui traitent ces demandes.
   ========================================================================== */
(function () {
  const B = window.RBIZ, N = window.NOVA; if (!B || !N) return;
  const { esc } = B, sb = () => N.account && N.account.sb, me = () => N.account && N.account.profile;
  const ST = { pending: ['En attente', 'wait'], approved: ['Acceptée', 'ok'], refused: ['Refusée', 'no'], cancelled: ['Annulée', ''] };
  const badge = s => `<span class="rbz-badge ${(ST[s] || [])[1] || ''}">${esc((ST[s] || [s])[0])}</span>`;
  const ABS = ['Congés payés', 'RTT', 'Sans solde', 'Télétravail', 'Formation', 'Événement familial', 'Maladie (arrêt)'];
  const FRAIS = [['625', 'Déplacement / transport'], ['6251', 'Hébergement'], ['6257', 'Repas / réception'], ['6064', 'Fournitures'], ['626', 'Téléphone / internet'], ['606', 'Autre achat']];
  const SVC = { conge: 'Rubby RH', frais: 'Rubby Compta', materiel: 'Rubby Informatique' };

  B.req = {
    mine: async kind => { const { data, error } = await sb().from('requests').select('*').eq('owner', me().id).eq('kind', kind).order('created_at', { ascending: false }).limit(200); if (error) throw new Error(error.message); return data || []; },
    all: async kind => { const { data, error } = await sb().from('requests').select('*').eq('kind', kind).order('created_at', { ascending: false }).limit(500); if (error) throw new Error(error.message); return data || []; },
    create: async (kind, data) => { const { error } = await sb().from('requests').insert({ kind, owner: me().id, owner_name: me().display_name, data }); if (error) throw new Error(error.message); },
    cancel: async id => { const { error } = await sb().from('requests').update({ status: 'cancelled' }).eq('id', id); if (error) throw new Error(error.message); },
    decide: async (r, ok, answer) => {
      const { error } = await sb().from('requests').update({ status: ok ? 'approved' : 'refused', answer: answer || null, decided_by: me().id, decided_at: new Date().toISOString() }).eq('id', r.id); if (error) throw new Error(error.message);
      /* la personne est prévenue par Rubby Mail */
      try { const { data: ppl } = await sb().rpc('mail_people'); const p = (ppl || []).find(x => x.id === r.owner); if (p) { const what = { conge: 'demande de congés / absence', frais: 'note de frais', materiel: 'demande informatique' }[r.kind];
        await sb().rpc('send_mail', { p_to: [p.mail_id + '@rubby'], p_cc: [], p_subject: (ok ? '✅ Acceptée : ' : '❌ Refusée : ') + 'ta ' + what, p_body: `Bonjour ${p.display_name},\n\nTa ${what} ${B.req.summary(r)} a été ${ok ? 'acceptée' : 'refusée'}${answer ? ' :\n« ' + answer + ' »' : '.'}\n\n— ${me().display_name} (${SVC[r.kind]})`, p_attachments: [] }); } } catch (e) {}
    },
    summary: r => { const d = r.data || {}; if (r.kind === 'conge') return `(${d.type}, du ${B.date(d.du)} au ${B.date(d.au)})`; if (r.kind === 'frais') return `(${B.money(d.ttc)} du ${B.date(d.date)})`; return `(« ${d.objet || ''} »)`; },
    file: async path => { const { data, error } = await sb().storage.from('demandes').createSignedUrl(path, 300); if (error) throw new Error(error.message); (window.rubbyNative && rubbyNative.openExternal) ? rubbyNative.openExternal(data.signedUrl) : window.open(data.signedUrl); },
    /* vue de traitement réutilisable (RH, Compta, Informatique) */
    view: async (m, ctx, kind, cols, onApprove) => {
      const rows = await B.req.all(kind);
      B.table(m, { title: { conge: 'Demandes des salariés', frais: 'Notes de frais à traiter', materiel: 'Demandes des utilisateurs' }[kind], rows, exportName: 'demandes-' + kind, sort: 'created_at', dir: -1,
        filters: [{ k: 'status', l: 'Statut', o: Object.entries(ST).map(([k, v]) => [k, v[0]]) }],
        cols: [{ k: 'created_at', l: 'Reçue le', f: r => B.dt(r.created_at) }, { k: 'owner_name', l: 'Demandeur' }, ...cols, { k: 'status', l: 'Statut', f: r => badge(r.status) + (r.status === 'pending' ? ` <button class="nv-btn sm pri" data-ok="${r.id}">Accepter</button> <button class="nv-btn sm" data-no="${r.id}">Refuser</button>` : r.answer ? `<br><small class="nv-mut">${esc(r.answer)}</small>` : ''), v: r => r.status }] });
      m.addEventListener('click', async e => { const ok = e.target.closest('[data-ok]'), no = e.target.closest('[data-no]'), fl = e.target.closest('[data-file]'); if (fl) { e.stopPropagation(); return B.req.file(fl.dataset.file).catch(x => N.notify({ title: 'Justificatif', body: x.message })); } if (!ok && !no) return; e.stopPropagation();
        const r = rows.find(x => x.id === (ok || no).dataset[ok ? 'ok' : 'no']); if (!r) return;
        const ans = await N.ui.prompt(ok ? 'Accepter' : 'Refuser', ok ? 'Message pour la personne (facultatif)' : 'Motif du refus (envoyé à la personne)', ''); if (ans == null) return;
        try { if (ok && onApprove) await onApprove(r); await B.req.decide(r, !!ok, ans.trim()); N.notify({ title: SVC[kind], body: ok ? 'Demande acceptée, la personne est prévenue par Rubby Mail.' : 'Demande refusée, la personne est prévenue.' }); ctx.reload(); } catch (x) { N.notify({ title: SVC[kind], body: x.message }); } }, true);
    }
  };

  N.app({ id: 'rubbymoi', name: 'Mon espace', icon: 'user', color: '#8b5cf6', cat: 'Entreprise', system: true, single: true, pin: true, w: 1000, h: 660, size: '1 Mo', desc: 'Tes demandes de congés, notes de frais et demandes informatiques.',
    launch(win) {
      if (!me()) { win.body.innerHTML = '<p style="padding:24px">Connecte-toi pour utiliser Mon espace.</p>'; return; }
      let tab = 'conge';
      win.body.innerHTML = `<div class="rbz"><nav><div class="rbz-brand" style="--c:#8b5cf6"><b>Mon espace</b><small>${esc(me().display_name)} · ${esc((me().mail_id || '') + '@rubby')}</small></div><button data-t="conge"><span>🏖️</span>Mes congés et absences</button><button data-t="frais"><span>🧾</span>Mes notes de frais</button><button data-t="materiel"><span>💻</span>Demandes informatiques</button></nav><main></main></div>`;
      const main = win.body.querySelector('main'), nav = win.body.querySelector('nav');
      const F = {
        conge: [{ k: 'type', l: 'Type', t: 'select', o: ABS, req: true, def: 'Congés payés' }, { k: 'du', l: 'Du', t: 'date', req: true }, { k: 'au', l: 'Au (inclus)', t: 'date', req: true }, { k: 'demi', l: 'Demi-journée', t: 'select', o: ['', 'Matin du premier jour', 'Après-midi du dernier jour'] }, { k: 'motif', l: 'Commentaire', t: 'textarea' }],
        frais: [{ k: 'date', l: 'Date de la dépense', t: 'date', req: true, def: B.today }, { k: 'categorie', l: 'Catégorie', t: 'select', o: FRAIS, req: true, empty: false }, { k: 'ttc', l: 'Montant TTC', t: 'money', req: true }, { k: 'tva', l: 'dont TVA', t: 'money', def: 0 }, { k: 'km', l: 'Kilomètres (indemnités kilométriques)', t: 'number' }, { k: 'description', l: 'Description (client, trajet, motif)', t: 'textarea', req: true }],
        materiel: [{ k: 'type', l: 'Type', t: 'select', o: ['Nouveau matériel', 'Remplacement', 'Accès à une appli / un dossier', 'Logiciel à installer', 'Problème technique', 'Autre'], req: true }, { k: 'objet', l: 'Objet', req: true, w: 2 }, { k: 'urgence', l: 'Urgence', t: 'select', o: ['Normale', 'Haute', 'Bloquant'], def: 'Normale', empty: false }, { k: 'detail', l: 'Détails', t: 'textarea', rows: 4, req: true }]
      };
      const COLS = {
        conge: [{ k: 'type', l: 'Type', v: r => r.data.type }, { k: 'du', l: 'Du', v: r => r.data.du, f: r => B.date(r.data.du) }, { k: 'au', l: 'Au', v: r => r.data.au, f: r => B.date(r.data.au) }, { k: 'j', l: 'Jours ouvrés', t: 'number', v: r => r.data.jours }],
        frais: [{ k: 'date', l: 'Date', v: r => r.data.date, f: r => B.date(r.data.date) }, { k: 'cat', l: 'Catégorie', v: r => (FRAIS.find(x => x[0] === r.data.categorie) || [, r.data.categorie])[1] }, { k: 'desc', l: 'Description', v: r => r.data.description }, { k: 'ttc', l: 'TTC', t: 'money', v: r => r.data.ttc, sum: true }, { k: 'pj', l: 'Justificatif', f: r => r.data.justificatif ? `<button class="nv-btn sm" data-file="${esc(r.data.justificatif)}">📎 Voir</button>` : '' }],
        materiel: [{ k: 'type', l: 'Type', v: r => r.data.type }, { k: 'objet', l: 'Objet', v: r => r.data.objet }, { k: 'urg', l: 'Urgence', v: r => r.data.urgence }]
      };
      const go = async t => { tab = t; nav.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); main.innerHTML = '<p class="nv-mut">Chargement…</p>';
        try { const rows = await B.req.mine(t);
          B.table(main, { title: { conge: 'Mes congés et absences', frais: 'Mes notes de frais', materiel: 'Mes demandes informatiques' }[t], rows, exportName: 'mes-demandes', cols: [{ k: 'created_at', l: 'Envoyée le', f: r => B.dt(r.created_at) }, ...COLS[t], { k: 'status', l: 'Statut', f: r => badge(r.status) + (r.answer ? `<br><small class="nv-mut">${esc(r.answer)}</small>` : '') + (r.status === 'pending' ? ` <button class="nv-btn sm" data-cancel="${r.id}">Annuler</button>` : ''), v: r => r.status }],
            actions: `<button class="nv-btn sm pri" data-new>＋ ${{ conge: 'Demander une absence', frais: 'Nouvelle note de frais', materiel: 'Nouvelle demande' }[t]}</button>`, empty: 'Aucune demande pour l’instant.' });
          main.querySelector('[data-new]').onclick = async () => {
            const extra = t === 'frais' ? '<label class="rbz-f w2" style="margin-top:10px"><span>Justificatif (photo ou PDF)</span><input type="file" accept="image/*,application/pdf" class="nv-in" data-pj></label>' : '';
            let file = null; setTimeout(() => { const i = document.querySelector('[data-pj]'); if (i) i.onchange = () => { file = i.files[0] || null; }; }, 80);
            const r = await B.form({ conge: 'Demande d’absence', frais: 'Note de frais', materiel: 'Demande informatique' }[t], F[t], null, { ok: 'Envoyer', extra }); if (!r || r === '__del') return;
            try { if (t === 'conge') { if (r.au < r.du) throw new Error('La date de fin est avant la date de début'); r.jours = B.workdays(r.du, r.au) - (r.demi ? .5 : 0); }
              if (t === 'frais' && r.km) r.ik = Math.round(Number(r.km) * 0.636 * 100) / 100;
              if (file) { const path = me().id + '/' + Date.now().toString(36) + '/' + file.name.replace(/[\\/]/g, '-'); const { error } = await sb().storage.from('demandes').upload(path, file); if (error) throw new Error(error.message); r.justificatif = path; }
              await B.req.create(t, r); N.notify({ title: 'Mon espace', body: 'Demande envoyée à ' + SVC[t] + '. Tu seras prévenu par Rubby Mail.' }); go(t); } catch (x) { N.notify({ title: 'Mon espace', body: x.message }); } };
          main.addEventListener('click', async e => { const c = e.target.closest('[data-cancel]'), fl = e.target.closest('[data-file]'); if (fl) { e.stopPropagation(); return B.req.file(fl.dataset.file); } if (!c) return; e.stopPropagation(); if (!await N.ui.confirm('Annuler', 'Annuler cette demande ?', 'Annuler la demande')) return; try { await B.req.cancel(c.dataset.cancel); go(t); } catch (x) { N.notify({ title: 'Mon espace', body: x.message }); } }, true);
        } catch (x) { main.innerHTML = `<p class="rba-err">${esc(x.message)}</p>`; } };
      nav.onclick = e => { const b = e.target.closest('[data-t]'); if (b) go(b.dataset.t); };
      go(tab);
    } });

  /* suivi en direct : ma demande a été traitée */
  let ch = null;
  N.on('account', a => { try { if (ch) sb().removeChannel(ch); } catch (e) {} ch = null; if (!a || !a.profile || a.profile.role === 'guest' || !sb() || N.secondary) return;
    ch = sb().channel('req-' + a.profile.id).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'requests', filter: 'owner=eq.' + a.profile.id }, p => { const r = p.new; if (['approved', 'refused'].includes(r.status)) N.notify({ title: 'Mon espace · ' + (r.status === 'approved' ? 'demande acceptée' : 'demande refusée'), body: SVC[r.kind] + ' ' + B.req.summary(r), app: 'rubbymoi' }); }).subscribe(); });
})();
