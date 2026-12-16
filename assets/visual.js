/* Schéma animé « ce qui se passe » à côté du terminal (Docker et OpenShift).
 * EX280Visual.create(sim) renvoie { el, update(lastCmd, res) }.
 * Rendu en HTML/CSS (cartes, puces, animations CSS) recalculé après chaque commande. */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const short = (s, n = 18) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s));

  /* ------------------------------------------------------------------ */
  /* Explications en français de la dernière commande                    */
  /* ------------------------------------------------------------------ */
  function explainDocker(cmd, res, D) {
    if (!cmd) return 'Tape une commande <code>docker</code> : ce schéma montre en direct ce qui se passe sur la machine (images, conteneurs, réseaux, ports, volumes).';
    const c = cmd.trim();
    const err = res && res.err;
    const name = (re) => { const m = c.match(re); return m ? esc(m[1]) : ''; };
    if (err) return `❌ La commande a échoué. Lis le message d’erreur dans le terminal : il dit presque toujours quoi corriger${/💡/.test(res.out || '') ? ' (regarde la ligne 💡)' : ''}.`;
    if (/^docker (container )?run\b/.test(c)) {
      const img = (c.match(/\s([\w./:-]+:[\w.-]+|[a-z][\w./-]+)(\s|$)(?!.*\s-)/) || [])[1];
      const last = D.containers[D.containers.length - 1];
      let s = `🚀 <b>docker run</b> = 3 actions : Docker vérifie que l’image ${last ? `<b>${esc(last.imageRef)}</b>` : esc(img || '')} est là (sinon il la <b>télécharge</b>), <b>crée</b> un conteneur${last ? ` nommé <b>${esc(last.name)}</b>` : ''}, puis le <b>démarre</b>.`;
      if (last && last.ports.length) s += ` Le port <b>${last.ports.map((p) => p.host).join(', ')}</b> de l’hôte est relié au port ${last.ports.map((p) => p.cont).join(', ')} du conteneur (flèche orange).`;
      if (last && last.mounts.length) s += ` Un stockage est monté (${last.mounts.map((m) => (m.type === 'bind' ? 'dossier de l’hôte' : 'volume ' + esc(short(m.src, 14)))).join(', ')}) : les données survivront au conteneur.`;
      if (last && last.status === 'exited') s += ` Son programme s’est terminé tout de suite : il est maintenant <b>arrêté</b> (gris). ${last.exitCode ? 'Code de sortie ' + last.exitCode + ' : regarde <code>docker logs ' + esc(last.name) + '</code>.' : ''}`;
      if (last && last.autoRemove && !D.containers.includes(last)) s += ' Avec <code>--rm</code>, il a été supprimé automatiquement à la fin.';
      return s;
    }
    if (/^docker (image )?pull\b/.test(c)) return '⬇️ <b>docker pull</b> : l’image descend du registre (nuage) vers le stockage local de la machine. Les couches déjà présentes ne sont pas retéléchargées.';
    if (/^docker (image )?build\b/.test(c)) return `🔨 <b>docker build</b> : Docker lit le Dockerfile ligne par ligne, empile des <b>couches</b>, et produit une nouvelle image (${name(/(?:-t|--tag)[ =]([^\s]+)/) || 'sans nom'}) qui apparaît dans la zone Images. Les lignes « CACHED » ont été réutilisées.`;
    if (/^docker (image )?tag\b/.test(c)) return '🏷️ <b>docker tag</b> ajoute juste un <b>deuxième nom</b> à la même image (même ID) : rien n’est copié.';
    if (/^docker (image )?(rmi|rm)\b/.test(c) && /rmi|image rm/.test(c)) return '🗑️ <b>docker rmi</b> retire l’image (ou juste ce nom) du stockage local.';
    if (/^docker (image )?push\b/.test(c)) return '⬆️ <b>docker push</b> envoie l’image vers le registre (nuage) : n’importe quelle machine pourra maintenant faire <code>docker pull</code>.';
    if (/^docker login/.test(c)) return '🔑 <b>docker login</b> enregistre tes identifiants : tu as maintenant le droit de pousser sur ton compte.';
    if (/^docker (container )?(ps|ls)\b/.test(c)) return '👀 <b>docker ps</b> liste les conteneurs <b>en marche</b> (en vert) ; avec <code>-a</code> aussi les arrêtés (en gris).';
    if (/^docker images|^docker image ls/.test(c)) return '📦 Les images sont des <b>modèles</b> en lecture seule, stockés sur la machine. Un conteneur est une instance d’une image.';
    if (/^docker (container )?stop\b/.test(c)) return '⏹️ <b>docker stop</b> envoie un signal d’arrêt au programme du conteneur : il passe en <b>gris</b> (Exited). Ses fichiers sont conservés, <code>docker start</code> peut le relancer.';
    if (/^docker (container )?(start|restart)\b/.test(c)) return '▶️ Le <b>même</b> conteneur repart (même nom, mêmes fichiers) : il redevient vert.';
    if (/^docker (container )?rm\b/.test(c)) return '🗑️ <b>docker rm</b> détruit le conteneur et sa couche en écriture : tout ce qui n’était pas dans un volume est perdu.';
    if (/^docker (container )?(pause|unpause)\b/.test(c)) return '⏸️ Un conteneur en pause est gelé (processus suspendus) mais garde sa mémoire.';
    if (/^docker (container )?exec\b/.test(c)) return `🔧 <b>docker exec</b> lance une commande <b>à l’intérieur</b> d’un conteneur qui tourne déjà${name(/exec\s+(?:-\w+\s+)*([\w.-]+)/) ? ' (' + name(/exec\s+(?:-\w+\s+)*([\w.-]+)/) + ')' : ''}, sans en créer un nouveau.`;
    if (/^docker (container )?logs\b/.test(c)) return '📜 <b>docker logs</b> affiche ce que le programme du conteneur a écrit sur sa sortie : premier réflexe en cas de problème.';
    if (/^docker (container )?inspect\b/.test(c)) return '🔍 <b>docker inspect</b> montre toute la configuration de l’objet en JSON (IP, montages, variables…).';
    if (/^docker network create/.test(c)) return '🕸️ Nouveau <b>réseau</b> (cadre pointillé) : les conteneurs qui y sont branchés peuvent se joindre <b>par leur nom</b> grâce au DNS de Docker.';
    if (/^docker network (connect|disconnect)/.test(c)) return '🔌 Le conteneur est branché / débranché d’un réseau : il apparaît maintenant dans ce cadre.';
    if (/^docker volume create/.test(c)) return '🛢️ Nouveau <b>volume</b> : un espace de stockage géré par Docker, indépendant des conteneurs.';
    if (/^docker (volume|container|image|system|network) prune/.test(c)) return '🧹 Ménage : les objets inutilisés ont disparu du schéma.';
    if (/^docker[ -]compose (up|start)/.test(c)) return '🧩 <b>docker compose up</b> lit compose.yaml et crée d’un coup le réseau du projet, les volumes et un conteneur par service, dans l’ordre des <code>depends_on</code>. Les services se joignent par leur nom.';
    if (/^docker[ -]compose down/.test(c)) return `🧩 <b>docker compose down</b> supprime les conteneurs et le réseau du projet${/-v\b/.test(c) ? ', et ici aussi les volumes (données perdues)' : ' ; les volumes (données) sont conservés'}.`;
    if (/^docker[ -]compose/.test(c)) return '🧩 Commande Compose : elle agit sur les services du projet du dossier courant.';
    if (/^(curl|wget)\b/.test(c)) return '📨 Une requête HTTP (le point lumineux) part de la machine, entre par le <b>port publié</b> de l’hôte, et Docker la redirige vers le port du conteneur, qui répond.';
    if (/^docker system df/.test(c)) return '💽 Espace disque utilisé par les images, conteneurs, volumes et le cache de build.';
    if (/^(cd|ls|cat|vi|nano|echo|pwd)\b/.test(c)) return '📁 Commande du shell de l’hôte : elle n’agit pas sur Docker (le schéma ne change pas).';
    if (/^exit$/.test(c)) return '🚪 Tu es sorti du shell du conteneur.';
    return 'Le schéma montre l’état actuel de Docker sur la machine.';
  }

  function explainOc(cmd, res) {
    if (!cmd) return 'Tape une commande <code>oc</code> : ce schéma montre le cluster en direct (projets, Deployments, pods, Services, Routes, ConfigMaps, Secrets).';
    const c = cmd.trim();
    if (res && res.err) return '❌ La commande a échoué : lis le message d’erreur (et la ligne 💡 s’il y en a une).';
    if (/^oc login/.test(c)) return '🔑 Tu es connecté à l’API du cluster : toutes les commandes <code>oc</code> passent maintenant par elle avec ton identité.';
    if (/^oc new-project|^oc project /.test(c)) return '📂 Un <b>projet</b> (namespace) est un espace isolé du cluster. Il est entouré en bleu quand c’est le projet courant.';
    if (/^oc (apply|create)/.test(c)) return '📄 L’API compare ce que tu décris (le manifeste) à ce qui existe, puis crée ou modifie les objets. Les contrôleurs créent ensuite les <b>pods</b> (ronds) des Deployments.';
    if (/^oc diff/.test(c)) return '🔍 <b>oc diff</b> compare sans rien changer : le schéma reste identique.';
    if (/^oc rollout restart/.test(c)) return '♻️ Les anciens pods sont remplacés par de nouveaux (ils réapparaissent avec une animation) : ils relisent la configuration et les secrets.';
    if (/^oc scale/.test(c)) return '📈 Le Deployment garde maintenant ce nombre de copies : des pods apparaissent ou disparaissent.';
    if (/^oc delete/.test(c)) return '🗑️ L’objet est supprimé ; s’il possédait des pods, ils disparaissent aussi.';
    if (/^oc get|^oc describe/.test(c)) return '👀 Lecture seule : tu regardes l’état du cluster sans le modifier.';
    if (/^oc (set env|patch)/.test(c)) return '✏️ Le Deployment est modifié : OpenShift lance un nouveau déploiement (nouveaux pods).';
    if (/^oc (process|new-app)/.test(c)) return '🧩 Un template a été transformé en liste d’objets prêts à être créés.';
    if (/^oc kustomize/.test(c)) return '🧩 Kustomize assemble base + overlay et affiche le résultat, sans rien appliquer.';
    return 'Le schéma montre l’état actuel du cluster simulé.';
  }

  /* ------------------------------------------------------------------ */
  /* Rendu Docker                                                         */
  /* ------------------------------------------------------------------ */
  function containerCard(c, isNew, gone) {
    const st = gone ? 'gone' : c.status;
    const label = { running: 'en marche', exited: `arrêté${c.exitCode ? ' (code ' + c.exitCode + ')' : ''}`, paused: 'en pause', created: 'créé', gone: 'supprimé' }[st] || st;
    const ports = c.ports.map((p) => `<span class="vz-port" data-hp="${p.host}">:${p.host} → :${p.cont}</span>`).join('');
    const mounts = c.mounts.map((m) => `<span class="vz-mount" title="${esc(m.src)} → ${esc(m.dst)}">${m.type === 'bind' ? '📁' : '🛢'} ${esc(short(m.type === 'bind' ? m.src.replace('/home/student', '~') : (m.anonymous ? 'anonyme' : m.src), 16))}${m.ro ? ' 🔒' : ''}</span>`).join('');
    return `<div class="vz-ctr st-${st} ${isNew ? 'vz-new' : ''}" data-cid="${esc(c.id)}" data-ports="${c.ports.map((p) => p.host).join(' ')}">
      <div class="vz-ctr-top"><span class="vz-dot"></span><b>${esc(short(c.name, 22))}</b></div>
      <div class="vz-ctr-img">📦 ${esc(short(c.imageRef, 24))}</div>
      <div class="vz-ctr-st">${label}${c.compose ? ' · compose' : ''}</div>
      ${ports || mounts ? `<div class="vz-chips">${ports}${mounts}</div>` : ''}
    </div>`;
  }

  function renderDocker(sim, state, lastCmd, res) {
    const D = sim.dk ? sim.dk() : sim.s.dk;
    if (!D) return '';
    const ids = new Set(D.containers.map((c) => c.id));
    const gone = (state.prev || []).filter((c) => !ids.has(c.id));
    const known = new Set((state.prev || []).map((c) => c.id));
    const imgKeys = Object.keys(D.images);
    const newImgs = new Set(imgKeys.filter((k) => state.prevImgs && !state.prevImgs.includes(k)));
    // regrouper les conteneurs par réseau (premier réseau)
    const nets = {};
    const netNames = Object.keys(D.networks).filter((n) => !['host', 'none'].includes(n));
    for (const n of netNames) nets[n] = [];
    nets.host = []; nets.none = [];
    for (const c of [...D.containers, ...gone]) { const n = c.networks[0] || 'bridge'; (nets[n] = nets[n] || []).push(c); }
    const extraNets = (c) => c.networks.slice(1);
    const netBox = (n) => {
      const list = nets[n] || [];
      const builtin = D.networks[n] && D.networks[n].builtin;
      if (!list.length && builtin) return '';
      const also = D.containers.filter((c) => extraNets(c).includes(n));
      return `<div class="vz-net ${builtin ? 'vz-net-default' : 'vz-net-user'}">
        <div class="vz-net-title">🕸️ réseau <b>${esc(n)}</b> ${builtin ? (n === 'bridge' ? '<span class="vz-tag">par défaut · pas de DNS</span>' : '') : '<span class="vz-tag ok">DNS : noms résolus</span>'}</div>
        <div class="vz-ctrs">${list.map((c) => containerCard(c, state.init && !known.has(c.id), !ids.has(c.id))).join('') || '<span class="vz-empty">aucun conteneur</span>'}
        ${also.map((c) => `<div class="vz-ctr vz-alias st-${c.status}"><div class="vz-ctr-top"><span class="vz-dot"></span><b>${esc(c.name)}</b></div><div class="vz-ctr-st">aussi branché ici</div></div>`).join('')}</div></div>`;
    };
    const vols = Object.entries(D.volumes).filter(([, v]) => !v.anonymous);
    const pushed = Object.keys(D.pushed || {});
    const reg = Object.keys(D.registry || {});
    const portsUsed = D.containers.filter((c) => c.status === 'running').flatMap((c) => c.ports.map((p) => ({ p, c })));
    const html = `
      <div class="vz-cloud">
        <div class="vz-reg"><span class="vz-reg-title">☁️ Docker Hub${D.login ? ` · connecté : ${esc(D.login.user)}` : ''}</span>${pushed.map((k) => `<span class="vz-chip img">${esc(short(k, 26))}</span>`).join('') || '<span class="vz-empty">images publiques (nginx, python, postgres…)</span>'}</div>
        ${sim.registryUp && (sim.registryUp() || reg.length) ? `<div class="vz-reg"><span class="vz-reg-title">🏠 registre privé localhost:5000</span>${reg.map((k) => `<span class="vz-chip img">${esc(short(k.replace('localhost:5000/', ''), 22))}</span>`).join('') || '<span class="vz-empty">vide</span>'}</div>` : ''}
      </div>
      <div class="vz-flow" data-flow="cloud"></div>
      <div class="vz-host">
        <div class="vz-host-title"><span>🖥️ Machine <b>devbox</b></span><span class="vz-ports-bar">${portsUsed.map(({ p, c }) => `<span class="vz-hport" data-hp="${p.host}" title="${esc(c.name)}">:${p.host}</span>`).join('') || '<span class="vz-empty">aucun port publié</span>'}</span></div>
        <div class="vz-imgs"><span class="vz-sec">📦 Images locales</span>${imgKeys.filter((k) => !k.startsWith('<none>')).map((k) => `<span class="vz-chip img ${newImgs.has(k) ? 'vz-new' : ''}" title="${esc(D.images[k].id.slice(0, 12))}">${esc(short(k, 26))}</span>`).join('') || '<span class="vz-empty">aucune image</span>'}</div>
        <div class="vz-nets">${netNames.map(netBox).join('')}${(nets.host.length ? netBox('host') : '')}</div>
        ${vols.length ? `<div class="vz-vols"><span class="vz-sec">🛢️ Volumes</span>${vols.map(([n, v]) => { const users = D.containers.filter((c) => c.mounts.some((m) => m.src === n)).map((c) => c.name); return `<span class="vz-vol"><b>${esc(short(n, 22))}</b><small>${Object.keys(v.files).length} fichier(s)${users.length ? ' · monté dans ' + esc(users.join(', ')) : ''}</small></span>`; }).join('')}</div>` : ''}
      </div>`;
    state.prev = D.containers.map((c) => ({ ...c }));
    state.prevImgs = imgKeys;
    state.init = true;
    return { html, explain: explainDocker(lastCmd, res, D) };
  }

  /* ------------------------------------------------------------------ */
  /* Rendu OpenShift                                                      */
  /* ------------------------------------------------------------------ */
  function renderOc(sim, state, lastCmd, res) {
    const S = sim.s;
    const names = Object.keys(S.projects || {}).filter((n) => !S.projects[n].system && (S.user === 'admin' || S.projects[n].requester === S.user));
    const prevPods = state.prevPods || new Set();
    const nowPods = new Set();
    const nsBox = (n) => {
      const p = S.projects[n];
      const objs = Object.values(p.objs);
      const of = (k) => objs.filter((o) => o.kind === k);
      const deps = [...of('Deployment'), ...of('DeploymentConfig')];
      const pods = (d) => p.pods.filter((x) => x.owner === d.metadata.name);
      const podDot = (x) => {
        nowPods.add(x.name);
        const st = sim.podStatus(n, x).st;
        const cls = st === 'Running' ? 'ok' : st === 'ContainerCreating' ? 'wait' : 'bad';
        return `<span class="vz-pod ${cls} ${state.init && !prevPods.has(x.name) ? 'vz-new' : ''}" title="${esc(x.name)} · ${esc(st)}"></span>`;
      };
      return `<div class="vz-ns ${S.project === n ? 'current' : ''}">
        <div class="vz-net-title">📂 projet <b>${esc(n)}</b>${S.project === n ? ' <span class="vz-tag ok">courant</span>' : ''}</div>
        ${of('Route').length ? `<div class="vz-line">${of('Route').map((r) => `<span class="vz-chip route">🌍 ${esc(short(r.spec.host || r.metadata.name, 30))}</span>`).join('')}</div><div class="vz-down">↓</div>` : ''}
        ${of('Service').length ? `<div class="vz-line">${of('Service').map((s) => `<span class="vz-chip svc">🔀 svc/${esc(s.metadata.name)}</span>`).join('')}</div><div class="vz-down">↓</div>` : ''}
        <div class="vz-ctrs">${deps.map((d) => { const ps = pods(d); const bad = ps.some((x) => !['Running', 'ContainerCreating'].includes(sim.podStatus(n, x).st)); return `<div class="vz-ctr ${bad ? 'st-exited bad' : 'st-running'}"><div class="vz-ctr-top"><b>${esc(d.kind === 'DeploymentConfig' ? 'dc' : 'deploy')}/${esc(d.metadata.name)}</b></div><div class="vz-ctr-img">📦 ${esc(short(((d.spec.template.spec.containers || [])[0] || {}).image || '', 30))}</div><div class="vz-pods">${ps.map(podDot).join('')}<small>${ps.length}/${d.spec.replicas ?? 1} pod(s)</small></div></div>`; }).join('') || '<span class="vz-empty">aucun workload</span>'}</div>
        ${of('ConfigMap').length || of('Secret').length || of('PersistentVolumeClaim').length ? `<div class="vz-line">${of('ConfigMap').map((x) => `<span class="vz-chip cm">⚙️ ${esc(short(x.metadata.name, 22))}</span>`).join('')}${of('Secret').map((x) => `<span class="vz-chip sec">🔐 ${esc(short(x.metadata.name, 22))}</span>`).join('')}${of('PersistentVolumeClaim').map((x) => `<span class="vz-chip pvc">🛢 ${esc(x.metadata.name)}</span>`).join('')}</div>` : ''}
      </div>`;
    };
    const html = `<div class="vz-host vz-cluster">
      <div class="vz-host-title"><span>☸️ Cluster OpenShift</span><span class="vz-ports-bar">${S.user ? `<span class="vz-hport">👤 ${esc(S.user)}</span>` : '<span class="vz-empty">non connecté (oc login)</span>'}</span></div>
      <div class="vz-nets">${names.map(nsBox).join('') || '<span class="vz-empty">aucun projet : <code>oc new-project</code></span>'}</div>
      <div class="vz-legend"><span class="vz-pod ok"></span> Running <span class="vz-pod wait"></span> ContainerCreating <span class="vz-pod bad"></span> Erreur / CrashLoopBackOff</div></div>`;
    state.prevPods = nowPods;
    state.init = true;
    return { html, explain: explainOc(lastCmd, res) };
  }

  /* ------------------------------------------------------------------ */
  /* Animation d'une requête HTTP (curl)                                  */
  /* ------------------------------------------------------------------ */
  function animateRequest(root, port) {
    const from = root.querySelector(`.vz-hport[data-hp="${port}"]`);
    const to = [...root.querySelectorAll('.vz-ctr[data-ports]')].find((c) => c.dataset.ports.split(' ').includes(String(port)));
    if (!from || !to) return;
    const box = root.getBoundingClientRect();
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const dot = document.createElement('span');
    dot.className = 'vz-packet';
    root.appendChild(dot);
    const ax = a.left - box.left + a.width / 2 + root.scrollLeft, ay = a.top - box.top + a.height / 2 + root.scrollTop;
    const bx = b.left - box.left + b.width / 2 + root.scrollLeft, by = b.top - box.top + 14 + root.scrollTop;
    dot.animate([
      { transform: `translate(${ax}px, ${ay - 30}px) scale(.6)`, opacity: 0 },
      { transform: `translate(${ax}px, ${ay}px) scale(1)`, opacity: 1, offset: 0.15 },
      { transform: `translate(${bx}px, ${by}px) scale(1.2)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${ax}px, ${ay}px) scale(.9)`, opacity: 1, offset: 0.9 },
      { transform: `translate(${ax}px, ${ay - 30}px) scale(.6)`, opacity: 0 },
    ], { duration: 1800, easing: 'ease-in-out' }).onfinish = () => dot.remove();
    to.classList.add('vz-hit'); setTimeout(() => to.classList.remove('vz-hit'), 1600);
    from.classList.add('vz-hit'); setTimeout(() => from.classList.remove('vz-hit'), 1600);
  }

  function create(sim) {
    const el = document.createElement('div');
    el.className = 'viz-panel';
    el.innerHTML = `<div class="viz-head"><span>👁 Ce qui se passe</span><span class="sp"></span><small>mis à jour après chaque commande</small></div><div class="viz-explain"></div><div class="viz-body"></div>`;
    const state = {};
    const body = el.querySelector('.viz-body'), ex = el.querySelector('.viz-explain');
    let lastHtml = '';
    function update(lastCmd, res) {
      const r = sim.track === 'docker' ? renderDocker(sim, state, lastCmd, res) : renderOc(sim, state, lastCmd, res);
      if (!r) return;
      if (r.html !== lastHtml) { body.innerHTML = r.html; lastHtml = r.html; }
      ex.innerHTML = r.explain;
      ex.classList.remove('vz-flash'); void ex.offsetWidth; ex.classList.add('vz-flash');
      if (sim.track === 'docker') {
        // supprimer les fantômes après l'animation de sortie
        setTimeout(() => body.querySelectorAll('.st-gone').forEach((g) => g.remove()), 900);
        const m = lastCmd && !(res && res.err) && lastCmd.match(/^(?:curl|wget)\s.*?(?:localhost|127\.0\.0\.1):(\d+)/);
        if (m) setTimeout(() => animateRequest(body, +m[1]), 60);
      }
    }
    function reset() { for (const k of Object.keys(state)) delete state[k]; lastHtml = ''; update(); }
    return { el, update, reset };
  }

  window.EX280Visual = { create };
})();
