/* Application : onglets (parcours), routeur, rendu des pages, quiz, flashcards, recherche. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const strip = (h) => String(h).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const norm = (s) => strip(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const P = EX280.progress;
  const main = $('#main');

  /* ===================== parcours (onglets) ===================== */
  const UI = {
    openshift: {
      home: '#/openshift', title: 'Mon référentiel EX280 🚀', prompt: '[student@workstation ~]$', dock: 'student@workstation — simulateur oc',
      intro: 'Résumé interactif de la formation <b>DO280 — Red Hat OpenShift Administration II</b> pour préparer la certification <b>EX280</b>. Cours avec schémas, fiches de commandes, terminal <code>oc</code> simulé avec missions guidées, quiz et flashcards.',
      cmdLabel: 'Commandes', cmdAll: 'Toutes les commandes', termLabel: 'Terminal & missions',
      termIntro: 'Un environnement <code>oc</code> simulé avec les fichiers des exercices du cours. Choisis une mission à droite ou pratique librement. <span class="muted">Astuce : <code>vi fichier.yaml</code> ouvre un éditeur.</span>',
      chapterWord: 'Chapitre', upcoming: true,
    },
    docker: {
      home: '#/docker', title: 'Parcours Docker 🐳', prompt: 'student@devbox:~$', dock: 'student@devbox — simulateur docker',
      intro: 'Apprends Docker de zéro jusqu’à un niveau pro : conteneurs, images, <code>Dockerfile</code>, volumes, réseaux, registres et <b>Docker Compose</b>. Chaque notion se pratique dans un <b>terminal docker simulé</b> avec des missions vérifiées automatiquement.',
      cmdLabel: 'Commandes', cmdAll: 'Toutes les commandes', termLabel: 'Terminal & missions',
      termIntro: 'Un moteur Docker simulé : <code>docker run</code>, <code>build</code>, volumes, réseaux et <code>docker compose</code>. Les projets d’exemple sont dans <code>~/docker-labs</code>. <span class="muted">Astuce : <code>vi Dockerfile</code> ouvre un éditeur.</span>',
      chapterWord: 'Étape',
    },
    python: {
      home: '#/python', title: 'Parcours Python 🐍', prompt: '>>>', dock: 'Python 3.12 — console interactive (Pyodide)',
      intro: 'Du tout premier <code>print()</code> jusqu’à l’<b>intelligence artificielle</b> : bases, structures de données, fonctions, objets, puis NumPy, Pandas, Matplotlib, scikit-learn et réseaux de neurones. Le code est du <b>vrai Python</b> exécuté dans ton navigateur : modifie les cellules, lance-les, et valide les exercices auto-corrigés.',
      cmdLabel: 'Fiches', cmdAll: 'Toutes les fiches syntaxe', termLabel: 'Console Python',
      termIntro: 'Une vraie console Python 3.12 dans ton navigateur (Pyodide). Les variables sont partagées avec les cellules du cours. <span class="muted">Les bibliothèques (numpy, pandas, matplotlib, scikit-learn) se chargent automatiquement au premier <code>import</code>.</span>',
      chapterWord: 'Module',
    },
  };
  let TR = localStorage.getItem('ex280.track') || 'openshift';
  if (!UI[TR]) TR = 'openshift';
  const L = (path = '') => `#/${TR}${path ? '/' + path : ''}`;
  const chs = () => EX280.chaptersOf(TR);
  const examKey = () => (TR === 'openshift' ? 'exam' : 'exam-' + TR);

  /* Un terminal par parcours, créé à la demande */
  const terms = {};
  let T;
  function termFor(tr) {
    if (!terms[tr]) terms[tr] = tr === 'python' ? new PyConsole() : new EX280Terminal(tr);
    return terms[tr];
  }

  function applyTrack(tr) {
    const changed = tr !== TR || !T;
    TR = tr;
    localStorage.setItem('ex280.track', tr);
    const t = EX280.track(tr);
    document.documentElement.dataset.track = tr;
    $('#brand').href = L();
    $('#brand-logo').src = t.icon;
    $('#brand-name').textContent = tr === 'openshift' ? 'EX280' : t.short;
    $('#brand-sub').textContent = tr === 'openshift' ? '· référentiel OpenShift' : tr === 'docker' ? '· parcours conteneurs' : '· du débutant à l’IA';
    $('#fav').href = t.icon;
    document.title = { openshift: 'EX280 · Référentiel de révision OpenShift', docker: 'Docker · Parcours interactif', python: 'Python · Du débutant à l’IA' }[tr];
    $$('#tracks a').forEach((a) => a.classList.toggle('active', a.dataset.track === tr));
    $('#dock-title').textContent = UI[tr].dock;
    $('#dock-missions').textContent = tr === 'python' ? '📋 Aide' : '🎯 Missions';
    $('#dock-viz').style.display = tr === 'python' ? 'none' : '';
    $('#search').placeholder = tr === 'python' ? 'Rechercher une notion, une fonction…  ( / )' : 'Rechercher une commande, une notion…  ( / )';
    if (changed) {
      const wasOpen = document.body.classList.contains('dock-open');
      if (T && T.el.parentElement) T.el.remove();
      T = termFor(tr);
      if (T.el.parentElement !== $('#dockbody')) $('#dockbody').appendChild(T.el);
      if (!wasOpen) document.body.classList.remove('dock-open');
      searchIdx = null;
    }
  }

  /* ===================== coloration ===================== */
  const DOCKERFILE = /^(\s*)(FROM|RUN|CMD|ENTRYPOINT|COPY|ADD|WORKDIR|ENV|ARG|EXPOSE|USER|VOLUME|LABEL|HEALTHCHECK|SHELL|STOPSIGNAL|ONBUILD)(\s)/;
  function highlight(code, lang) {
    if (lang === 'py') return highlightPy(code);
    const diffMode = /^(\s*[-+]\s|@@|diff )/m.test(code) && /^\+/m.test(code);
    return code.split('\n').map((line) => {
      let l = esc(line);
      if (diffMode && /^\+/.test(line)) return `<span class="tok-add">${l}</span>`;
      if (diffMode && /^-/.test(line) && !/^- /.test(line)) return `<span class="tok-del">${l}</span>`;
      const ci = line.search(/(^|\s)#/);
      let comment = '';
      if (ci >= 0 && !/^\s*#!/.test(line)) { comment = `<span class="tok-c">${esc(line.slice(ci))}</span>`; l = esc(line.slice(0, ci)); }
      if (DOCKERFILE.test(line)) return l.replace(DOCKERFILE, '$1<span class="tok-k">$2</span>$3') + comment;
      l = l.replace(/^(\s*)(\$|\[[^\]]+\]\$|[\w-]+@[\w-]+:[^$]*\$)(\s)/, '$1<span class="tok-p">$2</span>$3');
      l = l.replace(/(^|\s|\$\s|\|\s|&amp;&amp;\s)(oc|kubectl|lab|git|docker|podman|curl|helm)(?=\s)/g, '$1<span class="tok-k">$2</span>');
      l = l.replace(/(\s)(--?[a-zA-Z][\w-]*)(?==|\s|$)/g, '$1<span class="tok-f">$2</span>');
      l = l.replace(/(&#39;|')([^']*)(')/g, '<span class="tok-s">$1$2$3</span>');
      if (/^\s*-?\s*[\w.\/-]+:(\s|$)/.test(line) && !/^\s*(https?|\$)/.test(line)) l = l.replace(/^(\s*-?\s*)([\w.\/-]+)(:)/, '$1<span class="tok-f">$2</span>$3');
      return l + comment;
    }).join('\n');
  }
  const PYKW = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case'.split(' '));
  const PYBI = new Set('print len range int str float bool list dict set tuple type input open enumerate zip map filter sorted sum min max abs round isinstance super self help dir any all reversed iter next repr format id hash object Exception ValueError TypeError KeyError IndexError ZeroDivisionError FileNotFoundError'.split(' '));
  function highlightPy(code) {
    const re = /(#[^\n]*)|([rbfuRBFU]{0,2}"""[\s\S]*?"""|[rbfuRBFU]{0,2}'''[\s\S]*?'''|[rbfuRBFU]{0,2}"(?:\\.|[^"\\\n])*"|[rbfuRBFU]{0,2}'(?:\\.|[^'\\\n])*')|(@[\w.]+)|\b(\d+(?:\.\d+)?(?:e-?\d+)?j?)\b|([A-Za-z_]\w*)|(>>>|\.\.\.(?= ))/g;
    let out = '', last = 0, m, prev = '';
    while ((m = re.exec(code))) {
      out += esc(code.slice(last, m.index));
      const [tok, com, str, deco, num, word, pr] = m;
      if (com) out += `<span class="tok-c">${esc(tok)}</span>`;
      else if (str) out += `<span class="tok-s">${esc(tok)}</span>`;
      else if (deco) out += `<span class="tok-f">${esc(tok)}</span>`;
      else if (num) out += `<span class="tok-n">${tok}</span>`;
      else if (pr) out += `<span class="tok-p">${esc(tok)}</span>`;
      else if (word) {
        if (PYKW.has(word)) out += `<span class="tok-k">${word}</span>`;
        else if (prev === 'def' || prev === 'class') out += `<span class="tok-fn">${word}</span>`;
        else if (PYBI.has(word)) out += `<span class="tok-b">${word}</span>`;
        else out += word;
        prev = word;
        last = re.lastIndex; continue;
      }
      prev = '';
      last = re.lastIndex;
    }
    return out + esc(code.slice(last));
  }
  const singleCmd = (code) => { const c = code.trim(); return !c.includes('\n') ? c.replace(/^\$\s*/, '') : (/^(oc|kubectl|docker)\b/.test(c) && c.split('\n').every((l, i, a) => i === a.length - 1 || /\\$/.test(l)) ? c.replace(/\\\n\s*/g, '') : null); };

  /* ===================== blocs de cours ===================== */
  function renderBlock(b) {
    switch (b.t) {
      case 'p': return `<p>${b.h}</p>`;
      case 'h': return `<h3>${b.h}</h3>`;
      case 'list': return `<ul>${b.items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
      case 'code': {
        const one = b.try ? singleCmd(b.code) : null;
        return `<div class="code">${b.title ? `<div class="code-title">${esc(b.title)}</div>` : ''}<div class="tools">${one ? `<button data-try="${esc(one)}">▶ terminal</button>` : ''}<button data-copy>copier</button></div><pre>${highlight(b.code, b.lang)}</pre></div>`;
      }
      case 'py': return pyCell(b.code, b.title, b.hint);
      case 'try': return `<div class="try">${b.cmds.map((c) => `<button data-try="${esc(c)}" title="Envoyer dans le terminal">${esc(c)}</button>`).join('')}</div>`;
      case 'callout': return `<div class="callout ${b.kind || ''}"><div class="ct">${{ exam: '🎯 ', tip: '💡 ', warn: '⚠️ ', info: 'ℹ️ ' }[b.kind] || ''}${b.title || ''}</div>${b.h}</div>`;
      case 'table': return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${b.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      case 'diagram': return `<figure class="dia">${b.svg()}${b.caption ? `<figcaption>${b.caption}</figcaption>` : ''}</figure>`;
      case 'compare': return `<div class="compare">${[b.left, b.right].map((s) => `<div><h4>${s.title}</h4><ul>${s.items.map((i) => `<li>${i}</li>`).join('')}</ul></div>`).join('')}</div>`;
      case 'reveal': return `<div class="reveal"><div class="q">${b.q}</div><button data-reveal>Afficher la réponse</button><div class="a">✔ ${b.a}</div></div>`;
      default: return '';
    }
  }

  /* Cellule Python éditable (textarea transparente au-dessus d'un <pre> coloré) */
  function pyCell(code, title, hint) {
    return `<div class="pycell" data-orig="${esc(code)}">${title ? `<div class="code-title">${esc(title)}</div>` : ''}
      <div class="pyedit"><pre aria-hidden="true">${highlightPy(code)}\n</pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off">${esc(code)}</textarea></div>
      <div class="pybar"><button class="run" data-pyrun>▶ Exécuter</button><span class="muted">Ctrl+Entrée</span><span class="sp"></span>${hint ? `<span class="muted pyhint">${hint}</span>` : ''}<button data-pyviz title="Voir l'exécution ligne par ligne, avec les variables">👁 Pas à pas</button><button data-pyreset title="Revenir au code d'origine">↺</button><button data-pyconsole title="Envoyer dans la console">&gt;_</button></div>
      <div class="pyviz"></div><div class="pyout"></div></div>`;
  }

  /* ===================== visualiseur pas à pas ===================== */
  function vizValue(d) {
    if (!d) return '';
    if (d.k === 'seq') return `<span class="pv-seq"><span class="pv-type">${esc(d.t)}</span>${d.items.map((x, i) => `<span class="pv-cell"><span class="pv-v">${vizValue(x)}</span><span class="pv-i">${i}</span></span>`).join('')}${d.n > d.items.length ? `<span class="pv-more">… +${d.n - d.items.length}</span>` : ''}${!d.n ? '<span class="pv-more">vide</span>' : ''}</span>`;
    if (d.k === 'map') return `<span class="pv-map"><span class="pv-type">${esc(d.t)}</span>${d.items.map(([k, v]) => `<span class="pv-kv"><span class="pv-k">${esc(k)}</span><span class="pv-v">${vizValue(v)}</span></span>`).join('')}${!d.n ? '<span class="pv-more">vide</span>' : ''}</span>`;
    if (d.k === 'obj') return `<span class="pv-map pv-obj"><span class="pv-type">objet ${esc(d.t)}</span>${d.items.map(([k, v]) => `<span class="pv-kv"><span class="pv-k">.${esc(k)}</span><span class="pv-v">${vizValue(v)}</span></span>`).join('')}</span>`;
    if (d.k === 'fn') return `<span class="pv-fn">${esc(d.r)}</span>`;
    return `<span class="pv-val" title="${esc(d.t)}">${esc(d.r)}</span>`;
  }
  function stepTo(box, k) {
    const data = box._trace, steps = data.steps;
    k = Math.max(0, Math.min(steps.length - 1, k));
    box._k = k;
    const st = steps[k], prev = steps[k - 1];
    const lines = box._code.split('\n');
    const prevLine = prev && prev.ev === 'line' ? prev.line : 0;
    $('.pv-code', box).innerHTML = lines.map((l, i) => `<div class="pv-line ${st.line === i + 1 ? 'cur ' + st.ev : ''} ${prevLine === i + 1 && st.line !== i + 1 ? 'prev' : ''}"><span class="pv-ln">${i + 1}</span><span class="pv-arrow">${st.line === i + 1 ? (st.ev === 'exception' ? '✖' : st.ev === 'return' ? '↩' : '➜') : prevLine === i + 1 ? '→' : ''}</span><span class="pv-src">${highlightPy(l) || ' '}</span></div>`).join('');
    const prevVars = {};
    if (prev) for (const f of prev.frames) for (const [n, v] of f.vars) prevVars[f.fn + '/' + n] = JSON.stringify(v);
    $('.pv-frames', box).innerHTML = st.frames.map((f, fi) => `<div class="pv-frame ${fi === st.frames.length - 1 ? 'top' : ''}"><div class="pv-fname">${fi ? '📞 ' : '🏠 '}${esc(f.fn)}</div>${f.vars.map(([n, v]) => { const key = f.fn + '/' + n; const ch = prev && prevVars[key] !== JSON.stringify(v); return `<div class="pv-var ${ch ? 'chg' : ''}"><span class="pv-name">${esc(n)}</span><span class="pv-eq">=</span>${vizValue(v)}</div>`; }).join('') || '<div class="pv-none">aucune variable pour l’instant</div>'}${st.ret && fi === st.frames.length - 1 ? `<div class="pv-var chg"><span class="pv-name">↩ renvoie</span>${vizValue(st.ret)}</div>` : ''}</div>`).join('');
    const msg = st.ev === 'end' ? (data.error ? `💥 Le programme s’est arrêté sur une erreur : <b>${esc(data.error)}</b>` : data.truncated ? '⏹ Arrêt après 300 étapes (boucle trop longue ou infinie ?).' : '🏁 Fin du programme : voici l’état final des variables.')
      : st.ev === 'return' ? `↩ La fonction <b>${esc(st.frames[st.frames.length - 1].fn)}</b> se termine et renvoie une valeur à l’appelant.`
      : st.ev === 'exception' ? `💥 Erreur à la ligne ${st.line} : <b>${esc(st.exc || '')}</b>`
      : `➜ Python va exécuter la <b>ligne ${st.line}</b> : <code>${esc((lines[st.line - 1] || '').trim())}</code>${prevLine ? ` · <span class="muted">la ligne ${prevLine} vient d’être exécutée${Object.keys(prevVars).length || st.frames.some((f) => f.vars.length) ? ' (variables modifiées en jaune)' : ''}</span>` : ''}`;
    $('.pv-msg', box).innerHTML = msg;
    $('.pv-out', box).textContent = st.out || '';
    $('.pv-out', box).classList.toggle('empty', !st.out);
    $('.pv-count', box).textContent = `Étape ${k + 1} / ${steps.length}`;
    $('.pv-range', box).value = k;
  }
  async function openViz(cell) {
    const box = $('.pyviz', cell);
    if (box.classList.contains('show') && box._trace) { box.classList.remove('show'); clearInterval(box._timer); return; }
    const code = $('textarea', cell).value;
    box.classList.add('show');
    box.innerHTML = `<div class="dim" style="padding:10px">${EX280.py.ready ? 'Analyse de l’exécution…' : 'Chargement de Python… (≈10 s la première fois)'}</div>`;
    let data;
    try { data = await EX280.py.trace(code); } catch (e) { box.innerHTML = `<div class="py-err" style="padding:10px">${esc(e.message || e)}</div>`; return; }
    data.steps = (data.steps || []).filter((st) => !(st.ev === 'return' && st.frames.length <= 1 && st.line));
    if (!data.steps.length) { box.innerHTML = `<div class="py-err" style="padding:10px">${esc(data.error || 'Rien à exécuter')}</div>`; return; }
    box._trace = data; box._code = code;
    box.innerHTML = `<div class="pv-bar"><button data-pv="first" title="Début">⏮</button><button data-pv="prev" title="Étape précédente">◀</button><button data-pv="play" class="pv-play" title="Lecture automatique">▶ Lecture</button><button data-pv="next" title="Étape suivante">▶</button><button data-pv="last" title="Fin">⏭</button><input type="range" class="pv-range" min="0" max="${data.steps.length - 1}" value="0"><span class="pv-count"></span><span class="sp"></span><button data-pv="close" title="Fermer">✕</button></div>
      <div class="pv-msg"></div>
      <div class="pv-grid"><div class="pv-code"></div><div class="pv-side"><div class="pv-title">Variables en mémoire</div><div class="pv-frames"></div><div class="pv-title">Sortie (print)</div><pre class="pv-out"></pre></div></div>`;
    $('.pv-range', box).addEventListener('input', (e) => stepTo(box, +e.target.value));
    stepTo(box, 0);
  }
  function vizControl(btn) {
    const box = btn.closest('.pyviz'), a = btn.dataset.pv;
    if (a === 'close') { box.classList.remove('show'); clearInterval(box._timer); return; }
    if (a === 'play') {
      if (box._timer) { clearInterval(box._timer); box._timer = null; btn.textContent = '▶ Lecture'; return; }
      if (box._k >= box._trace.steps.length - 1) stepTo(box, 0);
      btn.textContent = '⏸ Pause';
      box._timer = setInterval(() => { if (box._k >= box._trace.steps.length - 1) { clearInterval(box._timer); box._timer = null; btn.textContent = '▶ Lecture'; return; } stepTo(box, box._k + 1); }, 900);
      return;
    }
    stepTo(box, { first: 0, prev: box._k - 1, next: box._k + 1, last: box._trace.steps.length - 1 }[a]);
  }
  function syncCell(ta) { const pre = ta.previousElementSibling; pre.innerHTML = highlightPy(ta.value) + '\n'; }
  async function runCell(cell) {
    const btn = $('[data-pyrun]', cell), out = $('.pyout', cell);
    btn.disabled = true; btn.textContent = '⏳ …';
    out.classList.add('show'); if (!EX280.py.ready) out.innerHTML = '<span class="dim">Chargement de Python… (≈10 s la première fois)</span>';
    try { await EX280.py.runCell($('textarea', cell).value, out); }
    catch (e) { out.innerHTML = `<span class="py-err">${esc(e.message || e)}</span>`; }
    btn.disabled = false; btn.textContent = '▶ Exécuter';
  }

  function commandCard(c, open) {
    const lang = TR === 'python' || c.lang === 'py' ? 'py' : undefined;
    return `<details class="cmd-card" id="cmd-${c.id}" ${open ? 'open' : ''}><summary><span class="cmd-name">${esc(c.cmd)}</span><span class="cmd-sum">${c.summary}</span><span class="cmd-cat">${esc(c.cat || '')}</span></summary><div class="cmd-body">
      <p><b>À quoi ça sert :</b> ${c.why}</p>
      <div class="code"><div class="code-title">Syntaxe</div><div class="tools"><button data-copy>copier</button></div><pre>${highlight(c.syntax, lang)}</pre></div>
      ${c.options && c.options.length ? `<h5>${lang ? 'Variantes / paramètres' : 'Options utiles'}</h5><table class="tbl opt-tbl"><tbody>${c.options.map(([o, d]) => `<tr><td>${esc(o)}</td><td>${d}</td></tr>`).join('')}</tbody></table>` : ''}
      ${c.examples && c.examples.length ? `<h5>Exemples</h5>${c.examples.map(([e, d]) => lang ? `${d ? `<div class="muted" style="font-size:13px;margin-top:8px">${esc(d)}</div>` : ''}${pyCell(e)}` : `<div class="code">${d ? `<div class="code-title">${esc(d)}</div>` : ''}<div class="tools">${!e.includes('\n') ? `<button data-try="${esc(e)}">▶ terminal</button>` : ''}<button data-copy>copier</button></div><pre>${highlight(e, lang)}</pre></div>`).join('')}` : ''}
      ${c.pitfalls ? `<div class="callout warn"><div class="ct">⚠️ Piège</div>${c.pitfalls}</div>` : ''}
      ${c.exam ? `<div class="callout exam"><div class="ct">🎯 ${TR === 'openshift' ? 'Examen' : 'À retenir'}</div>${c.exam}</div>` : ''}
    </div></details>`;
  }

  /* ===================== barre latérale ===================== */
  function renderSidebar(route) {
    const [page, chId] = route;
    const ui = UI[TR];
    const link = (href, label, active, extra = '') => `<a href="${href}" class="${active ? 'active' : ''}">${label}${extra}</a>`;
    let h = `<div class="nav-group nav">${link(L(), '<span class="num">⌂</span> Parcours', page === '')}${link(L('terminal'), `<span class="num">${TR === 'python' ? '&gt;&gt;' : '&gt;_'}</span> ${ui.termLabel}`, page === 'terminal')}${link(L('commandes'), `<span class="num">⌘</span> ${ui.cmdAll}`, page === 'commandes')}${link(L('quiz'), '<span class="num">?</span> Quiz & examen blanc', page === 'quiz')}${link(L('flashcards'), '<span class="num">⧉</span> Flashcards', page === 'flashcards')}</div>`;
    let lvl = null;
    h += '<div class="nav-group nav">';
    if (!chs().some((c) => c.level)) h += `<div class="nav-title">Chapitres</div>`;
    for (const c of chs()) {
      if (c.level && c.level !== lvl) { lvl = c.level; h += `<div class="nav-title">${esc(lvl)}</div>`; }
      const act = page === 'chapitre' && chId === c.id;
      h += link(L(`chapitre/${c.id}`), `<span class="num">${String(c.num).padStart(2, '0')}</span> ${esc(c.short || c.title)}`, act, c.status === 'partial' ? '<span class="badge">en cours</span>' : '');
      h += `<div class="mini-bar"><i style="width:${Math.round(P.chapterPct(c.id) * 100)}%"></i></div>`;
      if (act) for (const s of c.sections) h += `<a class="sub ${P.isRead(c.id, s.id) ? 'read' : ''}" href="${L(`chapitre/${c.id}/cours/${s.id}`)}">${esc(s.title)}</a>`;
    }
    h += '</div>';
    if (ui.upcoming) h += `<div class="nav-group nav"><div class="nav-title">À venir</div><a class="sub" style="padding-left:10px" href="${L('a-venir')}">Chapitres suivants du cours…</a></div>`;
    $('#sidebar').innerHTML = h;
  }

  /* ===================== pages ===================== */
  function stats() {
    const list = chs();
    const secs = list.reduce((n, c) => n + c.sections.length, 0);
    const read = list.reduce((n, c) => n + c.sections.filter((s) => P.isRead(c.id, s.id)).length, 0);
    const cmds = list.reduce((n, c) => n + c.commands.length, 0);
    const qs = list.reduce((n, c) => n + c.quiz.length, 0);
    const ms = list.flatMap((c) => c.missions.concat(c.exercises));
    const msDone = ms.filter((m) => P.isMissionDone(m.id)).length;
    const scores = list.map((c) => P.quiz(c.id)).filter(Boolean);
    const avg = scores.length ? Math.round((scores.reduce((a, q) => a + q.best, 0) / scores.length) * 100) + ' %' : '—';
    return { list, secs, read, cmds, qs, ms, msDone, avg };
  }
  function ring(pct) {
    const r = 17, c = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="${r}" class="bgc"/><circle cx="22" cy="22" r="${r}" class="fgc" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/></svg>`;
  }

  function pageHome() {
    const ui = UI[TR], t = EX280.track(TR);
    const st = stats();
    const list = st.list;
    const next = list.find((c) => P.chapterPct(c.id) < 1) || list[0];
    const practice = TR === 'python' ? 'exercices réussis' : 'missions terminal réussies';
    let road = '';
    if (TR === 'openshift') {
      road = `<h2>Chapitres</h2><div class="grid">${list.map((c) => `<a class="card" href="${L('chapitre/' + c.id)}"><span class="muted" style="font-family:var(--mono);font-size:13px">Chapitre ${c.num} ${c.status === 'partial' ? '<span class="pill">en cours</span>' : ''}</span><h3>${esc(c.title)}</h3><p>${esc(c.goal)}</p><div class="bar"><i style="width:${Math.round(P.chapterPct(c.id) * 100)}%"></i></div><div class="meta"><span>${c.sections.length} sections</span><span>${c.commands.length} commandes</span><span>${c.quiz.length} questions</span>${c.missions.length ? `<span>${c.missions.length} mission(s)</span>` : ''}</div></a>`).join('')}</div>`;
    } else {
      const groups = [];
      for (const c of list) { const g = groups[groups.length - 1]; if (g && g.level === c.level) g.items.push(c); else groups.push({ level: c.level || '', items: [c] }); }
      road = `<h2>Ton parcours</h2><p class="muted" style="margin-top:-6px">Suis les étapes dans l’ordre : chaque étape a son cours, ses ${TR === 'python' ? 'cellules à exécuter, ses exercices auto-corrigés' : 'commandes à taper, ses missions'} et son quiz.</p><div class="roadmap">` + groups.map((g) => `<div class="road-level"><div class="road-title">${esc(g.level)}</div>${g.items.map((c) => {
        const pct = P.chapterPct(c.id);
        const n = (c.missions.length || c.exercises.length);
        return `<a class="road-step ${pct >= 0.999 ? 'done' : c === next ? 'next' : ''}" href="${L('chapitre/' + c.id)}"><div class="road-node">${ring(pct)}<span>${c.num}</span></div><div class="road-body"><h3>${esc(c.title)}${c === next ? ' <span class="pill">à faire maintenant</span>' : ''}</h3><p>${esc(c.goal)}</p><div class="meta"><span>${c.sections.length} leçons</span><span>${c.commands.length} ${TR === 'python' ? 'fiches' : 'commandes'}</span><span>${c.quiz.length} questions</span>${n ? `<span>${n} ${TR === 'python' ? 'exercice(s)' : 'mission(s)'}</span>` : ''}</div></div></a>`;
      }).join('')}</div>`).join('') + '</div>';
    }
    const how = TR === 'python'
      ? ['1. Lis et exécute', 'Chaque leçon contient des cellules de code : modifie-les et clique <b style="color:var(--ok)">▶ Exécuter</b> (ou <kbd>Ctrl</kbd>+<kbd>Entrée</kbd>).', '2. Expérimente', 'La console Python (<kbd>Ctrl</kbd>+<kbd>&#96;</kbd>) partage ses variables avec les cellules : teste tes idées.', '3. Fais les exercices', 'Chaque module a des exercices vérifiés automatiquement, avec indice et solution.', '4. Teste-toi', 'Quiz par module, examen blanc et flashcards pour mémoriser la syntaxe.']
      : ['1. Lis le cours', 'Chaque section explique une notion avec des schémas. Coche « lu » à la fin de chaque section.', '2. Tape les commandes', 'Les boutons <b style="color:var(--ok)">▶</b> envoient une commande dans le terminal (raccourci <kbd>Ctrl</kbd>+<kbd>&#96;</kbd>). Appuie sur Entrée pour l’exécuter.', '3. Fais les missions', 'Les missions sont des scénarios guidés qui vérifient automatiquement chaque étape.', '4. Teste-toi', 'Quiz par chapitre (QCM + « tape la commande »), examen blanc aléatoire et flashcards.'];
    main.innerHTML = `
      <div class="hero"><img class="hero-logo" src="${t.icon}" alt=""><div><h1>${ui.title}</h1><p>${ui.intro}</p>
      <div class="quiz-actions">${next ? `<a class="btn primary" href="${L('chapitre/' + next.id)}">${st.read ? 'Continuer' : 'Commencer'} le parcours</a>` : ''}<a class="btn" href="${L('terminal')}">${TR === 'python' ? 'Ouvrir la console Python' : 'Ouvrir le terminal'}</a><a class="btn" href="${L('quiz/exam')}">Examen blanc</a></div></div></div>
      <div class="stat-row">
        <div class="stat"><b>${st.read}/${st.secs}</b><span>leçons lues</span></div>
        <div class="stat"><b>${st.cmds}</b><span>${TR === 'python' ? 'fiches syntaxe' : 'commandes expliquées'}</span></div>
        <div class="stat"><b>${st.avg}</b><span>meilleur score moyen (${st.qs} questions)</span></div>
        <div class="stat"><b>${st.msDone}/${st.ms.length}</b><span>${practice}</span></div>
      </div>
      ${road}
      <h2 style="margin-top:34px">Comment apprendre avec ce site</h2>
      <div class="grid">${[0, 2, 4, 6].map((i) => `<div class="card"><h3>${how[i]}</h3><p>${how[i + 1]}</p></div>`).join('')}</div>
      <p class="muted" style="margin-top:30px;font-size:13px">Progression enregistrée dans ce navigateur. <a href="#" data-reset-progress>Réinitialiser ma progression (tous les parcours)</a></p>`;
  }

  function pageChapter(id, tab = 'cours', anchor) {
    const c = EX280.chapter(id);
    if (!c) return pageNotFound();
    if (c.track !== TR) { location.replace(`#/${c.track}/chapitre/${id}${tab ? '/' + tab : ''}${anchor ? '/' + anchor : ''}`); return; }
    const ui = UI[TR];
    const tabs = [['cours', 'Cours'], ['commandes', `${ui.cmdLabel} (${c.commands.length})`]];
    if (c.exercises.length) tabs.push(['exercices', `Exercices (${c.exercises.length})`]);
    tabs.push(['quiz', `Quiz (${c.quiz.length})`]);
    if (c.missions.length || TR !== 'python') tabs.push(['missions', `Missions (${c.missions.length})`]);
    let body = '';
    const list = chs();
    const idx = list.indexOf(c);
    const nextC = list[idx + 1];
    if (tab === 'cours') {
      body = c.sections.map((s) => `<section class="section content" id="s-${s.id}"><h2>${esc(s.title)}<button class="read-toggle ${P.isRead(c.id, s.id) ? 'on' : ''}" data-read="${c.id}/${s.id}">${P.isRead(c.id, s.id) ? '✓ lu' : 'marquer comme lu'}</button></h2>${s.blocks.map(renderBlock).join('')}</section>`).join('');
      if (c.pending) body += `<div class="callout info"><div class="ct">ℹ️ Chapitre en cours</div>${c.pending}</div>`;
      body += `<div class="quiz-actions">${c.exercises.length ? `<a class="btn primary" href="${L(`chapitre/${c.id}/exercices`)}">Faire les exercices</a>` : c.missions.length ? `<a class="btn primary" href="${L(`chapitre/${c.id}/missions`)}">Faire les missions</a>` : ''}<a class="btn ${c.exercises.length || c.missions.length ? '' : 'primary'}" href="${L(`chapitre/${c.id}/quiz`)}">Passer le quiz</a>${nextC ? `<a class="btn" href="${L('chapitre/' + nextC.id)}">${ui.chapterWord} suivant${ui.chapterWord === 'Étape' ? 'e' : ''} →</a>` : ''}</div>`;
    } else if (tab === 'commandes') {
      body = c.commands.map((x) => commandCard(x)).join('') || '<p class="muted">Rien ici pour ce chapitre.</p>';
    } else if (tab === 'quiz') {
      body = '<div id="quiz"></div>';
    } else if (tab === 'exercices') {
      body = `<p class="muted">Écris ton code dans l’éditeur puis clique <b>Vérifier</b> : ton code est exécuté et testé automatiquement. Bloqué ? Demande un indice, puis la solution.</p>` + c.exercises.map((e, k) => exerciseCard(e, k)).join('') +
        `<div class="quiz-actions"><a class="btn primary" href="${L(`chapitre/${c.id}/quiz`)}">Passer le quiz</a>${nextC ? `<a class="btn" href="${L('chapitre/' + nextC.id)}">${ui.chapterWord} suivant →</a>` : ''}</div>`;
    } else if (tab === 'missions') {
      body = c.missions.length ? `<div class="grid">${c.missions.map((m) => `<div class="card"><h3>${P.isMissionDone(m.id) ? '✅ ' : ''}${esc(m.title)}</h3><p>${m.intro}</p><p><b>${m.steps.length} étapes</b></p><div class="quiz-actions"><button class="btn primary" data-mission="${m.id}">Démarrer dans le terminal</button></div></div>`).join('')}</div>` : '<p class="muted">Pas encore de mission pour ce chapitre.</p>';
    }
    main.innerHTML = `<div class="chapter-head"><div class="kicker">${c.level ? esc(c.level) + ' · ' : ''}${ui.chapterWord} ${c.num}${c.status === 'partial' ? ' · <span class="pill">en cours</span>' : ''}</div><h1>${esc(c.title)}</h1><p>${esc(c.goal)}</p></div>
      <nav class="tabs">${tabs.map(([k, l]) => `<a href="${L(`chapitre/${c.id}/${k}`)}" class="${tab === k ? 'active' : ''}">${l}</a>`).join('')}</nav>${body}`;
    if (tab === 'quiz') runQuiz($('#quiz'), c.quiz, c.id);
    if (anchor) { const el = $('#s-' + anchor) || $('#cmd-' + anchor) || $('#ex-' + anchor); if (el) { if (el.tagName === 'DETAILS') el.open = true; setTimeout(() => el.scrollIntoView({ behavior: 'instant', block: 'start' }), 0); } }
    else window.scrollTo(0, 0);
  }

  function exerciseCard(e, k) {
    const saved = localStorage.getItem('ex280.ex.' + e.id);
    const code = saved !== null ? saved : (e.starter || '');
    return `<div class="exercise ${P.isMissionDone(e.id) ? 'done' : ''}" id="ex-${e.id}" data-ex="${e.id}">
      <div class="ex-head"><span class="ex-num">${P.isMissionDone(e.id) ? '✅' : k + 1}</span><h3>${esc(e.title)}</h3>${e.level ? `<span class="pill">${esc(e.level)}</span>` : ''}</div>
      <div class="ex-prompt">${e.prompt}</div>
      ${pyCell(code).replace('class="pycell"', 'class="pycell ex-cell"').replace(/data-orig="[^"]*"/, `data-orig="${esc(e.starter || '')}"`).replace('<button class="run" data-pyrun>▶ Exécuter</button>', '<button class="run" data-pyrun>▶ Exécuter</button><button class="run check" data-excheck>✔ Vérifier</button>')}
      <div class="ex-feedback"></div>
      <div class="ex-help">${e.hint ? `<details><summary>💡 Indice</summary><div>${e.hint}</div></details>` : ''}${e.solution ? `<details><summary>🔑 Solution</summary><div class="code"><div class="tools"><button data-copy>copier</button></div><pre>${highlightPy(e.solution)}</pre></div></details>` : ''}</div></div>`;
  }
  function findExercise(id) { for (const c of EX280.chapters) for (const e of c.exercises) if (e.id === id) return e; return null; }
  async function checkExercise(box) {
    const e = findExercise(box.dataset.ex);
    const code = $('textarea', box).value;
    const fb = $('.ex-feedback', box), btn = $('[data-excheck]', box);
    btn.disabled = true; btn.textContent = '⏳ Vérification…';
    fb.className = 'ex-feedback show'; fb.innerHTML = EX280.py.ready ? '' : '<span class="dim">Chargement de Python… (≈10 s la première fois)</span>';
    try {
      const r = await EX280.py.runExercise(code, e.check);
      const out = r.output ? `<div class="ex-out"><div class="muted">Sortie de ton programme :</div><pre>${esc(r.output.slice(0, 3000))}</pre></div>` : '';
      const figs = (r.figures || []).map((b) => `<img class="py-fig" src="data:image/png;base64,${b}" alt="graphique">`).join('');
      if (r.status === 'ok') {
        fb.className = 'ex-feedback show ok';
        fb.innerHTML = `<b>✔ Bravo, exercice réussi !</b>${e.success ? `<div>${e.success}</div>` : ''}${out}${figs}`;
        if (!P.isMissionDone(e.id)) { P.missionDone(e.id); renderSidebar(currentRoute()); }
        box.classList.add('done'); $('.ex-num', box).textContent = '✅';
      } else if (r.status === 'error') {
        fb.className = 'ex-feedback show ko';
        fb.innerHTML = `<b>✘ Ton code a levé une erreur :</b><pre>${esc(r.message)}</pre>${out}`;
      } else {
        fb.className = 'ex-feedback show ko';
        fb.innerHTML = `<b>✘ Pas encore :</b> ${esc(r.message)}${out}${figs}`;
      }
    } catch (err) { fb.className = 'ex-feedback show ko'; fb.innerHTML = `<b>Impossible de lancer Python :</b> ${esc(err.message || err)}`; }
    btn.disabled = false; btn.textContent = '✔ Vérifier';
  }

  function pageCommands(q = '') {
    let filt = 'all';
    const ui = UI[TR];
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Antisèche</div><h1>${ui.cmdAll}</h1><p>${TR === 'python' ? 'Chaque notion avec sa syntaxe, ses variantes et des exemples exécutables.' : 'Chaque commande avec son rôle, sa syntaxe, ses options et des exemples.'} Clique pour déplier.</p></div>
      <div class="filters"><input id="cmdq" placeholder="Filtrer…" value="${esc(q)}"> <button class="chip on" data-f="all">Tous</button>${chs().filter((c) => c.commands.length).map((c) => `<button class="chip" data-f="${c.id}">${TR === 'openshift' ? 'Ch.' : '#'} ${c.num}</button>`).join('')} <button class="chip" data-expand>Tout déplier</button></div>
      <div id="cmdlist"></div>`;
    const draw = () => {
      const qq = norm($('#cmdq').value);
      const list = chs().filter((c) => filt === 'all' || c.id === filt).flatMap((c) => c.commands.map((x) => ({ ...x, ch: c })));
      const shown = list.filter((x) => !qq || norm(x.cmd + ' ' + x.summary + ' ' + x.why + ' ' + (x.options || []).flat().join(' ') + ' ' + x.cat).includes(qq));
      $('#cmdlist').innerHTML = shown.map((x) => commandCard(x, !!qq && shown.length <= 3)).join('') || '<p class="muted">Aucun résultat.</p>';
    };
    $('#cmdq').addEventListener('input', draw);
    $$('[data-f]').forEach((b) => b.addEventListener('click', () => { filt = b.dataset.f; $$('[data-f]').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
    $('[data-expand]').addEventListener('click', () => $$('#cmdlist details').forEach((d) => (d.open = true)));
    draw();
  }

  function pageQuizHome(key) {
    const word = UI[TR].chapterWord;
    if (key) {
      if (key === 'exam') {
        const pool = chs().flatMap((c) => c.quiz.map((q) => ({ ...q, ch: c.num })));
        const qs = shuffle(pool).slice(0, Math.min(20, pool.length));
        main.innerHTML = `<div class="chapter-head"><div class="kicker">Examen blanc</div><h1>${qs.length} questions aléatoires</h1><p>Toutes les questions du parcours, mélangées.</p></div><div id="quiz"></div>`;
        return runQuiz($('#quiz'), qs, examKey());
      }
      return pageChapter(key, 'quiz');
    }
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Auto-évaluation</div><h1>Quiz & examen blanc</h1><p>QCM et questions « ${TR === 'python' ? 'écris le code' : 'tape la commande'} ». Ton meilleur score est conservé.</p></div>
      <div class="grid"><a class="card" href="${L('quiz/exam')}"><h3>🎓 Examen blanc</h3><p>20 questions aléatoires de tout le parcours.</p><div class="meta">${P.quiz(examKey()) ? `meilleur score : ${Math.round(P.quiz(examKey()).best * 100)} %` : 'jamais passé'}</div></a>
      ${chs().filter((c) => c.quiz.length).map((c) => `<a class="card" href="${L(`chapitre/${c.id}/quiz`)}"><h3>${word} ${c.num} — ${esc(c.short || c.title)}</h3><p>${c.quiz.length} questions</p><div class="meta">${P.quiz(c.id) ? `meilleur score : ${Math.round(P.quiz(c.id).best * 100)} %` : 'jamais passé'}</div></a>`).join('')}</div>`;
  }

  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ===================== moteur de quiz ===================== */
  function normCmd(s) { return s.trim().replace(/^(\$|>>>)\s*/, '').replace(/\s+/g, ' ').replace(/\s*\|\s*/g, ' | '); }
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
      box.innerHTML = `<div class="quiz-box"><div class="quiz-top"><span>Question ${i + 1} / ${qs.length}${q.ch !== undefined ? ` · ${UI[TR].chapterWord.toLowerCase()} ${q.ch}` : ''}</span><span>Score : ${score}</span></div>
        <div class="bar" style="margin-bottom:14px"><i style="width:${(i / qs.length) * 100}%"></i></div>
        <div class="quiz-q">${q.type === 'cmd' ? '⌨️ ' : ''}${q.q}</div>
        ${q.code ? `<div class="code"><pre>${highlight(q.code, TR === 'python' ? 'py' : undefined)}</pre></div>` : ''}
        ${q.type === 'mcq' ? `<div class="choices">${q.choices.map((c, k) => `<button class="choice" data-k="${k}">${esc(c)}</button>`).join('')}</div>` : `<div class="cmd-input"><span>${esc(UI[TR].prompt)}</span><input id="qin" autocomplete="off" spellcheck="false" placeholder="${TR === 'python' ? 'écris le code' : 'tape la commande'} puis Entrée"></div>`}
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
      box.innerHTML = `<div class="quiz-box"><div class="muted">Résultat</div><div class="score-big">${Math.round(pct * 100)} %</div><p>${score} bonne(s) réponse(s) sur ${qs.length}. ${pct >= 0.8 ? '🔥 Excellent, tu maîtrises !' : pct >= 0.6 ? '👍 Pas mal, revois les points ratés.' : '📚 Relis le cours et réessaie.'}</p><div class="quiz-actions"><button class="btn primary" id="again">Recommencer</button><a class="btn" href="${L('flashcards')}">Flashcards</a><a class="btn" href="${L('terminal')}">Pratiquer dans le ${TR === 'python' ? 'la console' : 'terminal'}</a></div></div>`.replace('dans le la console', 'dans la console');
      $('#again', box).addEventListener('click', () => runQuiz(box, questions, key));
      renderSidebar(currentRoute());
    };
    show();
  }

  /* ===================== flashcards ===================== */
  function pageFlashcards() {
    let filt = 'all', onlyAgain = false;
    const word = TR === 'openshift' ? 'Ch.' : '#';
    const deckAll = chs().flatMap((c) => [
      ...c.commands.map((x) => ({ key: 'cmd:' + x.id, ch: c, front: x.summary, back: `${esc(x.cmd)}<div style="font-size:13px;color:var(--muted);margin-top:8px;font-family:var(--mono);white-space:pre-wrap">${esc(x.syntax)}</div>`, tag: TR === 'python' ? 'Syntaxe' : 'Commande' })),
      ...c.flashcards.map(([f, b], k) => ({ key: `fc:${c.id}:${k}`, ch: c, front: f, back: b, tag: 'Notion' })),
    ]);
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Mémorisation</div><h1>Flashcards</h1><p>Lis la question, essaie de répondre de tête, puis retourne la carte (clic ou <kbd>Espace</kbd>). <kbd>←</kbd> à revoir · <kbd>→</kbd> je savais.</p></div>
      <div class="filters"><button class="chip on" data-f="all">Tous</button>${chs().map((c) => `<button class="chip" data-f="${c.id}">${word} ${c.num}</button>`).join('')}<button class="chip" data-again>Seulement « à revoir »</button></div><div id="fc"></div>`;
    let deck = [], i = 0;
    const build = () => { deck = shuffle(deckAll.filter((d) => (filt === 'all' || d.ch.id === filt) && (!onlyAgain || P.card(d.key) === 'again'))); i = 0; draw(); };
    const draw = () => {
      const box = $('#fc');
      if (!deck.length) { box.innerHTML = '<p class="muted">Aucune carte ici. 🎉</p>'; return; }
      if (i >= deck.length) { const known = deck.filter((d) => P.card(d.key) === 'known').length; box.innerHTML = `<div class="quiz-box"><div class="score-big">${known}/${deck.length}</div><p>cartes connues dans ce paquet.</p><div class="quiz-actions"><button class="btn primary" id="fcr">Rejouer le paquet</button></div></div>`; $('#fcr').addEventListener('click', build); return; }
      const d = deck[i];
      const st = P.card(d.key);
      box.innerHTML = `<div class="muted" style="font-size:13px">Carte ${i + 1}/${deck.length} · ${word} ${d.ch.num} · ${d.tag}${st ? ` · <span class="pill ${st === 'known' ? 'ok' : ''}">${st === 'known' ? 'connue' : 'à revoir'}</span>` : ''}</div>
        <div class="flash-wrap"><div class="flash" id="card"><div class="face front"><small>${d.tag === 'Notion' ? 'Question' : TR === 'python' ? 'Comment écrire…' : 'Quelle commande pour…'}</small>${d.front}</div><div class="face back"><small>Réponse</small>${d.back}</div></div></div>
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
      if (!$('#card') || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); $('#card').classList.toggle('flipped'); }
      if (e.key === 'ArrowRight') $('#fk').click();
      if (e.key === 'ArrowLeft') $('#fa').click();
    };
    build();
  }
  let keyHandler = null;
  document.addEventListener('keydown', (e) => { if (keyHandler && /\/flashcards/.test(location.hash) && !e.target.closest('.terminal')) keyHandler(e); });

  function pageTerminal() {
    const ui = UI[TR];
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Pratique</div><h1>${ui.termLabel}</h1><p>${ui.termIntro}</p></div><div class="term-page" id="termpage"></div>`;
    $('#termpage').appendChild(T.el);
    T.togglePanel(true);
    T.focus();
  }

  function pageUpcoming() {
    main.innerHTML = `<div class="chapter-head"><div class="kicker">Feuille de route</div><h1>Chapitres à venir</h1><p>Ce référentiel grandit au fil de ta formation : chaque nouveau support de cours devient un chapitre.</p></div>
      <div class="callout info"><div class="ct">ℹ️ Objectifs restants du cours DO280</div><ul><li>Fin du chapitre 2 : charts <b>Helm</b></li><li>Authentification et autorisations (OAuth, htpasswd, LDAP, RBAC)</li><li>Sécurité réseau : NetworkPolicies, TLS, routes sécurisées</li><li>Exposition d'applications non HTTP (services LoadBalancer, MetalLB), réseaux multiples (Multus)</li><li>Quotas, limites, modèles de projet, self-service</li><li>Opérateurs (OLM) et mises à jour du cluster</li></ul></div>`;
  }
  function pageNotFound() { main.innerHTML = `<h1>Page introuvable</h1><p><a href="${L()}">Retour à l’accueil</a></p>`; }

  /* ===================== routeur ===================== */
  const LEGACY = ['chapitre', 'commandes', 'quiz', 'flashcards', 'terminal', 'a-venir'];
  const currentRoute = () => location.hash.replace(/^#\/?/, '').split('/').slice(1);
  function route() {
    keyHandler = null;
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    // anciens liens (#/chapitre/ch01…) → parcours OpenShift ; #/ → dernier parcours visité
    if (!UI[parts[0]]) {
      const target = LEGACY.includes(parts[0]) ? 'openshift/' + parts.join('/') : TR;
      location.replace('#/' + target);
      return;
    }
    if (T && T.el.parentElement && T.el.parentElement.id === 'termpage') { $('#dockbody').appendChild(T.el); T.togglePanel(false); }
    applyTrack(parts[0]);
    const r = parts.slice(1);
    const [page = '', a, b, c] = r;
    document.body.classList.remove('nav-open');
    if (page === 'terminal') document.body.classList.remove('dock-open');
    renderSidebar([page, a]);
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
    if (/\/terminal$/.test(location.hash)) { T.focus(); return; }
    if (T.el.parentElement !== $('#dockbody')) $('#dockbody').appendChild(T.el);
    document.body.classList.add('dock-open');
    if (focus) T.focus();
  }
  function toggleDock() { if (document.body.classList.contains('dock-open')) document.body.classList.remove('dock-open'); else openDock(); }

  /* ===================== recherche (dans le parcours courant) ===================== */
  let searchIdx = null;
  function buildIndex() {
    const idx = [];
    const w = UI[TR].chapterWord;
    for (const c of chs()) {
      for (const s of c.sections) idx.push({ k: `${w} ${c.num} · cours`, t: s.title, href: L(`chapitre/${c.id}/cours/${s.id}`), text: norm(s.title + ' ' + s.blocks.map((b) => [b.h, b.code, b.q, b.a, b.title, (b.items || []).join(' '), (b.rows || []).flat().join(' '), (b.cmds || []).join(' ')].filter(Boolean).join(' ')).join(' ')) });
      for (const x of c.commands) idx.push({ k: `${w} ${c.num} · ${UI[TR].cmdLabel.toLowerCase()}`, t: `${x.cmd} — ${strip(x.summary)}`, href: L(`chapitre/${c.id}/commandes/${x.id}`), text: norm(x.cmd + ' ' + x.summary + ' ' + x.why + ' ' + x.syntax), cmd: norm(x.cmd) });
      for (const e of c.exercises) idx.push({ k: `${w} ${c.num} · exercice`, t: e.title, href: L(`chapitre/${c.id}/exercices/${e.id}`), text: norm(e.title + ' ' + e.prompt) });
    }
    return idx;
  }
  function setupSearch() {
    const inp = $('#search'), res = $('#search-res');
    let sel = 0, hits = [];
    const draw = () => {
      const q = norm(inp.value.trim());
      if (!q) { res.classList.remove('open'); return; }
      if (!searchIdx) searchIdx = buildIndex();
      const words = q.split(/\s+/);
      hits = searchIdx.map((e) => ({ e, s: words.every((w) => e.text.includes(w)) ? (e.cmd && e.cmd.includes(q) ? 3 : norm(e.t).includes(q) ? 2 : 1) : 0 })).filter((h) => h.s).sort((a, b) => b.s - a.s).slice(0, 12).map((h) => h.e);
      sel = 0;
      res.innerHTML = hits.length ? hits.map((h, i) => `<a href="${h.href}" class="${i === 0 ? 'sel' : ''}"><div class="k">${h.k}</div>${esc(h.t)}</a>`).join('') : '<a class="muted">Aucun résultat dans ce parcours</a>';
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
    $('#tracks').innerHTML = EX280.tracks.map((t) => `<a href="#/${t.id}" data-track="${t.id}" title="${esc(t.name)}"><img src="${t.icon}" alt=""><span>${esc(t.short)}</span></a>`).join('');
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-try],[data-copy],[data-reveal],[data-read],[data-mission],[data-reset-progress],[data-pyrun],[data-pyreset],[data-pyconsole],[data-excheck],[data-pyviz],[data-pv]');
      if (!t) return;
      if (t.dataset.pyviz !== undefined) return openViz(t.closest('.pycell'));
      if (t.dataset.pv) return vizControl(t);
      if (t.dataset.try !== undefined) { openDock(); T.type(t.dataset.try); EX280.toast(TR === 'python' ? 'Code prêt : appuie sur Entrée dans la console' : 'Commande prête : appuie sur Entrée dans le terminal'); }
      else if (t.dataset.copy !== undefined) {
        const pre = t.closest('.code').querySelector('pre');
        const txt = pre.innerText.split('\n').filter((l) => !/^\s*\.\.\.\s*$/.test(l)).join('\n');
        navigator.clipboard && navigator.clipboard.writeText(txt).then(() => EX280.toast('Copié ✔'));
      } else if (t.dataset.reveal !== undefined) t.closest('.reveal').classList.add('open');
      else if (t.dataset.pyrun !== undefined) runCell(t.closest('.pycell'));
      else if (t.dataset.excheck !== undefined) checkExercise(t.closest('.exercise'));
      else if (t.dataset.pyreset !== undefined) {
        const cell = t.closest('.pycell'), ta = $('textarea', cell);
        ta.value = cell.dataset.orig; syncCell(ta); $('.pyout', cell).classList.remove('show');
        const ex = t.closest('.exercise'); if (ex) localStorage.removeItem('ex280.ex.' + ex.dataset.ex);
      } else if (t.dataset.pyconsole !== undefined) { openDock(); T.runBlock($('textarea', t.closest('.pycell')).value); }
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
    // éditeur des cellules Python
    document.addEventListener('input', (e) => {
      if (!e.target.matches('.pyedit textarea')) return;
      syncCell(e.target);
      const ex = e.target.closest('.exercise'); if (ex) localStorage.setItem('ex280.ex.' + ex.dataset.ex, e.target.value);
    });
    document.addEventListener('keydown', (e) => {
      if (!e.target.matches('.pyedit textarea')) return;
      const ta = e.target;
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); const ex = ta.closest('.exercise'); if (ex && !e.shiftKey) checkExercise(ex); else runCell(ta.closest('.pycell')); }
      else if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('    ', ta.selectionStart, ta.selectionEnd, 'end'); syncCell(ta); }
      else if (e.key === 'Enter') { // auto-indentation
        const s = ta.selectionStart, line = ta.value.slice(0, s).split('\n').pop();
        let ind = line.match(/^\s*/)[0]; if (/:\s*$/.test(line)) ind += '    ';
        e.preventDefault(); ta.setRangeText('\n' + ind, s, ta.selectionEnd, 'end'); syncCell(ta);
      }
    });
    $('#btn-term').addEventListener('click', toggleDock);
    $('#dock-close').addEventListener('click', () => document.body.classList.remove('dock-open'));
    $('#dock-missions').addEventListener('click', () => T.togglePanel());
    $('#dock-viz').addEventListener('click', () => T.toggleViz && T.toggleViz());
    $('#dock-full').addEventListener('click', () => { location.hash = L('terminal'); });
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
    const bar = $('#dock-bar'), dock = $('#dock');
    bar.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      const move = (ev) => { const h = Math.min(window.innerHeight - 80, Math.max(140, window.innerHeight - ev.clientY)); dock.style.height = h + 'px'; };
      const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); };
      document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    });
    document.addEventListener('term:ran', () => { if (!/\/terminal$/.test(location.hash)) return; renderSidebar(currentRoute()); });
  }

  /* ===================== démarrage ===================== */
  document.documentElement.dataset.theme = localStorage.getItem('ex280.theme') || 'dark';
  window.addEventListener('hashchange', route);
  setupGlobal();
  setupSearch();
  route();
})();
