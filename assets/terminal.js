/* Interface du terminal simulé + gestion des missions. */
(function () {
  'use strict';
  const keys = (track) => track === 'openshift' ? { sim: 'ex280.sim.v3', mission: 'ex280.mission' } : { sim: 'ex280.sim.' + track, mission: 'ex280.mission.' + track };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  class Terminal {
    constructor(track) {
      this.track = track || 'openshift';
      this.K = keys(this.track);
      this.sim = new OCSim(localStorage.getItem(this.K.sim), { track: this.track });
      this.hist = this.sim.s.hist.slice();
      this.hIdx = this.hist.length;
      this.pending = '';
      this.el = document.createElement('div');
      this.el.className = 'term-host';
      this.el.innerHTML = `<div class="terminal" tabindex="0"><div class="out"></div><div class="inline-input"><span class="prompt"></span><input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Commande"></div></div><div class="mission-panel"></div>`;
      this.term = this.el.querySelector('.terminal');
      this.out = this.el.querySelector('.out');
      this.input = this.el.querySelector('input');
      this.promptEl = this.el.querySelector('.prompt');
      this.panel = this.el.querySelector('.mission-panel');
      this.viz = window.EX280Visual ? EX280Visual.create(this.sim) : null;
      if (this.viz) { this.el.insertBefore(this.viz.el, this.panel); this.toggleViz(localStorage.getItem('ex280.viz') !== '0' && window.innerWidth > 900, true); this.viz.update(); }
      this.mission = null;
      try { this.mission = JSON.parse(localStorage.getItem(this.K.mission) || 'null'); } catch (e) { /* rien */ }
      this.bind();
      this.welcome();
      this.renderPrompt();
      this.renderMission();
    }

    welcome() {
      if (this.track === 'docker') {
        this.print(`<span class="ok">Simulateur Docker</span> <span class="dim">— un faux moteur Docker dans ton navigateur : images, conteneurs, volumes, réseaux, build et Compose.</span>`, true);
        this.print(`<span class="dim">Tape </span>help<span class="dim"> pour la liste des commandes. Projets d'exemple : </span>~/docker-labs/<span class="dim">. Missions guidées : bouton 🎯.</span>`, true);
        return;
      }
      this.print(`<span class="ok">Simulateur OpenShift EX280</span> <span class="dim">— ce n'est pas un vrai cluster, mais les commandes du cours y fonctionnent.</span>`, true);
      this.print(`<span class="dim">Tape </span>help<span class="dim"> pour la liste des commandes. Fichiers des exercices : </span>~/DO280/labs/<span class="dim">. Missions guidées : bouton 🎯.</span>`, true);
      if (this.sim.s.user) this.print(`<span class="dim">(session restaurée : connecté en tant que ${esc(this.sim.s.user)}, projet ${esc(this.sim.s.project || 'aucun')})</span>`, true);
    }

    promptText() {
      const pi = this.sim.promptInfo && this.sim.promptInfo();
      if (pi && pi.container) return `<span class="pr-path">${esc(pi.text)}</span>`;
      const cwd = this.sim.s.cwd;
      const short = cwd === '/home/student' ? '~' : cwd.split('/').pop();
      if (this.track !== 'openshift') return `<span class="pr-user">student@devbox</span>:<span class="pr-path">${esc(cwd.replace('/home/student', '~'))}</span>$&nbsp;`;
      return `<span class="pr-user">[student@workstation</span> <span class="pr-path">${esc(short)}</span><span class="pr-user">]$</span>&nbsp;`;
    }
    renderPrompt() { this.promptEl.innerHTML = this.pending ? '<span class="dim">&gt;&nbsp;</span>' : this.promptText(); }

    print(html, raw) {
      const d = document.createElement('div');
      d.className = 'ln';
      d.innerHTML = raw ? html : esc(html);
      this.out.appendChild(d);
      this.scroll();
      return d;
    }
    printOutput(text, isErr) {
      if (!text) return;
      const isDiff = /^(diff -u|diff --git)/m.test(text);
      const html = esc(text).split('\n').map((l) => {
        if (isErr || /^(error|Error from server|fatal|bash:)/.test(l)) return `<span class="err">${l}</span>`;
        if (/^Warning:/.test(l) || /^💡/.test(l)) return `<span class="warnl">${l}</span>`;
        if (isDiff && /^(diff |---|\+\+\+|@@)/.test(l)) return `<span class="dim">${l}</span>`;
        if (isDiff && /^\+/.test(l)) return `<span class="ok">${l}</span>`;
        if (isDiff && /^-/.test(l)) return `<span class="err">${l}</span>`;
        if (/ (created|configured|patched|restarted|updated|scaled|rolled back)( \(.*\))?$/.test(l) || /^(Login successful|Now using project|--> Success)/.test(l)) return `<span class="ok">${l}</span>`;
        if (/ deleted$/.test(l)) return `<span class="warnl">${l}</span>`;
        return l;
      }).join('\n');
      this.print(html, true);
    }
    scroll() { this.term.scrollTop = this.term.scrollHeight; }
    focus() { this.input.focus({ preventScroll: true }); }

    bind() {
      this.term.addEventListener('click', () => { if (!window.getSelection().toString()) this.focus(); });
      this.input.addEventListener('paste', (e) => {
        const t = (e.clipboardData || window.clipboardData).getData('text');
        if (t.includes('\n')) {
          e.preventDefault();
          const lines = (this.input.value + t).split(/\r?\n/);
          this.input.value = '';
          for (const l of lines) { if (l.trim() || this.pending) this.submit(l); }
        }
      });
      this.input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); const v = this.input.value; this.input.value = ''; this.submit(v); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (this.hIdx > 0) { this.hIdx--; this.input.value = this.hist[this.hIdx] || ''; } }
        else if (e.key === 'ArrowDown') { e.preventDefault(); if (this.hIdx < this.hist.length) { this.hIdx++; this.input.value = this.hist[this.hIdx] || ''; } }
        else if (e.key === 'Tab') {
          e.preventDefault();
          const r = this.sim.complete(this.input.value);
          this.input.value = r.line;
          if (r.options.length) { this.print(this.promptText() + esc(this.input.value), true); this.print(`<span class="opts">${r.options.map(esc).join('   ')}</span>`, true); }
        } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); this.out.innerHTML = ''; }
        else if (e.key === 'c' && e.ctrlKey && !window.getSelection().toString()) { e.preventDefault(); this.print(this.promptText() + esc(this.input.value) + '^C', true); this.input.value = ''; this.pending = ''; this.renderPrompt(); }
      });
    }

    submit(line) {
      this.print((this.pending ? '<span class="dim">&gt;&nbsp;</span>' : this.promptText()) + esc(line), true);
      if (/\\\s*$/.test(line)) { this.pending += line.replace(/\\\s*$/, ' '); this.renderPrompt(); return; }
      const full = (this.pending + line).trim();
      this.pending = '';
      this.renderPrompt();
      this.run(full);
    }

    run(full, opts = {}) {
      if (!full) return;
      if (opts.echo) this.print(this.promptText() + esc(full), true);
      this.hist.push(full); this.hIdx = this.hist.length;
      const r = this.sim.exec(full);
      if (r.clear) this.out.innerHTML = '';
      this.printOutput(r.out, r.err);
      if (r.edit) this.openEditor(r.edit);
      if (this.viz) this.viz.update(full, r);
      this.renderPrompt();
      this.save();
      this.checkMission();
      document.dispatchEvent(new CustomEvent('term:ran', { detail: { cmd: full, err: !!r.err } }));
    }

    type(cmd) { this.input.value = cmd; this.focus(); this.input.setSelectionRange(cmd.length, cmd.length); }

    save() { try { localStorage.setItem(this.K.sim, this.sim.serialize()); localStorage.setItem(this.K.mission, JSON.stringify(this.mission)); } catch (e) { /* quota */ } }

    resetAll() {
      this.sim.reset();
      this.hist = []; this.hIdx = 0;
      this.out.innerHTML = '';
      this.mission = null;
      this.save();
      if (this.viz) this.viz.reset();
      this.welcome(); this.renderPrompt(); this.renderMission();
    }

    /* ----------- éditeur ----------- */
    openEditor({ path, content }) {
      const bg = document.createElement('div');
      bg.className = 'modal-bg';
      bg.innerHTML = `<div class="modal" role="dialog"><header><span>✎ ${esc(path.replace('/home/student', '~'))}</span><span class="sp"></span><button class="btn primary" data-a="save">Enregistrer (Ctrl+S)</button><button class="btn" data-a="close">Fermer (Échap)</button></header><textarea spellcheck="false"></textarea><footer>Éditeur simplifié du simulateur (remplace vi/nano). Indentation YAML : 2 espaces. Tab insère 2 espaces.</footer></div>`;
      document.body.appendChild(bg);
      const ta = bg.querySelector('textarea');
      ta.value = content;
      ta.focus();
      const close = () => { bg.remove(); this.focus(); };
      const save = () => { this.sim.s.fs[path] = ta.value.endsWith('\n') || !ta.value ? ta.value : ta.value + '\n'; this.save(); this.print(`<span class="dim">"${esc(path.replace('/home/student', '~'))}" enregistré</span>`, true); close(); this.checkMission(); };
      bg.addEventListener('click', (e) => { if (e.target === bg) close(); const a = e.target.dataset && e.target.dataset.a; if (a === 'save') save(); if (a === 'close') close(); });
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') close();
        else if (e.key === 's' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
        else if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); }
      });
    }

    /* ----------- missions ----------- */
    findMission(id) { for (const c of EX280.chaptersOf(this.track)) for (const m of c.missions || []) if (m.id === id) return m; return null; }
    startMission(id) {
      this.sim.reset();
      this.hist = []; this.hIdx = 0;
      this.out.innerHTML = '';
      this.welcome();
      this.print('<span class="dim">(environnement simulé réinitialisé pour repartir de zéro)</span>', true);
      this.renderPrompt();
      if (this.viz) { this.viz.reset(); this.toggleViz(true); }
      this.mission = { id, step: 0, since: Date.now() };
      this.save();
      this.panel.classList.add('open');
      this.renderMission();
      const m = this.findMission(id);
      this.print(`<span class="ok">🎯 Mission démarrée : ${esc(m.title)}</span>`, true);
      this.checkMission();
    }
    stopMission() { this.mission = null; this.save(); this.renderMission(); }
    checkMission() {
      if (!this.mission) return;
      const m = this.findMission(this.mission.id);
      if (!m) return;
      const api = this.sim.api(this.mission.since);
      let advanced = false;
      while (this.mission.step < m.steps.length) {
        let ok = false;
        try { ok = !!m.steps[this.mission.step].check(api); } catch (e) { ok = false; }
        if (!ok) break;
        this.mission.step++; advanced = true;
      }
      if (advanced) {
        this.save();
        if (this.mission.step >= m.steps.length) {
          this.print(`<span class="ok">🏆 Mission « ${esc(m.title)} » terminée. Bravo !</span>`, true);
          EX280.progress.missionDone(m.id);
        } else this.print(`<span class="ok">✔ Étape validée (${this.mission.step}/${m.steps.length})</span>`, true);
      }
      this.renderMission();
    }
    renderMission() {
      if (!this.mission) {
        const all = EX280.chaptersOf(this.track).flatMap((c) => (c.missions || []).map((m) => ({ ...m, ch: c })));
        this.panel.innerHTML = `<h4>🎯 Missions</h4><div class="intro">Des scénarios guidés qui vérifient automatiquement ton travail dans le terminal.</div>` +
          all.map((m) => `<div class="mstep"><span class="st">${EX280.progress.isMissionDone(m.id) ? '✅' : '○'}</span><div><b>${esc(m.title)}</b><br><span class="dim" style="color:#98a1b0">${this.track === 'openshift' ? 'Ch.' : 'Étape'} ${m.ch.num}</span> · <button data-start="${m.id}">démarrer</button></div></div>`).join('') +
          `<div class="mstep"><span class="st">↺</span><div><button data-reset="1">Réinitialiser l'environnement simulé</button></div></div>`;
      } else {
        const m = this.findMission(this.mission.id);
        if (!m) { this.mission = null; return this.renderMission(); }
        const done = this.mission.step >= m.steps.length;
        this.panel.innerHTML = `<h4>🎯 ${esc(m.title)}</h4><div class="intro">${m.intro}</div>` +
          m.steps.map((s, i) => {
            const cls = i < this.mission.step ? 'done' : i === this.mission.step ? 'cur' : 'todo';
            return `<div class="mstep ${cls}"><span class="st">${cls === 'done' ? '✔' : cls === 'cur' ? '➜' : i + 1}</span><div class="txt">${s.text}${cls === 'cur' ? `<div><button data-hint="${i}">indice</button></div><div class="hint" id="h${i}">${esc(s.hint)}</div>` : ''}</div></div>`;
          }).join('') +
          `<div class="mstep"><span class="st"></span><div>${done ? '<b style="color:#7ee787">Mission réussie 🏆</b><br>' : ''}<button data-stop="1">${done ? 'retour aux missions' : 'abandonner la mission'}</button> · <button data-reset="1">réinitialiser</button></div></div>`;
      }
      this.panel.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => this.startMission(b.dataset.start)));
      this.panel.querySelectorAll('[data-stop]').forEach((b) => b.addEventListener('click', () => this.stopMission()));
      this.panel.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', () => { if (confirmReset()) { const id = this.mission && this.mission.id; this.resetAll(); if (id) this.startMission(id); } }));
      this.panel.querySelectorAll('[data-hint]').forEach((b) => b.addEventListener('click', () => { const h = this.panel.querySelector('#h' + b.dataset.hint); h.classList.toggle('show'); }));
    }
    togglePanel(force) { this.panel.classList.toggle('open', force); }
    toggleViz(force, silent) {
      if (!this.viz) return;
      const on = this.viz.el.classList.toggle('open', force);
      if (!silent) localStorage.setItem('ex280.viz', on ? '1' : '0');
      this.el.classList.toggle('with-viz', on);
    }
  }

  /* Pas de boîte de dialogue bloquante : double-clic de confirmation */
  let lastReset = 0;
  function confirmReset() {
    const now = Date.now();
    if (now - lastReset < 3000) { lastReset = 0; return true; }
    lastReset = now;
    EX280.toast('Clique encore une fois pour confirmer la réinitialisation');
    return false;
  }

  window.EX280Terminal = Terminal;
})();
