/* GSP Lab : tests de niveau (test rapide en escalier, évaluation d'environ 30 minutes chronométrée question par question, demande d'attestation).
   Rien n'est envoyé ni enregistré par le site : le calcul se fait dans le navigateur du visiteur. */
(function () {
  var GSP = window.GSP, CAT = GSP.CAT || [], esc = GSP.esc, fr = GSP.fr;
  var app = document.getElementById('app');
  if (!app) return;
  var PALIERS = ['Bases', 'Usage courant', 'Avancé', 'Expert'];
  var NIV = GSP.NIVEAUX;
  var GROUPES = GSP.GROUPES || {};
  var FORM_LONGUE = 'formule longue (1 mois, 8 séances)';
  var FORM_ACC = 'formule accélérée (2 semaines, 6 séances)';
  var S = {};
  /* temps par question selon le palier (secondes), plus un supplément quand un code ou une sortie est à lire */
  var DELAIS = [30, 40, 50, 60], BONUS_CODE = 15, MAX_SORTIES = 3, ATTENTE = 24 * 3600 * 1000;
  var BONUS_FORMAT = 15;
  function fmt(q) { return q.format || 'choix'; }
  function delai(q) { return DELAIS[q.niveau - 1] + (q.code || q.sortie ? BONUS_CODE : 0) + (fmt(q) === 'choix' || fmt(q) === 'clic' ? 0 : BONUS_FORMAT); }
  /* formats de question : choix (une bonne réponse), multi (cocher n bonnes réponses), saisie (écrire une formule ou une commande),
     ordre (remettre des étapes dans l'ordre), clic (cliquer sur la bonne valeur d'une sortie) */
  function norm(s, q) {
    s = String(s || '').replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d\u00ab\u00bb]/g, '"').replace(/[\u00a0\u202f]/g, ' ');
    s = s.replace(/\s+/g, ' ').trim().replace(/\s*([(),;=<>+\-*\/:\[\]{}|&!])\s*/g, '$1');
    return q && q.casse ? s : s.toLowerCase();
  }
  function jetons(sortie) { var t = [], re = /\[\[(.+?)\]\]/g, m; while ((m = re.exec(sortie))) t.push(m[1]); return t; }
  function bonneTexte(q) {
    var f = fmt(q);
    if (f === 'multi') return q.bonnes.map(function (k) { return q.choix[k]; }).join(' ; ');
    if (f === 'saisie') return q.reponses[0];
    if (f === 'ordre') return q.etapes.join(' → ');
    if (f === 'clic') return jetons(q.sortie)[q.bonne];
    return q.choix[q.bonne];
  }
  GSP.bonneTexte = bonneTexte;
  /* questions déjà vues sur cet appareil, par logiciel (identifiant et date) : chaque nouveau tirage
     prend d'abord les questions jamais vues, puis les plus anciennement vues */
  function vues(id) { return GSP.store.get('vus.' + id) || {}; }
  function marquerVue(id, qid) { var v = vues(id); v[qid] = Date.now(); GSP.store.set('vus.' + id, v); }
  function tirage(qs, id) {
    var v = vues(id);
    var neuves = shuffle(qs.filter(function (q) { return !v[q.id]; }));
    var deja = shuffle(qs.filter(function (q) { return v[q.id]; })).sort(function (a, b) { return v[a.id] - v[b.id]; });
    return neuves.concat(deja);
  }

  function byId(id) { for (var i = 0; i < CAT.length; i++) if (CAT[i].id === id) return CAT[i]; return null; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function h(s) { return esc(fr(s)); }
  function top() { window.scrollTo({top: app.getBoundingClientRect().top + window.scrollY - 96, behavior: 'smooth'}); }
  function dateFr(d) { return d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}); }
  function dateCourte(d) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function niveauDe(p) { return p <= 1 ? 0 : p - 1; }

  /* les banques sont publiées encodées : les réponses ne se lisent pas en clair dans le fichier */
  function decoder(b) {
    if (b.questions) return b;
    var cle = new TextEncoder().encode('gsp|' + b.id + '|2026'), bin = atob(b.z), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i) ^ cle[i % cle.length];
    b.questions = JSON.parse(new TextDecoder('utf-8').decode(u));
    delete b.z;
    return b;
  }
  GSP.decoderBanque = decoder;
  function charger(id, ok) {
    GSP.B = GSP.B || {};
    if (GSP.B[id]) return ok(decoder(GSP.B[id]));
    app.innerHTML = '<p class="muted">Chargement des questions…</p>';
    var s = document.createElement('script');
    s.src = 'assets/js/banques/' + id + '.js';
    s.onload = function () { GSP.B[id] ? ok(decoder(GSP.B[id])) : erreur(); };
    s.onerror = erreur;
    document.body.appendChild(s);
  }
  function erreur() { app.innerHTML = '<div class="panel"><p>Le test n’a pas pu être chargé. Vérifiez votre connexion, puis rechargez la page.</p></div>'; }

  /* ---------- choix du test ---------- */
  function vueChoix() {
    S = {};
    var groupes = {};
    CAT.forEach(function (t) { (groupes[t.cat] = groupes[t.cat] || []).push(t); });
    var html = '';
    Object.keys(GROUPES).forEach(function (g) {
      if (!groupes[g]) return;
      html += '<div class="tgroup"><h3>' + h(GROUPES[g]) + '</h3><div class="tgrid">' + groupes[g].map(function (t) {
        return '<button class="tcard" data-id="' + esc(t.id) + '"><b>' + h(t.nom) + '</b><span>' + h(t.accroche) + '</span></button>';
      }).join('') + '</div></div>';
    });
    app.innerHTML = html;
    app.querySelectorAll('.tcard').forEach(function (b) { b.onclick = function () { location.hash = b.dataset.id; }; });
  }

  /* ---------- présentation ---------- */
  function vueIntro(t) {
    app.innerHTML =
      '<div class="stage"><div class="panel">' +
      '<p class="muted small"><a href="tests.html" data-back>Tous les tests</a></p>' +
      '<h2>Test de niveau : ' + h(t.nom) + '</h2>' +
      '<p class="lead" style="margin-top:12px">' + h(t.accroche) + '</p>' +
      '<p>Le test dure de 5 à 10 minutes. Les questions avancent par paliers, des bases jusqu’au niveau expert, et s’arrêtent dès qu’un palier n’est pas validé. Répondez « Je ne sais pas » plutôt que de deviner : votre résultat n’en sera que plus juste.</p>' +
      '<p>À la fin, vous obtenez votre niveau, les aspects acquis et ceux sur lesquels GSP Lab peut vous aider à progresser.</p>' +
      '<div class="btns" style="margin-top:22px"><button class="btn" id="go">Commencer le test</button></div>' +
      '</div><aside><h3 style="margin-bottom:10px">Ce que le test évalue</h3><ul class="asp">' +
      t.aspects.map(function (a) { return '<li><b>' + h(a.titre) + '</b></li>'; }).join('') +
      '</ul><div class="stack">' + GSP.stack(NIV, [0, 0, 0, 0]) + '</div></aside></div>';
    app.querySelector('[data-back]').onclick = function (e) { e.preventDefault(); history.pushState('', '', location.pathname); vueChoix(); };
    document.getElementById('go').onclick = function () { charger(t.id, function (b) { demarrerRapide(t, b); }); };
  }

  /* ---------- test rapide ---------- */
  function demarrerRapide(t, b) {
    S = {t: t, b: b, mode: 'rapide', L: 1, passes: 0, journal: [], file: [], i: 0, depart: false};
    preparerPalier();
    vueQuestion();
    top();
  }
  function preparerPalier() {
    var pool = tirage(S.b.questions.filter(function (q) { return q.niveau === S.L; }), S.t.id);
    S.pool = pool; S.file = pool.slice(0, 6); S.i = 0; S.bons = 0; S.depart = false; S.bonsDepart = 0;
  }
  function etatsPile() {
    return [0, 1, 2, 3].map(function (k) { return k < S.passes ? 2 : (k === S.L - 1 && S.mode === 'rapide' && !S.fin ? 1 : 0); });
  }
  function vueQuestion() {
    var q = S.file[S.i], n = S.file.length;
    marquerVue(S.t.id, q.id);
    var f = fmt(q), corps = '';
    var dk = '<button class="choice dk" data-k="-1">Je ne sais pas</button>';
    if (f === 'choix' || f === 'multi') {
      var choix = shuffle(q.choix.map(function (c, k) { return {c: c, ok: f === 'choix' ? k === q.bonne : q.bonnes.indexOf(k) >= 0, k: k}; }));
      S.choixCourants = choix;
      corps = f === 'choix'
        ? '<div class="choices">' + choix.map(function (c, k) { return '<button class="choice" data-k="' + k + '">' + h(c.c) + '</button>'; }).join('') + dk + '</div>'
        : '<p class="small consigne">Cochez <b>' + q.bonnes.length + ' réponses</b>, puis validez.</p><div class="choices">' +
          choix.map(function (c, k) { return '<label class="choice multi"><input type="checkbox" data-m="' + k + '"><span>' + h(c.c) + '</span></label>'; }).join('') +
          '<div class="btns"><button class="btn" id="valider" disabled>Valider</button></div>' + dk + '</div>';
    } else if (f === 'saisie') {
      corps = '<form id="fs" class="saisie-f" autocomplete="off"><label for="rs" class="small consigne">' + h(q.consigne || 'Écrivez votre réponse, puis validez.') + '</label>' +
        '<input id="rs" class="saisie" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="' + esc(q.aide || '') + '">' +
        '<div class="btns"><button class="btn" type="submit">Valider</button></div></form><div class="choices">' + dk + '</div>';
    } else if (f === 'ordre') {
      S.ordre = []; S.ordreItems = shuffle(q.etapes.map(function (e, k) { return {e: e, k: k}; }));
      corps = '<p class="small consigne">Touchez les étapes dans l’ordre, de la première à la dernière.</p><ol class="ordre-pris" id="pris"></ol>' +
        '<div class="choices" id="dispo">' + S.ordreItems.map(function (o, k) { return '<button class="choice" data-o="' + k + '">' + h(o.e) + '</button>'; }).join('') + '</div>' +
        '<div class="btns"><button class="btn" id="valider" disabled>Valider</button><button class="btn line" id="refaire" type="button">Recommencer</button></div><div class="choices">' + dk + '</div>';
    } else if (f === 'clic') {
      var n0 = -1;
      corps = '<p class="small consigne">Cliquez sur la valeur qui répond à la question.</p><pre class="code clic">' +
        esc(q.sortie).replace(/\[\[(.+?)\]\]/g, function (m, v) { n0++; return '<button class="jeton" data-j="' + n0 + '">' + v + '</button>'; }) + '</pre><div class="choices">' + dk + '</div>';
    }
    var tete = S.mode === 'rapide'
      ? '<span>Palier ' + S.L + ' sur 4 : <b>' + PALIERS[S.L - 1] + '</b></span><span>' + (S.depart ? 'Question de départage ' + (S.i - 5) + ' sur 3' : 'Question ' + (S.i + 1) + ' sur 6') + '</span>'
      : '<span>Question <b>' + (S.i + 1) + '</b> sur ' + n + ' · palier ' + q.niveau + '</span><span class="timer" id="timer" aria-live="off" title="Temps restant pour cette question"></span>';
    if (S.mode === 'eval') { S.qDur = delai(q); S.qFin = Date.now() + S.qDur * 1000; S.qIdx = S.i; }
    app.innerHTML =
      '<div class="stage"><div class="panel"><div class="qhead">' + tete + '</div>' +
      (S.mode === 'eval' ? '<div class="qtime" aria-hidden="true"><i id="qbar"></i></div>' : '') +
      '<p class="q">' + h(q.enonce) + '</p>' +
      (q.code ? '<pre class="code">' + esc(q.code) + '</pre>' : '') +
      corps + '</div>' +
      '<aside>' + (S.mode === 'rapide'
        ? '<div class="stack">' + GSP.stack(NIV, etatsPile()) + '</div><p class="small muted" style="margin-top:12px">Chaque livre correspond à un palier. Il se remplit quand le palier est validé.</p>'
        : '<div class="panel"><p class="small" style="margin:0">Évaluation en cours : ' + h(S.t.nom) + '. Pas de retour possible ; « Je ne sais pas » et le temps écoulé comptent comme des réponses fausses.</p>' +
          '<p class="small" style="margin:10px 0 0">Sorties de la page : <b>' + S.sorties + ' sur ' + MAX_SORTIES + '</b>. À la troisième, l’évaluation s’arrête.</p></div>') + '</aside></div>';
    brancher(q, f);
    /* sortie plus large que l'écran : le signaler, pour que la personne fasse défiler le tableau */
    app.querySelectorAll('pre.code').forEach(function (pre) {
      if (pre.scrollWidth > pre.clientWidth + 4) {
        var n = document.createElement('p'); n.className = 'small muted defile'; n.textContent = 'Le tableau est plus large que l’écran : faites-le défiler vers la droite.';
        pre.parentNode.insertBefore(n, pre);
      }
    });
    if (S.mode === 'eval') tick();
  }
  function brancher(q, f) {
    app.querySelectorAll('[data-k]').forEach(function (btn) { btn.onclick = function () { repondre(+btn.dataset.k); }; });
    var val = document.getElementById('valider');
    if (f === 'multi') {
      var cases = app.querySelectorAll('[data-m]');
      cases.forEach(function (c) { c.onchange = function () {
        var n = app.querySelectorAll('[data-m]:checked').length;
        val.disabled = n !== q.bonnes.length;
        c.closest('label').classList.toggle('on', c.checked);
      }; });
      val.onclick = function () {
        var pris = [].slice.call(app.querySelectorAll('[data-m]:checked')).map(function (c) { return S.choixCourants[+c.dataset.m]; });
        var ok = pris.length === q.bonnes.length && pris.every(function (c) { return c.ok; });
        repondre({ok: ok, texte: pris.map(function (c) { return c.c; }).join(' ; ')});
      };
    } else if (f === 'saisie') {
      var champ = document.getElementById('rs');
      setTimeout(function () { try { champ.focus(); } catch (e) {} }, 50);
      document.getElementById('fs').onsubmit = function (e) {
        e.preventDefault();
        var v = champ.value;
        if (!v.trim()) { champ.focus(); return; }
        var ok = q.reponses.some(function (r) { return norm(r, q) === norm(v, q); });
        repondre({ok: ok, texte: v});
      };
    } else if (f === 'ordre') {
      var pris = document.getElementById('pris');
      var maj = function () {
        pris.innerHTML = S.ordre.map(function (k) { return '<li>' + h(S.ordreItems[k].e) + '</li>'; }).join('');
        app.querySelectorAll('[data-o]').forEach(function (b) { b.disabled = S.ordre.indexOf(+b.dataset.o) >= 0; });
        val.disabled = S.ordre.length !== S.ordreItems.length;
      };
      app.querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () { S.ordre.push(+b.dataset.o); maj(); }; });
      document.getElementById('refaire').onclick = function () { S.ordre = []; maj(); };
      val.onclick = function () {
        var ks = S.ordre.map(function (k) { return S.ordreItems[k].k; });
        var ok = ks.every(function (k, i) { return k === i; });
        repondre({ok: ok, texte: S.ordre.map(function (k) { return S.ordreItems[k].e; }).join(' → ')});
      };
    } else if (f === 'clic') {
      app.querySelectorAll('[data-j]').forEach(function (b) { b.onclick = function () { repondre({ok: +b.dataset.j === q.bonne, texte: b.textContent}); }; });
    }
  }
  function repondre(k, raison) {
    if (S.mode === 'eval' && (S.clos || S.qIdx !== S.i)) return;
    var q = S.file[S.i], ok, texte;
    if (typeof k === 'object' && k) { ok = !!k.ok; texte = k.texte; }
    else { var c = k >= 0 ? S.choixCourants[k] : null; ok = !!(c && c.ok); texte = c ? c.c : null; }
    if (S.mode === 'eval') S.qIdx = -1;
    S.journal.push({q: q, texte: texte, ok: ok, raison: raison || ''});
    if (S.mode === 'eval') return suiteEval(ok);
    if (ok) S.bons++;
    if (S.depart && ok) S.bonsDepart++;
    S.i++;
    if (!S.depart && S.i === 6) {
      if (S.bons >= 5) return palierValide();
      if (S.bons === 4 && S.pool.length >= 9) { S.depart = true; S.file = S.file.concat(S.pool.slice(6, 9)); return vueQuestion(); }
      return finRapide();
    }
    if (S.depart && S.i === 9) return S.bonsDepart >= 2 ? palierValide() : finRapide();
    vueQuestion();
  }
  function palierValide() {
    S.passes++;
    if (S.L === 4) return finRapide();
    S.L++; preparerPalier(); vueQuestion();
  }

  function bilanAspects(t, journal) {
    return t.aspects.map(function (a) {
      var qs = journal.filter(function (j) { return j.q.aspect === a.id; });
      var bons = qs.filter(function (j) { return j.ok; }).length, taux = qs.length ? bons / qs.length : null;
      var st = taux === null ? 'ne' : taux >= 0.75 ? 'ok' : taux >= 0.4 ? 'mid' : 'low';
      return {a: a, n: qs.length, bons: bons, st: st};
    });
  }
  function listeAspects(bil, avecConseils) {
    var LIB = {ok: 'Acquis', mid: 'À consolider', low: 'À travailler', ne: 'Non évalué'};
    var ordre = {low: 0, mid: 1, ne: 2, ok: 3};
    return '<ul class="asp">' + bil.slice().sort(function (x, y) { return ordre[x.st] - ordre[y.st]; }).map(function (x) {
      return '<li><b>' + h(x.a.titre) + '</b><span class="tag ' + (x.st === 'ok' ? 'ok' : x.st === 'mid' ? 'mid' : '') + '">' + LIB[x.st] + '</span>' +
        (avecConseils && x.st !== 'ok' ? '<p>' + h(x.st === 'ne' ? 'Le test s’est arrêté avant cet aspect. ' + x.a.conseil : x.a.conseil) + '</p>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function recommandation(niv, t) {
    if (niv === 3) return '<div class="reco"><p><b>Une formation n’apporterait plus grand-chose à votre pratique.</b> GSP Lab associe des profils confirmés à ses études de terrain et à ses analyses de données. Écrivez-nous pour participer à nos prochaines études.</p>' +
      '<a class="btn" target="_blank" rel="noopener" href="' + GSP.wa('Bonjour GSP Lab, j’ai obtenu le niveau Expert au test ' + t.nom + ' sur votre site. Je souhaite participer à vos études.') + '">Proposer ma collaboration sur WhatsApp</a></div>';
    var formule = niv === 0 ? FORM_LONGUE : FORM_ACC;
    var txt = niv === 0 ? 'Nous vous conseillons la formation ' + t.nom + ' en ' + formule + ' : elle reprend les bases, puis couvre l’ensemble du programme.'
      : niv === 1 ? 'Nous vous conseillons la formation ' + t.nom + ' en ' + formule + ', centrée sur les aspects signalés ci-dessus.'
      : 'Nous vous conseillons la formation ' + t.nom + ' en ' + formule + ', centrée sur les aspects à consolider' + (t.suite ? ', ou la formation « ' + t.suiteNom + ' » pour aller plus loin.' : '.');
    var msg = 'Bonjour GSP Lab, j’ai passé le test ' + t.nom + ' sur votre site (niveau ' + NIV[niv] + '). Je souhaite connaître le tarif et les prochaines dates de la formation ' + t.nom + ' en ' + formule + '.';
    return '<div class="reco"><p>' + h(txt) + '</p><div class="btns"><a class="btn" target="_blank" rel="noopener" href="' + GSP.wa(msg) + '">Demander le tarif et les dates</a>' +
      '<a class="btn line" href="formations.html#' + esc(t.id) + '">Voir le programme</a></div></div>';
  }
  function finRapide() {
    S.fin = true;
    var t = S.t, niv = niveauDe(S.passes), bil = bilanAspects(t, S.journal);
    var nuance = S.passes === 0 ? 'Les bases restent à acquérir.' : S.passes === 1 ? 'Les bases sont acquises.' : '';
    var res = {id: t.id, niv: niv, passes: S.passes, date: Date.now()};
    GSP.store.set('rapide.' + t.id, res);
    app.innerHTML =
      '<div class="stage"><div class="panel">' +
      '<p class="muted small">Résultat du test ' + h(t.nom) + ' · ' + S.journal.length + ' questions</p>' +
      '<div class="lvl"><strong>' + NIV[niv] + '</strong>' + (nuance ? '<span class="muted">' + h(nuance) + '</span>' : '') + '</div>' +
      '<h3 style="margin:18px 0 10px">Ce que GSP Lab peut vous aider à améliorer</h3>' + listeAspects(bil, true) +
      recommandation(niv, t) +
      '<div class="next"><h3>Faire attester ce niveau</h3><p style="margin-top:8px">Une évaluation d’environ 30 minutes et de 40 questions mesure votre niveau plus finement. À la fin, vous pouvez demander votre attestation de niveau GSP Lab, à retirer contre 1 000 FCFA.' +
      (niv < 3 ? ' Pour progresser, la formation reste le meilleur chemin : l’attestation constate un niveau, elle ne le fait pas monter.' : '') + '</p>' +
      '<div class="btns"><button class="btn gold" id="eval">Passer l’évaluation (30 minutes environ)</button><button class="btn line" id="refaire">Refaire le test</button></div></div>' +
      '<div class="review" style="margin-top:28px"><h3 style="margin-bottom:6px">Revoir mes réponses</h3>' + revue(S.journal) + '</div>' +
      '</div><aside><div class="stack">' + GSP.stack(NIV, [0, 1, 2, 3].map(function (k) { return k < S.passes ? 2 : 0; })) + '</div>' +
      '<p class="small muted" style="margin-top:12px">Ce résultat reste sur votre appareil. Le site n’enregistre ni vos réponses ni votre score.</p>' +
      '<p class="small"><a href="tests.html" data-back>Choisir un autre test</a></p></aside></div>';
    document.getElementById('eval').onclick = function () { vueEvalIntro(t); };
    document.getElementById('refaire').onclick = function () { demarrerRapide(t, S.b); };
    app.querySelector('[data-back]').onclick = function (e) { e.preventDefault(); history.pushState('', '', location.pathname); vueChoix(); };
    top();
  }
  function revue(journal) {
    return journal.map(function (j, n) {
      var q = j.q;
      return '<details><summary>' + (j.ok ? 'Juste' : 'À revoir') + ' · question ' + (n + 1) + '</summary><p style="margin:8px 0 6px">' + h(q.enonce) + '</p>' +
        (q.code ? '<pre class="code">' + esc(q.code) + '</pre>' : '') +
        (q.sortie ? '<pre class="code">' + esc(q.sortie.replace(/\[\[(.+?)\]\]/g, '$1')) + '</pre>' : '') +
        '<p style="margin:0">Votre réponse : ' + (j.texte == null ? (j.raison === 'temps' ? 'temps écoulé' : 'Je ne sais pas') : h(j.texte)) + '<br>Bonne réponse : <b>' + h(bonneTexte(q)) + '</b></p>' +
        '<p class="ex">' + h(q.explication) + '</p></details>';
    }).join('');
  }

  /* ---------- évaluation (40 questions, temps limité pour chaque question) ---------- */
  function evalActive() { return S.mode === 'eval' && !S.clos; }
  function heure(ms) { var d = new Date(ms); return dateFr(d) + ' à ' + d.getHours() + ' h ' + ('0' + d.getMinutes()).slice(-2); }
  function vueEvalIntro(t) {
    if (S.timer) clearInterval(S.timer);
    var dernier = GSP.store.get('eval.' + t.id), libre = !dernier || Date.now() - dernier >= ATTENTE;
    app.innerHTML = '<div class="stage"><div class="panel"><h2>Évaluation de niveau : ' + h(t.nom) + '</h2>' +
      '<p class="lead" style="margin-top:12px">40 questions tirées au hasard, 10 par palier, en 30 minutes environ.</p>' +
      '<ul class="regles">' +
      '<li><b>Un temps pour chaque question</b>, qui augmente avec la difficulté : ' + DELAIS.join(', ').replace(/, (\d+)$/, ' et $1') + ' secondes du palier 1 au palier 4, ' + BONUS_CODE + ' secondes de plus quand un code ou une sortie est à lire, et ' + BONUS_FORMAT + ' de plus pour une réponse à écrire, à ordonner ou à cocher en plusieurs fois. Une question sans réponse à la fin du temps compte comme fausse.</li>' +
      '<li><b>Restez sur cette page</b> : changer d’onglet, d’application ou de fenêtre fait perdre la question en cours. À la troisième sortie, l’évaluation s’arrête et ne donne pas droit à l’attestation.</li>' +
      '<li>Les questions se suivent sans retour possible ; aucune correction n’apparaît et le texte ne peut pas être copié.</li>' +
      '<li>Un palier est validé à 7 bonnes réponses sur 10, à condition que les paliers précédents le soient aussi.</li>' +
      '<li>Une tentative par logiciel toutes les 24 heures.</li>' +
      '<li>À la fin, vous pouvez demander votre attestation de niveau GSP Lab, à retirer contre 1 000 FCFA. Au retrait, quelques questions peuvent vous être posées pour confirmer le niveau. L’attestation certifie le résultat obtenu sur notre site ; elle ne constitue pas une certification officielle.</li></ul>' +
      (libre ? '<p>Installez-vous au calme, avec une demi-heure devant vous, et fermez les autres applications.</p>' +
        '<div class="btns" style="margin-top:20px"><button class="btn gold" id="go">Commencer l’évaluation</button></div>'
        : '<div class="reco"><p><b>Vous avez déjà commencé une évaluation ' + h(t.nom) + ' sur cet appareil.</b> La prochaine tentative sera possible le ' + heure(dernier + ATTENTE) + '. D’ici là, le test de niveau reste disponible.</p></div>') +
      '</div><aside><div class="stack">' + GSP.stack(NIV, [0, 0, 0, 0]) + '</div></aside></div>';
    var go = document.getElementById('go');
    if (go) go.onclick = function () { charger(t.id, function (b) { demarrerEval(t, b); }); };
    top();
  }
  function demarrerEval(t, b) {
    var file = [];
    [1, 2, 3, 4].forEach(function (L) { file = file.concat(tirage(b.questions.filter(function (q) { return q.niveau === L; }), t.id).slice(0, 10)); });
    GSP.store.set('eval.' + t.id, Date.now());
    S = {t: t, b: b, mode: 'eval', file: file, i: 0, journal: [], debut: Date.now(), sorties: 0, dehors: false};
    document.body.classList.add('eval-on');
    S.timer = setInterval(tick, 250);
    vueQuestion();
    top();
  }
  function tick() {
    if (!evalActive() || S.pause || S.qIdx !== S.i) return;
    var rq = Math.max(0, (S.qFin - Date.now()) / 1000), bar = document.getElementById('qbar'), el = document.getElementById('timer');
    if (bar) { bar.style.width = (100 * rq / S.qDur) + '%'; bar.classList.toggle('low', rq < 10); }
    if (el) { el.textContent = Math.ceil(rq) + ' s'; el.classList.toggle('low', rq < 10); }
    if (rq <= 0) repondre(-1, 'temps');
  }
  function suiteEval() {
    S.i++;
    if (S.i >= S.file.length) return finEval('');
    if (S.pause) return vuePause();
    vueQuestion();
  }
  /* sortie de la page : la question en cours est perdue ; à la troisième sortie, l'évaluation s'arrête */
  function sortie() {
    if (!evalActive() || S.dehors) return;
    S.dehors = true; S.sorties++;
    if (S.sorties >= MAX_SORTIES) { if (S.qIdx === S.i) repondre(-1, 'sortie'); if (!S.clos) finEval('sorties'); return; }
    S.pause = true;
    if (S.qIdx === S.i) repondre(-1, 'sortie'); else vuePause();
  }
  function retour() { S.dehors = false; }
  function vuePause() {
    app.innerHTML = '<div class="stage"><div class="panel"><h2>Vous avez quitté la page</h2>' +
      '<p class="lead" style="margin-top:12px">La question en cours est comptée comme fausse. Sorties : <b>' + S.sorties + ' sur ' + MAX_SORTIES + '</b>.</p>' +
      '<p>À la troisième sortie, l’évaluation s’arrête et ne donne pas droit à l’attestation. Le temps de la question suivante démarre quand vous reprenez.</p>' +
      '<div class="btns" style="margin-top:20px"><button class="btn gold" id="reprendre">Reprendre l’évaluation</button></div></div>' +
      '<aside></aside></div>';
    document.getElementById('reprendre').onclick = function () { S.pause = false; vueQuestion(); };
  }
  document.addEventListener('visibilitychange', function () { document.hidden ? sortie() : retour(); });
  window.addEventListener('blur', sortie);
  window.addEventListener('focus', retour);
  ['copy', 'cut', 'paste', 'contextmenu', 'dragstart', 'selectstart', 'drop'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (!evalActive() || !app.contains(e.target)) return;
      if (ev === 'selectstart' && e.target.closest && e.target.closest('input')) return;
      e.preventDefault();
    });
  });

  function finEval(raison) {
    if (S.clos) return;
    S.clos = true; S.pause = false; clearInterval(S.timer); S.timer = null;
    document.body.classList.remove('eval-on');
    var t = S.t, par = [0, 0, 0, 0], total = 0;
    S.journal.forEach(function (j) { if (j.ok) { par[j.q.niveau - 1]++; total++; } });
    var p = 0; for (var L = 0; L < 4; L++) { if (par[L] >= 7) p++; else break; }
    var niv = niveauDe(p), bil = bilanAspects(t, S.journal);
    var duree = Math.max(1, Math.round((Date.now() - S.debut) / 60000));
    S.res = {id: t.id, nom: t.nom, code3: t.code, niv: niv, score: total, par: par, date: new Date(), sorties: S.sorties, duree: duree};
    if (raison === 'sorties') {
      app.innerHTML = '<div class="stage"><div class="panel"><h2>Évaluation interrompue</h2>' +
        '<p class="lead" style="margin-top:12px">Vous avez quitté la page ' + MAX_SORTIES + ' fois : cette tentative ne donne pas droit à l’attestation.</p>' +
        '<p>Vous pourrez repasser l’évaluation ' + h(t.nom) + ' le ' + heure(GSP.store.get('eval.' + t.id) + ATTENTE) + '. Prévoyez alors une demi-heure au calme, autres applications fermées.</p>' +
        '<div class="btns" style="margin-top:20px"><a class="btn line" href="tests.html#' + esc(t.id) + '">Repasser le test de niveau</a></div></div>' +
        '<aside><div class="stack">' + GSP.stack(NIV, [0, 0, 0, 0]) + '</div></aside></div>';
      return top();
    }
    app.innerHTML = '<div class="stage"><div class="panel">' +
      (raison === 'temps' ? '<p class="small"><b>Le temps est écoulé.</b> Les questions sans réponse comptent comme fausses.</p>' : '') +
      '<p class="muted small">Évaluation ' + h(t.nom) + ' · ' + dateFr(S.res.date) + ' · ' + duree + ' min' + (S.sorties ? ' · ' + S.sorties + ' sortie' + (S.sorties > 1 ? 's' : '') + ' de la page' : '') + '</p>' +
      '<div class="lvl"><strong>' + NIV[niv] + '</strong><span class="muted">' + total + ' bonnes réponses sur 40</span></div>' +
      '<table class="steps" style="margin:10px 0 22px"><tbody>' + par.map(function (v, k) { return '<tr><td>Palier ' + (k + 1) + ' : ' + PALIERS[k] + '</td><td>' + v + ' / 10</td></tr>'; }).join('') + '</tbody></table>' +
      '<h3 style="margin-bottom:10px">Aspects</h3>' + listeAspects(bil, niv < 3) +
      (niv < 3 ? '<div class="reco"><p><b>Votre attestation constatera ce niveau ; une formation le fera progresser.</b> Nous vous conseillons la formation ' + h(t.nom) + ' en ' + (niv === 0 ? FORM_LONGUE : FORM_ACC) + '.</p><a class="btn line" target="_blank" rel="noopener" href="' + GSP.wa('Bonjour GSP Lab, j’ai obtenu le niveau ' + NIV[niv] + ' à l’évaluation ' + t.nom + '. Je souhaite connaître le tarif et les dates de la formation.') + '">Demander le tarif et les dates</a></div>'
        : '<div class="reco"><p><b>Votre niveau ne justifie plus une formation.</b> Écrivez-nous si vous souhaitez participer aux études de GSP Lab.</p></div>') +
      '<div class="next"><h3>Demander mon attestation</h3><p style="margin-top:8px">Indiquez votre nom tel qu’il doit figurer sur l’attestation. Ces informations restent sur votre appareil jusqu’à ce que vous envoyiez vous-même votre demande.</p>' +
      '<form id="fa" class="form-grid" novalidate><div><label for="nom">Nom</label><input type="text" id="nom" autocomplete="family-name" required></div>' +
      '<div><label for="prenom">Prénom(s)</label><input type="text" id="prenom" autocomplete="given-name" required></div>' +
      '<div style="grid-column:1/-1"><button class="btn gold" type="submit">Préparer mon attestation</button></div></form></div>' +
      '</div><aside><div class="stack">' + GSP.stack(NIV, [0, 1, 2, 3].map(function (k) { return k < p ? 2 : 0; })) + '</div></aside></div>';
    document.getElementById('fa').onsubmit = function (e) {
      e.preventDefault();
      var nom = document.getElementById('nom').value.trim(), prenom = document.getElementById('prenom').value.trim();
      if (nom.length < 2 || prenom.length < 2) { document.getElementById('nom').focus(); return; }
      vueAttestation(nom.toUpperCase(), prenom);
    };
    top();
  }

  /* code de contrôle : vérifié par GSP Lab avant de délivrer l'attestation */
  function cyrb53(str, seed) {
    var h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (var i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  GSP.codeAttestation = function (nom, prenom, code3, niveau, score, d, sorties) {
    var ymd = String(d.getFullYear()).slice(2) + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
    var n = cyrb53([nom, prenom, code3, niveau, score, ymd, sorties || 0].join('|'), 2026), a = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', s = '';
    for (var i = 0; i < 7; i++) { s += a[n % 32]; n = Math.floor(n / 32); }
    return 'GSP-' + code3 + '-' + ymd + '-' + s;
  };
  function vueAttestation(nom, prenom) {
    var r = S.res, niveau = NIV[r.niv];
    var code = GSP.codeAttestation(nom, prenom, r.code3, niveau, r.score, r.date, r.sorties);
    var msg = 'Bonjour GSP Lab, je souhaite retirer mon attestation de niveau.\nNom : ' + nom + '\nPrénom(s) : ' + prenom + '\nTest : ' + r.nom + '\nNiveau : ' + niveau +
      '\nScore : ' + r.score + '/40\nDate : ' + dateCourte(r.date) + '\nDurée : ' + r.duree + ' min\nSorties de page : ' + r.sorties + '\nCode : ' + code + '\nJe règle les 1 000 FCFA selon les modalités que vous m’indiquerez.';
    app.innerHTML = '<div class="stage"><div>' +
      '<div class="attest"><div class="wm" aria-hidden="true">APERÇU</div>' +
      '<div><img src="assets/img/logo-couleur.svg" alt="GSP Lab"></div>' +
      '<div><h4>Attestation de niveau</h4><p style="margin:.8em 0 0">GSP Lab atteste que</p><p class="nm">' + h(prenom) + ' ' + h(nom) + '</p>' +
      '<p style="margin:0">a obtenu le niveau <b>' + niveau + '</b> en <b>' + h(r.nom) + '</b> à l’évaluation en ligne de 40 questions du ' + dateFr(r.date) + ', avec ' + r.score + ' bonnes réponses sur 40.</p></div>' +
      '<div class="af"><span>Code : ' + code + '<br>Évaluation en ligne ; ce document ne constitue pas une certification officielle.</span><span>Le Directeur général<br>GSP Lab, Abomey-Calavi</span></div></div>' +
      '<p class="small muted" style="margin-top:10px">Aperçu. L’attestation signée vous est remise par GSP Lab après vérification du code et règlement de 1 000 FCFA.</p></div>' +
      '<aside class="panel"><h3>Retirer mon attestation</h3><ol style="padding-left:1.2em"><li>Envoyez votre demande sur WhatsApp : le message est déjà rédigé.</li><li>GSP Lab vérifie votre code, peut vous poser quelques questions pour confirmer le niveau, et vous indique les modalités de règlement de 1 000 FCFA par Mobile Money.</li><li>Vous recevez votre attestation signée, ou vous la retirez au cabinet.</li></ol>' +
      '<div class="btns" style="margin:16px 0"><a class="btn gold" target="_blank" rel="noopener" href="' + GSP.wa(msg) + '">Envoyer ma demande sur WhatsApp</a></div>' +
      '<label for="msg">Ou copiez votre demande</label><textarea id="msg" class="copybox" readonly>' + esc(fr(msg)) + '</textarea>' +
      '<div class="btns" style="margin-top:10px"><button class="btn line" id="cp">Copier la demande</button></div>' +
      '<p class="small muted" style="margin-top:14px">Numéro WhatsApp de GSP Lab : 01 40 03 03 32</p></aside></div>';
    document.getElementById('cp').onclick = function () {
      var b = this, ta = document.getElementById('msg');
      (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(function () { b.textContent = 'Demande copiée'; }, function () { ta.select(); b.textContent = 'Sélectionnée : copiez-la'; });
    };
    top();
  }

  /* ---------- routage ---------- */
  function route() {
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    document.body.classList.remove('eval-on');
    var id = location.hash.slice(1), t = byId(id);
    t ? vueIntro(t) : vueChoix();
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', function (e) { if (S.mode === 'eval' && !S.clos) { e.preventDefault(); e.returnValue = ''; } });
  route();
})();
