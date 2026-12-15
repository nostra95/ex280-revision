/* Chapitre 2 : Déploiement des applications empaquetées
 * Sections couvertes pour l'instant : Modèles (templates) OpenShift.
 * À venir : Charts Helm (ch02s03 à ch02s06). */
EX280.addChapter({
  id: 'ch02',
  num: 2,
  title: 'Déploiement des applications empaquetées',
  short: 'Templates & Helm',
  goal: 'Déployer et mettre à jour des applications à partir de manifestes empaquetés pour le partage : templates OpenShift et charts Helm.',
  status: 'partial',
  pending: 'Charts Helm (sections ch02s03 à ch02s06) : envoie-moi les pages quand tu y arrives.',
  sections: [
    {
      id: 'templates-intro',
      title: 'Les templates OpenShift',
      blocks: [
        { t: 'p', h: 'Un <b>template</b> (modèle) est une ressource OpenShift (<code>template.openshift.io/v1</code>, extension Kubernetes de Red Hat) qui décrit <b>un ensemble de ressources</b> avec des <b>paramètres</b>. Tu « traites » le template en donnant des valeurs aux paramètres et tu obtiens une liste de manifestes prêts à appliquer.' },
        {
          t: 'list', items: [
            'Un template peut créer n’importe quelle ressource que tu as le droit de créer dans un projet.',
            'Il peut définir des <b>labels</b> appliqués à tous les objets générés.',
            "L’opérateur <b>Cluster Samples</b> installe des templates (et des image streams) dans le namespace <code>openshift</code>. On peut désactiver/restreindre cela à l'installation.",
            'Tu peux en écrire from scratch, ou copier et personnaliser un template existant.',
          ],
        },
        {
          t: 'diagram', caption: 'Du template aux ressources live.',
          svg: () => D.svg(760, 210, [
            D.box(20, 30, 175, 70, 'Template', 'accent', 'objets + ${PARAMS}'),
            D.box(20, 120, 175, 60, '-p KEY=VAL\n--param-file f.env', 'code'),
            D.arrow(195, 65, 270, 95),
            D.arrow(195, 150, 270, 115),
            D.box(270, 70, 150, 70, 'oc process', 'code'),
            D.arrow(420, 105, 490, 105, '|'),
            D.box(490, 60, 140, 90, 'Liste de\nmanifestes', '', 'Secret, Service,\nDeployment…'),
            D.arrow(630, 105, 680, 105),
            D.box(680, 70, 65, 70, 'oc\napply', 'ok'),
          ], 'Templates'),
        },
      ],
    },
    {
      id: 'templates-decouvrir',
      title: 'Découvrir un template',
      blocks: [
        { t: 'code', code: '$ oc get templates -n openshift\nNAME                    DESCRIPTION                PARAMETERS      OBJECTS\ncakephp-mysql-example   An example CakePHP...      21 (4 blank)    8\npostgresql-ephemeral    PostgreSQL database...     7 (2 generated) 3', try: true },
        { t: 'p', h: 'Colonnes : nom, description, nombre de paramètres (dont combien sont vides ou générés), nombre d’objets créés.' },
        { t: 'code', code: 'oc describe template postgresql-ephemeral -n openshift', try: true },
        {
          t: 'table', head: ['Élément de describe', 'Signification'], rows: [
            ['Description', 'À quoi sert le template.'],
            ['Parameters', 'Les paramètres : <code>Required</code>, <code>Value</code> (valeur par défaut), <code>Generated: expression</code> + <code>From: [a-zA-Z0-9]{16}</code> (valeur aléatoire générée).'],
            ['Object Labels', 'Labels posés sur toutes les ressources créées (ex. <code>template=postgresql-ephemeral-template</code>).'],
            ['Objects', 'Liste des ressources créées (Secret, Service, DeploymentConfig…).'],
          ],
        },
        { t: 'code', code: '# Liste des paramètres uniquement\noc process --parameters postgresql-ephemeral -n openshift\n\n# Pour un template dans un fichier local\noc process --parameters -f my-postgresql.yaml\n\n# Le manifeste complet du template (parfait pour apprendre à en écrire)\noc get template postgresql-ephemeral -o yaml -n openshift' },
        { t: 'try', cmds: ['oc process --parameters postgresql-ephemeral -n openshift'] },
      ],
    },
    {
      id: 'templates-utiliser',
      title: 'Instancier un template',
      blocks: [
        {
          t: 'compare',
          left: { title: 'oc new-app --template', items: ['Crée directement les ressources.', '<code>oc new-app --template postgresql-ephemeral -p POSTGRESQL_USER=my-user</code>', 'Pratique pour <b>dev/test</b>.'] },
          right: { title: 'oc process | oc apply', items: ['Génère les manifestes, puis tu les appliques.', 'Traçable, versionnable, comparable avec <code>oc diff</code>.', 'Recommandé en <b>production</b>.'] },
        },
        { t: 'code', code: '# Générer un fichier de manifestes\noc process my-postgresql -p POSTGRESQL_USER=user1 -o yaml > my-postgresql-manifest.yaml\n\n# Template stocké dans un fichier local\noc process -f my-postgresql.yaml -p POSTGRESQL_USER=user1 -o yaml > manifest.yaml\n\n# Plusieurs paramètres\noc process my-postgresql -o yaml \\\n  -p MEMORY_LIMIT=1024Mi \\\n  -p POSTGRESQL_USER=\'db-user\' \\\n  -p POSTGRESQL_PASSWORD=\'my-secret-password\' > manifest.yaml' },
        { t: 'h', h: 'Fichier de paramètres' },
        { t: 'p', h: 'Quand il y a beaucoup de paramètres, mets-les dans un fichier (une paire KEY=VALUE par ligne) et versionne-le : tu gardes une trace exacte de ce qui a été déployé en prod.' },
        { t: 'code', code: '# my-postgresql-params.env\nMEMORY_LIMIT=1024Mi\nPOSTGRESQL_USER=\'db-user\'\nPOSTGRESQL_PASSWORD=\'my-secret-password\'\n\n$ oc process my-postgresql --param-file my-postgresql-params.env | oc apply -f -' },
        { t: 'callout', kind: 'tip', title: 'Le tiret de oc apply -f -', h: '<code>-f -</code> signifie « lire les manifestes depuis l’entrée standard », donc depuis le pipe <code>|</code>. Pas besoin de fichier intermédiaire.' },
        { t: 'callout', kind: 'warn', title: 'Droits', h: 'Pour <code>oc process</code> un template <b>du cluster</b>, il faut le droit d’<b>écriture</b> sur le namespace du template. Un utilisateur normal peut <b>lire</b> les templates du namespace <code>openshift</code> : il en fait une copie dans son projet puis la traite.' },
        { t: 'h', h: 'Mettre à jour' },
        { t: 'p', h: 'Re-traite le template avec les nouveaux paramètres et réapplique. Compare d’abord :' },
        { t: 'code', code: 'oc process my-postgresql -o yaml --param-file my-postgresql-params-2.env | oc diff -f -\n-  generation: 1\n+  generation: 2\n...\n-            memory: 1Gi\n+            memory: 2Gi' },
        { t: 'p', h: 'Ce mécanisme convient aux changements simples (un paramètre). Pour des applications plus complexes, on utilise plutôt les <b>charts Helm</b>.' },
      ],
    },
    {
      id: 'templates-gerer',
      title: 'Gérer ses propres templates',
      blocks: [
        { t: 'p', h: 'Bonne pratique en production : <b>copier</b> le template standard et l’adapter à ton projet.' },
        { t: 'code', code: '# 1. Copier le template dans un fichier\noc get template postgresql-ephemeral -o yaml -n openshift > my-postgresql.yaml' },
        {
          t: 'list', items: [
            'Lui donner un <b>nouveau nom</b> adapté à l’usage.',
            'Changer les <b>valeurs par défaut</b> des paramètres (en fin de fichier).',
            'Supprimer le champ <code>metadata.namespace</code> (sinon erreur si tu le traites dans un autre projet).',
          ],
        },
        { t: 'code', code: '# 2. Charger le template dans le projet courant (crée la ressource Template, PAS les objets)\noc create -f my-postgresql.yaml\n\n# ... ou dans un projet partagé\noc create -f my-postgresql.yaml -n shared-templates\noc get templates -n shared-templates' },
        { t: 'callout', kind: 'exam', title: 'À retenir', h: '<code>oc create -f template.yaml</code> crée <b>le template</b>, pas l’application. Pour créer l’application : <code>oc process</code> ou <code>oc new-app --template</code>.' },
      ],
    },
    {
      id: 'helm',
      title: 'Charts Helm (à venir)',
      blocks: [
        { t: 'callout', kind: 'info', title: 'Section en attente', h: 'Cette partie sera ajoutée dès que tu m’envoies les pages du cours sur Helm (ch02s03 et suivantes).' },
      ],
    },
  ],

  commands: [
    {
      id: 'oc-get-templates', cmd: 'oc get templates', cat: 'Templates',
      summary: 'Lister les templates d’un namespace.',
      why: 'Les templates fournis par Red Hat sont dans le namespace openshift.',
      syntax: 'oc get templates [-n namespace] | oc get template <nom> -o yaml -n <ns>',
      options: [['-n openshift', 'Templates du cluster (Cluster Samples Operator)'], ['-o yaml', 'Manifeste complet du template (pour le copier)']],
      examples: [['oc get templates -n openshift', ''], ['oc get template postgresql-ephemeral -o yaml -n openshift > my-postgresql.yaml', 'Copier un template']],
    },
    {
      id: 'oc-describe-template', cmd: 'oc describe template', cat: 'Templates',
      summary: 'Détails d’un template : description, paramètres, labels, objets.',
      why: 'Évaluer un template avant de l’utiliser.',
      syntax: 'oc describe template <nom> -n <namespace>',
      options: [],
      examples: [['oc describe template postgresql-ephemeral -n openshift', '']],
    },
    {
      id: 'oc-process', cmd: 'oc process', cat: 'Templates',
      summary: 'Transformer un template + des paramètres en liste de manifestes.',
      why: 'Méthode recommandée en production : la sortie est versionnable et s’applique avec oc apply.',
      syntax: 'oc process <template> | -f <fichier> [-p KEY=VAL]... [--param-file f.env] [-o yaml] [--parameters]',
      options: [['-f', 'Template stocké dans un fichier local'], ['-p KEY=VALUE', 'Valeur d’un paramètre (répétable)'], ['--param-file', 'Fichier de paramètres KEY=VALUE'], ['--parameters', 'Lister seulement les paramètres'], ['-o yaml|json', 'Format de sortie'], ['-n', 'Namespace du template']],
      examples: [['oc process --parameters postgresql-ephemeral -n openshift', 'Voir les paramètres'], ['oc process my-postgresql -p POSTGRESQL_USER=user1 -o yaml > manifest.yaml', 'Générer un fichier'], ['oc process my-postgresql --param-file params.env | oc apply -f -', 'Appliquer directement'], ['oc process my-postgresql --param-file params-2.env | oc diff -f -', 'Comparer avant mise à jour']],
      pitfalls: 'Traiter un template du cluster demande des droits en écriture sur son namespace.',
    },
    {
      id: 'oc-new-app-template', cmd: 'oc new-app --template', cat: 'Templates',
      summary: 'Instancier directement un template (crée les ressources).',
      why: 'Rapide pour le dev et les tests.',
      syntax: 'oc new-app --template <nom> [-p KEY=VAL]...',
      options: [['--template', 'Nom du template'], ['-p, --param', 'Paramètre']],
      examples: [['oc new-app --template postgresql-ephemeral -p POSTGRESQL_USER=my-user', '']],
    },
  ],

  quiz: [
    { type: 'mcq', q: 'Dans quel namespace se trouvent les templates fournis par l’opérateur Cluster Samples ?', choices: ['default', 'openshift', 'openshift-config', 'kube-system'], answer: 1, explain: '' },
    { type: 'cmd', q: 'Liste les paramètres du template postgresql-ephemeral du namespace openshift.', answers: ['oc process --parameters postgresql-ephemeral -n openshift'], match: ['^oc process (?=.*--parameters)(?=.*postgresql-ephemeral)(?=.*-n ?openshift).*$'], explain: 'oc describe template fonctionne aussi mais affiche plus d’infos.' },
    { type: 'mcq', q: 'Dans oc describe template, que signifie « Generated: expression, From: [a-zA-Z0-9]{16} » ?', choices: ['Le paramètre est obligatoire', 'Une valeur aléatoire de 16 caractères alphanumériques est générée si tu n’en fournis pas', 'Le paramètre doit être fourni en base64', 'Le paramètre est ignoré'], answer: 1, explain: '' },
    { type: 'cmd', q: 'Traite le template my-postgresql avec le fichier de paramètres params.env et applique directement le résultat.', answers: ['oc process my-postgresql --param-file params.env | oc apply -f -'], match: ['^oc process (?=.*my-postgresql)(?=.*--param-file[ =]params\\.env).*\\| ?oc (apply|create) -f -$'], explain: '-f - lit depuis l’entrée standard.' },
    { type: 'mcq', q: 'Que crée la commande oc create -f my-postgresql.yaml si le fichier contient un Template ?', choices: ['La base PostgreSQL', 'La ressource Template dans le projet, rien d’autre', 'Les manifestes générés', 'Une erreur'], answer: 1, explain: 'Il faut ensuite oc process ou oc new-app.' },
    { type: 'mcq', q: 'Pourquoi supprimer metadata.namespace d’un template copié ?', choices: ['Pour pouvoir le traiter dans d’autres projets sans erreur', 'Pour le rendre public', 'C’est obligatoire pour oc create', 'Pour réduire sa taille'], answer: 0, explain: '' },
    { type: 'mcq', q: 'Quelle approche est recommandée en production ?', choices: ['oc new-app --template', 'oc process … puis oc apply', 'Copier-coller dans la console', 'oc create deployment'], answer: 1, explain: 'Traçable et versionnable.' },
    { type: 'cmd', q: 'Copie le template postgresql-ephemeral du namespace openshift dans le fichier my-postgresql.yaml.', answers: ['oc get template postgresql-ephemeral -o yaml -n openshift > my-postgresql.yaml'], match: ['^oc get (template|templates)[/ ]postgresql-ephemeral (?=.*-o ?yaml)(?=.*-n ?openshift).*> ?my-postgresql\\.yaml$'], explain: '' },
    { type: 'cmd', q: 'Compare les ressources live au résultat du template my-postgresql avec params-2.env (sans rien appliquer).', answers: ['oc process my-postgresql --param-file params-2.env | oc diff -f -'], match: ['^oc process (?=.*my-postgresql)(?=.*--param-file[ =]params-2\\.env).*\\| ?oc diff -f -$'], explain: '' },
  ],

  flashcards: [
    ['API group d’un Template', 'template.openshift.io/v1'],
    ['Lire les manifestes depuis un pipe', '<code>oc apply -f -</code>'],
    ['Option pour passer un fichier de paramètres', '<code>--param-file</code>'],
  ],

  missions: [
    {
      id: 'm-templates',
      title: 'Mission 3 : Templates OpenShift',
      intro: 'Copie un template du cluster, personnalise-le dans ton projet et déploie-le avec un fichier de paramètres.',
      steps: [
        { text: 'Connecte-toi en tant que developer et crée le projet <b>packaged-templates</b>.', hint: 'oc login -u developer -p developer https://api.lab.example.com:6443  puis  oc new-project packaged-templates', check: (s) => s.hasProject('packaged-templates') },
        { text: 'Liste les templates du namespace <b>openshift</b>.', hint: 'oc get templates -n openshift', check: (s) => s.ran(/^oc get templates? .*-n ?openshift|^oc get templates? -n ?openshift/) },
        { text: 'Affiche les paramètres de <b>postgresql-ephemeral</b>.', hint: 'oc process --parameters postgresql-ephemeral -n openshift', check: (s) => s.ran(/^oc (process --parameters|describe template)/) },
        { text: 'Copie ce template dans le fichier <code>my-postgresql.yaml</code> (dans ton répertoire courant).', hint: 'oc get template postgresql-ephemeral -o yaml -n openshift > my-postgresql.yaml', check: (s) => s.fileExists('my-postgresql.yaml') },
        { text: 'Charge le template dans ton projet. Attention : le fichier contient encore <code>namespace: openshift</code>, retire cette ligne avec <code>vi my-postgresql.yaml</code> (tu peux aussi le renommer).', hint: 'vi my-postgresql.yaml  (supprimer la ligne namespace)  puis  oc create -f my-postgresql.yaml', check: (s) => s.count('packaged-templates', 'Template') > 0 },
        { text: 'Traite-le avec le fichier <code>~/DO280/labs/packaged-templates/params.env</code> et applique le résultat via un pipe.', hint: 'oc process postgresql-ephemeral --param-file ~/DO280/labs/packaged-templates/params.env | oc apply -f -', check: (s) => !!s.get('packaged-templates', 'DeploymentConfig', 'mydb') },
        { text: 'Compare avec le second fichier de paramètres <code>params-2.env</code> (MEMORY_LIMIT passe à 2Gi) sans rien appliquer.', hint: 'oc process postgresql-ephemeral --param-file ~/DO280/labs/packaged-templates/params-2.env | oc diff -f -', check: (s) => s.ran(/^oc process .*params-2\.env.*\| ?oc diff -f -/) },
      ],
    },
  ],
});
