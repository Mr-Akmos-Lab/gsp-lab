/* GSP Lab : calculateur de taille d'échantillon (cinq calculs, plan par grappes, mode guidé).
   Tout est calculé dans le navigateur ; seules les dernières valeurs saisies sont gardées sur l'appareil. */
(function () {
  var racine = document.getElementById('cx');
  if (!racine) return;
  var esc = GSP.esc, fr = GSP.fr;
  function h(s) { return esc(fr(s)); }
  function $(id) { return document.getElementById(id); }

  /* quantile de la loi normale centrée réduite (algorithme d'Acklam, erreur relative < 1,2e-9) */
  function qnorm(p) {
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239],
        b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
        c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
        d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], q, r;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - 0.02425) return -qnorm(1 - p);
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  GSP.qnorm = qnorm;
  function nf(x, d) { return x.toLocaleString('fr-FR', {minimumFractionDigits: d || 0, maximumFractionDigits: d || 0}); }
  function pc(x, d) { return nf(x * 100, d === undefined ? 0 : d) + ' %'; }

  /* ---------- description des cinq calculs ---------- */
  var CALCULS = {
    prop: {titre: 'Estimer une proportion', aide: 'Part de ménages, d’élèves ou de producteurs qui présentent une caractéristique.',
      champs: [['N', 'Taille de la population', 2000, 'Laissez vide si elle est inconnue ou très grande.'], ['conf', 'Niveau de confiance', 95, null, [90, 95, 99]],
               ['e', 'Marge d’erreur (points de %)', 5], ['p', 'Proportion attendue (%)', 50, '50 % si vous n’avez aucune information : c’est le cas le plus prudent.']]},
    moy: {titre: 'Estimer une moyenne', aide: 'Revenu, rendement, dépense ou note moyenne.',
      champs: [['N', 'Taille de la population', '', 'Laissez vide si elle est inconnue ou très grande.'], ['conf', 'Niveau de confiance', 95, null, [90, 95, 99]],
               ['s', 'Écart type attendu', 120, 'Tiré d’une étude antérieure ou d’une enquête pilote, dans l’unité de la variable.'], ['e', 'Marge d’erreur (même unité)', 20]]},
    p2: {titre: 'Comparer deux proportions', aide: 'Groupe bénéficiaire contre groupe témoin, femmes contre hommes, avant contre après.',
      champs: [['p1', 'Proportion dans le groupe 1 (%)', 50], ['p2', 'Proportion attendue dans le groupe 2 (%)', 60],
               ['alpha', 'Risque d’erreur (test bilatéral)', 5, null, [10, 5, 1]], ['pw', 'Puissance (%)', 80, null, [80, 90]]]},
    m2: {titre: 'Comparer deux moyennes', aide: 'Différence de revenu, de rendement ou de note entre deux groupes.',
      champs: [['s', 'Écart type attendu', 120, 'Supposé identique dans les deux groupes.'], ['d', 'Différence à détecter (même unité)', 40],
               ['alpha', 'Risque d’erreur (test bilatéral)', 5, null, [10, 5, 1]], ['pw', 'Puissance (%)', 80, null, [80, 90]]]},
    mde: {titre: 'Effet minimal détectable', aide: 'Votre échantillon est déjà fixé : quel écart pourra-t-il mettre en évidence ?',
      champs: [['kind', 'Indicateur', 'p', null, [['p', 'Une proportion'], ['m', 'Une moyenne']]], ['n', 'Unités par groupe', 300],
               ['p0', 'Proportion de référence (%)', 50, 'Valeur attendue dans le groupe témoin.'], ['s', 'Écart type attendu', 120],
               ['alpha', 'Risque d’erreur (test bilatéral)', 5, null, [10, 5, 1]], ['pw', 'Puissance (%)', 80, null, [80, 90]]]}
  };
  var cle = 'prop', V = GSP.store.get('cx') || {};

  function champ(c) {
    var id = c[0], v = (V[cle] && V[cle][id] !== undefined) ? V[cle][id] : c[2], html;
    if (c[4]) {
      html = '<select id="x-' + id + '">' + c[4].map(function (o) {
        var val = Array.isArray(o) ? o[0] : o, lab = Array.isArray(o) ? o[1] : o + ' %';
        return '<option value="' + val + '"' + (String(val) === String(v) ? ' selected' : '') + '>' + h(lab) + '</option>';
      }).join('') + '</select>';
    } else html = '<input type="number" id="x-' + id + '" value="' + esc(String(v)) + '" min="0" step="any" inputmode="decimal">';
    return '<div data-champ="' + id + '"><label for="x-' + id + '">' + h(c[1]) + '</label>' + html + (c[3] ? '<p class="small muted aide">' + h(c[3]) + '</p>' : '') + '</div>';
  }
  function plan() {
    var P = V.plan || {type: 'simple', m: 10, icc: 0.05, deff: 1.5, nr: 10};
    return '<fieldset class="plan"><legend>Plan de sondage</legend>' +
      '<div class="form-grid"><div style="grid-column:1/-1"><label for="x-plan">Mode de tirage</label><select id="x-plan">' +
      [['simple', 'Aléatoire simple'], ['grappes', 'Par grappes (villages, écoles, quartiers…)'], ['deff', 'Effet de plan déjà connu']].map(function (o) {
        return '<option value="' + o[0] + '"' + (P.type === o[0] ? ' selected' : '') + '>' + h(o[1]) + '</option>'; }).join('') + '</select></div>' +
      '<div data-plan="grappes"><label for="x-m">Unités enquêtées par grappe</label><input type="number" id="x-m" value="' + P.m + '" min="1" step="1" inputmode="numeric"></div>' +
      '<div data-plan="grappes"><label for="x-icc">Corrélation intra-grappe</label><input type="number" id="x-icc" value="' + P.icc + '" min="0" max="1" step="0.01" inputmode="decimal"><p class="small muted aide">Souvent de 0,02 à 0,10 pour des données de ménages ; 0,05 par défaut.</p></div>' +
      '<div data-plan="deff"><label for="x-deff">Effet de plan</label><input type="number" id="x-deff" value="' + P.deff + '" min="1" step="0.05" inputmode="decimal"></div>' +
      '<div data-nr><label for="x-nr">Non-réponse attendue (%)</label><input type="number" id="x-nr" value="' + P.nr + '" min="0" max="80" step="1" inputmode="numeric"></div></div></fieldset>';
  }
  function lire(id) { var e = $('x-' + id); if (!e) return NaN; var v = String(e.value).replace(',', '.').trim(); return v === '' ? NaN : +v; }

  function ouvrir(k) {
    cle = k;
    racine.querySelectorAll('[data-cx]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cx === k ? 'true' : 'false'); });
    $('cx-aide').textContent = fr(CALCULS[k].aide);
    $('cx-fields').innerHTML = '<div class="form-grid">' + CALCULS[k].champs.map(champ).join('') + '</div>' + plan();
    calculer();
  }

  /* ---------- calculs ---------- */
  function deffPlan() {
    var t = $('x-plan').value, m = lire('m'), icc = lire('icc'), d = lire('deff');
    racine.querySelectorAll('[data-plan]').forEach(function (e) { e.hidden = e.dataset.plan !== t; });
    if (t === 'grappes') return {d: 1 + (Math.max(m, 1) - 1) * Math.max(icc, 0), t: t, m: m, icc: icc};
    if (t === 'deff') return {d: Math.max(d, 1), t: t};
    return {d: 1, t: t};
  }
  function base(k, x) {   /* taille avant plan et non-réponse, par groupe pour les comparaisons */
    var z, n0, n1;
    if (k === 'prop') {
      z = qnorm(1 - (1 - x.conf / 100) / 2); n0 = z * z * x.p * (1 - x.p) / (x.e * x.e);
      n1 = x.N > 0 ? n0 / (1 + (n0 - 1) / x.N) : n0;
      return {z: z, n0: n0, n1: n1};
    }
    if (k === 'moy') {
      z = qnorm(1 - (1 - x.conf / 100) / 2); n0 = Math.pow(z * x.s / x.e, 2);
      n1 = x.N > 0 ? n0 / (1 + (n0 - 1) / x.N) : n0;
      return {z: z, n0: n0, n1: n1};
    }
    var za = qnorm(1 - x.alpha / 200), zb = qnorm(x.pw / 100);
    if (k === 'p2') {
      var pb = (x.p1 + x.p2) / 2;
      n0 = Math.pow(za * Math.sqrt(2 * pb * (1 - pb)) + zb * Math.sqrt(x.p1 * (1 - x.p1) + x.p2 * (1 - x.p2)), 2) / Math.pow(x.p1 - x.p2, 2);
      return {za: za, zb: zb, n0: n0, n1: n0};
    }
    n0 = 2 * Math.pow((za + zb) * x.s / x.d, 2);
    return {za: za, zb: zb, n0: n0, n1: n0};
  }
  function valeurs() {
    var x = {};
    CALCULS[cle].champs.forEach(function (c) { x[c[0]] = c[0] === 'kind' ? $('x-kind').value : lire(c[0]); });
    ['p', 'p1', 'p2', 'p0'].forEach(function (k) { if (x[k] !== undefined) x[k] = x[k] / 100; });
    if (x.e !== undefined && cle === 'prop') x.e = x.e / 100;
    x.nr = Math.min(Math.max(lire('nr') || 0, 0), 80) / 100;
    return x;
  }
  function invalide(x) {
    var k = cle;
    if (k === 'prop') return !(x.p > 0 && x.p < 1 && x.e > 0 && x.e < 0.5) && 'Indiquez une proportion entre 1 et 99 % et une marge d’erreur entre 0,5 et 49 points.';
    if (k === 'moy') return !(x.s > 0 && x.e > 0) && 'Indiquez un écart type et une marge d’erreur positifs.';
    if (k === 'p2') return !(x.p1 > 0 && x.p1 < 1 && x.p2 > 0 && x.p2 < 1 && x.p1 !== x.p2) && 'Indiquez deux proportions différentes, entre 1 et 99 %.';
    if (k === 'm2') return !(x.s > 0 && x.d > 0) && 'Indiquez un écart type et une différence positifs.';
    if (k === 'mde') return !(x.n >= 2 && (x.kind === 'm' ? x.s > 0 : x.p0 > 0 && x.p0 < 1)) && 'Indiquez au moins 2 unités par groupe et une valeur de référence valide.';
    return false;
  }
  function mde(x, D, n) {
    var za = qnorm(1 - x.alpha / 200), zb = qnorm(x.pw / 100), neff = n / D;
    return x.kind === 'm' ? (za + zb) * x.s * Math.sqrt(2 / neff) : (za + zb) * Math.sqrt(2 * x.p0 * (1 - x.p0) / neff);
  }
  function finale(k, x, P) {
    var b = base(k, x), n2 = b.n1 * P.d, n3 = n2 / (1 - x.nr);
    return {b: b, n2: n2, n3: n3, n: Math.ceil(n3 - 1e-9)};
  }

  function calculer() {
    var P = deffPlan(), x = valeurs(), k = cle, out = $('cx-out'), sous = $('cx-sous'), steps = $('cx-steps'), sens = $('cx-sens'), txt = $('cx-txt');
    racine.querySelector('[data-nr]').hidden = k === 'mde';
    racine.querySelectorAll('[data-champ="p0"]').forEach(function (e) { e.hidden = x.kind === 'm'; });
    racine.querySelectorAll('[data-champ="s"]').forEach(function (e) { if (k === 'mde') e.hidden = x.kind !== 'm'; });
    var sauve = {}; CALCULS[k].champs.forEach(function (c) { var e = $('x-' + c[0]); if (e) sauve[c[0]] = e.value; });
    V[k] = sauve; V.plan = {type: P.t, m: $('x-m').value, icc: $('x-icc').value, deff: $('x-deff').value, nr: $('x-nr').value};
    GSP.store.set('cx', V);
    var err = invalide(x);
    if (err) { out.textContent = '…'; sous.textContent = fr(err); steps.innerHTML = ''; sens.innerHTML = ''; txt.textContent = ''; return; }
    var rows = [], para, grille;
    var planTxt = P.t === 'grappes' ? ' Un effet de plan de ' + nf(P.d, 2) + ', correspondant à ' + nf(P.m) + ' unités par grappe et à une corrélation intra-grappe de ' + nf(P.icc, 2) + ' (Kish, 1965), la porte à '
      : P.t === 'deff' ? ' Un effet de plan de ' + nf(P.d, 2) + ' la porte à ' : '';
    var deffRow = function (n2) { if (P.d > 1) rows.push([P.t === 'grappes' ? 'Effet de plan 1 + (m − 1) × ρ = ' + nf(P.d, 2) : 'Effet de plan ' + nf(P.d, 2), nf(n2, 1)]); };
    if (k === 'mde') {
      var e = mde(x, P.d, x.n);
      $('cx-lab').textContent = 'Effet minimal détectable';
      out.textContent = x.kind === 'm' ? fr(nf(e, e < 10 ? 2 : 1)) : fr(nf(e * 100, 1) + ' pt');
      sous.textContent = fr(x.kind === 'm' ? 'dans l’unité de la variable, avec ' + nf(x.n) + ' unités par groupe' : 'points de pourcentage, avec ' + nf(x.n) + ' unités par groupe (de ' + pc(x.p0) + ' à ' + pc(x.p0 + e, 1) + ')');
      rows.push(['z (risque ' + nf(x.alpha) + ' %, bilatéral)', nf(qnorm(1 - x.alpha / 200), 3)], ['z (puissance ' + nf(x.pw) + ' %)', nf(qnorm(x.pw / 100), 3)]);
      if (P.d > 1) rows.push(['Effet de plan', nf(P.d, 2)], ['Taille effective par groupe n / effet de plan', nf(x.n / P.d, 1)]);
      rows.push(['Effet minimal détectable', x.kind === 'm' ? nf(e, 2) : nf(e * 100, 1) + ' pt']);
      grille = {lignes: [0.5, 1, 2].map(function (f) { return Math.round(x.n * f); }), titre: 'Unités par groupe', cols: [80, 90],
        val: function (n, pw) { var y = Object.assign({}, x, {pw: pw}), v = mde(y, P.d, n); return x.kind === 'm' ? nf(v, 2) : nf(v * 100, 1) + ' pt'; }, ligne: function (n) { return nf(n); }, entete: function (c) { return 'Puissance ' + c + ' %'; }};
      para = 'Avec ' + nf(x.n) + ' unités par groupe' + (P.d > 1 ? ' et un effet de plan de ' + nf(P.d, 2) : '') + ', un risque d’erreur de ' + nf(x.alpha) + ' % (test bilatéral) et une puissance de ' + nf(x.pw) + ' %, l’effet minimal détectable est de ' +
        (x.kind === 'm' ? nf(e, 2) + ' unités de la variable (écart type supposé : ' + nf(x.s) + ')' : nf(e * 100, 1) + ' points de pourcentage pour une proportion de référence de ' + pc(x.p0)) + ' (Bloom, 1995).';
    } else {
      var F = finale(k, x, P), b = F.b, comp = k === 'p2' || k === 'm2';
      $('cx-lab').textContent = comp ? 'Taille à prévoir par groupe' : 'Taille d’échantillon à prévoir';
      out.textContent = fr(nf(F.n));
      sous.textContent = fr(comp ? 'soit ' + nf(2 * F.n) + ' unités au total pour deux groupes de même taille' : x.nr > 0 ? 'non-réponse de ' + pc(x.nr) + ' comprise' : 'sans marge pour la non-réponse');
      if (k === 'prop' || k === 'moy') {
        rows.push(['z (confiance ' + nf(x.conf) + ' %)', nf(b.z, 3)]);
        rows.push([k === 'prop' ? 'Taille de base z² × p × (1 − p) / e²' : 'Taille de base (z × σ / e)²', nf(b.n0, 1)]);
        if (x.N > 0) rows.push(['Correction de population finie (N = ' + nf(x.N) + ')', nf(b.n1, 1)]);
      } else {
        rows.push(['z (risque ' + nf(x.alpha) + ' %, bilatéral)', nf(b.za, 3)], ['z (puissance ' + nf(x.pw) + ' %)', nf(b.zb, 3)]);
        rows.push([k === 'p2' ? 'Taille par groupe (Fleiss, sans correction de continuité)' : 'Taille par groupe 2 × ((zα + zβ) × σ / Δ)²', nf(b.n0, 1)]);
      }
      deffRow(F.n2);
      if (x.nr > 0) rows.push(['Non-réponse de ' + pc(x.nr) + ' : division par ' + nf(1 - x.nr, 2), nf(F.n3, 1)]);
      rows.push([comp ? 'Taille arrondie par groupe' : 'Taille arrondie à l’unité supérieure', nf(F.n)]);
      if (P.t === 'grappes' && P.m >= 1) rows.push(['Nombre de grappes (' + nf(P.m) + ' unités chacune)' + (comp ? ' par groupe' : ''), nf(Math.ceil(F.n / P.m))]);
      if (k === 'prop' && x.N > 0) rows.push(['Pour comparaison, formule de Yamane N / (1 + N × e²)', nf(x.N / (1 + x.N * x.e * x.e), 1)]);
      var suite = function (n1) {
        return (planTxt ? planTxt + nf(F.n2, 1) + '.' : '') + (x.nr > 0 ? ' En prévoyant ' + pc(x.nr) + ' de non-réponse, ' : ' ') +
          (comp ? 'il faut enquêter ' + nf(F.n) + ' unités par groupe, soit ' + nf(2 * F.n) + ' au total.' : 'l’échantillon à tirer compte ' + nf(F.n) + ' unités.');
      };
      if (k === 'prop') {
        para = 'La taille de l’échantillon a été calculée par la formule de Cochran (1977) pour l’estimation d’une proportion, avec un niveau de confiance de ' + nf(x.conf) + ' %, une marge d’erreur de ' + nf(x.e * 100, 1) + ' points et une proportion attendue de ' + pc(x.p) + ', soit ' + nf(b.n0, 1) + ' unités.' +
          (x.N > 0 ? ' La correction de population finie (N = ' + nf(x.N) + ') la ramène à ' + nf(b.n1, 1) + '.' : '') + suite();
        grille = {lignes: [x.e * 100 - 1, x.e * 100, x.e * 100 + 1].filter(function (v) { return v >= 0.5; }), titre: 'Marge d’erreur', cols: [90, 95, 99],
          val: function (e, c) { return nf(finale('prop', Object.assign({}, x, {e: e / 100, conf: c}), P).n); }, ligne: function (e) { return nf(e, 1) + ' pt'; }, entete: function (c) { return 'Confiance ' + c + ' %'; }};
      } else if (k === 'moy') {
        para = 'La taille de l’échantillon a été calculée par la formule de Cochran (1977) pour l’estimation d’une moyenne, avec un niveau de confiance de ' + nf(x.conf) + ' %, un écart type attendu de ' + nf(x.s) + ' et une marge d’erreur de ' + nf(x.e) + ', soit ' + nf(b.n0, 1) + ' unités.' +
          (x.N > 0 ? ' La correction de population finie (N = ' + nf(x.N) + ') la ramène à ' + nf(b.n1, 1) + '.' : '') + suite();
        grille = {lignes: [0.75, 1, 1.25].map(function (f) { return x.e * f; }), titre: 'Marge d’erreur', cols: [90, 95, 99],
          val: function (e, c) { return nf(finale('moy', Object.assign({}, x, {e: e, conf: c}), P).n); }, ligne: function (e) { return nf(e, 1); }, entete: function (c) { return 'Confiance ' + c + ' %'; }};
      } else if (k === 'p2') {
        para = 'La taille de l’échantillon a été déterminée pour mettre en évidence une différence entre deux proportions de ' + pc(x.p1) + ' et ' + pc(x.p2) + ', avec un risque d’erreur de ' + nf(x.alpha) + ' % (test bilatéral) et une puissance de ' + nf(x.pw) + ' % (Fleiss et al., 2003), soit ' + nf(b.n0, 1) + ' unités par groupe.' + suite();
        var dp = x.p2 - x.p1;
        grille = {lignes: [0.75, 1, 1.25].map(function (f) { return x.p1 + dp * f; }).filter(function (v) { return v > 0 && v < 1; }), titre: 'Proportion du groupe 2', cols: [80, 90],
          val: function (p2, pw) { return nf(finale('p2', Object.assign({}, x, {p2: p2, pw: pw}), P).n); }, ligne: function (v) { return pc(v, 1); }, entete: function (c) { return 'Puissance ' + c + ' %'; }};
      } else {
        para = 'La taille de l’échantillon a été déterminée pour mettre en évidence une différence de ' + nf(x.d) + ' entre deux moyennes, pour un écart type de ' + nf(x.s) + ', un risque d’erreur de ' + nf(x.alpha) + ' % (test bilatéral) et une puissance de ' + nf(x.pw) + ' %, soit ' + nf(b.n0, 1) + ' unités par groupe.' + suite();
        grille = {lignes: [0.75, 1, 1.25].map(function (f) { return x.d * f; }), titre: 'Différence à détecter', cols: [80, 90],
          val: function (d, pw) { return nf(finale('m2', Object.assign({}, x, {d: d, pw: pw}), P).n); }, ligne: function (v) { return nf(v, 1); }, entete: function (c) { return 'Puissance ' + c + ' %'; }};
      }
    }
    steps.innerHTML = rows.map(function (r) { return '<tr><td>' + h(r[0]) + '</td><td>' + h(r[1]) + '</td></tr>'; }).join('');
    sens.innerHTML = '<thead><tr><th>' + h(grille.titre) + '</th>' + grille.cols.map(function (c) { return '<th>' + h(grille.entete(c)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      grille.lignes.map(function (l, i) { return '<tr' + (grille.lignes.length === 3 && i === 1 ? ' class="cur"' : '') + '><td>' + h(grille.ligne(l)) + '</td>' + grille.cols.map(function (c) { return '<td>' + h(grille.val(l, c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
    txt.textContent = fr(para);
  }

  /* ---------- mode guidé ---------- */
  var Q = [
    {q: 'Que voulez-vous faire avec votre enquête ?', r: [['decrire', 'Décrire une population (un pourcentage, une moyenne)'], ['comparer', 'Comparer deux groupes (bénéficiaires et témoins, avant et après…)'], ['fixe', 'Mon échantillon est déjà fixé : je veux savoir ce qu’il permet de détecter']]},
    {q: 'Votre indicateur principal est…', r: [['p', 'un pourcentage (part de ménages, taux d’adoption…)'], ['m', 'une moyenne (revenu, rendement, dépense…)']]},
    {q: 'Comment les unités seront-elles tirées ?', r: [['simple', 'Directement, dans une liste complète'], ['grappes', 'Par grappes : d’abord des villages, écoles ou quartiers, puis des unités dans chacun']]}
  ];
  var rep = [];
  function guide() {
    var zone = $('cx-guide'), i = rep.length;
    if (i < Q.length) {
      zone.innerHTML = '<p class="small muted" style="margin:0 0 6px">Question ' + (i + 1) + ' sur ' + Q.length + '</p><h3 style="margin:0 0 14px">' + h(Q[i].q) + '</h3>' +
        '<div class="choices">' + Q[i].r.map(function (r) { return '<button class="choice" data-g="' + r[0] + '">' + h(r[1]) + '</button>'; }).join('') + '</div>' +
        (i ? '<button class="btn line" id="cx-retour" style="margin-top:12px">Question précédente</button>' : '');
      zone.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { rep.push(b.dataset.g); guide(); }; });
      var r = $('cx-retour'); if (r) r.onclick = function () { rep.pop(); guide(); };
      return;
    }
    var k = rep[0] === 'fixe' ? 'mde' : rep[0] === 'comparer' ? (rep[1] === 'p' ? 'p2' : 'm2') : (rep[1] === 'p' ? 'prop' : 'moy');
    zone.innerHTML = '<h3 style="margin:0 0 8px">Calcul conseillé : ' + h(CALCULS[k].titre.toLowerCase()) + '</h3><p>' + h(CALCULS[k].aide) +
      (rep[2] === 'grappes' ? ' Le calcul tiendra compte du tirage par grappes : indiquez le nombre d’unités enquêtées par grappe et la corrélation intra-grappe.' : '') + '</p>' +
      '<div class="btns"><button class="btn gold" id="cx-go">Ouvrir ce calcul</button><button class="btn line" id="cx-raz">Recommencer</button></div>';
    $('cx-go').onclick = function () {
      V.plan = Object.assign(V.plan || {m: 10, icc: 0.05, deff: 1.5, nr: 10}, {type: rep[2] === 'grappes' ? 'grappes' : 'simple'});
      if (k === 'mde') { V.mde = V.mde || {}; V.mde.kind = rep[1]; }
      mode('direct'); ouvrir(k); $('cx-calc').scrollIntoView({behavior: 'smooth', block: 'start'});
    };
    $('cx-raz').onclick = function () { rep = []; guide(); };
  }
  function mode(m) {
    racine.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === m ? 'true' : 'false'); });
    $('cx-guide').hidden = m !== 'guide';
    $('cx-calc').hidden = m === 'guide';
    if (m === 'guide') { rep = []; guide(); }
  }

  racine.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { mode(b.dataset.mode); }; });
  racine.querySelectorAll('[data-cx]').forEach(function (b) { b.onclick = function () { ouvrir(b.dataset.cx); }; });
  $('cx-fields').addEventListener('input', calculer);
  $('cx-fields').addEventListener('change', calculer);
  $('cx-copy').onclick = function () {
    var t = $('cx-txt').textContent, b = this;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'Paragraphe copié'; }, function () { b.textContent = 'Sélectionnez le texte pour le copier'; });
    setTimeout(function () { b.textContent = 'Copier le paragraphe'; }, 2500);
  };
  var depart = (location.hash.match(/^#(prop|moy|p2|m2|mde)$/) || [])[1];
  mode('direct'); ouvrir(depart || 'prop');
})();
