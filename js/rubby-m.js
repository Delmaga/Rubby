/* Rubby Mobile : Rubby devient une vraie appli (carte sur l'accueil + tuile dans les favoris),
   au lieu de la petite boule flottante. Ouvre la discussion plein écran (ia/). */
(function () {
  const css = document.createElement('style');
  css.textContent = `
  #rbIaCard{display:flex;align-items:center;gap:14px;width:100%;margin:14px 0 4px;padding:14px 16px;border:0;border-radius:20px;color:#fff;text-align:left;cursor:pointer;
    background:linear-gradient(125deg,#ff6ba6 0%,#d12ad8 48%,#7c3aed 100%);box-shadow:0 16px 40px -10px rgba(192,38,211,.7),0 2px 0 0 rgba(255,255,255,.14) inset;position:relative;overflow:hidden}
  #rbIaCard::before{content:"";position:absolute;top:0;bottom:0;left:-60%;width:45%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.28),transparent);transform:skewX(-18deg);animation:rbiaShine 5.5s ease-in-out infinite;pointer-events:none}
  @keyframes rbiaShine{0%,70%{left:-60%}100%{left:130%}}
  #rbIaCard::after{content:"";position:absolute;inset:0;background:radial-gradient(120% 90% at 85% -20%,rgba(255,255,255,.28),transparent 60%);pointer-events:none}
  #rbIaCard .rbia-av{flex:0 0 54px;width:54px;height:54px;border-radius:17px;overflow:hidden;background:#fff3;display:grid;place-items:center;box-shadow:inset 0 0 0 1px #fff6,0 0 0 3px rgba(255,255,255,.18),0 6px 16px -4px rgba(0,0,0,.4);position:relative;z-index:1}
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
    /* en-tête vivant : salut selon l'heure + prénom, et la date du jour */
    try {
      const hh = document.getElementById('hello'), ss = document.querySelector('#s-home .sub');
      if (hh) { const nm = (p && p.display_name) || ''; const hr = new Date().getHours(); const g = hr < 6 ? 'Bonne nuit' : hr < 12 ? 'Bonjour' : hr < 18 ? 'Bon après-midi' : 'Bonsoir'; hh.textContent = nm ? (g + ' ' + nm + ' 👋') : 'Rubby'; }
      if (ss) { const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); ss.textContent = d.charAt(0).toUpperCase() + d.slice(1); }
    } catch (e) {}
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
