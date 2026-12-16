/* Noyau : registre des chapitres + progression (localStorage). Chargé AVANT les fichiers de contenu. */
(function () {
  const LS = 'ex280.progress';
  let P;
  try { P = JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { P = {}; }
  P.read = P.read || {};      // { 'ch01/section-id': true }
  P.quiz = P.quiz || {};      // { ch01: { best: 0.8, last: 0.7, n: 3 } }
  P.missions = P.missions || {};
  P.cards = P.cards || {};    // { cardKey: 'known' | 'again' }
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(P)); } catch (e) { /* plein */ } };

  const EX280 = {
    /* Les parcours (onglets du haut). Chaque chapitre a un champ track. */
    tracks: [
      { id: 'openshift', name: 'EX280 · OpenShift', short: 'OpenShift', icon: 'assets/img/openshift-icon.png', logo: 'assets/img/openshift.png', tagline: 'Référentiel de révision de la formation DO280 pour la certification EX280.', term: 'oc' },
      { id: 'docker', name: 'Docker', short: 'Docker', icon: 'assets/img/docker-icon.png', logo: 'assets/img/docker.png', tagline: 'Parcours complet : des conteneurs à Docker Compose, avec un terminal docker simulé.', term: 'docker' },
      { id: 'python', name: 'Python', short: 'Python', icon: 'assets/img/python-icon.png', logo: 'assets/img/python.png', tagline: 'De débutant à l’intelligence artificielle, avec du vrai Python exécuté dans ton navigateur.', term: 'python' },
    ],
    track(id) { return this.tracks.find((t) => t.id === id); },
    chaptersOf(track) { return this.chapters.filter((c) => c.track === track); },
    chapters: [],
    addChapter(ch) {
      ch.track = ch.track || 'openshift';
      ch.exercises = ch.exercises || [];
      ch.sections = ch.sections || [];
      ch.commands = ch.commands || [];
      ch.quiz = ch.quiz || [];
      ch.flashcards = ch.flashcards || [];
      ch.missions = ch.missions || [];
      this.chapters.push(ch);
      this.chapters.sort((a, b) => a.num - b.num);
      return ch;
    },
    chapter(id) { return this.chapters.find((c) => c.id === id); },
    progress: {
      raw: P,
      isRead: (ch, s) => !!P.read[ch + '/' + s],
      setRead(ch, s, v) { if (v) P.read[ch + '/' + s] = true; else delete P.read[ch + '/' + s]; save(); },
      chapterPct(ch) {
        const c = EX280.chapter(ch);
        if (!c || !c.sections.length) return 0;
        const r = c.sections.filter((s) => P.read[ch + '/' + s.id]).length / c.sections.length;
        const q = P.quiz[ch] ? P.quiz[ch].best : 0;
        const all = c.missions.concat(c.exercises);
        const ms = all.length ? all.filter((m) => P.missions[m.id]).length / all.length : null;
        return ms === null ? (r * 0.6 + q * 0.4) : (r * 0.5 + q * 0.3 + ms * 0.2);
      },
      quizScore(key, score) { const q = (P.quiz[key] = P.quiz[key] || { best: 0, n: 0 }); q.last = score; q.best = Math.max(q.best, score); q.n++; save(); },
      quiz: (key) => P.quiz[key],
      missionDone(id) { P.missions[id] = Date.now(); save(); },
      isMissionDone: (id) => !!P.missions[id],
      card: (k) => P.cards[k],
      setCard(k, v) { P.cards[k] = v; save(); },
      reset() { for (const k of Object.keys(P)) P[k] = {}; save(); },
      export: () => JSON.stringify(P),
    },
    toast(msg) {
      const t = document.createElement('div');
      t.className = 'toast';
      t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 2600);
    },
  };
  window.EX280 = EX280;
})();
