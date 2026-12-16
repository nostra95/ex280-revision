/* Docker · Étape 7 : Registres */
EX280.addChapter({
  track: 'docker',
  id: 'dk07',
  num: 7,
  level: 'Avancé',
  title: 'Partager ses images : registres et push',
  short: 'Registres',
  goal: 'Nommer correctement une image, se connecter à un registre, pousser et récupérer des images, et monter son propre registre privé.',
  sections: [
    {
      id: 'nommage',
      title: 'Nommer une image pour un registre',
      blocks: [
        { t: 'p', h: 'Le <b>nom</b> d’une image dit où elle sera poussée. <code>docker push</code> regarde le préfixe :' },
        { t: 'table', head: ['Nom', 'Destination'], rows: [
          ['<code>anas/monapp:1.0</code>', 'Docker Hub, compte <b>anas</b>'],
          ['<code>quay.io/anas/monapp:1.0</code>', 'Quay.io, compte anas'],
          ['<code>ghcr.io/anas/monapp:1.0</code>', 'GitHub Container Registry'],
          ['<code>localhost:5000/monapp:1.0</code>', 'Registre privé sur ta machine, port 5000'],
          ['<code>default-route-openshift-image-registry.apps…/projet/monapp</code>', 'Registre interne d’OpenShift'],
        ] },
        { t: 'diagram', caption: 'Le cycle build → tag → push → pull entre deux machines.',
          svg: () => D.svg(760, 200, [
            D.group(10, 10, 250, 180, 'Ton PC'),
            D.box(25, 45, 220, 40, 'docker build -t monapp:1.0', 'code'),
            D.box(25, 95, 220, 40, 'docker tag … anas/monapp:1.0', 'code'),
            D.arrow(245, 135, 310, 105, 'push'),
            D.box(310, 70, 160, 70, 'Registre', 'warn', 'Docker Hub / Quay'),
            D.arrow(470, 105, 530, 105, 'pull'),
            D.group(530, 10, 220, 180, 'Serveur / cluster'),
            D.box(545, 80, 190, 50, 'docker run anas/monapp:1.0', 'ok'),
          ], 'Push et pull') },
      ],
    },
    {
      id: 'login-push',
      title: 'Se connecter et pousser',
      blocks: [
        { t: 'code', code: '$ docker login -u anas                 # demande le mot de passe (ou un token d’accès)\n$ docker tag flask-app:1.0 anas/flask-app:1.0\n$ docker push anas/flask-app:1.0\n$ docker logout', try: false },
        { t: 'callout', kind: 'warn', title: 'Mots de passe', h: 'Dans le simulateur, on écrit <code>docker login -u anas -p secret</code>. En vrai, évite <code>-p</code> (il reste dans l’historique du shell) : utilise un <b>token</b> d’accès et <code>--password-stdin</code> : <code>echo $TOKEN | docker login -u anas --password-stdin</code>.' },
        { t: 'try', cmds: ['docker login -u anas -p secret', 'docker pull nginx:alpine', 'docker tag nginx:alpine anas/monnginx:1.0', 'docker push anas/monnginx:1.0', 'docker logout'] },
        { t: 'callout', kind: 'info', title: '« denied: requested access to the resource is denied »', h: 'Les 3 causes classiques : pas connecté (<code>docker login</code>), image sans préfixe utilisateur (<code>monapp</code> au lieu de <code>anas/monapp</code>), ou préfixe d’un autre compte.' },
      ],
    },
    {
      id: 'registre-prive',
      title: 'Ton propre registre privé',
      blocks: [
        { t: 'p', h: 'Le registre officiel est lui-même… une image Docker : <code>registry:2</code>. Pratique pour tester ou pour un réseau isolé.' },
        { t: 'code', code: '$ docker run -d --name registry -p 5000:5000 -v registry-data:/var/lib/registry registry:2\n$ docker tag monsite:1.0 localhost:5000/monsite:1.0\n$ docker push localhost:5000/monsite:1.0\n$ docker rmi localhost:5000/monsite:1.0\n$ docker pull localhost:5000/monsite:1.0      # revient du registre\n$ curl localhost:5000/v2/_catalog', try: false },
        { t: 'try', cmds: ['docker run -d --name registry -p 5000:5000 registry:2', 'docker pull nginx:alpine', 'docker tag nginx:alpine localhost:5000/nginx:alpine', 'docker push localhost:5000/nginx:alpine', 'curl localhost:5000/v2/_catalog'] },
        { t: 'callout', kind: 'tip', title: 'Lien avec OpenShift', h: 'Dans le parcours EX280, les images viennent de <code>registry.redhat.io</code> ou <code>quay.io</code>, et un <b>pull secret</b> donne les identifiants au cluster. C’est exactement le même mécanisme que <code>docker login</code>, mais stocké dans un Secret.' },
      ],
    },
  ],
  commands: [
    { id: 'docker-login', cmd: 'docker login / logout', cat: 'Registres', summary: 'S’authentifier auprès d’un registre.', why: 'Obligatoire pour pousser, et pour tirer des images privées.', syntax: 'docker login [-u USER] [--password-stdin] [REGISTRE]', options: [['-u', 'Utilisateur'], ['--password-stdin', 'Lire le mot de passe/token sur l’entrée standard'], ['REGISTRE', 'quay.io, ghcr.io… (Docker Hub par défaut)']], examples: [['docker login -u anas', ''], ['echo $TOKEN | docker login ghcr.io -u anas --password-stdin', '']] },
    { id: 'docker-push', cmd: 'docker push', cat: 'Registres', summary: 'Envoyer une image vers un registre.', why: 'Rendre l’image disponible pour d’autres machines (serveurs, CI, Kubernetes).', syntax: 'docker push [REGISTRE/]UTILISATEUR/DEPOT:TAG', options: [['-a', 'Tous les tags']], examples: [['docker push anas/flask-app:1.0', ''], ['docker push localhost:5000/monsite:1.0', '']], pitfalls: 'Il faut d’abord <code>docker tag</code> l’image avec le bon préfixe.' },
    { id: 'registry-2', cmd: 'registry:2', cat: 'Registres', summary: 'Lancer un registre Docker privé.', why: 'Tester un push/pull sans compte, ou héberger ses images en interne.', syntax: 'docker run -d -p 5000:5000 --name registry registry:2', options: [['-v …:/var/lib/registry', 'Persister les images']], examples: [['curl localhost:5000/v2/_catalog', 'Lister les dépôts du registre']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Pour pousser monapp:1.0 sur Docker Hub avec le compte anas, il faut d’abord…', choices: ['docker tag monapp:1.0 anas/monapp:1.0 et docker login', 'docker commit monapp', 'docker save monapp', 'Rien, docker push monapp:1.0 suffit'], answer: 0 },
    { type: 'cmd', q: 'Pousse l’image anas/flask-app:1.0.', answers: ['docker push anas/flask-app:1.0'], match: ['^docker (image )?push anas/flask-app:1\\.0$'] },
    { type: 'cmd', q: 'Lance un registre privé nommé registry, sur le port 5000, en arrière-plan.', answers: ['docker run -d -p 5000:5000 --name registry registry:2'], match: ['^docker (container )?run (?=.*(-d|--detach)\\b)(?=.*(-p|--publish)[ =]5000:5000)(?=.*--name[ =]registry\\b).*registry:2$'] },
    { type: 'mcq', q: 'Pourquoi préférer --password-stdin à -p ?', choices: ['Le mot de passe n’apparaît pas dans l’historique ni dans la liste des processus', 'C’est plus rapide', '-p ne marche pas', 'Pour se connecter à plusieurs registres'], answer: 0 },
    { type: 'mcq', q: 'Où est poussée l’image localhost:5000/web:1.0 ?', choices: ['Sur le registre qui écoute sur le port 5000 de la machine', 'Sur Docker Hub dans le compte localhost', 'Nulle part, c’est invalide', 'Dans un volume'], answer: 0 },
  ],
  flashcards: [
    ['Que détermine le préfixe d’un nom d’image ?', 'Le <b>registre</b> et le compte : <code>quay.io/anas/app</code> → Quay, compte anas.'],
    ['Quelle image lance un registre privé ?', '<code>registry:2</code>'],
    ['Lister le contenu d’un registre privé ?', '<code>curl localhost:5000/v2/_catalog</code>'],
  ],
  missions: [
    { id: 'dk-m7', title: 'Mission : publier ses images', intro: 'Publie une image sur Docker Hub (simulé), puis dans ton propre registre privé.', steps: [
      { text: 'Construis <b>monsite:1.0</b> depuis <code>~/docker-labs/monsite</code>.', hint: 'cd ~/docker-labs/monsite  puis  docker build -t monsite:1.0 .', check: (s) => !!s.image('monsite:1.0') },
      { text: 'Connecte-toi à Docker Hub en tant que <b>anas</b> (mot de passe au choix).', hint: 'docker login -u anas -p secret', check: (s) => !!s.login() && s.login().user === 'anas' },
      { text: 'Pousse l’image sur ton compte Docker Hub sous le nom <b>anas/monsite:1.0</b>.', hint: 'docker tag monsite:1.0 anas/monsite:1.0  puis  docker push anas/monsite:1.0', check: (s) => s.pushed('anas/monsite:1.0') },
      { text: 'Lance un registre privé <b>registry</b> sur le port <b>5000</b>.', hint: 'docker run -d --name registry -p 5000:5000 registry:2', check: (s) => s.running('registry') && !!s.http(5000) },
      { text: 'Pousse l’image dans ce registre sous le nom <b>localhost:5000/monsite:1.0</b>.', hint: 'docker tag monsite:1.0 localhost:5000/monsite:1.0  puis  docker push localhost:5000/monsite:1.0', check: (s) => s.pushed('localhost:5000/monsite:1.0') },
    ] },
  ],
});
