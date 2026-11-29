/* GSP Lab : catalogue des formations, orientation, calculateur de taille d'échantillon */
(function () {
  var GSP = window.GSP, esc = GSP.esc, fr = GSP.fr;
  function h(s) { return esc(fr(s)); }
  function byId(id) { return (GSP.CAT || []).filter(function (t) { return t.id === id; })[0]; }

  /* ---------- catalogue ---------- */
  var cat = document.getElementById('catalogue');
  if (cat) {
    var filtre = 'tout';
    var chips = document.getElementById('chips');
    var groupes = GSP.GROUPES;
    chips.innerHTML = '<button class="chip" aria-pressed="true" data-g="tout">Toutes</button>' + Object.keys(groupes).map(function (g) {
      return '<button class="chip" aria-pressed="false" data-g="' + g + '">' + h(groupes[g]) + '</button>';
    }).join('');
    var rendre = function () {
      cat.innerHTML = Object.keys(groupes).filter(function (g) { return filtre === 'tout' || filtre === g; }).map(function (g) {
        var items = GSP.CAT.filter(function (t) { return t.cat === g; });
        return '<section class="cat-group"><h3>' + h(groupes[g]) + '</h3><div class="cat">' + items.map(function (t) {
          var msg = 'Bonjour GSP Lab, je souhaite connaître le tarif et les prochaines dates de la formation ' + t.nom + '. Je suis : étudiant / professionnel (à préciser).';
          return '<details class="course" id="' + esc(t.id) + '"><summary><div><b>' + h(t.nom) + '</b><span>' + h('Au programme : ' + t.aspects.map(function (a, i) { return i ? a.titre.charAt(0).toLowerCase() + a.titre.slice(1) : a.titre; }).join(', ') + '.') + '</span></div><i aria-hidden="true">+</i></summary>' +
            '<div class="body"><div><h4 style="margin:0 0 10px;font-size:16px">Programme indicatif</h4><ol>' +
            t.aspects.map(function (a) { return '<li><b>' + h(a.titre) + '.</b> ' + h(a.programme) + '</li>'; }).join('') +
            '</ol><p class="small muted" style="margin-top:10px">Le programme est ajusté au niveau du groupe, mesuré par le test.</p></div>' +
            '<div><div class="formats"><div><b>Formule accélérée</b>2 semaines, 6 séances</div><div><b>Formule longue</b>1 mois, 8 séances</div></div>' +
            '<p class="small">Tarifs distincts pour les étudiants et les professionnels, communiqués sur demande avec les prochaines dates.</p>' +
            '<div class="btns"><a class="btn" target="_blank" rel="noopener" href="' + GSP.wa(msg) + '">Demander le tarif et les dates</a>' +
            '<a class="btn line" href="tests.html#' + esc(t.id) + '">Tester mon niveau</a></div></div></div></details>';
        }).join('') + '</div></section>';
      }).join('');
    };
    chips.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      filtre = b.dataset.g;
      chips.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      rendre();
    });
    rendre();
    var ouvrir = function () {
      var el = location.hash && document.getElementById(location.hash.slice(1));
      if (el && el.tagName === 'DETAILS') { el.open = true; el.scrollIntoView({block: 'start'}); }
    };
    ouvrir(); window.addEventListener('hashchange', ouvrir);
  }

  /* ---------- quelle formation pour moi ---------- */
  var ori = document.getElementById('orientation');
  if (ori) {
    var BESOINS = [
      ['Analyser des données d’enquête', ['stata', 'spss', 'r']],
      ['Programmer et automatiser des analyses', ['python', 'r', 'sql']],
      ['Collecter des données sur le terrain', ['kobo']],
      ['Produire des cartes', ['qgis']],
      ['Analyser des entretiens', ['nvivo', 'maxqda']],
      ['Construire des tableaux de bord', ['powerbi', 'excel']],
      ['Analyser des séries économiques', ['eviews']],
      ['Contrôler la qualité d’une production', ['minitab']],
      ['Maîtriser la bureautique', ['word', 'excel', 'powerpoint', 'informatique']],
      ['Concevoir, suivre ou évaluer un projet', ['redaction-projet', 'suivi-evaluation', 'evaluation-impact']],
      ['Rédiger un mémoire, une thèse ou un article', ['redaction-scientifique']],
      ['Créer ou développer une activité', ['plan-affaires', 'etude-marche']]
    ];
    var choixB = ori.querySelector('[data-besoins]'), sortie = ori.querySelector('[data-sortie]');
    choixB.innerHTML = BESOINS.map(function (b, i) { return '<button class="chip" aria-pressed="false" data-i="' + i + '">' + h(b[0]) + '</button>'; }).join('');
    choixB.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      choixB.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      var ids = BESOINS[+b.dataset.i][1];
      sortie.innerHTML = '<ul class="rows" style="margin-top:18px">' + ids.map(function (id) {
        var t = byId(id); if (!t) return '';
        return '<li><h3>' + h(t.nom) + '</h3><p>' + h(t.accroche) + ' <a href="tests.html#' + esc(id) + '">Tester mon niveau</a> · <a href="formations.html#' + esc(id) + '">Voir le programme</a></p></li>';
      }).join('') + '</ul><p class="small muted" style="margin-top:12px">Le test indique ensuite la formule adaptée : formule longue pour débuter, formule accélérée pour progresser.</p>';
    });
  }

  /* ---------- calculateur de taille d'échantillon ---------- */
  var calc = document.getElementById('calc');
  if (calc) {
    var Z = {'90': 1.645, '95': 1.96, '99': 2.576};
    var champs = ['N', 'conf', 'e', 'p', 'deff', 'nr'];
    var el = {}; champs.forEach(function (k) { el[k] = document.getElementById('c-' + k); });
    var sauve = GSP.store.get('calc');
    if (sauve) champs.forEach(function (k) { if (sauve[k] !== undefined && el[k]) el[k].value = sauve[k]; });
    var nf = function (x, d) { return x.toLocaleString('fr-FR', {maximumFractionDigits: d || 0, minimumFractionDigits: d || 0}); };
    var calculer = function () {
      var N = parseFloat(el.N.value), conf = el.conf.value, z = Z[conf], e = parseFloat(el.e.value) / 100, p = parseFloat(el.p.value) / 100,
        deff = parseFloat(el.deff.value) || 1, nr = (parseFloat(el.nr.value) || 0) / 100;
      var v = {}; champs.forEach(function (k) { v[k] = el[k].value; }); GSP.store.set('calc', v);
      var out = document.getElementById('c-out'), steps = document.getElementById('c-steps'), txt = document.getElementById('c-txt');
      if (!(e > 0 && e < 1) || !(p > 0 && p < 1) || nr >= 1 || deff < 1) { out.textContent = '…'; steps.innerHTML = '<tr><td>Vérifiez les valeurs saisies : marge entre 0 et 100 %, proportion entre 0 et 100 %, effet de plan au moins égal à 1.</td><td></td></tr>'; txt.textContent = ''; return; }
      var n0 = z * z * p * (1 - p) / (e * e);
      var nc = N > 0 ? n0 / (1 + (n0 - 1) / N) : n0;
      var nd = nc * deff, nf2 = nd / (1 - nr), fin = Math.ceil(nf2 - 1e-9);
      if (N > 0 && fin > N) fin = N;
      out.textContent = nf(fin);
      var rows = [['Taille de base (Cochran) : z² × p × (1 − p) / e²', nf(n0, 1)]];
      if (N > 0) rows.push(['Après correction pour une population de ' + nf(N) + ' unités', nf(nc, 1)]);
      if (deff > 1) rows.push(['Après l’effet de plan (× ' + nf(deff, 2) + ')', nf(nd, 1)]);
      if (nr > 0) rows.push(['Après la non-réponse attendue (' + nf(nr * 100, 0) + ' %)', nf(nf2, 1)]);
      rows.push(['Taille à prévoir, arrondie à l’unité supérieure', nf(fin)]);
      if (N > 0) { var y = N / (1 + N * e * e); rows.push(['Pour comparaison, formule de Yamane (95 %, p = 50 %)', nf(Math.ceil(y))]); }
      steps.innerHTML = rows.map(function (r) { return '<tr><td>' + h(r[0]) + '</td><td>' + r[1] + '</td></tr>'; }).join('');
      txt.textContent = fr('La taille de l’échantillon a été déterminée par la formule de Cochran pour l’estimation d’une proportion, avec un niveau de confiance de ' + conf + ' % (z = ' + nf(z, 3) + '), une marge d’erreur de ' + nf(e * 100, 1) + ' % et une proportion attendue de ' + nf(p * 100, 0) + ' %' +
        (N > 0 ? ', corrigée pour une population finie de ' + nf(N) + ' unités' : '') + (deff > 1 ? ', multipliée par un effet de plan de ' + nf(deff, 2) : '') +
        (nr > 0 ? ' et majorée pour un taux de non-réponse attendu de ' + nf(nr * 100, 0) + ' %' : '') + '. L’échantillon retenu compte ' + nf(fin) + ' unités.');
    };
    calc.addEventListener('input', calculer);
    var cp = document.getElementById('c-copy');
    if (cp) cp.onclick = function () {
      var t = document.getElementById('c-txt').textContent, b = this;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'Paragraphe copié'; }, function () { b.textContent = 'Sélectionnez le texte pour le copier'; });
    };
    calculer();
  }

  /* ---------- pile de livres décorative (accueil) ---------- */
  document.querySelectorAll('[data-stack]').forEach(function (box) {
    var etats = [0, 0, 0, 0], k = 0;
    box.innerHTML = GSP.stack(GSP.NIVEAUX, etats);
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { box.innerHTML = GSP.stack(GSP.NIVEAUX, [2, 2, 1, 0]); return; }
    var pas = function () {
      etats = [0, 1, 2, 3].map(function (i) { return i < k ? 2 : i === k ? 1 : 0; });
      box.innerHTML = GSP.stack(GSP.NIVEAUX, etats);
      k++; if (k <= 2) setTimeout(pas, 900);
    };
    setTimeout(pas, 600);
  });

  /* ---------- choix rapide d'un test (accueil) ---------- */
  var sel = document.getElementById('pick-test');
  if (sel) {
    sel.innerHTML = '<option value="">Choisir un logiciel ou un thème</option>' + Object.keys(GSP.GROUPES).map(function (g) {
      return '<optgroup label="' + esc(GSP.GROUPES[g]) + '">' + GSP.CAT.filter(function (t) { return t.cat === g; }).map(function (t) { return '<option value="' + esc(t.id) + '">' + h(t.nom) + '</option>'; }).join('') + '</optgroup>';
    }).join('');
    var go = document.getElementById('pick-go');
    sel.onchange = function () { go.disabled = !sel.value; };
    go.onclick = function () { if (sel.value) location.href = 'tests.html#' + sel.value; };
  }
})();
