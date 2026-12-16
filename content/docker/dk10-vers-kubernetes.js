/* Docker · Étape 10 : De Docker à Kubernetes et OpenShift */
EX280.addChapter({
  track: 'docker',
  id: 'dk10',
  num: 10,
  level: 'Pro',
  title: 'De Docker à Podman, Kubernetes et OpenShift',
  short: 'Vers Kubernetes',
  goal: 'Comprendre ce que l’orchestration ajoute à Docker, faire le lien entre chaque notion Docker et son équivalent Kubernetes/OpenShift, et préparer une image compatible OpenShift.',
  sections: [
    {
      id: 'limites',
      title: 'Les limites d’un seul hôte Docker',
      blocks: [
        { t: 'p', h: 'Docker et Compose gèrent des conteneurs sur <b>une</b> machine. En production, on veut plus : plusieurs serveurs, répartition de charge, redémarrage sur une autre machine si un serveur tombe, mises à jour sans coupure, montée en charge automatique. C’est le rôle d’un <b>orchestrateur</b> : <b>Kubernetes</b>, et <b>OpenShift</b> (Kubernetes + outils Red Hat).' },
        { t: 'diagram', caption: 'Du conteneur unique au cluster orchestré.',
          svg: () => D.svg(760, 200, [
            D.box(10, 70, 150, 60, 'docker run', 'code', '1 conteneur'),
            D.arrow(160, 100, 220, 100, ''),
            D.box(220, 70, 170, 60, 'docker compose', 'code', 'N conteneurs, 1 hôte'),
            D.arrow(390, 100, 450, 100, ''),
            D.group(450, 15, 300, 170, 'Kubernetes / OpenShift'),
            D.box(465, 50, 85, 50, 'nœud 1', 'ok'), D.box(560, 50, 85, 50, 'nœud 2', 'ok'), D.box(655, 50, 85, 50, 'nœud 3', 'ok'),
            D.box(465, 115, 275, 50, 'plan de contrôle', 'accent', 'planifie, répare, met à l’échelle'),
          ], 'Orchestration') },
      ],
    },
    {
      id: 'correspondances',
      title: 'Dictionnaire Docker → Kubernetes / OpenShift',
      blocks: [
        { t: 'table', head: ['Docker', 'Kubernetes / OpenShift', 'Remarque'], rows: [
          ['conteneur', '<b>Pod</b> (1 ou plusieurs conteneurs)', 'Le Pod est la plus petite unité déployable'],
          ['<code>docker run -d</code> + <code>--restart</code>', '<b>Deployment</b>', 'Garde N répliques en vie, gère les mises à jour'],
          ['<code>-p 8080:80</code>', '<b>Service</b> + <b>Route</b> (OpenShift) / Ingress', 'Le Service donne un nom DNS stable, la Route expose dehors'],
          ['réseau Docker + DNS', 'DNS du cluster', '<code>db.mon-projet.svc.cluster.local</code>'],
          ['volume', '<b>PersistentVolumeClaim</b>', 'Stockage demandé au cluster'],
          ['<code>-e</code> / <code>.env</code>', '<b>ConfigMap</b> / <b>Secret</b>', ''],
          ['compose.yaml', 'manifestes YAML, <b>Kustomize</b>, <b>Helm</b>, Templates', 'Voir le parcours EX280 chapitres 1 et 2'],
          ['<code>-m</code> / <code>--cpus</code>', '<code>resources.limits</code>', ''],
          ['HEALTHCHECK', '<code>livenessProbe</code> / <code>readinessProbe</code>', ''],
          ['<code>docker login</code>', 'pull secret', ''],
          ['<code>docker logs</code> / <code>exec</code>', '<code>oc logs</code> / <code>oc exec</code> (ou <code>oc rsh</code>)', 'Mêmes réflexes de diagnostic'],
        ] },
        { t: 'code', title: 'Le même nginx, version Kubernetes (Deployment)', code: 'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\nspec:\n  replicas: 3                  # 3 copies réparties sur les nœuds\n  selector:\n    matchLabels: { app: web }\n  template:\n    metadata:\n      labels: { app: web }\n    spec:\n      containers:\n        - name: web\n          image: nginx:1.27      # la même image que docker run !\n          ports:\n            - containerPort: 80\n          resources:\n            limits: { memory: 128Mi, cpu: 500m }' },
      ],
    },
    {
      id: 'podman',
      title: 'Podman, l’outil Red Hat',
      blocks: [
        { t: 'p', h: 'Sur RHEL (et à l’examen Red Hat), on utilise <b>Podman</b> : mêmes commandes que Docker, mais <b>sans démon</b> et <b>rootless</b> par défaut (chaque utilisateur a ses propres conteneurs, sans droits root). Les Dockerfiles s’appellent aussi <code>Containerfile</code> et se construisent avec <code>podman build</code> ou <b>Buildah</b>.' },
        { t: 'table', head: ['Docker', 'Podman'], rows: [
          ['<code>docker run -d -p 8080:80 nginx</code>', '<code>podman run -d -p 8080:80 docker.io/library/nginx</code>'],
          ['<code>docker build -t app .</code>', '<code>podman build -t app .</code>'],
          ['<code>docker compose up</code>', '<code>podman compose up</code> / <code>podman-compose</code>'],
          ['—', '<code>podman generate kube</code> : produit un YAML Kubernetes à partir de conteneurs !'],
        ] },
        { t: 'callout', kind: 'tip', title: 'Astuce', h: 'Beaucoup de gens font <code>alias docker=podman</code>. Seule vraie différence au quotidien : Podman demande souvent le nom complet des images (<code>docker.io/library/nginx</code>) selon la configuration des registres.' },
      ],
    },
    {
      id: 'openshift-ready',
      title: 'Préparer une image pour OpenShift',
      blocks: [
        { t: 'p', h: 'OpenShift lance les conteneurs avec un <b>UID aléatoire</b> (ex. 1000690000) qui appartient au groupe <b>root (GID 0)</b>, jamais en root. Beaucoup d’images Docker Hub qui écrivent dans des dossiers appartenant à root plantent donc sur OpenShift.' },
        { t: 'list', items: [
          'Ne pas écouter sur un port &lt; 1024 (80, 443) : utilise 8080. C’est pour ça qu’on trouve <code>nginxinc/nginx-unprivileged</code> ou les images <b>UBI</b> de Red Hat.',
          'Donner les dossiers écrits par l’appli au groupe 0 : <code>RUN chgrp -R 0 /app && chmod -R g=u /app</code>.',
          'Pas de <code>USER root</code> à la fin du Dockerfile.',
          'Tester localement avec un UID quelconque : <code>docker run -u 1000690000:0 monimage</code>.',
        ] },
        { t: 'code', title: 'Containerfile compatible OpenShift', code: 'FROM registry.access.redhat.com/ubi9/python-312\nWORKDIR /opt/app-root/src\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN chgrp -R 0 . && chmod -R g=u .\nUSER 1001\nEXPOSE 8080\nCMD ["python", "app.py"]' },
        { t: 'callout', kind: 'exam', title: 'Le pont vers EX280', h: 'Tu sais maintenant ce qu’il y a <b>dans</b> un Pod. Dans l’onglet <b>EX280 · OpenShift</b>, tu verras comment déployer ces images à grande échelle avec <code>oc</code>, des manifestes et Kustomize.' },
      ],
    },
  ],
  commands: [
    { id: 'podman-run', cmd: 'podman', cat: 'Écosystème', summary: 'Alternative à Docker sans démon (Red Hat).', why: 'Outil par défaut sur RHEL et dans les formations Red Hat.', syntax: 'podman run|build|ps|images|push|pull … (comme docker)', options: [['podman generate kube', 'Générer un YAML Kubernetes'], ['podman play kube', 'Lancer un YAML Kubernetes localement']], examples: [['podman run -d -p 8080:80 docker.io/library/nginx', '']] },
    { id: 'docker-run-u-openshift', cmd: 'docker run -u UID:0', cat: 'Sécurité', summary: 'Simuler l’UID aléatoire d’OpenShift en local.', why: 'Vérifier qu’une image fonctionne sans root avant de la déployer.', syntax: 'docker run -u 1000690000:0 IMAGE', options: [], examples: [['docker run --rm -u 1000690000:0 alpine id', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Quel objet Kubernetes remplace « docker run -d --restart » pour garder N copies en vie ?', choices: ['Deployment', 'Service', 'ConfigMap', 'Route'], answer: 0 },
    { type: 'mcq', q: 'Équivalent Kubernetes d’un volume nommé Docker ?', choices: ['PersistentVolumeClaim', 'ConfigMap', 'Secret', 'Service'], answer: 0 },
    { type: 'mcq', q: 'Pourquoi une image nginx officielle écoutant sur le port 80 peut-elle échouer sur OpenShift ?', choices: ['OpenShift lance les conteneurs sans root, qui ne peuvent pas ouvrir un port < 1024', 'OpenShift ne supporte pas nginx', 'Le port 80 est réservé à la Route', 'Il manque un Service'], answer: 0 },
    { type: 'mcq', q: 'Principale différence de Podman par rapport à Docker ?', choices: ['Pas de démon et rootless par défaut', 'Commandes différentes', 'Ne supporte pas les Dockerfiles', 'Ne fonctionne que sur Windows'], answer: 0 },
    { type: 'cmd', q: 'Teste l’image alpine avec l’UID 1000690000 et le groupe 0 en affichant id (conteneur jetable).', answers: ['docker run --rm -u 1000690000:0 alpine id'], match: ['^docker (container )?run (?=.*--rm)(?=.*(-u|--user)[ =]1000690000:0).*alpine id$'] },
  ],
  flashcards: [
    ['Docker -p 8080:80 en OpenShift ?', 'Un <b>Service</b> (port interne stable) + une <b>Route</b> (exposition HTTP externe).'],
    ['À quel groupe appartient l’UID aléatoire d’OpenShift ?', 'Au groupe <b>0</b> (root) : d’où <code>chgrp -R 0 && chmod -R g=u</code>.'],
    ['Que fait podman generate kube ?', 'Génère un manifeste Kubernetes YAML à partir de conteneurs ou pods Podman.'],
  ],
  missions: [
    { id: 'dk-m10', title: 'Mission : prête pour le cluster', intro: 'Prépare une image comme pour un déploiement sur OpenShift : build, test en non-root, publication.', steps: [
      { text: 'Construis <b>flask-app:1.0</b> depuis <code>~/docker-labs/flask-app</code>.', hint: 'cd ~/docker-labs/flask-app  puis  docker build -t flask-app:1.0 .', check: (s) => !!s.image('flask-app:1.0') },
      { text: 'Vérifie l’identité utilisée avec un UID « façon OpenShift » : <code>id</code> dans un conteneur jetable alpine lancé en <b>1000690000:0</b>.', hint: 'docker run --rm -u 1000690000:0 alpine id', check: (s) => s.ran(/^docker (container )?run .*(-u|--user)[ =]1000690000/) },
      { text: 'Lance flask-app:1.0 nommé <b>api</b> en <b>non-root</b> (UID 1000690000:0) sur le port 5000 et teste-le.', hint: 'docker run -d --name api -u 1000690000:0 -p 5000:5000 flask-app:1.0  puis  curl localhost:5000', check: (s) => { const c = s.container('api'); return c && c.status === 'running' && /1000690000/.test(c.user) && s.ran(/^curl .*:5000/); } },
      { text: 'Le port 5000 est occupé par api : supprime api, lance un registre privé <b>registry</b> sur le port 5000, puis pousse l’image sous le nom <b>localhost:5000/flask-app:1.0</b>.', hint: 'docker rm -f api  puis  docker run -d --name registry -p 5000:5000 registry:2  puis  docker tag flask-app:1.0 localhost:5000/flask-app:1.0  puis  docker push localhost:5000/flask-app:1.0', check: (s) => s.pushed('localhost:5000/flask-app:1.0') },
    ] },
  ],
});
