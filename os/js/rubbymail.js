/* ==========================================================================
   RUBBY MAIL — messagerie interne entre comptes Rubby (adresse : id.XX@rubby)
   Dossiers, recherche, réponses, transferts, pièces jointes (stockées en ligne),
   brouillons, favoris, notifications en direct. Tout est sur le serveur Rubby.
   ========================================================================== */
(function () {
  const N = window.NOVA; if (!N) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const A = () => N.account, sb = () => N.account && N.account.sb;
  const DOM = '@rubby';
  const FOLDERS = [['inbox', 'Boîte de réception', '📥'], ['starred', 'Favoris', '⭐'], ['sent', 'Envoyés', '📤'], ['drafts', 'Brouillons', '📝'], ['archive', 'Archives', '🗄️'], ['trash', 'Corbeille', '🗑️']];
  let PEOPLE = [], peopleAt = 0;
  async function people() { if (Date.now() - peopleAt < 60000 && PEOPLE.length) return PEOPLE; const { data } = await sb().rpc('mail_people'); PEOPLE = data || []; peopleAt = Date.now(); return PEOPLE; }
  const who = id => PEOPLE.find(p => p.id === id) || { display_name: 'Inconnu', mail_id: '?' };
  const addr = p => p.mail_id + DOM;
  const fmtDate = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' }); };
  const size = n => n < 1024 ? n + ' o' : n < 1048576 ? Math.round(n / 1024) + ' Ko' : (n / 1048576).toFixed(1) + ' Mo';
  const drafts = { get: () => { try { return JSON.parse(localStorage.getItem('rubbymail.drafts') || '[]'); } catch (e) { return []; } }, set: l => { try { localStorage.setItem('rubbymail.drafts', JSON.stringify(l.slice(0, 50))); } catch (e) {} } };
  const linkify = t => esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>');

  N.app({ id: 'rubbymail', name: 'Rubby Mail', icon: 'mail', color: '#e11d48', cat: 'Bureautique', system: true, single: true, pin: true, w: 1100, h: 700, size: '2 Mo', desc: 'Ta messagerie Rubby : écris à n’importe quel compte Rubby (adresse id.XX@rubby).',
    launch(win, args) {
      if (!A() || !A().profile) { win.body.innerHTML = '<p style="padding:24px">Connecte-toi pour utiliser Rubby Mail.</p>'; return; }
      const me = A().profile; let folder = 'inbox', rows = [], cur = null, q = '';
      win.body.innerHTML = `<div class="rml"><aside><button class="nv-btn pri rml-new">✏️ Nouveau message</button><div class="rml-me"><b>${esc(me.display_name)}</b><small>${esc((me.mail_id || '') + DOM)}</small></div><nav></nav></aside>
        <section class="rml-list"><div class="rml-search"><input class="nv-in" placeholder="Rechercher (expéditeur, objet, texte)…"></div><div class="rml-items"></div></section><section class="rml-read"><div class="rml-empty">Sélectionne un message</div></section></div>`;
      const nav = win.body.querySelector('nav'), items = win.body.querySelector('.rml-items'), read = win.body.querySelector('.rml-read');
      const drawNav = async () => {
        let unread = 0; try { const { count } = await sb().from('mail_box').select('id', { count: 'exact', head: true }).eq('folder', 'inbox').eq('seen', false); unread = count || 0; } catch (e) {}
        nav.innerHTML = FOLDERS.map(([k, l, ic]) => `<button data-f="${k}" class="${k === folder ? 'on' : ''}"><span>${ic}</span>${l}${k === 'inbox' && unread ? `<i>${unread}</i>` : ''}${k === 'drafts' && drafts.get().length ? `<i class="g">${drafts.get().length}</i>` : ''}</button>`).join('');
        try { N.setBadge && N.setBadge('rubbymail', unread); } catch (e) {}
      };
      const load = async () => {
        await people(); drawNav();
        if (folder === 'drafts') { rows = drafts.get().map(d => ({ draft: d })); return drawList(); }
        items.innerHTML = '<p class="nv-mut" style="padding:14px">Chargement…</p>';
        let qy = sb().from('mail_box').select('id, folder, seen, starred, created_at, mail:mails(id, sender, subject, body, to_ids, cc_ids, attachments, created_at)').order('created_at', { ascending: false }).limit(300);
        qy = folder === 'starred' ? qy.eq('starred', true).neq('folder', 'trash') : qy.eq('folder', folder);
        const { data, error } = await qy; if (error) { items.innerHTML = `<p class="rba-err" style="padding:14px">${esc(error.message)}</p>`; return; }
        rows = (data || []).filter(r => r.mail); drawList();
      };
      const match = r => { if (!q) return true; const m = r.mail || {}; const s = (who(m.sender).display_name + ' ' + m.subject + ' ' + m.body + ' ' + (m.to_ids || []).map(i => who(i).display_name).join(' ')).toLowerCase(); return s.includes(q); };
      const drawList = () => {
        const l = rows.filter(r => r.draft ? (!q || (r.draft.subject + r.draft.body).toLowerCase().includes(q)) : match(r));
        items.innerHTML = l.length ? l.map((r, i) => { if (r.draft) return `<div class="rml-it" data-d="${i}"><b>Brouillon</b><span>${esc(r.draft.subject || '(sans objet)')}</span><small>${esc((r.draft.body || '').slice(0, 80))}</small></div>`;
          const m = r.mail, from = folder === 'sent' ? 'À : ' + (m.to_ids || []).map(i => who(i).display_name).join(', ') : who(m.sender).display_name;
          return `<div class="rml-it ${r.seen ? '' : 'unread'} ${cur === r.id ? 'on' : ''}" data-i="${r.id}"><b>${esc(from)}</b><em>${fmtDate(m.created_at)}</em><span>${r.starred ? '⭐ ' : ''}${esc(m.subject || '(sans objet)')}${(m.attachments || []).length ? ' 📎' : ''}</span><small>${esc(m.body.replace(/\s+/g, ' ').slice(0, 100))}</small></div>`; }).join('') : '<p class="nv-mut" style="padding:14px">Aucun message.</p>';
      };
      const open = async id => {
        const r = rows.find(x => String(x.id) === String(id)); if (!r) return; cur = r.id; drawList(); const m = r.mail;
        if (!r.seen) { r.seen = true; sb().from('mail_box').update({ seen: true }).eq('id', r.id).then(() => drawNav()); }
        read.innerHTML = `<div class="rml-tools"><button class="nv-btn sm" data-x="reply">↩ Répondre</button><button class="nv-btn sm" data-x="all">↩↩ Répondre à tous</button><button class="nv-btn sm" data-x="fwd">➜ Transférer</button><span class="sp"></span><button class="nv-btn sm" data-x="star">${r.starred ? '★ Retirer' : '☆ Favori'}</button><button class="nv-btn sm" data-x="unread">Non lu</button>${r.folder !== 'archive' ? '<button class="nv-btn sm" data-x="arch">Archiver</button>' : '<button class="nv-btn sm" data-x="inbox">Remettre</button>'}<button class="nv-btn sm danger" data-x="del">${r.folder === 'trash' ? 'Supprimer définitivement' : 'Supprimer'}</button></div>
          <h2>${esc(m.subject || '(sans objet)')}</h2><div class="rml-hd"><i>${esc((who(m.sender).display_name || '?')[0].toUpperCase())}</i><div><b>${esc(who(m.sender).display_name)}</b> <small>&lt;${esc(addr(who(m.sender)))}&gt;</small><br><small>À : ${(m.to_ids || []).map(x => esc(who(x).display_name)).join(', ')}${(m.cc_ids || []).length ? ' · Cc : ' + m.cc_ids.map(x => esc(who(x).display_name)).join(', ') : ''}</small></div><em>${new Date(m.created_at).toLocaleString('fr-FR')}</em></div>
          ${(m.attachments || []).length ? `<div class="rml-att">${m.attachments.map((a, i) => `<button class="nv-btn sm" data-att="${i}">📎 ${esc(a.name)} <small>${size(a.size || 0)}</small></button>`).join('')}</div>` : ''}
          <div class="rml-body">${linkify(m.body)}</div>`;
        read.onclick = async e => {
          const at = e.target.closest('[data-att]'); if (at) { const a = m.attachments[+at.dataset.att]; const { data, error } = await sb().storage.from('mail').createSignedUrl(a.path, 300, { download: a.name }); if (error) return N.notify({ title: 'Rubby Mail', body: error.message }); return window.rubbyNative && rubbyNative.openExternal ? rubbyNative.openExternal(data.signedUrl) : window.open(data.signedUrl); }
          const b = e.target.closest('[data-x]'); if (!b) return; const k = b.dataset.x;
          const quote = '\n\n— Le ' + new Date(m.created_at).toLocaleString('fr-FR') + ', ' + who(m.sender).display_name + ' a écrit :\n' + m.body.split('\n').map(l => '> ' + l).join('\n');
          if (k === 'reply') return compose({ to: [addr(who(m.sender))], subject: /^re ?:/i.test(m.subject) ? m.subject : 'Re : ' + m.subject, body: quote });
          if (k === 'all') return compose({ to: [m.sender, ...(m.to_ids || [])].filter(x => x !== me.id).map(x => addr(who(x))), cc: (m.cc_ids || []).filter(x => x !== me.id).map(x => addr(who(x))), subject: /^re ?:/i.test(m.subject) ? m.subject : 'Re : ' + m.subject, body: quote });
          if (k === 'fwd') return compose({ subject: 'Tr : ' + m.subject, body: '\n\n— Message transféré —\nDe : ' + who(m.sender).display_name + '\nObjet : ' + m.subject + '\n\n' + m.body, attachments: m.attachments || [] });
          if (k === 'star') await sb().from('mail_box').update({ starred: !r.starred }).eq('id', r.id);
          if (k === 'unread') await sb().from('mail_box').update({ seen: false }).eq('id', r.id);
          if (k === 'arch') await sb().from('mail_box').update({ folder: 'archive' }).eq('id', r.id);
          if (k === 'inbox') await sb().from('mail_box').update({ folder: 'inbox' }).eq('id', r.id);
          if (k === 'del') { if (r.folder === 'trash') { if (!await N.ui.confirm('Supprimer', 'Supprimer définitivement ce message de ta boîte ?', 'Supprimer', true)) return; await sb().from('mail_box').delete().eq('id', r.id); } else await sb().from('mail_box').update({ folder: 'trash' }).eq('id', r.id); }
          cur = null; read.innerHTML = '<div class="rml-empty">Sélectionne un message</div>'; load();
        };
      };
      /* ---------- rédaction ---------- */
      async function compose(o) {
        o = o || {}; await people();
        const w = N.wm.open ? null : null;
        const d = document.createElement('div'); d.className = 'rml-comp';
        d.innerHTML = `<div class="rml-cbox"><header><b>Nouveau message</b><button data-c="x">✕</button></header>
          <datalist id="rmlPeople">${PEOPLE.map(p => `<option value="${esc(addr(p))}">${esc(p.display_name)}</option>`).join('')}</datalist>
          <label>À<input class="nv-in" data-f="to" list="rmlPeople" placeholder="prenom.42@rubby, …" value="${esc((o.to || []).join(', '))}"></label>
          <label>Cc<input class="nv-in" data-f="cc" list="rmlPeople" value="${esc((o.cc || []).join(', '))}"></label>
          <label>Objet<input class="nv-in" data-f="sub" maxlength="200" value="${esc(o.subject || '')}"></label>
          <textarea class="nv-in" data-f="body" rows="14" placeholder="Écris ton message…">${esc(o.body || '')}</textarea>
          <div class="rml-catt"></div><input type="file" multiple hidden>
          <footer><button class="nv-btn pri" data-c="send">Envoyer</button><button class="nv-btn" data-c="att">📎 Joindre</button><button class="nv-btn" data-c="draft">Enregistrer le brouillon</button><span class="sp"></span><small class="nv-mut">Annuaire : ${PEOPLE.length} comptes</small></footer></div>`;
        win.body.appendChild(d);
        let atts = (o.attachments || []).slice(); const box = d.querySelector('.rml-catt'), inp = d.querySelector('input[type=file]');
        const drawAtt = () => { box.innerHTML = atts.map((a, i) => `<span>📎 ${esc(a.name)} <small>${size(a.size || 0)}</small><button data-rm="${i}">✕</button></span>`).join(''); };
        drawAtt(); setTimeout(() => d.querySelector(o.to && o.to.length ? '[data-f="body"]' : '[data-f="to"]').focus(), 30);
        const list = v => v.split(/[,;\s]+/).map(x => x.trim()).filter(Boolean).map(x => x.includes('@') ? x : x + DOM);
        inp.onchange = async () => {
          for (const f of inp.files) { if (f.size > 25 * 1048576) { N.notify({ title: 'Rubby Mail', body: f.name + ' dépasse 25 Mo' }); continue; }
            const path = me.id + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '/' + f.name.replace(/[\\/]/g, '-');
            const { error } = await sb().storage.from('mail').upload(path, f); if (error) { N.notify({ title: 'Rubby Mail', body: error.message }); continue; }
            atts.push({ name: f.name, size: f.size, path }); drawAtt(); }
          inp.value = '';
        };
        d.onclick = async e => {
          const rm = e.target.closest('[data-rm]'); if (rm) { atts.splice(+rm.dataset.rm, 1); return drawAtt(); }
          const b = e.target.closest('[data-c]'); if (!b) return; const k = b.dataset.c, f = n => d.querySelector(`[data-f="${n}"]`).value;
          if (k === 'x') { if ((f('body') || f('sub')) && await N.ui.confirm('Fermer', 'Enregistrer ce message en brouillon ?', 'Enregistrer')) { const l = drafts.get(); l.unshift({ to: f('to'), cc: f('cc'), subject: f('sub'), body: f('body'), at: Date.now() }); drafts.set(l); } d.remove(); return load(); }
          if (k === 'att') return inp.click();
          if (k === 'draft') { const l = drafts.get(); l.unshift({ to: f('to'), cc: f('cc'), subject: f('sub'), body: f('body'), at: Date.now() }); drafts.set(l); d.remove(); N.notify({ title: 'Rubby Mail', body: 'Brouillon enregistré.' }); return load(); }
          if (k === 'send') {
            const to = list(f('to')), cc = list(f('cc')); if (!to.length && !cc.length) return N.notify({ title: 'Rubby Mail', body: 'Ajoute un destinataire.' });
            /* pièces jointes d'un message transféré : on les recopie dans ton dossier */
            for (const a of atts) if (!a.path.startsWith(me.id + '/')) { try { const { data } = await sb().storage.from('mail').download(a.path); const np = me.id + '/' + Date.now().toString(36) + '/' + a.name; await sb().storage.from('mail').upload(np, data); a.path = np; } catch (x) {} }
            b.disabled = true; const { error } = await sb().rpc('send_mail', { p_to: to, p_cc: cc, p_subject: f('sub'), p_body: f('body'), p_attachments: atts });
            b.disabled = false; if (error) return N.notify({ title: 'Rubby Mail', body: error.message });
            if (o.draftIndex != null) { const l = drafts.get(); l.splice(o.draftIndex, 1); drafts.set(l); }
            d.remove(); N.notify({ title: 'Rubby Mail', body: 'Message envoyé.' }); if (folder === 'sent' || folder === 'drafts') load();
          }
        };
      }
      win.body.onclick = e => {
        const fb = e.target.closest('[data-f]'); if (fb && fb.closest('nav')) { folder = fb.dataset.f; cur = null; read.innerHTML = '<div class="rml-empty">Sélectionne un message</div>'; return load(); }
        if (e.target.closest('.rml-new')) return compose(args && args.to ? { to: [args.to] } : {});
        const it = e.target.closest('.rml-it'); if (it) { if (it.dataset.d != null) { const dr = drafts.get()[+it.dataset.d]; return compose({ to: dr.to ? [dr.to] : [], cc: dr.cc ? [dr.cc] : [], subject: dr.subject, body: dr.body, draftIndex: +it.dataset.d }); } return open(it.dataset.i); }
      };
      win.body.querySelector('.rml-search input').oninput = e => { q = e.target.value.trim().toLowerCase(); drawList(); };
      const off = N.on('rubbymail:new', () => { if (folder === 'inbox') load(); else drawNav(); });
      win.onClose && win.onClose(() => off && off());
      load(); if (args && args.to) compose({ to: [args.to] });
    } });

  /* ---------- nouveaux mails en direct : notification sur le PC (et le téléphone relié) ---------- */
  let chan = null;
  N.on('account', a => {
    try { if (chan) { sb().removeChannel(chan); chan = null; } } catch (e) {}
    if (!a || !a.profile || a.profile.role === 'guest' || N.secondary || !sb()) return;
    chan = sb().channel('rubbymail-' + a.profile.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mail_box', filter: 'owner=eq.' + a.profile.id }, async p => {
      if (p.new.folder !== 'inbox') return; N.emit('rubbymail:new');
      try { const { data: m } = await sb().from('mails').select('sender, subject').eq('id', p.new.mail_id).single(); await people(); N.notify({ title: 'Rubby Mail · ' + who(m.sender).display_name, body: m.subject || '(sans objet)', app: 'rubbymail' }); } catch (e) {}
    }).subscribe();
  });
})();
