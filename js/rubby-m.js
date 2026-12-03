/* Rubby Mobile : raccourci vers l'appli Rubby (discussion avec elle), quand un compte est connecté */
(function () {
  const css = document.createElement('style');
  css.textContent = '#rbIaBtn{position:fixed;right:14px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:1500;width:58px;height:58px;border-radius:50%;border:0;background:linear-gradient(135deg,#ff7eb3,#c026d3 60%,#7c3aed);color:#fff;font:800 24px/1 -apple-system,system-ui,sans-serif;box-shadow:0 8px 24px rgba(219,39,119,.45),0 0 0 3px #ff4d9433}';
  document.head.appendChild(css);
  setInterval(function tick() {
    const M = window.RubbyAccount || {}, p = M.profile, home = document.getElementById('s-home'); let b = document.getElementById('rbIaBtn');
    if (!p || p.role === 'guest' || !home) { if (b) b.remove(); return tick; }
    if (!b) { b = document.createElement('button'); b.id = 'rbIaBtn'; b.textContent = 'R'; b.setAttribute('aria-label', 'Parler à Rubby'); b.onclick = () => { location.href = 'ia/'; }; home.appendChild(b); }
    return tick;
  }(), 2000);
})();
