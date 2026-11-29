/* GSP Lab : fonctions communes (menu, liens WhatsApp, pile de livres, typographie) */
(function () {
  var GSP = window.GSP = window.GSP || {};
  GSP.WA = '2290140030332';
  GSP.MAIL = 'gsplab01@gmail.com';
  GSP.wa = function (texte) { return 'https://wa.me/' + GSP.WA + '?text=' + encodeURIComponent(texte); };
  GSP.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
  /* espaces insécables de la typographie française */
  GSP.fr = function (s) {
    return String(s == null ? '' : s).replace(/ ([;!?])/g, '\u202f$1').replace(/ :/g, '\u00a0:').replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»')
      .replace(/\b(0\d) (\d\d) (\d\d) (\d\d) (\d\d)\b/g, '$1\u00a0$2\u00a0$3\u00a0$4\u00a0$5').replace(/(\d) (\d{3})\b/g, '$1\u202f$2').replace(/(\d) (?=[A-Za-zÀ-ÿ%])/g, '$1\u00a0');
  };
  GSP.store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem('gsp.' + k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('gsp.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  /* pile de livres : les livres du logo, un par palier, du débutant (en bas) à l'expert (en haut) */
  var BOOK = {w: 1000, h: 280, t: 24, dark: 'M915.41,224.35 L903.64,205.15 L895.02,184.34 L891.96,173.50 L888.44,151.26 L888,140 L889.77,117.55 L891.96,106.50 L898.92,85.08 L903.64,74.85 L915.41,55.65 L922.38,46.80 L938.30,30.88 L956.52,17.65 L966.35,12.14 L987.16,3.52 L1000,0 L140,0 L118.10,1.72 L96.74,6.85 L76.44,15.26 L57.71,26.74 L41.01,41.01 L26.74,57.71 L15.26,76.44 L6.85,96.74 L1.72,118.10 L0,140 L1.72,161.90 L6.85,183.26 L15.26,203.56 L26.74,222.29 L41.01,238.99 L57.71,253.26 L76.44,264.74 L96.74,273.15 L118.10,278.28 L140,280 L1000,280 L976.58,272.58 L956.52,262.35 L947.15,256.09 L930.03,241.47ZM59.95,99.21 L54.55,112.24 L51.26,125.95 L50.15,140 L51.26,154.05 L54.55,167.76 L59.95,180.79 L67.31,192.81 L76.47,203.53 L87.19,212.69 L99.21,220.05 L112.24,225.45 L125.95,228.74 L141.96,230 L890.32,230 L896.56,239.21 L910.78,256 L140.94,256 L121.87,254.50 L104.18,250.25 L87.37,243.29 L71.86,233.79 L58.03,221.97 L46.21,208.14 L36.71,192.63 L29.75,175.82 L25.50,158.13 L24.07,140 L25.50,121.87 L29.75,104.18 L36.71,87.37 L46.21,71.86 L58.03,58.03 L71.86,46.21 L87.37,36.71 L104.18,29.75 L121.87,25.50 L140.94,24 L910.78,24 L896.56,40.79 L890.32,50 L141.96,50 L125.95,51.26 L112.24,54.55 L99.21,59.95 L87.19,67.31 L76.47,76.47 L67.31,87.19ZM129.08,208.92 L118.44,206.37 L108.32,202.18 L98.98,196.46 L90.66,189.34 L83.54,181.02 L77.82,171.68 L73.63,161.56 L71.08,150.92 L70.22,140 L71.08,129.08 L73.63,118.44 L77.82,108.32 L83.54,98.98 L90.66,90.66 L98.98,83.54 L108.32,77.82 L118.44,73.63 L129.08,71.08 L142.75,70 L879.45,70 L872.51,87.35 L868.43,101.82 L865.93,114.73 L864.02,139.06 L864.61,154.08 L868.43,178.18 L872.51,192.65 L879.45,210 L142.75,210Z', pages: 'M108.32,77.82 L98.98,83.54 L90.66,90.66 L83.54,98.98 L77.82,108.32 L73.63,118.44 L71.08,129.08 L70.22,140 L71.08,150.92 L73.63,161.56 L77.82,171.68 L83.54,181.02 L90.66,189.34 L98.98,196.46 L108.32,202.18 L118.44,206.37 L129.08,208.92 L142.75,210 L879.45,210 L872.51,192.65 L868.43,178.18 L865.93,165.27 L864.02,140.94 L864.61,125.92 L868.43,101.82 L872.51,87.35 L879.45,70 L142.75,70 L129.08,71.08 L118.44,73.63Z'};
  GSP.stack = function (labels, etats) {
    var n = labels.length, step = BOOK.h - BOOK.t, H = n * BOOK.h - (n - 1) * BOOK.t, out = '';
    for (var i = 0; i < n; i++) {
      var y = i * step, mir = i % 2 === 1, idx = n - 1 - i;
      var tr = mir ? 'translate(' + BOOK.w + ',' + y + ') scale(-1,1)' : 'translate(0,' + y + ')';
      var cls = 'pg' + (etats && etats[idx] === 2 ? ' on' : etats && etats[idx] === 1 ? ' cur' : '');
      out += '<g transform="' + tr + '"><path class="' + cls + '" d="' + BOOK.pages + '"/><path class="cv" fill-rule="evenodd" d="' + BOOK.dark + '"/></g>';
      out += '<text x="' + (mir ? 560 : 440) + '" y="' + (y + BOOK.h / 2 + 16) + '" text-anchor="middle">' + GSP.esc(labels[idx]) + '</text>';
    }
    return '<svg viewBox="0 0 ' + BOOK.w + ' ' + H + '" role="img" aria-label="Échelle de niveau : ' + GSP.esc(labels.join(', ')) + '">' + out + '</svg>';
  };

  /* typographie appliquée aussi aux contenus créés par script */
  GSP.typo = function (root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: function (n) {
      var p = n.parentNode && n.parentNode.closest ? n.parentNode.closest('pre,textarea,script,style,code') : null;
      return p ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }});
    var n; while ((n = w.nextNode())) { var v = GSP.fr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
  };
  if (window.MutationObserver) {
    var typoObs = new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (x) { if (x.nodeType === 1) GSP.typo(x); }); }); });
    typoObs.observe(document.body, {childList: true, subtree: true});
  }
  GSP.NIVEAUX = ['Débutant', 'Intermédiaire', 'Avancé', 'Expert'];
  /* menu mobile : se referme après un clic */
  document.addEventListener('click', function (e) {
    var m = document.querySelector('.menu[open]');
    if (m && (e.target.closest('.menu nav a') || !e.target.closest('.menu'))) m.removeAttribute('open');
  });
  /* liens WhatsApp déclarés en HTML : <a data-wa="message"> */
  document.querySelectorAll('[data-wa]').forEach(function (a) { a.href = GSP.wa(a.getAttribute('data-wa')); a.target = '_blank'; a.rel = 'noopener'; });
})();
