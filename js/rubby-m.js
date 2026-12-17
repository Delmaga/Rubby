/* Rubby Mobile : Rubby devient une vraie appli (carte sur l'accueil + tuile dans les favoris),
   au lieu de la petite boule flottante. Ouvre la discussion plein écran (ia/). */
(function () {
  const css = document.createElement('style');
  css.textContent = `
  #rbIaCard{display:flex;align-items:center;gap:14px;width:100%;margin:14px 0 4px;padding:14px 16px;border:0;border-radius:20px;color:#fff;text-align:left;cursor:pointer;
    background:linear-gradient(120deg,#ff5e9a,#c026d3 55%,#7c3aed);box-shadow:0 12px 30px -8px rgba(192,38,211,.55);position:relative;overflow:hidden}
  #rbIaCard::after{content:"";position:absolute;inset:0;background:radial-gradient(120% 90% at 85% -20%,rgba(255,255,255,.28),transparent 60%);pointer-events:none}
  #rbIaCard .rbia-av{flex:0 0 52px;width:52px;height:52px;border-radius:16px;overflow:hidden;background:#fff3;display:grid;place-items:center;box-shadow:inset 0 0 0 1px #fff4}
  #rbIaCard .rbia-av img{width:100%;height:100%;object-fit:cover}
  #rbIaCard .rbia-t{flex:1;min-width:0}
  #rbIaCard .rbia-t b{display:block;font-size:17px;font-weight:800}
  #rbIaCard .rbia-t small{display:block;font-size:12.5px;opacity:.92;margin-top:2px;line-height:1.3}
  #rbIaCard .rbia-go{flex:0 0 auto;font-size:22px;opacity:.9}
  #rbIaCard:active{transform:scale(.985)}
  @keyframes rbiaPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
  #rbIaCard .rbia-av .spark{position:absolute;font-size:13px;animation:rbiaPulse 2.4s ease-in-out infinite}`;
  document.head.appendChild(css);

  function openRubby() { location.href = 'ia/'; }
  window.openRubbyIA = openRubby;

  setInterval(function tick() {
    const M = window.RubbyAccount || {}, p = M.profile, home = document.getElementById('s-home');
    /* on retire l'ancienne boule si elle traîne encore */
    const old = document.getElementById('rbIaBtn'); if (old) old.remove();
    if (!p || p.role === 'guest' || !home) { const c = document.getElementById('rbIaCard'); if (c) c.remove(); return tick; }
    if (!document.getElementById('rbIaCard')) {
      const c = document.createElement('button');
      c.id = 'rbIaCard'; c.type = 'button'; c.setAttribute('aria-label', 'Parler à Rubby');
      c.innerHTML = '<span class="rbia-av"><img src="icon-512.png" alt="" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{textContent:\'🦊\',style:\'font-size:26px\'}))"></span>'
        + '<span class="rbia-t"><b>Rubby ✨</b><small>Pose-moi une question, allume ton PC, demande de l’aide…</small></span>'
        + '<span class="rbia-go">›</span>';
      c.onclick = openRubby;
      /* placée juste avant les favoris / la grille d'applis */
      const favs = document.getElementById('favs') || document.getElementById('launcher');
      if (favs && favs.parentNode === home) home.insertBefore(c, favs); else home.appendChild(c);
    }
    return tick;
  }(), 2000);
})();
