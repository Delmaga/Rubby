/* ==========================================================================
   RUBBY — cerveau sur l'appareil (téléphone, PC en ligne, PC)
   Un vrai modèle d'IA (Qwen 2.5) qui tourne directement dans l'appareil avec
   WebGPU : gratuit, sans clé, rien ne sort de l'appareil. Téléchargé une
   seule fois (≈ 1 Go), puis gardé en cache. Sert à la conversation libre.
   ========================================================================== */
(function (G) {
  /* bibliothèque WebLLM 0.2.85 embarquée dans l'appli (pas de chargement depuis un site tiers) */
  const LIB = new URL('../../lib/web-llm/web-llm.js', (document.currentScript && document.currentScript.src) || location.href).href;
  const LS = localStorage, KEY = 'rubby.local.model';
  const CANDIDATES = ['Qwen2.5-1.5B-Instruct-q4f16_1-MLC', 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC', 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC'];
  let engine = null, loading = null, lib = null;
  const L = G.RubbyLocal = {};
  L.supported = () => !!(navigator.gpu);
  L.ready = () => !!engine;
  L.wanted = () => !!LS.getItem(KEY);          /* déjà téléchargé une fois : on le recharge tout seul (depuis le cache) */
  L.model = () => LS.getItem(KEY);
  L.forget = () => { LS.removeItem(KEY); try { engine && engine.unload(); } catch (e) {} engine = null; };
  async function pickModel(webllm) {
    const list = (webllm.prebuiltAppConfig && webllm.prebuiltAppConfig.model_list || []).map(m => m.model_id);
    let f16 = false; try { const ad = await navigator.gpu.requestAdapter(); f16 = !!(ad && ad.features && ad.features.has('shader-f16')); } catch (e) {}
    const small = /iPhone|iPad|Android/.test(navigator.userAgent) && (navigator.deviceMemory || 4) < 4;
    return CANDIDATES.filter(id => list.includes(id) && (f16 || !/q4f16/.test(id)) && (!small || /0\.5B/.test(id)))[0] || CANDIDATES.filter(id => list.includes(id))[0];
  }
  L.load = (onProgress) => {
    if (engine) return Promise.resolve(engine); if (loading) return loading;
    loading = (async () => {
      if (!L.supported()) throw new Error('Cet appareil ne permet pas encore de faire tourner une IA dans l’appli (WebGPU absent). Mets ton téléphone à jour, ou utilise le cerveau de ton PC.');
      lib = lib || await import(LIB);
      const id = LS.getItem(KEY) || await pickModel(lib); if (!id) throw new Error('Aucun modèle compatible.');
      engine = await lib.CreateMLCEngine(id, { initProgressCallback: p => { try { onProgress && onProgress({ pct: Math.round((p.progress || 0) * 100), text: p.text || '' }); } catch (e) {} } });
      LS.setItem(KEY, id); return engine;
    })();
    return loading.catch(e => { loading = null; engine = null; throw e; });
  };
  /* conversation libre : messages [{role, content}] → texte */
  L.chat = async (messages, opt) => {
    if (!engine) { if (!L.wanted()) return null; await L.load(); }
    const r = await engine.chat.completions.create({ messages: messages.slice(-14), temperature: (opt && opt.temperature) || 0.8, max_tokens: (opt && opt.max_tokens) || 600 });
    return (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content || '').trim() || null;
  };
})(window);
