/* Écran de connexion + sauvegarde/restauration de la progression.
 * ⚠️ Site statique : cette connexion est une simple porte d'entrée dans le navigateur,
 * pas une vraie sécurité (le code est public). La progression reste dans ce navigateur
 * (localStorage) ; le menu 👤 permet de l'exporter dans un fichier et de la réimporter ailleurs. */
(function () {
  'use strict';
  const USERS = { anas: { name: 'Anas', hash: 'bdec2d412d93a5726a827665ebd231beed87b16e08f116d38a5156567ba9e426' } };
  const LS = 'ex280.session';
  const $ = (s) => document.querySelector(s);

  async function sha256(txt) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return null;
  }
  const session = () => { try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); return s && USERS[s.id] ? s : null; } catch (e) { return null; } };

  function showLogin() {
    document.body.classList.add('locked');
    const bg = document.createElement('div');
    bg.id = 'login';
    bg.innerHTML = `<form class="login-box" autocomplete="on">
      <div class="login-logos"><img src="assets/img/openshift-icon.png" alt=""><img src="assets/img/docker-icon.png" alt=""><img src="assets/img/python-icon.png" alt=""></div>
      <h1>Mon espace d’apprentissage</h1>
      <p class="muted">OpenShift · Docker · Python</p>
      <label>Utilisateur<input name="u" autocomplete="username" required autofocus></label>
      <label>Mot de passe<input name="p" type="password" autocomplete="current-password" required></label>
      <div class="login-err" aria-live="polite"></div>
      <button class="btn primary" type="submit">Se connecter</button>
      <p class="login-note">Ta progression est enregistrée automatiquement dans ce navigateur.</p>
    </form>`;
    document.body.appendChild(bg);
    const f = bg.querySelector('form');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = f.u.value.trim().toLowerCase();
      const u = USERS[id];
      const h = await sha256('ex280|' + id + '|' + f.p.value);
      const ok = u && (h ? h === u.hash : f.p.value === u.name);
      if (!ok) { f.querySelector('.login-err').textContent = 'Utilisateur ou mot de passe incorrect.'; f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); return; }
      localStorage.setItem(LS, JSON.stringify({ id, at: Date.now() }));
      bg.classList.add('bye');
      setTimeout(() => bg.remove(), 450);
      document.body.classList.remove('locked');
      renderUser();
      welcome(u.name);
    });
  }

  function welcome(name) {
    const last = localStorage.getItem('ex280.last');
    const t = document.createElement('div');
    t.className = 'toast welcome';
    t.innerHTML = `👋 Salam ${name} !${last && last !== location.hash ? ` <a href="${last}">▶ Reprendre là où tu t’es arrêté</a>` : ''}`;
    document.body.appendChild(t);
    t.querySelector('a') && t.querySelector('a').addEventListener('click', () => t.remove());
    setTimeout(() => t.remove(), 7000);
  }

  /* ---------- sauvegarde ---------- */
  function exportProgress() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('ex280.') && k !== LS) data[k] = localStorage.getItem(k); }
    const blob = new Blob([JSON.stringify({ app: 'ex280-revision', version: 1, date: new Date().toISOString(), data }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sauvegarde-apprentissage-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    EX280.toast('Sauvegarde téléchargée ✔');
  }
  function importProgress() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.addEventListener('change', async () => {
      try {
        const j = JSON.parse(await inp.files[0].text());
        if (j.app !== 'ex280-revision' || !j.data) throw new Error('fichier invalide');
        for (const [k, v] of Object.entries(j.data)) if (k.startsWith('ex280.') && k !== LS) localStorage.setItem(k, v);
        EX280.toast('Progression restaurée ✔ Rechargement…');
        setTimeout(() => location.reload(), 900);
      } catch (e) { EX280.toast('Impossible de lire ce fichier de sauvegarde'); }
    });
    inp.click();
  }

  function renderUser() {
    const s = session();
    let box = $('#user-menu');
    if (!s) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'user-menu';
      box.className = 'user-menu';
      $('.top-actions').prepend(box);
    }
    box.innerHTML = `<button class="icon-btn" id="btn-user" aria-haspopup="true">👤 <span class="lbl">${USERS[s.id].name}</span></button>
      <div class="user-drop"><div class="user-head">Connecté : <b>${USERS[s.id].name}</b></div>
      <button data-u="export">💾 Télécharger ma sauvegarde</button>
      <button data-u="import">📂 Restaurer une sauvegarde</button>
      <button data-u="logout">🚪 Se déconnecter</button>
      <div class="user-note">La progression est gardée dans ce navigateur, même après déconnexion. Pour la retrouver sur un autre appareil : télécharge la sauvegarde ici puis restaure-la là-bas.</div></div>`;
    box.querySelector('#btn-user').addEventListener('click', (e) => { e.stopPropagation(); box.classList.toggle('open'); });
    box.querySelector('.user-drop').addEventListener('click', (e) => {
      const a = e.target.dataset.u; if (!a) return;
      box.classList.remove('open');
      if (a === 'export') exportProgress();
      if (a === 'import') importProgress();
      if (a === 'logout') { localStorage.removeItem(LS); renderUser(); showLogin(); }
    });
  }
  document.addEventListener('click', () => { const b = $('#user-menu'); if (b) b.classList.remove('open'); });
  // mémoriser la dernière page visitée (pour « reprendre »)
  window.addEventListener('hashchange', () => { if (/^#\/\w+\/./.test(location.hash)) localStorage.setItem('ex280.last', location.hash); });

  if (session()) renderUser(); else showLogin();
  window.EX280Auth = { exportProgress, importProgress };
})();
