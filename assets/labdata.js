/* Données initiales du simulateur : fichiers des exercices et templates du namespace openshift. */
(function () {
  const REG = 'registry.lab.example.com:8443';

  /* ---------- dépôt declarative-manifests (exercice guidé ch01s02) ---------- */
  function manifestsRepo(ver) {
    const img = { main: 'v1.0', 'v1.1.0': 'v1.1.0', 'v1.1.1': 'v1.1.1' }[ver];
    const user = ver === 'v1.1.1' ? 'exoplanets_user' : 'user';
    const database = `---
apiVersion: v1
kind: ConfigMap
metadata:
  name: database
  labels:
    app: database
data:
  POSTGRESQL_DATABASE: exoplanets
---
apiVersion: v1
kind: Secret
metadata:
  name: database
  labels:
    app: database
type: Opaque
stringData:
  database-user: ${user}
  database-password: redhat123
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: database
  labels:
    app: database
spec:
  replicas: 1
  selector:
    matchLabels:
      app: database
  template:
    metadata:
      labels:
        app: database
    spec:
      containers:
      - name: postgresql
        image: ${REG}/rhel10/postgresql-18
        ports:
        - containerPort: 5432
        env:
        - name: POSTGRESQL_USER
          valueFrom:
            secretKeyRef:
              name: database
              key: database-user
        - name: POSTGRESQL_PASSWORD
          valueFrom:
            secretKeyRef:
              name: database
              key: database-password
        envFrom:
        - configMapRef:
            name: database
---
apiVersion: v1
kind: Service
metadata:
  name: database
  labels:
    app: database
spec:
  selector:
    app: database
  ports:
  - port: 5432
    targetPort: 5432
`;
    const exo = `---
apiVersion: v1
kind: ConfigMap
metadata:
  name: exoplanets
  labels:
    app: exoplanets
data:
  DB_HOST: database
  DB_PORT: "5432"
  DB_NAME: exoplanets
---
apiVersion: v1
kind: Secret
metadata:
  name: exoplanets
  labels:
    app: exoplanets
type: Opaque
stringData:
  DB_USER: ${user}
  DB_PASSWORD: redhat123
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: exoplanets
  labels:
    app: exoplanets
  annotations:
    sim.ex280/depends-on: database
spec:
  replicas: 1
  selector:
    matchLabels:
      app: exoplanets
  template:
    metadata:
      labels:
        app: exoplanets
    spec:
      containers:
      - name: exoplanets
        image: ${REG}/redhattraining/exoplanets:${img}
        imagePullPolicy: Always
        ports:
        - containerPort: 8080
        envFrom:
        - configMapRef:
            name: exoplanets
        - secretRef:
            name: exoplanets
---
apiVersion: v1
kind: Service
metadata:
  name: exoplanets
  labels:
    app: exoplanets
spec:
  selector:
    app: exoplanets
  ports:
  - port: 8080
    targetPort: 8080
---
apiVersion: route.openshift.io/v1
kind: Route
metadata:
  name: exoplanets
  labels:
    app: exoplanets
spec:
  to:
    kind: Service
    name: exoplanets
  port:
    targetPort: 8080
  tls:
    termination: edge
`;
    return { 'README.md': '# declarative-manifests\n', 'database.yaml': database, 'exoplanets.yaml': exo };
  }

  /* ---------- dépôt declarative-review (Kustomize, lab ch01s05) ---------- */
  function reviewRepo(ver) {
    const img = ver === 'v1.1.1' ? 'v1.1.1' : 'v1.1.0';
    return {
      'README.md': '# declarative-review\n',
      'base/kustomization.yaml': `---
kind: Kustomization
resources:
- database
- exoplanets
secretGenerator:
- name: db-secrets
  literals:
  - DB_ADMIN_PASSWORD=postgres
  - DB_NAME=database
  - DB_PASSWORD=password
  - DB_USER=user
configMapGenerator:
- name: db-config
  literals:
  - DB_HOST=database
  - DB_PORT=5432
`,
      'base/database/kustomization.yaml': `kind: Kustomization
resources:
- configmap.yaml
- deployment.yaml
- service.yaml
`,
      'base/database/configmap.yaml': `apiVersion: v1
kind: ConfigMap
metadata:
  name: database
data:
  POSTGRESQL_MAX_CONNECTIONS: "100"
`,
      'base/database/deployment.yaml': `apiVersion: apps/v1
kind: Deployment
metadata:
  name: database
  labels:
    app: database
spec:
  replicas: 1
  selector:
    matchLabels:
      app: database
  template:
    metadata:
      labels:
        app: database
    spec:
      containers:
      - name: database
        image: ${REG}/rhel10/postgresql-18
        ports:
        - containerPort: 5432
        envFrom:
        - configMapRef:
            name: database
        - secretRef:
            name: db-secrets
`,
      'base/database/service.yaml': `apiVersion: v1
kind: Service
metadata:
  name: database
spec:
  selector:
    app: database
  ports:
  - port: 5432
`,
      'base/exoplanets/kustomization.yaml': `kind: Kustomization
resources:
- deployment.yaml
- service.yaml
- route.yaml
`,
      'base/exoplanets/deployment.yaml': `apiVersion: apps/v1
kind: Deployment
metadata:
  name: exoplanets
  labels:
    app: exoplanets
spec:
  replicas: 1
  selector:
    matchLabels:
      app: exoplanets
  template:
    metadata:
      labels:
        app: exoplanets
    spec:
      containers:
      - name: exoplanets
        image: ${REG}/redhattraining/exoplanets:${img}
        ports:
        - containerPort: 8080
        envFrom:
        - configMapRef:
            name: db-config
        - secretRef:
            name: db-secrets
`,
      'base/exoplanets/service.yaml': `apiVersion: v1
kind: Service
metadata:
  name: exoplanets
spec:
  selector:
    app: exoplanets
  ports:
  - port: 8080
`,
      'base/exoplanets/route.yaml': `apiVersion: route.openshift.io/v1
kind: Route
metadata:
  name: exoplanets
spec:
  to:
    kind: Service
    name: exoplanets
  tls:
    termination: edge
`,
      'overlays/production/kustomization.yaml': `---
kind: Kustomization
resources:
- ../../base
patches:
- path: patch-replicas.yaml
labels:
- pairs:
    env: production
`,
      'overlays/production/patch-replicas.yaml': `apiVersion: apps/v1
kind: Deployment
metadata:
  name: exoplanets
spec:
  replicas: 2
`,
    };
  }

  /* ---------- fichiers des templates ---------- */
  const packaged = {
    'params.env': 'DATABASE_SERVICE_NAME=mydb\nPOSTGRESQL_USER=dbuser\nPOSTGRESQL_DATABASE=sampledb\nMEMORY_LIMIT=1Gi\n',
    'params-2.env': 'DATABASE_SERVICE_NAME=mydb\nPOSTGRESQL_USER=dbuser\nPOSTGRESQL_DATABASE=sampledb\nMEMORY_LIMIT=2Gi\n',
  };

  /* ---------- templates du namespace openshift ---------- */
  const pgTemplate = {
    apiVersion: 'template.openshift.io/v1',
    kind: 'Template',
    metadata: {
      name: 'postgresql-ephemeral',
      namespace: 'openshift',
      labels: { 'samples.operator.openshift.io/managed': 'true' },
      annotations: { description: 'PostgreSQL database service, without persistent storage. WARNING: Any data stored will be lost upon pod destruction.', iconClass: 'icon-postgresql' },
    },
    labels: { template: 'postgresql-ephemeral-template' },
    message: 'The following service(s) have been created in your project: ${DATABASE_SERVICE_NAME}.',
    objects: [
      { apiVersion: 'v1', kind: 'Secret', metadata: { name: '${DATABASE_SERVICE_NAME}' }, stringData: { 'database-user': '${POSTGRESQL_USER}', 'database-password': '${POSTGRESQL_PASSWORD}', 'database-name': '${POSTGRESQL_DATABASE}' } },
      { apiVersion: 'v1', kind: 'Service', metadata: { name: '${DATABASE_SERVICE_NAME}' }, spec: { ports: [{ name: 'postgresql', port: 5432 }], selector: { name: '${DATABASE_SERVICE_NAME}' } } },
      {
        apiVersion: 'apps.openshift.io/v1', kind: 'DeploymentConfig', metadata: { name: '${DATABASE_SERVICE_NAME}' },
        spec: {
          replicas: 1, selector: { name: '${DATABASE_SERVICE_NAME}' },
          template: {
            metadata: { labels: { name: '${DATABASE_SERVICE_NAME}' } },
            spec: {
              containers: [{
                name: 'postgresql', image: 'registry.redhat.io/rhel8/postgresql-${POSTGRESQL_VERSION}',
                env: [
                  { name: 'POSTGRESQL_USER', valueFrom: { secretKeyRef: { name: '${DATABASE_SERVICE_NAME}', key: 'database-user' } } },
                  { name: 'POSTGRESQL_PASSWORD', valueFrom: { secretKeyRef: { name: '${DATABASE_SERVICE_NAME}', key: 'database-password' } } },
                ],
                resources: { limits: { memory: '${MEMORY_LIMIT}' } },
              }],
            },
          },
        },
      },
    ],
    parameters: [
      { name: 'MEMORY_LIMIT', displayName: 'Memory Limit', description: 'Maximum amount of memory the container can use.', required: true, value: '512Mi' },
      { name: 'NAMESPACE', displayName: 'Namespace', description: 'The OpenShift Namespace where the ImageStream resides.', value: 'openshift' },
      { name: 'DATABASE_SERVICE_NAME', displayName: 'Database Service Name', description: 'The name of the OpenShift Service exposed for the database.', required: true, value: 'postgresql' },
      { name: 'POSTGRESQL_USER', displayName: 'PostgreSQL Connection Username', description: 'Username for PostgreSQL user that will be used for accessing the database.', required: true, generate: 'expression', from: 'user[A-Z0-9]{3}' },
      { name: 'POSTGRESQL_PASSWORD', displayName: 'PostgreSQL Connection Password', description: 'Password for the PostgreSQL connection user.', required: true, generate: 'expression', from: '[a-zA-Z0-9]{16}' },
      { name: 'POSTGRESQL_DATABASE', displayName: 'PostgreSQL Database Name', description: 'Name of the PostgreSQL database accessed.', required: true, value: 'sampledb' },
      { name: 'POSTGRESQL_VERSION', displayName: 'Version of PostgreSQL Image', description: 'Version of PostgreSQL image to be used (10-el8, 12-el8, or latest).', required: true, value: '10-el8' },
    ],
  };
  const otherTemplates = [
    ['cakephp-mysql-example', 'An example CakePHP application with a MySQL database.', 21, 4, 0, 8],
    ['httpd-example', 'An example Apache HTTP Server (httpd) application.', 9, 3, 0, 5],
    ['mariadb-ephemeral', 'MariaDB database service, without persistent storage.', 8, 0, 3, 3],
    ['mysql-persistent', 'MySQL database service, with persistent storage.', 9, 0, 3, 4],
    ['nginx-example', 'An example Nginx HTTP server.', 10, 3, 0, 5],
  ].map(([name, desc, p, blank, gen, objs]) => ({
    apiVersion: 'template.openshift.io/v1', kind: 'Template',
    metadata: { name, namespace: 'openshift', annotations: { description: desc } },
    objects: new Array(objs).fill({}),
    parameters: Array.from({ length: p }, (_, i) => ({ name: 'P' + i, ...(i < blank ? {} : i < blank + gen ? { generate: 'expression', from: '[a-z]{8}' } : { value: 'x' }) })),
    __placeholder: true,
  }));

  window.LABDATA = {
    repos: {
      '/home/student/DO280/labs/declarative-manifests': { versions: ['main', 'v1.1.0', 'v1.1.1'], initial: 'main', files: manifestsRepo, url: 'https://git.lab.example.com/developer/declarative-manifests.git' },
      '/home/student/DO280/labs/declarative-review': { versions: ['v1.1.0', 'v1.1.1'], initial: 'v1.1.0', files: reviewRepo, url: 'https://git.lab.example.com/developer/declarative-review.git' },
    },
    files: Object.fromEntries(Object.entries(packaged).map(([k, v]) => ['/home/student/DO280/labs/packaged-templates/' + k, v])),
    templates: [pgTemplate, ...otherTemplates],
  };
})();
