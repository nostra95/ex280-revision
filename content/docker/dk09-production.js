/* Docker · Étape 9 : Bonnes pratiques, sécurité, ménage */
EX280.addChapter({
  track: 'docker',
  id: 'dk09',
  num: 9,
  level: 'Pro',
  title: 'Bonnes pratiques, sécurité et exploitation',
  short: 'Prod & sécurité',
  goal: 'Produire des images petites et sûres, limiter les ressources, redémarrer automatiquement, diagnostiquer et faire le ménage.',
  sections: [
    {
      id: 'images-propres',
      title: 'Des images petites et sûres',
      blocks: [
        { t: 'list', items: [
          '<b>Base minimale</b> : <code>-slim</code>, <code>-alpine</code>, <i>distroless</i> ou <code>ubi-minimal</code> (Red Hat). Moins de paquets = moins de failles.',
          '<b>Version fixée</b> : <code>python:3.12.7-slim</code>, jamais <code>latest</code>.',
          '<b>Multi-stage</b> : pas de compilateur ni de code source dans l’image finale.',
          '<b>.dockerignore</b> : pas de <code>.git</code>, <code>.env</code>, clés…',
          '<b>Pas de secrets dans l’image</b> : ni <code>ENV PASSWORD=…</code>, ni <code>COPY id_rsa</code>. Ils restent lisibles dans <code>docker history</code> ! Passe-les à l’exécution (<code>-e</code>, fichiers montés, secrets de l’orchestrateur).',
          '<b>Utilisateur non-root</b> : <code>USER 1000</code>. OpenShift lance d’ailleurs les conteneurs avec un UID aléatoire non-root par défaut.',
          '<b>Scanner</b> les images : <code>docker scout cves monimage</code>, Trivy, ou le scan de Quay.',
        ] },
        { t: 'code', title: 'Dockerfile « production » pour Flask', code: 'FROM python:3.12-slim\nENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt \\\n    && useradd -u 1000 -m app\nCOPY --chown=app . .\nUSER app\nEXPOSE 5000\nHEALTHCHECK --interval=30s CMD python -c "import urllib.request; urllib.request.urlopen(\'http://localhost:5000\')"\nCMD ["python", "app.py"]' },
      ],
    },
    {
      id: 'execution',
      title: 'Exécuter de façon robuste',
      blocks: [
        { t: 'table', head: ['Option', 'Effet'], rows: [
          ['<code>--restart unless-stopped</code>', 'Redémarre le conteneur s’il plante ou au reboot de la machine (sauf arrêt manuel). Aussi : <code>no</code>, <code>on-failure[:N]</code>, <code>always</code>.'],
          ['<code>-m 256m</code> / <code>--memory</code>', 'Limite de RAM : au-delà, le processus est tué (OOMKilled).'],
          ['<code>--cpus 0.5</code>', 'Au plus un demi-cœur.'],
          ['<code>-u 1000</code>', 'Exécuter en tant qu’UID 1000 au lieu de root.'],
          ['<code>--read-only</code>', 'Système de fichiers du conteneur en lecture seule (+ <code>--tmpfs /tmp</code> si besoin).'],
          ['<code>--cap-drop ALL</code>', 'Retirer les privilèges Linux inutiles.'],
          ['<code>--env-file .env</code>', 'Charger les variables depuis un fichier (non versionné).'],
        ] },
        { t: 'code', code: '$ docker run -d --name api --restart unless-stopped -m 256m --cpus 0.5 -u 1000 -p 5000:5000 flask-app:1.0\n$ docker stats --no-stream\n$ docker inspect -f "{{.HostConfig.RestartPolicy.Name}}" api', try: false },
        { t: 'callout', kind: 'tip', title: 'Lien avec Kubernetes / OpenShift', h: 'Ces options ont leurs équivalents dans un Pod : <code>resources.limits</code> (mémoire/CPU), <code>securityContext.runAsUser</code>, <code>readOnlyRootFilesystem</code>, <code>livenessProbe</code> (≈ HEALTHCHECK), et le redémarrage est géré par le Deployment.' },
      ],
    },
    {
      id: 'diagnostic',
      title: 'Diagnostiquer un conteneur qui ne démarre pas',
      blocks: [
        { t: 'p', h: 'La méthode, dans l’ordre :' },
        { t: 'list', items: [
          '1. <code>docker ps -a</code> : état et <b>code de sortie</b> (<code>Exited (1)</code> = erreur de l’appli, <code>137</code> = tué / OOM, <code>127</code> = commande introuvable).',
          '2. <code>docker logs CONTENEUR</code> : le message d’erreur est presque toujours là.',
          '3. <code>docker inspect</code> : variables, montages, commande réellement lancée.',
          '4. Lancer l’image en interactif pour explorer : <code>docker run -it --rm --entrypoint sh IMAGE</code>.',
        ] },
        { t: 'p', h: 'Exemple réel : PostgreSQL sans mot de passe refuse de démarrer.' },
        { t: 'try', cmds: ['docker run -d --name db postgres:16', 'docker ps -a', 'docker logs db', 'docker rm db', 'docker run -d --name db -e POSTGRES_PASSWORD=secret postgres:16', 'docker logs db'] },
      ],
    },
    {
      id: 'menage',
      title: 'Faire le ménage',
      blocks: [
        { t: 'code', code: '$ docker system df              # espace utilisé : images, conteneurs, volumes, cache\n$ docker container prune        # conteneurs arrêtés\n$ docker image prune -a         # images non utilisées\n$ docker volume prune           # volumes non utilisés (⚠️ données)\n$ docker builder prune          # cache de build\n$ docker system prune           # conteneurs arrêtés + réseaux + images dangling + cache\n$ docker system prune -a --volumes   # le grand nettoyage (⚠️)', try: false },
        { t: 'try', cmds: ['docker system df', 'docker container prune -f', 'docker system prune -f'] },
      ],
    },
  ],
  commands: [
    { id: 'docker-run-restart', cmd: 'docker run --restart', cat: 'Exploitation', summary: 'Politique de redémarrage automatique.', why: 'Garder un service en vie après un crash ou un reboot.', syntax: 'docker run --restart no|on-failure[:N]|always|unless-stopped IMAGE', options: [['unless-stopped', 'Le plus courant'], ['on-failure:3', 'Seulement si code ≠ 0, 3 fois max']], examples: [['docker run -d --restart unless-stopped nginx', '']] },
    { id: 'docker-run-limits', cmd: 'docker run -m / --cpus', cat: 'Exploitation', summary: 'Limiter la mémoire et le CPU d’un conteneur.', why: 'Éviter qu’un conteneur ne mette la machine à genoux.', syntax: 'docker run -m 512m --cpus 1.5 IMAGE', options: [['-m / --memory', 'Limite RAM (b, k, m, g)'], ['--cpus', 'Nombre de cœurs (décimal)']], examples: [['docker run -d -m 256m --cpus 0.5 flask-app:1.0', '']] },
    { id: 'docker-run-user', cmd: 'docker run -u / --read-only', cat: 'Sécurité', summary: 'Exécuter en non-root, système de fichiers en lecture seule.', why: 'Réduire l’impact d’une faille dans l’application.', syntax: 'docker run -u UID[:GID] --read-only [--tmpfs /tmp] [--cap-drop ALL] IMAGE', options: [], examples: [['docker run --rm -u 1000 alpine id', '']] },
    { id: 'docker-system-df', cmd: 'docker system df / prune', cat: 'Ménage', summary: 'Voir et récupérer l’espace disque utilisé par Docker.', why: 'Docker peut vite occuper des dizaines de Go.', syntax: 'docker system df | docker system prune [-a] [--volumes] [-f]', options: [['-a', 'Toutes les images non utilisées'], ['--volumes', 'Aussi les volumes'], ['-f', 'Sans confirmation']], examples: [['docker system df', ''], ['docker system prune -f', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Un conteneur est « Exited (137) ». Cause probable ?', choices: ['Il a été tué (SIGKILL), souvent pour dépassement mémoire', 'Commande introuvable', 'Tout s’est bien passé', 'Erreur de syntaxe du Dockerfile'], answer: 0, explain: '137 = 128 + 9 (SIGKILL). 127 = commande introuvable, 0 = succès.' },
    { type: 'mcq', q: 'Pourquoi ne pas mettre ENV DB_PASSWORD=… dans le Dockerfile ?', choices: ['Le secret est visible par quiconque a l’image (docker history / inspect)', 'ENV ne supporte pas les mots de passe', 'Ça casse le cache', 'Ce n’est pas un problème'], answer: 0 },
    { type: 'cmd', q: 'Lance nginx en arrière-plan avec redémarrage automatique sauf arrêt manuel.', answers: ['docker run -d --restart unless-stopped nginx'], match: ['^docker (container )?run (?=.*(-d|--detach)\\b)(?=.*--restart[ =]unless-stopped).*nginx(:[\\w.]+)?$'] },
    { type: 'cmd', q: 'Affiche l’espace disque utilisé par Docker.', answers: ['docker system df'], match: ['^docker system df( -v)?$'] },
    { type: 'mcq', q: 'Première chose à regarder quand un conteneur s’arrête aussitôt ?', choices: ['docker logs', 'docker images', 'docker network ls', 'docker system prune'], answer: 0 },
    { type: 'mcq', q: 'Quelle option limite la RAM à 256 Mo ?', choices: ['-m 256m', '--cpus 256', '--ram 256', '--limit 256m'], answer: 0 },
  ],
  flashcards: [
    ['Codes de sortie à connaître ?', '0 = OK · 1 = erreur appli · 126 = non exécutable · 127 = introuvable · 137 = SIGKILL (OOM) · 143 = SIGTERM'],
    ['Explorer une image qui plante au démarrage ?', '<code>docker run -it --rm --entrypoint sh IMAGE</code>'],
    ['Le grand ménage ?', '<code>docker system prune -a --volumes</code> (⚠️ supprime aussi les données des volumes)'],
    ['Équivalent Kubernetes de HEALTHCHECK ?', 'Les sondes <code>livenessProbe</code> / <code>readinessProbe</code>.'],
  ],
  missions: [
    { id: 'dk-m9', title: 'Mission : exploitation', intro: 'Répare une base qui ne démarre pas, durcis un service, puis fais le ménage.', steps: [
      { text: 'Lance <b>postgres:16</b> nommé <b>db</b> en arrière-plan, sans aucune option, puis regarde pourquoi il s’arrête.', hint: 'docker run -d --name db postgres:16  puis  docker logs db', check: (s) => s.ran(/^docker (container )?logs .*db/) && !!s.container('db') },
      { text: 'Supprime-le et relance-le correctement avec <code>POSTGRES_PASSWORD=secret</code> et un volume <b>pgdata</b> sur <code>/var/lib/postgresql/data</code>.', hint: 'docker rm db  puis  docker run -d --name db -e POSTGRES_PASSWORD=secret -v pgdata:/var/lib/postgresql/data postgres:16', check: (s) => s.running('db') && !!s.volume('pgdata') },
      { text: 'Lance <b>nginx:alpine</b> nommé <b>front</b> sur le port 8080, avec redémarrage <b>unless-stopped</b> et une limite mémoire de <b>128m</b>.', hint: 'docker run -d --name front -p 8080:80 --restart unless-stopped -m 128m nginx:alpine', check: (s) => { const c = s.container('front'); return c && c.status === 'running' && c.restart === 'unless-stopped' && c.memory === 128; } },
      { text: 'Affiche l’espace disque utilisé par Docker.', hint: 'docker system df', check: (s) => s.ran(/^docker system df/) },
      { text: 'Supprime tous les conteneurs arrêtés sans confirmation.', hint: 'docker container prune -f', check: (s) => s.ran(/^docker (container prune|system prune)/) && !s.containers().some((c) => c.status !== 'running') },
    ] },
  ],
});
