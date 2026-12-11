// Rubby VR : la vraie Rubby (même cerveau et même mémoire que sur le téléphone et le PC).
// Utilise la connexion Rubby Mobile du même appareil (aucun mot de passe ici).
// Cerveau en ligne si branché ; sinon le PC allumé répond ; sinon son petit cerveau intégré.
const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
let ready = null;

export function brainLink() {
  if (ready) return ready;
  ready = (async () => {
    const uid = localStorage.getItem('rubby.m.active'); if (!uid) return null;
    await load('../lib/supabase.js'); await load('../js/cloud-config.js');
    await load('../js/rubbyai/core.js'); await load('../js/rubbyai/mind-data.js'); await load('../js/rubbyai/mind.js'); await load('../js/rubbyai/brain.js'); await load('../js/rubbyai/cloud.js');
    const C = window.RUBBY_CLOUD || {}; if (!window.supabase || !C.url) return null;
    const sb = window.supabase.createClient(C.url, C.anon, { auth: { persistSession: true, storageKey: 'rubby-m-sb-' + uid, autoRefreshToken: true } });
    const { data } = await sb.auth.getSession(); if (!data || !data.session) return null;
    const { data: me } = await sb.from('accounts').select('id, display_name, role, active').eq('id', data.session.user.id).maybeSingle();
    if (!me || me.role === 'guest' || me.active === false) return null;
    const LS = localStorage;
    const store = { get: (k, d) => { try { const v = JSON.parse(LS.getItem('rubbyai.' + uid + '.' + k)); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { LS.setItem('rubbyai.' + uid + '.' + k, JSON.stringify(v)); } catch (e) {} } };
    const cloud = window.RubbyCloud.create({ sb: () => sb, uid: () => me.id, url: C.url, anon: C.anon });
    const brain = window.RubbyBrain.create({ store, tools: {}, onSave: d => cloud.push(d), llm: msgs => cloud.brain(msgs), know: q => cloud.know(q), meteo: v => cloud.meteo(v) });
    cloud.pull().then(d => d && brain.merge(d)).catch(() => {});
    const ctx = { user: me.display_name, role: 'utilisateur', where: 'Rubby VR : vous êtes ensemble dans ton appartement en réalité virtuelle. Tu parles à voix haute : réponds en 1 à 3 phrases courtes et naturelles, sans liste ni code.' };
    return {
      name: me.display_name,
      mood: () => brain.mood(),
      async ask(text) {
        if (cloud.wantsPc(text)) { try { const rep = await cloud.ask(text, 'casque VR', 25000); if (rep && rep.dit) { brain.merge(await cloud.pull().catch(() => null)); return { dit: rep.dit, humeur: rep.humeur }; } } catch (e) {} }
        const r = await brain.ask(text, ctx, {}); return { dit: r.dit, humeur: r.humeur, silence: r.silence, geste: r.geste };
      },
      async spontaneous() { return brain.initiative(ctx).catch(() => null); }
    };
  })().catch(() => null);
  return ready;
}
