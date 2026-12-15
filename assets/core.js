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
    chapters: [],
    addChapter(ch) {
      ch.sections = ch.sections || [];
      ch.commands = ch.commands || [];
      ch.quiz = ch.quiz || [];
      ch.flashcards = ch.flashcards || [];
      ch.missions = ch.missions || [];
      this.chapters.push(ch);
      this.chapters.sort((a, b) => a.num - b.num);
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
        const ms = c.missions.length ? c.missions.filter((m) => P.missions[m.id]).length / c.missions.length : null;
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
