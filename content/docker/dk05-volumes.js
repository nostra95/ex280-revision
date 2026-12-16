/* Docker · Étape 5 : Volumes et bind mounts */
EX280.addChapter({
  track: 'docker',
  id: 'dk05',
  num: 5,
  level: 'Intermédiaire',
  title: 'Persister les données : volumes et bind mounts',
  short: 'Volumes',
  goal: 'Garder les données au-delà de la vie d’un conteneur avec les volumes, et partager des fichiers de l’hôte avec les bind mounts.',
  sections: [
    {
      id: 'probleme',
      title: 'Le problème : les conteneurs sont éphémères',
      blocks: [
        { t: 'p', h: 'La couche en écriture d’un conteneur disparaît avec <code>docker rm</code>. Si ta base PostgreSQL écrit ses données dans le conteneur, tu perds tout à la prochaine mise à jour de l’image. Solution : stocker les données <b>en dehors</b> du conteneur, dans un <b>montage</b>.' },
        { t: 'diagram', caption: 'Trois façons de monter du stockage dans un conteneur.',
          svg: () => D.svg(760, 230, [
            D.group(10, 10, 300, 210, 'Hôte'),
            D.box(25, 45, 270, 50, '/var/lib/docker/volumes/data', 'code', 'volume géré par Docker'),
            D.box(25, 105, 270, 50, '/home/student/site', 'warn', 'dossier de l’hôte'),
            D.box(25, 165, 270, 45, 'mémoire RAM', 'muted'),
            D.group(450, 10, 300, 210, 'Conteneur'),
            D.box(465, 45, 270, 50, '/var/lib/postgresql/data', 'ok'),
            D.box(465, 105, 270, 50, '/usr/share/nginx/html', 'ok'),
            D.box(465, 165, 270, 45, '/tmp', 'ok'),
            D.arrow(295, 70, 465, 70, 'volume'), D.arrow(295, 130, 465, 130, 'bind mount'), D.arrow(295, 187, 465, 187, 'tmpfs'),
          ], 'Montages') },
        { t: 'table', head: ['Type', 'Syntaxe', 'Quand l’utiliser'], rows: [
          ['<b>Volume nommé</b>', '<code>-v data:/chemin</code>', 'Données d’application (bases de données…). Géré par Docker, portable. ✅ Par défaut.'],
          ['<b>Bind mount</b>', '<code>-v /chemin/hôte:/chemin</code>', 'Développement (code source modifié en direct), fichiers de config.'],
          ['<b>tmpfs</b>', '<code>--tmpfs /tmp</code>', 'Données temporaires sensibles, jamais écrites sur disque.'],
        ] },
      ],
    },
    {
      id: 'volumes',
      title: 'Les volumes nommés',
      blocks: [
        { t: 'code', code: '$ docker volume create data\n$ docker run --rm -v data:/data alpine sh -c "echo bonjour > /data/msg.txt"\n$ docker run --rm -v data:/data alpine cat /data/msg.txt     # un AUTRE conteneur relit la donnée\nbonjour\n$ docker volume ls\n$ docker volume inspect data', try: false },
        { t: 'try', cmds: ['docker volume create data', 'docker run --rm -v data:/data alpine sh -c "echo bonjour > /data/msg.txt"', 'docker run --rm -v data:/data alpine cat /data/msg.txt', 'docker volume ls', 'docker volume inspect data'] },
        { t: 'callout', kind: 'tip', title: 'Une base de données persistante', h: '<code>docker run -d --name db -e POSTGRES_PASSWORD=secret -v pgdata:/var/lib/postgresql/data postgres:16</code><br>Tu peux supprimer et recréer le conteneur <code>db</code> (ou passer à une nouvelle version mineure) : les données restent dans <code>pgdata</code>.' },
        { t: 'callout', kind: 'warn', title: 'Supprimer un volume = supprimer les données', h: '<code>docker volume rm</code> et <code>docker volume prune</code> sont définitifs. <code>docker rm -v</code> supprime les volumes <b>anonymes</b> du conteneur (pas les volumes nommés).' },
      ],
    },
    {
      id: 'bind',
      title: 'Les bind mounts',
      blocks: [
        { t: 'p', h: 'Un bind mount monte un dossier de ton hôte dans le conteneur. Toute modification d’un côté est visible de l’autre immédiatement : parfait pour développer sans reconstruire l’image.' },
        { t: 'code', code: '$ cd ~/docker-labs/monsite\n$ docker run -d --name site -p 8081:80 -v $(pwd):/usr/share/nginx/html:ro nginx:alpine\n$ curl localhost:8081           # sert le index.html de TON dossier', try: false },
        { t: 'try', cmds: ['cd ~/docker-labs/monsite', 'docker run -d --name site -p 8081:80 -v $(pwd):/usr/share/nginx/html:ro nginx:alpine', 'curl localhost:8081', 'docker exec -it site sh'] },
        { t: 'callout', kind: 'info', title: ':ro = lecture seule', h: 'Ajoute <code>:ro</code> quand le conteneur n’a pas à modifier les fichiers. Une tentative d’écriture échouera avec <i>Read-only file system</i>. Bonne pratique de sécurité.' },
        { t: 'callout', kind: 'tip', title: '-v ou --mount ?', h: '<code>--mount type=bind,source=$(pwd),target=/app,readonly</code> est plus verbeux mais plus explicite. Différence notable : avec <code>-v</code>, un dossier hôte inexistant est créé ; avec <code>--mount</code>, c’est une erreur.' },
        { t: 'reveal', q: 'Avec -v data:/data, comment Docker sait-il que « data » est un volume et pas un dossier ?', a: 'Un chemin hôte commence par / (ou . / ~). Un simple nom désigne un volume nommé.' },
      ],
    },
  ],
  commands: [
    { id: 'docker-volume-create', cmd: 'docker volume create', cat: 'Stockage', summary: 'Créer un volume nommé.', why: 'Préparer un stockage persistant (créé automatiquement aussi au premier -v).', syntax: 'docker volume create NOM', options: [], examples: [['docker volume create pgdata', '']] },
    { id: 'docker-volume-ls', cmd: 'docker volume ls / inspect', cat: 'Stockage', summary: 'Lister les volumes ou afficher leur détail.', why: 'Voir où sont stockées les données (Mountpoint).', syntax: 'docker volume ls [-f dangling=true] | docker volume inspect NOM', options: [['-f dangling=true', 'Volumes non utilisés']], examples: [['docker volume ls', ''], ['docker volume inspect pgdata', '']] },
    { id: 'docker-volume-rm', cmd: 'docker volume rm / prune', cat: 'Stockage', summary: 'Supprimer un volume (ou tous les volumes inutilisés).', why: 'Libérer de l’espace. Attention : les données sont perdues.', syntax: 'docker volume rm NOM | docker volume prune [-a] [-f]', options: [['-f', 'Sans confirmation'], ['-a', '(prune) inclure les volumes nommés']], examples: [['docker volume rm data', '']], pitfalls: 'Impossible de supprimer un volume utilisé par un conteneur (même arrêté).' },
    { id: 'docker-run-v', cmd: 'docker run -v', cat: 'Stockage', summary: 'Monter un volume ou un dossier dans un conteneur.', why: 'Persister ou partager des fichiers.', syntax: 'docker run -v VOLUME:/chemin[:ro] | -v /chemin/hote:/chemin[:ro] IMAGE', options: [[':ro', 'Lecture seule'], ['--mount type=volume,src=..,dst=..', 'Syntaxe longue'], ['--tmpfs /chemin', 'Montage en mémoire']], examples: [['docker run -d -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD=x postgres:16', ''], ['docker run -d -p 8081:80 -v $(pwd):/usr/share/nginx/html:ro nginx', '']] },
    { id: 'docker-cp', cmd: 'docker cp', cat: 'Stockage', summary: 'Copier des fichiers entre l’hôte et un conteneur.', why: 'Récupérer un fichier de log, injecter une config ponctuellement.', syntax: 'docker cp CONTENEUR:/chemin DEST | docker cp SRC CONTENEUR:/chemin', options: [], examples: [['docker cp web:/etc/nginx/nginx.conf .', ''], ['docker cp index.html web:/usr/share/nginx/html/', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Quel type de montage choisir pour les données d’une base PostgreSQL ?', choices: ['Un volume nommé', 'Un tmpfs', 'Aucun, la couche du conteneur suffit', 'Un bind mount en lecture seule'], answer: 0 },
    { type: 'mcq', q: 'Que se passe-t-il pour le volume pgdata si on supprime le conteneur db ?', choices: ['Il reste, avec ses données', 'Il est supprimé', 'Il est vidé', 'Il est converti en image'], answer: 0 },
    { type: 'cmd', q: 'Lance nginx en arrière-plan en montant le dossier courant en lecture seule sur /usr/share/nginx/html.', answers: ['docker run -d -v $(pwd):/usr/share/nginx/html:ro nginx'], match: ['^docker (container )?run (?=.*(-d|--detach)\\b)(?=.*-v (\\$\\(pwd\\)|\\$PWD|\\.)/?:/usr/share/nginx/html:ro).*nginx(:[\\w.]+)?$'] },
    { type: 'cmd', q: 'Liste les volumes.', answers: ['docker volume ls'], match: ['^docker volume (ls|list)$'] },
    { type: 'mcq', q: 'Un bind mount est surtout utile pour…', choices: ['développer en voyant ses modifications de code en direct', 'stocker une base de production', 'accélérer le réseau', 'réduire la taille de l’image'], answer: 0 },
    { type: 'mcq', q: 'Avec :ro, que se passe-t-il si le conteneur tente d’écrire ?', choices: ['Erreur « Read-only file system »', 'L’écriture va dans la couche du conteneur', 'Le conteneur s’arrête', 'L’écriture réussit'], answer: 0 },
  ],
  flashcards: [
    ['Volume nommé vs bind mount ?', 'Volume : géré par Docker (/var/lib/docker/volumes). Bind : un dossier précis de l’hôte.'],
    ['Comment monter en lecture seule ?', 'Ajouter <code>:ro</code> : <code>-v data:/data:ro</code>'],
    ['docker rm -v supprime quoi ?', 'Le conteneur et ses volumes <b>anonymes</b> (pas les volumes nommés).'],
    ['Copier un fichier depuis un conteneur ?', '<code>docker cp web:/chemin/fichier .</code>'],
  ],
  missions: [
    { id: 'dk-m5', title: 'Mission : des données qui survivent', intro: 'Prouve qu’un volume survit à ses conteneurs, puis sers ton propre site avec un bind mount.', steps: [
      { text: 'Crée le volume <b>notes</b>.', hint: 'docker volume create notes', check: (s) => !!s.volume('notes') },
      { text: 'Avec un conteneur alpine jetable (<code>--rm</code>), écris « salam » dans <code>/data/note.txt</code> du volume notes.', hint: 'docker run --rm -v notes:/data alpine sh -c "echo salam > /data/note.txt"', check: (s) => { const v = s.volume('notes'); return v && Object.keys(v.files).some((f) => /note\.txt$/.test(f)); } },
      { text: 'Relis le fichier avec un <b>autre</b> conteneur jetable.', hint: 'docker run --rm -v notes:/data alpine cat /data/note.txt', check: (s) => s.ran(/-v notes:\/data.* cat \/data\/note\.txt/) },
      { text: 'Va dans <code>~/docker-labs/monsite</code> et sers ce dossier avec nginx:alpine nommé <b>site</b>, en lecture seule, sur le port <b>8081</b>.', hint: 'cd ~/docker-labs/monsite  puis  docker run -d --name site -p 8081:80 -v $(pwd):/usr/share/nginx/html:ro nginx:alpine', check: (s) => { const c = s.container('site'); return c && c.status === 'running' && c.mounts.some((m) => m.type === 'bind' && m.ro && m.dst === '/usr/share/nginx/html') && !!s.http(8081); } },
      { text: 'Vérifie avec curl que c’est bien ta page qui est servie.', hint: 'curl localhost:8081', check: (s) => s.ran(/^curl .*:8081/) },
    ] },
  ],
});
