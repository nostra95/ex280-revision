/* Application : routeur, rendu des pages, quiz, flashcards, recherche. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const strip = (h) => String(h).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const norm = (s) => strip(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const P = EX280.progress;
  const main = $('#main');
  let T; // terminal

  /* ===================== coloration ===================== */
  function highlight(code) {
    const diffMode = /^(\s*[-+]\s|@@|diff )/m.test(code) && /^\+/m.test(code);
    return code.split('\n').map((line) => {
      let l = esc(line);
      if (diffMode && /^\+/.test(line)) return `<span class="tok-add">${l}</span>`;
      if (diffMode && /^-/.test(line) && !/^- /.test(line)) return `<span class="tok-del">${l}</span>`;
      const ci = line.search(/(^|\s)#/);
      let comment = '';
      if (ci >= 0 && !/^\s*#!/.test(line)) { comment = `<span class="tok-c">${esc(line.slice(ci))}</span>`; l = esc(line.slice(0, ci)); }
      l = l.replace(/^(\s*)(\$|\[[^\]]+\]\$)(\s)/, '$1<span class="tok-p">$2</span>$3');
      l = l.replace(/(^|\s|\$\s|\|\s)(oc|kubectl|lab|git)(?=\s)/g, '$1<span class="tok-k">$2</span>');
      l = l.replace(/(\s)(--?[a-zA-Z][\w-]*)(?==|\s|$)/g, '$1<span class="tok-f">$2</span>');
      l = l.replace(/(&#39;|')([^']*)(')/g, '<span class="tok-s">$1$2$3</span>');
      if (/^\s*[\w.\/-]+:(\s|$)/.test(line) && !/^\s*(https?|\$)/.test(line)) l = l.replace(/^(\s*)([\w.\/-]+)(:)/, '$1<span class="tok-f">$2</span>$3');
      return l + comment;
    }).join('\n');
  }
  const singleCmd = (code) => { const c = code.trim(); return !c.includes('\n') ? c.replace(/^\$\s*/, '') : (/^(oc|kubectl)\b/.test(c) && c.split('\n').every((l, i, a) => i === a.length - 1 || /\\$/.test(l)) ? c.replace(/\\\n\s*/g, '') : null); };

  /* ===================== blocs de cours ===================== */
  function renderBlock(b) {
    switch (b.t) {
      case 'p': return `<p>${b.h}</p>`;
      case 'h': return `<h3>${b.h}</h3>`;
      case 'list': return `<ul>${b.items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
      case 'code': {
        const one = b.try ? singleCmd(b.code) : null;
        return `<div class="code">${b.title ? `<div class="code-title">${esc(b.title)}</div>` : ''}<div class="tools">${one ? `<button data-try="${esc(one)}">▶ terminal</button>` : ''}<button data-copy>copier</button></div><pre>${highlight(b.code)}</pre></div>`;
      }
      case 'try': return `<div class="try">${b.cmds.map((c) => `<button data-try="${esc(c)}" title="Envoyer dans le terminal">${esc(c)}</button>`).join('')}</div>`;
      case 'callout': return `<div class="callout ${b.kind || ''}"><div class="ct">${{ exam: '🎯 ', tip: '💡 ', warn: '⚠️ ', info: 'ℹ️ ' }[b.kind] || ''}${b.title || ''}</div>${b.h}</div>`;
      case 'table': return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${b.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      case 'diagram': return `<figure class="dia">${b.svg()}${b.caption ? `<figcaption>${b.caption}</figcaption>` : ''}</figure>`;
      case 'compare': return `<div class="compare">${[b.left, b.right].map((s) => `<div><h4>${s.title}</h4><ul>${s.items.map((i) => `<li>${i}</li>`).join('')}</ul></div>`).join('')}</div>`;
      case 'reveal': return `<div class="reveal"><div class="q">${b.q}</div><button data-reveal>Afficher la réponse</button><div class="a">✔ ${b.a}</div></div>`;
      default: return '';
    }
  }

  function commandCard(c, open) {
    return `<details class="cmd-card" id="cmd-${c.id}" ${open ? 'open' : ''}><summary><span class="cmd-name">${esc(c.cmd)}</span><span class="cmd-sum">${c.summary}</span><span class="cmd-cat">${esc(c.cat || '')}</span></summary><div class="cmd-body">
      <p><b>À quoi ça sert :</b> ${c.why}</p>
      <div class="code"><div class="code-title">Syntaxe</div><div class="tools"><button data-copy>copier</button></div><pre>${highlight(c.syntax)}</pre></div>
      ${c.options && c.options.length ? `<h5>Options utiles</h5><table class="tbl opt-tbl"><tbody>${c.options.map(([o, d]) => `<tr><td>${esc(o)}</td><td>${d}</td></tr>`).join('')}</tbody></table>` : ''}
      ${c.examples && c.examples.length ? `<h5>Exemples</h5>${c.examples.map(([e, d]) => `<div class="code">${d ? `<div class="code-title">${esc(d)}</div>` : ''}<div class="tools">${!e.includes('\n') ? `<button data-try="${esc(e)}">▶ terminal</button>` : ''}<button data-copy>copier</button></div><pre>${highlight(e)}</pre></div>`).join('')}` : ''}
      ${c.pitfalls ? `<div class="callout warn"><div class="ct">⚠️ Piège</div>${c.pitfalls}</div>` : ''}
      ${c.exam ? `<div class="callout exam"><div class="ct">🎯 Examen</div>${c.exam}</div>` : ''}
    </div></details>`;
  }

  /* ===================== sidebar ===================== */
  function renderSidebar(route) {
    const [page, chId] = route;
    const link = (href, label, active, extra = '') => `<a href="${href}" class="${active ? 'active' : ''}">${label}${extra}</a>`;
    let h = `<div class="nav-group nav">${link('#/', '<span class="num">⌂</span> Accueil', page === '')}${link('#/terminal', '<span class="num">&gt;_</span> Terminal & missions', page === 'terminal')}${link('#/commandes', '<span class="num">⌘</span> Toutes les commandes', page === 'commandes')}${link('#/quiz', '<span class="num">?</span> Quiz & examen blanc', page === 'quiz')}${link('#/flashcards', '<span class="num">⧉</span> Flashcards', page === 'flashcards')}</div>`;
    h += `<div class="nav-group nav"><div class="nav-title">Chapitres</div>`;
    for (const c of EX280.chapters) {
      const act = page === 'chapitre' && chId === c.id;
      h += link(`#/chapitre/${c.id}`, `<span class="num">${String(c.num).padStart(2, '0')}</span> ${esc(c.short || c.title)}`, act, c.status === 'partial' ? '<span class="badge">en cours</span>' : '');
      h += `<div class="mini-bar"><i style="width:${Math.round(P.chapterPct(c.id) * 100)}%"></i></div>`;
      if (act) for (const s of c.sections) h += `<a class="sub ${P.isRead(c.id, s.id) ? 'read' : ''}" href="#/chapitre/${c.id}/cours/${s.id}">${esc(s.title)}</a>`;
    }
    h += `</div><div class="nav-group nav"><div class="nav-title">À venir</div><a class="sub" style="padding-left:10px" href="#/a-venir">Chapitres suivants du cours…</a></div>`;
    $('#sidebar').innerHTML = h;
  }

  /* ===================== pages ===================== */
  function pageHome() {
    const chs = EX280.chapters;
    const secs = chs.reduce((n, c) => n + c.sections.length, 0);
    const read = chs.reduce((n, c) => n + c.sections.filter((s) => P.isRead(c.id, s.id)).length, 0);
    const cmds = chs.reduce((n, c) => n + c.commands.length, 0);
    const qs = chs.reduce((n, c) => n + c.quiz.length, 0);
    const ms = chs.flatMap((c) => c.missions);
    const msDone = ms.filter((m) => P.isMissionDone(m.id)).length;
    const scores = chs.map((c) => P.quiz(c.id)).filter(Boolean);
    const avg = scores.length ? Math.round((scores.reduce((a, q) => a + q.best, 0) / scores.length) * 100) + ' %' : '—';
    main.innerHTML = `
      <div class="hero"><h1>Mon référentiel EX280 🚀</h1><p>Résumé interactif de la formation <b>DO280 — Red Hat OpenShift Administration II</b> pour préparer la certification <b>EX280</b>. Cours avec schémas, fiches de commandes, terminal <code>oc</code> simulé avec missions guidées, quiz et flashcards.</p>
      <div class="quiz-actions"><a class="btn primary" href="#/chapitre/${(chs.find((c) => P.chapterPct(c.id) < 1) || chs[0]).id}">Continuer le cours</a><a class="btn" href="#/terminal">Ouvrir le terminal</a><a class="btn" href="#/quiz/exam">Examen blanc</a></div></div>
      <div class="stat-row">
        <div class="stat"><b>${read}/${secs}</b><span>sections lues</span></div>
        <div class="stat"><b>${cmds}</b><span>commandes expliquées</span></div>
        <div class="stat"><b>${avg}</b><span>meilleur score moyen (${qs} questions)</span></div>
        <div class="stat"><b>${msDone}/${ms.length}</b><span>missions terminal réussies</span></div>
      </div>
      <h2>Chapitres</h2>
      <div class="grid">${chs.map((c) => `<a class="card" href="#/chapitre/${c.id}"><span class="muted" style="font-family:var(--mono);font-size:13px">Chapitre ${c.num} ${c.status === 'partial' ? '<span class="pill">en cours</span>' : ''}</span><h3>${esc(c.title)}</h3><p>${esc(c.goal)}</p><div class="bar"><i style="width:${Math.round(P.chapterPct(c.id) * 100)}%"></i></div><div class="meta"><span>${c.sections.length} sections</span><span>${c.commands.length} commandes</span><span>${c.quiz.length} questions</span>${c.missions.length ? `<span>${c.missions.length} mission(s)</span>` : ''}</div></a>`).join('')}</div>
      <h2 style="margin-top:34px">Comment réviser avec ce site</h2>
      <div class="grid">
        <div class="card"><h3>1. Lis le cours</h3><p>Chaque section résume le support avec des schémas. Coche « lu » à la fin de chaque section.</p></div>
        <div class="card"><h3>2. Tape les commandes</h3><p>Les boutons <b style="color:var(--ok)">▶</b> envoient une commande dans le terminal (raccourci <kbd>Ctrl</kbd>+<kbd>&#96;</kbd>). Appuie sur Entrée pour l'exécuter.</p></div>
        <div class="card"><h3>3. Fais les missions</h3><p>Les missions reprennent les exercices guidés et vérifient automatiquement chaque étape.</p></div>
        <div class="card"><h3>4. Teste-toi</h3><p>Quiz par chapitre (QCM + « tape la commande »), examen blanc aléatoire et flashcards.</p></div>
      </div>
      <p class="muted" style="margin-top:30px;font-size:13px">Progression enregistrée dans ce navigateur. <a href="#" data-reset-progress>Réinitialiser ma progression</a></p>`;
  }

  function pageChapter(id, tab = 'cours', anchor) {
    const c = EX280.chapter(id);
    if (!c) return pageNotFound();
    const tabs = [['cours', 'Cours'], ['commandes', `Commandes (${c.commands.length})`], ['quiz', `Quiz (${c.quiz.length})`], ['missions', `Missions (${c.missions.length})`]];
    let body = '';
    if (tab === 'cours') {
      body = c.sections.map((s) => `<section class="section content" id="s-${s.id}"><h2>${esc(s.title)}<button class="read-toggle ${P.isRead(c.id, s.id) ? 'on' : ''}" data-read="${c.id}/${s.id}">${P.isRead(c.id, s.id) ? '✓ lu' : 'marquer comme lu'}</button></h2>${s.blocks.map(renderBlock).join('')}</section>`).join('');
      if (c.pending) body += `<div class="callout info"><div class="ct">ℹ️ Chapitre en cours</div>${c.pending}</div>`;
      const idx = EX280.chapters.indexOf(c);
      const next = EX280.chapters[idx + 1];
      body += `<div class="quiz-actions"><a class="btn primary" href="#/chapitre/${c.id}/quiz">Passer le quiz du chapitre</a>${next ? `<a class="btn" href="#/chapitre/${next.id}">Chapitre suivant →</a>` : ''}</div>`;
    } else if (tab === 'commandes') {
      body = c.commands.map((x) => commandCard(x)).join('') || '<p class="muted">Pas de commande dans ce chapitre.</p>';
    } else if (tab === 'quiz') {
      body = '<div id="quiz"></div>';
    } else if (tab === 'missions') {
      body = c.missions.length ? `<div class="grid">${c.missions.map((m) => `<div class="card"><h3>${P.isMissionDone(m.id) ? '✅ ' : ''}${esc(m.title)}</h3><p>${m.intro}</p><p><b>${m.steps.length} étapes</b></p><div class="quiz-actions"><button class="btn primary" data-mission="${m.id}">Démarrer dans le terminal</button></div></div>`).join('')}</div>` : '<p class="muted">Pas encore de mission pour ce chapitre.</p>';
    }
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Chapitre ${c.num}${c.status === 'partial' ? ' · <span class="pill">en cours</span>' : ''}</div><h1>${esc(c.title)}</h1><p>${esc(c.goal)}</p></div>
      <nav class="tabs">${tabs.map(([k, l]) => `<a href="#/chapitre/${c.id}/${k}" class="${tab === k ? 'active' : ''}">${l}</a>`).join('')}</nav>${body}`;
    if (tab === 'quiz') runQuiz($('#quiz'), c.quiz, c.id);
    if (anchor) { const el = $('#s-' + anchor) || $('#cmd-' + anchor); if (el) { if (el.tagName === 'DETAILS') el.open = true; setTimeout(() => el.scrollIntoView({ behavior: 'instant', block: 'start' }), 0); } }
    else window.scrollTo(0, 0);
  }

  function pageCommands(q = '') {
    let filt = 'all';
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Antisèche</div><h1>Toutes les commandes</h1><p>Chaque commande avec son rôle, sa syntaxe, ses options et des exemples. Clique pour déplier.</p></div>
      <div class="filters"><input id="cmdq" placeholder="Filtrer (ex. apply, kustomize, secret…)" value="${esc(q)}"> <button class="chip on" data-f="all">Tous</button>${EX280.chapters.filter((c) => c.commands.length).map((c) => `<button class="chip" data-f="${c.id}">Ch. ${c.num}</button>`).join('')} <button class="chip" data-expand>Tout déplier</button></div>
      <div id="cmdlist"></div>`;
    const draw = () => {
      const qq = norm($('#cmdq').value);
      const list = EX280.chapters.filter((c) => filt === 'all' || c.id === filt).flatMap((c) => c.commands.map((x) => ({ ...x, ch: c })));
      const shown = list.filter((x) => !qq || norm(x.cmd + ' ' + x.summary + ' ' + x.why + ' ' + (x.options || []).flat().join(' ') + ' ' + x.cat).includes(qq));
      $('#cmdlist').innerHTML = shown.map((x) => commandCard(x, !!qq && shown.length <= 3)).join('') || '<p class="muted">Aucune commande ne correspond.</p>';
    };
    $('#cmdq').addEventListener('input', draw);
    $$('[data-f]').forEach((b) => b.addEventListener('click', () => { filt = b.dataset.f; $$('[data-f]').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
    $('[data-expand]').addEventListener('click', () => $$('#cmdlist details').forEach((d) => (d.open = true)));
    draw();
  }

  function pageQuizHome(key) {
    if (key) {
      if (key === 'exam') {
        const pool = EX280.chapters.flatMap((c) => c.quiz.map((q) => ({ ...q, ch: c.num })));
        const qs = shuffle(pool).slice(0, Math.min(20, pool.length));
        main.innerHTML = `<div class="chapter-head"><div class="kicker">Examen blanc</div><h1>${qs.length} questions aléatoires</h1><p>Toutes les questions des chapitres déjà vus, mélangées.</p></div><div id="quiz"></div>`;
        return runQuiz($('#quiz'), qs, 'exam');
      }
      return pageChapter(key, 'quiz');
    }
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Auto-évaluation</div><h1>Quiz & examen blanc</h1><p>QCM et questions « tape la commande ». Ton meilleur score est conservé.</p></div>
      <div class="grid"><a class="card" href="#/quiz/exam"><h3>🎓 Examen blanc</h3><p>20 questions aléatoires de tous les chapitres.</p><div class="meta">${P.quiz('exam') ? `meilleur score : ${Math.round(P.quiz('exam').best * 100)} %` : 'jamais passé'}</div></a>
      ${EX280.chapters.filter((c) => c.quiz.length).map((c) => `<a class="card" href="#/chapitre/${c.id}/quiz"><h3>Ch. ${c.num} — ${esc(c.short || c.title)}</h3><p>${c.quiz.length} questions</p><div class="meta">${P.quiz(c.id) ? `meilleur score : ${Math.round(P.quiz(c.id).best * 100)} %` : 'jamais passé'}</div></a>`).join('')}</div>`;
  }

  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ===================== moteur de quiz ===================== */
  function normCmd(s) { return s.trim().replace(/^\$\s*/, '').replace(/\s+/g, ' ').replace(/\s*\|\s*/g, ' | '); }
  function runQuiz(box, questions, key) {
    let i = 0, score = 0;
    const qs = shuffle(questions).map((q) => (q.type === 'mcq' ? shuffleChoices(q) : q));
    function shuffleChoices(q) {
      const idx = shuffle(q.choices.map((_, k) => k));
      return { ...q, choices: idx.map((k) => q.choices[k]), answer: idx.indexOf(q.answer) };
    }
    const show = () => {
      if (i >= qs.length) return end();
      const q = qs[i];
      box.innerHTML = `<div class="quiz-box"><div class="quiz-top"><span>Question ${i + 1} / ${qs.length}${q.ch !== undefined ? ` · ch. ${q.ch}` : ''}</span><span>Score : ${score}</span></div>
        <div class="bar" style="margin-bottom:14px"><i style="width:${(i / qs.length) * 100}%"></i></div>
        <div class="quiz-q">${q.type === 'cmd' ? '⌨️ ' : ''}${q.q}</div>
        ${q.type === 'mcq' ? `<div class="choices">${q.choices.map((c, k) => `<button class="choice" data-k="${k}">${esc(c)}</button>`).join('')}</div>` : `<div class="cmd-input"><span>[student@workstation ~]$</span><input id="qin" autocomplete="off" spellcheck="false" placeholder="tape la commande puis Entrée"></div>`}
        <div class="feedback" id="fb"></div>
        <div class="quiz-actions">${q.type === 'cmd' ? '<button class="btn primary" id="qok">Valider</button><button class="btn ghost" id="qgive">Voir la réponse</button>' : ''}<button class="btn" id="qnext" style="display:none">Question suivante →</button></div></div>`;
      const fb = $('#fb', box);
      const next = $('#qnext', box);
      const reveal = (ok, extra) => {
        if (ok) score++;
        fb.className = 'feedback show ' + (ok ? 'ok' : 'ko');
        fb.innerHTML = `<b>${ok ? '✔ Correct !' : '✘ Pas tout à fait.'}</b>${extra || ''}${q.explain ? `<div style="margin-top:6px">${q.explain.replace(/\n/g, '<br>')}</div>` : ''}`;
        next.style.display = '';
        $$('#qok,#qgive', box).forEach((b) => (b.style.display = 'none'));
        next.focus();
      };
      next.addEventListener('click', () => { i++; show(); });
      if (q.type === 'mcq') {
        $$('.choice', box).forEach((b) => b.addEventListener('click', () => {
          const k = +b.dataset.k;
          $$('.choice', box).forEach((x) => { x.disabled = true; if (+x.dataset.k === q.answer) x.classList.add('right'); });
          if (k !== q.answer) b.classList.add('wrong');
          reveal(k === q.answer);
        }));
      } else {
        const inp = $('#qin', box);
        inp.focus();
        const check = () => {
          const v = normCmd(inp.value);
          if (!v) return;
          const ok = q.answers.some((a) => normCmd(a) === v) || (q.match || []).some((r) => new RegExp(r).test(v));
          inp.disabled = true;
          reveal(ok, `<div style="margin-top:6px">Réponse attendue : <code>${esc(q.answers[0])}</code></div>`);
        };
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
        $('#qok', box).addEventListener('click', check);
        $('#qgive', box).addEventListener('click', () => { inp.disabled = true; reveal(false, `<div style="margin-top:6px">Réponse : <code>${esc(q.answers[0])}</code></div>`); });
      }
    };
    const end = () => {
      const pct = qs.length ? score / qs.length : 0;
      P.quizScore(key, pct);
      box.innerHTML = `<div class="quiz-box"><div class="muted">Résultat</div><div class="score-big">${Math.round(pct * 100)} %</div><p>${score} bonne(s) réponse(s) sur ${qs.length}. ${pct >= 0.8 ? '🔥 Excellent, tu maîtrises !' : pct >= 0.6 ? '👍 Pas mal, revois les points ratés.' : '📚 Relis le cours et réessaie.'}</p><div class="quiz-actions"><button class="btn primary" id="again">Recommencer</button><a class="btn" href="#/flashcards">Flashcards</a><a class="btn" href="#/terminal">Pratiquer dans le terminal</a></div></div>`;
      $('#again', box).addEventListener('click', () => runQuiz(box, questions, key));
      renderSidebar(currentRoute());
    };
    show();
  }

  /* ===================== flashcards ===================== */
  function pageFlashcards() {
    let filt = 'all', onlyAgain = false;
    const deckAll = EX280.chapters.flatMap((c) => [
      ...c.commands.map((x) => ({ key: 'cmd:' + x.id, ch: c, front: x.summary, back: `${esc(x.cmd)}<div style="font-size:13px;color:var(--muted);margin-top:8px;font-family:var(--mono)">${esc(x.syntax)}</div>`, tag: 'Commande' })),
      ...c.flashcards.map(([f, b], k) => ({ key: `fc:${c.id}:${k}`, ch: c, front: f, back: b, tag: 'Notion' })),
    ]);
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Mémorisation</div><h1>Flashcards</h1><p>Lis la question, essaie de répondre de tête, puis retourne la carte (clic ou <kbd>Espace</kbd>). <kbd>←</kbd> à revoir · <kbd>→</kbd> je savais.</p></div>
      <div class="filters"><button class="chip on" data-f="all">Tous</button>${EX280.chapters.map((c) => `<button class="chip" data-f="${c.id}">Ch. ${c.num}</button>`).join('')}<button class="chip" data-again>Seulement « à revoir »</button></div><div id="fc"></div>`;
    let deck = [], i = 0;
    const build = () => { deck = shuffle(deckAll.filter((d) => (filt === 'all' || d.ch.id === filt) && (!onlyAgain || P.card(d.key) === 'again'))); i = 0; draw(); };
    const draw = () => {
      const box = $('#fc');
      if (!deck.length) { box.innerHTML = '<p class="muted">Aucune carte ici. 🎉</p>'; return; }
      if (i >= deck.length) { const known = deck.filter((d) => P.card(d.key) === 'known').length; box.innerHTML = `<div class="quiz-box"><div class="score-big">${known}/${deck.length}</div><p>cartes connues dans ce paquet.</p><div class="quiz-actions"><button class="btn primary" id="fcr">Rejouer le paquet</button></div></div>`; $('#fcr').addEventListener('click', build); return; }
      const d = deck[i];
      const st = P.card(d.key);
      box.innerHTML = `<div class="muted" style="font-size:13px">Carte ${i + 1}/${deck.length} · Ch. ${d.ch.num} · ${d.tag}${st ? ` · <span class="pill ${st === 'known' ? 'ok' : ''}">${st === 'known' ? 'connue' : 'à revoir'}</span>` : ''}</div>
        <div class="flash-wrap"><div class="flash" id="card"><div class="face front"><small>${d.tag === 'Commande' ? 'Quelle commande pour…' : 'Question'}</small>${d.front}</div><div class="face back"><small>Réponse</small>${d.back}</div></div></div>
        <div class="quiz-actions"><button class="btn" id="fa">← À revoir</button><button class="btn" id="ff">Retourner</button><button class="btn primary" id="fk">Je savais →</button></div>`;
      const card = $('#card');
      card.addEventListener('click', () => card.classList.toggle('flipped'));
      $('#ff').addEventListener('click', () => card.classList.toggle('flipped'));
      $('#fa').addEventListener('click', () => { P.setCard(d.key, 'again'); i++; draw(); });
      $('#fk').addEventListener('click', () => { P.setCard(d.key, 'known'); i++; draw(); });
    };
    $$('[data-f]').forEach((b) => b.addEventListener('click', () => { filt = b.dataset.f; $$('[data-f]').forEach((x) => x.classList.toggle('on', x === b)); build(); }));
    $('[data-again]').addEventListener('click', (e) => { onlyAgain = !onlyAgain; e.target.classList.toggle('on', onlyAgain); build(); });
    keyHandler = (e) => {
      if (!$('#card') || e.target.tagName === 'INPUT') return;
      if (e.key === ' ') { e.preventDefault(); $('#card').classList.toggle('flipped'); }
      if (e.key === 'ArrowRight') $('#fk').click();
      if (e.key === 'ArrowLeft') $('#fa').click();
    };
    build();
  }
  let keyHandler = null;
  document.addEventListener('keydown', (e) => { if (keyHandler && location.hash.startsWith('#/flashcards') && !e.target.closest('.terminal')) keyHandler(e); });

  function pageTerminal() {
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Pratique</div><h1>Terminal & missions</h1><p>Un environnement <code>oc</code> simulé avec les fichiers des exercices du cours. Choisis une mission à droite ou pratique librement. <span class="muted">Astuce : <code>vi fichier.yaml</code> ouvre un éditeur.</span></p></div><div class="term-page" id="termpage"></div>`;
    $('#termpage').appendChild(T.el);
    T.togglePanel(true);
    T.focus();
  }

  function pageUpcoming() {
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Feuille de route</div><h1>Chapitres à venir</h1><p>Ce référentiel grandit au fil de ta formation : chaque nouveau support de cours devient un chapitre.</p></div>
      <div class="callout info"><div class="ct">ℹ️ Objectifs restants du cours DO280</div><ul><li>Fin du chapitre 2 : charts <b>Helm</b></li><li>Authentification et autorisations (OAuth, htpasswd, LDAP, RBAC)</li><li>Sécurité réseau : NetworkPolicies, TLS, routes sécurisées</li><li>Exposition d'applications non HTTP (services LoadBalancer, MetalLB), réseaux multiples (Multus)</li><li>Quotas, limites, modèles de projet, self-service</li><li>Opérateurs (OLM) et mises à jour du cluster</li></ul></div>`;
  }
  function pageNotFound() { main.innerHTML = '<h1>Page introuvable</h1><p><a href="#/">Retour à l’accueil</a></p>'; }

  /* ===================== routeur ===================== */
  const currentRoute = () => location.hash.replace(/^#\/?/, '').split('/');
  function route() {
    keyHandler = null;
    const r = currentRoute();
    const [page, a, b, c] = r;
    document.body.classList.remove('nav-open');
    if (page !== 'terminal' && T && T.el.parentElement && T.el.parentElement.id === 'termpage') { $('#dockbody').appendChild(T.el); T.togglePanel(false); }
    if (page === 'terminal') document.body.classList.remove('dock-open');
    renderSidebar(r);
    switch (page) {
      case '': pageHome(); break;
      case 'chapitre': pageChapter(a, b || 'cours', c); break;
      case 'commandes': pageCommands(a ? decodeURIComponent(a) : ''); break;
      case 'quiz': pageQuizHome(a); break;
      case 'flashcards': pageFlashcards(); break;
      case 'terminal': pageTerminal(); break;
      case 'a-venir': pageUpcoming(); break;
      default: pageNotFound();
    }
    if (page !== 'chapitre' || !c) window.scrollTo(0, 0);
  }

  /* ===================== dock terminal ===================== */
  function openDock(focus = true) {
    if (location.hash.startsWith('#/terminal')) { T.focus(); return; }
    if (T.el.parentElement !== $('#dockbody')) $('#dockbody').appendChild(T.el);
    document.body.classList.add('dock-open');
    if (focus) T.focus();
  }
  function toggleDock() { if (document.body.classList.contains('dock-open')) document.body.classList.remove('dock-open'); else openDock(); }

  /* ===================== recherche ===================== */
  function buildIndex() {
    const idx = [];
    for (const c of EX280.chapters) {
      for (const s of c.sections) idx.push({ k: `Ch. ${c.num} · cours`, t: s.title, href: `#/chapitre/${c.id}/cours/${s.id}`, text: norm(s.title + ' ' + s.blocks.map((b) => [b.h, b.code, b.q, b.a, b.title, (b.items || []).join(' '), (b.rows || []).flat().join(' '), (b.cmds || []).join(' ')].filter(Boolean).join(' ')).join(' ')) });
      for (const x of c.commands) idx.push({ k: `Ch. ${c.num} · commande`, t: `${x.cmd} — ${strip(x.summary)}`, href: `#/chapitre/${c.id}/commandes/${x.id}`, text: norm(x.cmd + ' ' + x.summary + ' ' + x.why + ' ' + x.syntax), cmd: norm(x.cmd) });
    }
    return idx;
  }
  function setupSearch() {
    const idx = buildIndex();
    const inp = $('#search'), res = $('#search-res');
    let sel = 0, hits = [];
    const draw = () => {
      const q = norm(inp.value.trim());
      if (!q) { res.classList.remove('open'); return; }
      const words = q.split(/\s+/);
      hits = idx.map((e) => ({ e, s: words.every((w) => e.text.includes(w)) ? (e.cmd && e.cmd.includes(q) ? 3 : norm(e.t).includes(q) ? 2 : 1) : 0 })).filter((h) => h.s).sort((a, b) => b.s - a.s).slice(0, 12).map((h) => h.e);
      sel = 0;
      res.innerHTML = hits.length ? hits.map((h, i) => `<a href="${h.href}" class="${i === 0 ? 'sel' : ''}"><div class="k">${h.k}</div>${esc(h.t)}</a>`).join('') : '<a class="muted">Aucun résultat</a>';
      res.classList.add('open');
    };
    inp.addEventListener('input', draw);
    inp.addEventListener('focus', draw);
    inp.addEventListener('keydown', (e) => {
      const links = $$('a', res);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length; links.forEach((l, i) => l.classList.toggle('sel', i === sel)); }
      if (e.key === 'Enter' && hits[sel]) { location.hash = hits[sel].href; inp.blur(); res.classList.remove('open'); }
      if (e.key === 'Escape') { inp.blur(); res.classList.remove('open'); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.search')) res.classList.remove('open'); else if (e.target.closest('#search-res a')) res.classList.remove('open'); });
  }

  /* ===================== événements globaux ===================== */
  function setupGlobal() {
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-try],[data-copy],[data-reveal],[data-read],[data-mission],[data-reset-progress]');
      if (!t) return;
      if (t.dataset.try !== undefined) { openDock(); T.type(t.dataset.try); EX280.toast('Commande prête : appuie sur Entrée dans le terminal'); }
      else if (t.dataset.copy !== undefined) {
        const pre = t.closest('.code').querySelector('pre');
        const txt = pre.innerText.split('\n').filter((l) => !/^\s*\.\.\./.test(l)).join('\n');
        navigator.clipboard && navigator.clipboard.writeText(txt).then(() => EX280.toast('Copié ✔'));
      } else if (t.dataset.reveal !== undefined) t.closest('.reveal').classList.add('open');
      else if (t.dataset.read) {
        const [ch, s] = t.dataset.read.split('/');
        const v = !P.isRead(ch, s); P.setRead(ch, s, v);
        t.classList.toggle('on', v); t.textContent = v ? '✓ lu' : 'marquer comme lu';
        renderSidebar(currentRoute());
      } else if (t.dataset.mission) { openDock(); T.togglePanel(true); T.startMission(t.dataset.mission); }
      else if (t.dataset.resetProgress !== undefined) {
        e.preventDefault();
        if (t.dataset.armed) { P.reset(); EX280.toast('Progression réinitialisée'); route(); }
        else { t.dataset.armed = '1'; t.textContent = 'Clique encore pour confirmer'; }
      }
    });
    $('#btn-term').addEventListener('click', toggleDock);
    $('#dock-close').addEventListener('click', () => document.body.classList.remove('dock-open'));
    $('#dock-missions').addEventListener('click', () => T.togglePanel());
    $('#dock-full').addEventListener('click', () => { location.hash = '#/terminal'; });
    $('#dock-clear').addEventListener('click', () => { T.out.innerHTML = ''; T.focus(); });
    $('#menu-btn').addEventListener('click', () => document.body.classList.toggle('nav-open'));
    $('#btn-theme').addEventListener('click', () => {
      const n = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = n; localStorage.setItem('ex280.theme', n);
    });
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && (e.key === '`' || e.code === 'Backquote')) { e.preventDefault(); toggleDock(); }
      if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#search').focus(); }
    });
    // redimensionner le dock
    const bar = $('#dock-bar'), dock = $('#dock');
    bar.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      const move = (ev) => { const h = Math.min(window.innerHeight - 80, Math.max(140, window.innerHeight - ev.clientY)); dock.style.height = h + 'px'; };
      const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); };
      document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    });
    document.addEventListener('term:ran', () => { if (!location.hash.startsWith('#/terminal')) return; renderSidebar(currentRoute()); });
  }

  /* ===================== démarrage ===================== */
  document.documentElement.dataset.theme = localStorage.getItem('ex280.theme') || 'dark';
  T = new EX280Terminal();
  $('#dockbody').appendChild(T.el);
  window.addEventListener('hashchange', route);
  setupGlobal();
  setupSearch();
  route();
})();
