/* Extension du simulateur pour le parcours Docker.
 * Ajoute : docker (run, ps, images, build, volumes, réseaux, compose…), curl, et un shell "dans le conteneur".
 * Ce n'est pas un vrai moteur de conteneurs : il imite le comportement des commandes pour apprendre. */
(function () {
  'use strict';
  const { fail, table, rnd, clone, hashStr, tokenize } = OCSimUtil;
  const HOME = '/home/student';
  const HEX = '0123456789abcdef';
  const LAB = HOME + '/docker-labs';

  /* ------------------------------------------------------------------ */
  /* Catalogue du "Docker Hub" simulé                                     */
  /* ------------------------------------------------------------------ */
  const NGINX_HTML = '<!DOCTYPE html>\n<html>\n<head><title>Welcome to nginx!</title></head>\n<body>\n<h1>Welcome to nginx!</h1>\n<p>If you see this page, the nginx web server is successfully installed and working.</p>\n</body>\n</html>\n';
  const OS = {
    alpine: 'NAME="Alpine Linux"\nID=alpine\nVERSION_ID=3.20.3\nPRETTY_NAME="Alpine Linux v3.20"\n',
    debian: 'PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"\nNAME="Debian GNU/Linux"\nVERSION_ID="12"\nID=debian\n',
    ubuntu: 'PRETTY_NAME="Ubuntu 24.04.1 LTS"\nNAME="Ubuntu"\nVERSION_ID="24.04"\nID=ubuntu\n',
    busybox: 'NAME=BusyBox\n',
  };
  const HUB = {
    'hello-world': { tags: { latest: 0.013 }, kind: 'hello', os: 'busybox', cmd: ['/hello'] },
    nginx: { tags: { latest: 192, '1.27': 192, alpine: 48 }, kind: 'nginx', os: 'debian', osTag: { alpine: 'alpine' }, cmd: ['nginx', '-g', 'daemon off;'], entry: ['/docker-entrypoint.sh'], expose: ['80/tcp'], files: { '/usr/share/nginx/html/index.html': NGINX_HTML, '/usr/share/nginx/html/50x.html': '<h1>An error occurred.</h1>\n', '/etc/nginx/conf.d/default.conf': 'server {\n    listen 80;\n    location / {\n        root /usr/share/nginx/html;\n        index index.html;\n    }\n}\n' } },
    httpd: { tags: { latest: 148, '2.4': 148 }, kind: 'httpd', os: 'debian', cmd: ['httpd-foreground'], expose: ['80/tcp'], files: { '/usr/local/apache2/htdocs/index.html': '<html><body><h1>It works!</h1></body></html>\n' } },
    alpine: { tags: { latest: 7.8, '3.20': 7.8 }, kind: 'shell', os: 'alpine', cmd: ['/bin/sh'] },
    busybox: { tags: { latest: 4.3 }, kind: 'shell', os: 'busybox', cmd: ['sh'] },
    ubuntu: { tags: { latest: 78, '24.04': 78 }, kind: 'shell', os: 'ubuntu', cmd: ['/bin/bash'] },
    debian: { tags: { latest: 117, bookworm: 117 }, kind: 'shell', os: 'debian', cmd: ['bash'] },
    python: { tags: { latest: 1020, '3.12': 1020, '3.12-slim': 125, '3.12-alpine': 58 }, kind: 'python', os: 'debian', osTag: { '3.12-alpine': 'alpine' }, cmd: ['python3'], env: { PYTHON_VERSION: '3.12.8', LANG: 'C.UTF-8' } },
    node: { tags: { latest: 1100, '20': 1100, '20-alpine': 135 }, kind: 'node', os: 'debian', osTag: { '20-alpine': 'alpine' }, cmd: ['node'], env: { NODE_VERSION: '20.18.1' } },
    golang: { tags: { latest: 820, '1.23': 820 }, kind: 'shell', os: 'debian', cmd: ['bash'], env: { GOLANG_VERSION: '1.23.4' } },
    postgres: { tags: { latest: 432, '16': 432 }, kind: 'postgres', os: 'debian', cmd: ['postgres'], entry: ['docker-entrypoint.sh'], expose: ['5432/tcp'], volumes: ['/var/lib/postgresql/data'] },
    mysql: { tags: { latest: 590, '8': 590 }, kind: 'mysql', os: 'debian', cmd: ['mysqld'], entry: ['docker-entrypoint.sh'], expose: ['3306/tcp', '33060/tcp'], volumes: ['/var/lib/mysql'] },
    redis: { tags: { latest: 117, '7': 117 }, kind: 'redis', os: 'debian', cmd: ['redis-server'], expose: ['6379/tcp'], volumes: ['/data'] },
    registry: { tags: { latest: 25, '2': 25 }, kind: 'registry', os: 'alpine', cmd: ['/etc/docker/registry/config.yml'], entry: ['/entrypoint.sh'], expose: ['5000/tcp'], volumes: ['/var/lib/registry'] },
  };

  /* ------------------------------------------------------------------ */
  /* Fichiers des exercices                                               */
  /* ------------------------------------------------------------------ */
  const LABFILES = {
    'monsite/index.html': '<!DOCTYPE html>\n<html>\n  <head><title>Mon site</title></head>\n  <body>\n    <h1>Mon premier site dans Docker 🐳</h1>\n    <p>Servi par nginx depuis une image que j\'ai construite.</p>\n  </body>\n</html>\n',
    'monsite/Dockerfile': 'FROM nginx:alpine\nCOPY index.html /usr/share/nginx/html/index.html\nEXPOSE 80\n',
    'flask-app/app.py': 'import os\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route("/")\ndef hello():\n    return "Bonjour depuis Flask dans Docker !"\n\nif __name__ == "__main__":\n    app.run(host="0.0.0.0", port=5000)\n',
    'flask-app/requirements.txt': 'flask==3.1.0\n',
    'flask-app/.dockerignore': '__pycache__/\n*.pyc\n.git\n.venv\n',
    'flask-app/Dockerfile': 'FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nEXPOSE 5000\nCMD ["python", "app.py"]\n',
    'multistage/main.go': 'package main\n\nimport (\n\t"fmt"\n\t"net/http"\n)\n\nfunc main() {\n\thttp.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {\n\t\tfmt.Fprintln(w, "Hello depuis un binaire Go de quelques Mo !")\n\t})\n\thttp.ListenAndServe(":8080", nil)\n}\n',
    'multistage/go.mod': 'module demo\n\ngo 1.23\n',
    'multistage/Dockerfile': '# Étape 1 : compilation (image lourde avec le compilateur)\nFROM golang:1.23 AS build\nWORKDIR /src\nCOPY . .\nRUN CGO_ENABLED=0 go build -o /out/app .\n\n# Étape 2 : exécution (image minuscule)\nFROM alpine:3.20\nCOPY --from=build /out/app /app\nEXPOSE 8080\nUSER 1000\nCMD ["/app"]\n',
    'compose-app/compose.yaml': 'services:\n  web:\n    image: nginx:alpine\n    ports:\n      - "8080:80"\n    volumes:\n      - ./html:/usr/share/nginx/html:ro\n    depends_on:\n      - api\n  api:\n    build: ./api\n    environment:\n      DB_HOST: db\n      DB_PASSWORD: secret\n    ports:\n      - "5000:5000"\n    depends_on:\n      - db\n  db:\n    image: postgres:16\n    environment:\n      POSTGRES_PASSWORD: secret\n    volumes:\n      - db-data:/var/lib/postgresql/data\n\nvolumes:\n  db-data:\n',
    'compose-app/html/index.html': '<h1>Front servi par le service web de Compose</h1>\n',
    'compose-app/api/Dockerfile': 'FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nEXPOSE 5000\nCMD ["python", "app.py"]\n',
    'compose-app/api/requirements.txt': 'flask==3.1.0\npsycopg[binary]==3.2.3\n',
    'compose-app/api/app.py': 'import os\nfrom flask import Flask\n\napp = Flask(__name__)\n\n@app.route("/")\ndef index():\n    return "API OK, base de données : " + os.environ.get("DB_HOST", "?")\n\nif __name__ == "__main__":\n    app.run(host="0.0.0.0", port=5000)\n',
  };

  const short = (id) => id.slice(0, 12);
  const hex64 = (seed) => [0, 1, 2, 3].map((i) => hashStr(seed + '#' + i, 16)).join('').split('').map((ch) => HEX['bcdfghkmt2456789'.indexOf(ch)] || '0').join('');
  const createdAgo = (ts) => {
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 1) return 'Less than a second ago';
    if (s < 60) return `${s} seconds ago`;
    const m = Math.floor(s / 60); if (m < 60) return m === 1 ? 'About a minute ago' : `${m} minutes ago`;
    const h = Math.floor(m / 60); if (h < 48) return h === 1 ? 'About an hour ago' : `${h} hours ago`;
    const d = Math.floor(h / 24); return d < 14 ? `${d} days ago` : `${Math.floor(d / 7)} weeks ago`;
  };
  const ago = (ts) => {
    const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
    if (s < 60) return s < 2 ? 'Less than a second' : `${s} seconds`;
    const m = Math.floor(s / 60); if (m < 60) return m === 1 ? 'About a minute' : `${m} minutes`;
    const h = Math.floor(m / 60); if (h < 48) return h === 1 ? 'About an hour' : `${h} hours`;
    return `${Math.floor(h / 24)} days`;
  };
  const fmtSize = (mb) => (mb < 1 ? `${Math.round(mb * 1000)}kB` : mb >= 1000 ? `${(mb / 1000).toFixed(2)}GB` : `${mb < 10 ? mb.toFixed(1) : Math.round(mb)}MB`);
  function parseRef(ref) {
    let r = ref, tag = 'latest';
    const at = r.lastIndexOf(':');
    if (at > r.lastIndexOf('/')) { tag = r.slice(at + 1); r = r.slice(0, at); }
    return { repo: r.replace(/^docker\.io\/(library\/)?/, ''), tag };
  }
  const refStr = (repo, tag) => `${repo}:${tag}`;

  /* parseur d'options docker */
  function dargs(args, valueFlags) {
    const pos = [], fl = {};
    const add = (k, v) => { (fl[k] = fl[k] || []).push(v); };
    let stop = false;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (stop || a === '-' || !a.startsWith('-')) { pos.push(a); if (valueFlags.stopAtPos) stop = true; continue; }
      if (a.startsWith('--')) {
        const eq = a.indexOf('=');
        if (eq > 0) { add(a.slice(0, eq), a.slice(eq + 1)); continue; }
        if (valueFlags.has(a)) add(a, args[++i]); else add(a, true);
        continue;
      }
      // groupe de flags courts : -it, -dit, -p 80:80
      const chars = a.slice(1);
      for (let j = 0; j < chars.length; j++) {
        const k = '-' + chars[j];
        if (valueFlags.has(k)) { const rest = chars.slice(j + 1); add(k, rest ? rest.replace(/^=/, '') : args[++i]); break; }
        add(k, true);
      }
    }
    const get = (...ks) => { for (const k of ks) if (fl[k]) return fl[k][fl[k].length - 1]; return undefined; };
    const all = (...ks) => ks.flatMap((k) => fl[k] || []);
    const has = (...ks) => ks.some((k) => fl[k]);
    return { pos, fl, get, all, has };
  }
  const RUN_FLAGS = Object.assign(new Set(['-p', '--publish', '-e', '--env', '-v', '--volume', '--name', '--network', '--net', '-w', '--workdir', '--restart', '-m', '--memory', '--cpus', '--hostname', '-h', '--entrypoint', '-u', '--user', '--env-file', '-l', '--label', '--mount', '--health-cmd', '--health-interval', '--network-alias', '--platform', '--pull']), { stopAtPos: true });

  /* ------------------------------------------------------------------ */
  const P = OCSim.prototype;

  P.resetTrack = function () {
    if (this.track !== 'docker') return;
    for (const [rel, c] of Object.entries(LABFILES)) this.s.fs[LAB + '/' + rel] = c;
    this.mkdirp(LAB);
    this.s.dk = {
      images: {}, containers: [], volumes: {}, buildCache: [], login: null, registry: {}, pushed: {},
      networks: {
        bridge: { id: rnd(64, HEX), driver: 'bridge', subnet: '172.17.0.0/16', builtin: true },
        host: { id: rnd(64, HEX), driver: 'host', builtin: true },
        none: { id: rnd(64, HEX), driver: 'null', builtin: true },
      },
      ipSeq: 2,
    };
  };

  P.helpText = function () {
    if (this.track !== 'docker') return null;
    return `Simulateur Docker : commandes disponibles

  Images      : docker pull · images · rmi · tag · push · login · history · image inspect · search
  Conteneurs  : docker run · ps [-a] · logs [-f] · exec [-it] · stop · start · restart · kill · rm [-f]
                inspect [--format] · port · top · stats · rename · cp · pause · unpause
  Build       : docker build -t nom:tag .   (lit le Dockerfile du répertoire)
  Données     : docker volume create|ls|inspect|rm|prune · bind mounts avec -v $(pwd)/dir:/chemin
  Réseau      : docker network create|ls|inspect|connect|disconnect|rm
  Compose     : docker compose up [-d] [--build] · down [-v] · ps · logs · exec · config · build
  Ménage      : docker system df · system prune [-a] · container prune · image prune
  Outils      : curl http://localhost:PORT · docker version · docker info

  Shell       : ls · cd · cat · tree · vi/nano (éditeur) · echo · mkdir · cp · rm · grep · clear · history
  Dans un conteneur (docker run -it … sh, docker exec -it … sh) : ls, cat, echo, env, ps, ping, curl, exit

  Fichiers d'exercices : ~/docker-labs/  (monsite, flask-app, multistage, compose-app)`;
  };

  /* ---------- helpers d'état ---------- */
  P.dk = function () { return this.s.dk; };
  P.findImage = function (ref) {
    const D = this.dk();
    if (D.images[ref]) return D.images[ref];
    const { repo, tag } = parseRef(ref);
    if (D.images[refStr(repo, tag)]) return D.images[refStr(repo, tag)];
    // par ID
    const byId = Object.values(D.images).find((im) => im.id.startsWith(ref.replace(/^sha256:/, '')) && ref.length >= 4);
    return byId;
  };
  P.findCont = function (key, quiet) {
    const D = this.dk();
    const c = D.containers.find((x) => x.name === key) || D.containers.find((x) => key.length >= 3 && x.id.startsWith(key));
    if (!c && !quiet) fail(`Error response from daemon: No such container: ${key}`);
    return c;
  };
  P.hubImage = function (repo, tag) {
    const h = HUB[repo];
    if (!h || h.tags[tag] === undefined) return null;
    const os = (h.osTag && h.osTag[tag]) || h.os;
    return {
      repo, tag, id: rnd(64, HEX), created: Date.now() - 864e5 * (5 + (repo.length % 20)), size: h.tags[tag],
      kind: h.kind, os, cmd: clone(h.cmd), entrypoint: clone(h.entry || null), env: Object.assign({ PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin' }, h.env || {}),
      expose: clone(h.expose || []), workdir: '/', user: '', files: Object.assign({ '/etc/os-release': OS[os] }, clone(h.files || {})), volumes: clone(h.volumes || []),
      layers: [{ cmd: `/bin/sh -c #(nop) ADD file:${rnd(10, HEX)} in /`, size: h.tags[tag] * 0.7 }, { cmd: `/bin/sh -c #(nop)  CMD ${JSON.stringify(h.cmd)}`, size: 0 }, { cmd: 'RUN /bin/sh -c set -eux; install packages', size: h.tags[tag] * 0.3 }],
    };
  };
  P.pull = function (ref, out, quiet) {
    let { repo, tag } = parseRef(ref);
    const D = this.dk();
    if (/^localhost:5000\//.test(repo)) {
      const img = D.registry[refStr(repo, tag)];
      if (!this.registryUp()) fail(`Error response from daemon: Get "http://localhost:5000/v2/": dial tcp 127.0.0.1:5000: connect: connection refused`);
      if (!img) fail(`Error response from daemon: manifest for ${repo}:${tag} not found: manifest unknown`);
      D.images[refStr(repo, tag)] = Object.assign(clone(img), { repo, tag });
      out.push(`${tag}: Pulling from ${repo.replace('localhost:5000/', '')}`, `Digest: sha256:${rnd(64, HEX)}`, `Status: Downloaded newer image for ${repo}:${tag}`);
      return D.images[refStr(repo, tag)];
    }
    const pushedKey = Object.keys(D.pushed).find((k) => k === refStr(repo, tag));
    const img = pushedKey ? Object.assign(clone(D.pushed[pushedKey]), { repo, tag }) : this.hubImage(repo.replace(/^library\//, ''), tag);
    if (!img) {
      if (!HUB[repo] && !pushedKey) fail(`Error response from daemon: pull access denied for ${repo}, repository does not exist or may require 'docker login': denied: requested access to the resource is denied`);
      fail(`Error response from daemon: manifest for ${repo}:${tag} not found: manifest unknown: manifest unknown`);
    }
    const existed = !!D.images[refStr(repo, tag)];
    if (!quiet) {
      out.push(`${tag}: Pulling from ${repo.includes('/') ? repo : 'library/' + repo}`);
      if (existed) out.push(`Digest: sha256:${rnd(64, HEX)}`, `Status: Image is up to date for ${repo}:${tag}`);
      else { for (let i = 0; i < Math.min(5, Math.max(1, Math.round(Math.log10(img.size * 10 + 1) * 2))); i++) out.push(`${rnd(12, HEX)}: Pull complete`); out.push(`Digest: sha256:${rnd(64, HEX)}`, `Status: Downloaded newer image for ${repo}:${tag}`); }
      out.push(`docker.io/${repo.includes('/') ? repo : 'library/' + repo}:${tag}`);
    }
    if (!existed) D.images[refStr(repo, tag)] = img;
    return D.images[refStr(repo, tag)];
  };
  P.registryUp = function () { return this.dk().containers.some((c) => c.status === 'running' && (this.findImage(c.imageRef) || c.imageSnap).kind === 'registry' && c.ports.some((p) => p.host === 5000)); };
  P.netOf = function (c) { return c.networks[0]; };
  P.contIP = function (c, net) { return c.ips[net || this.netOf(c)] || ''; };

  /* ---------- logique de démarrage d'un conteneur ---------- */
  P.startCont = function (c) {
    const im = this.findImage(c.imageRef) || c.imageSnap;
    const kind = im.kind;
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    c.started = Date.now();
    c.status = 'running'; c.exitCode = 0;
    const cmd = c.cmd.join(' ');
    const isShell = /^(\/bin\/)?(sh|bash|ash)$/.test(c.cmd[0] || '');
    const longRun = /(sleep\s+(infinity|\d{3,})|tail -f|while true)/.test(cmd);
    switch (kind) {
      case 'hello':
        c.logs.push('', 'Hello from Docker!', 'This message shows that your installation appears to be working correctly.', '', 'To generate this message, Docker took the following steps:', ' 1. The Docker client contacted the Docker daemon.', ' 2. The Docker daemon pulled the "hello-world" image from the Docker Hub.', ' 3. The Docker daemon created a new container from that image which runs the', '    executable that produces the output you are currently reading.', ' 4. The Docker daemon streamed that output to the Docker client, which sent it', '    to your terminal.', '');
        return this.exitCont(c, 0);
      case 'nginx': case 'httpd': case 'redis': case 'registry': case 'goapp': case 'pyapp':
        if (c.cmdOverride && !longRun && !isShell) { this.runOneShot(c, im); return; }
        if (c.cmdOverride && isShell && !c.tty) return this.exitCont(c, 0);
        if (kind === 'nginx') c.logs.push('/docker-entrypoint.sh: Configuration complete; ready for start up', `${now} [notice] 1#1: nginx/1.27.3`, `${now} [notice] 1#1: start worker processes`);
        if (kind === 'httpd') c.logs.push('AH00558: httpd: Could not reliably determine the server\'s fully qualified domain name', `[${now}] [mpm_event:notice] [pid 1:tid 1] AH00489: Apache/2.4.62 (Unix) configured -- resuming normal operations`);
        if (kind === 'redis') c.logs.push('1:C Redis version=7.4.1, bits=64, started', '1:M * Ready to accept connections tcp');
        if (kind === 'registry') c.logs.push('level=info msg="listening on [::]:5000"');
        if (kind === 'goapp') c.logs.push('Serveur Go démarré sur :8080');
        if (kind === 'pyapp') {
          if (!im.pipOk) { c.logs.push('Traceback (most recent call last):', '  File "/app/app.py", line 2, in <module>', '    from flask import Flask', "ModuleNotFoundError: No module named 'flask'"); return this.exitCont(c, 1); }
          c.logs.push(' * Serving Flask app \'app\'', ' * Debug mode: off', ' * Running on all addresses (0.0.0.0)', ` * Running on http://127.0.0.1:5000`, ` * Running on http://${this.contIP(c)}:5000`);
        }
        return;
      case 'postgres': case 'mysql': {
        const need = kind === 'postgres' ? 'POSTGRES_PASSWORD' : 'MYSQL_ROOT_PASSWORD';
        if (!c.env[need] && !(kind === 'mysql' && (c.env.MYSQL_ALLOW_EMPTY_PASSWORD || c.env.MYSQL_RANDOM_ROOT_PASSWORD))) {
          if (kind === 'postgres') c.logs.push('Error: Database is uninitialized and superuser password is not specified.', '       You must specify POSTGRES_PASSWORD to a non-empty value for the', '       superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".');
          else c.logs.push('[ERROR] [Entrypoint]: Database is uninitialized and password option is not specified', '    You need to specify one of the following as an environment variable:', '    - MYSQL_ROOT_PASSWORD', '    - MYSQL_ALLOW_EMPTY_PASSWORD', '    - MYSQL_RANDOM_ROOT_PASSWORD');
          return this.exitCont(c, 1);
        }
        const dataDir = kind === 'postgres' ? '/var/lib/postgresql/data' : '/var/lib/mysql';
        const existing = this.readInCont(c, dataDir + '/PG_VERSION');
        if (existing === null) { this.writeInCont(c, dataDir + '/PG_VERSION', '16\n'); c.logs.push(kind === 'postgres' ? 'The files belonging to this database system will be owned by user "postgres".' : '[Note] [Entrypoint]: Initializing database files', kind === 'postgres' ? 'PostgreSQL init process complete; ready for start up.' : '[Note] [Entrypoint]: Database files initialized'); }
        else c.logs.push(kind === 'postgres' ? 'PostgreSQL Database directory appears to contain a database; Skipping initialization' : '[Note] [Entrypoint]: Database files already exist, skipping initialization');
        c.logs.push(kind === 'postgres' ? `${now} UTC [1] LOG:  database system is ready to accept connections` : `${now} [System] [MY-010931] [Server] /usr/sbin/mysqld: ready for connections. port: 3306`);
        return;
      }
      default: // shell, python, node
        if (c.tty && c.interactive && isShell) return; // session interactive
        if (longRun) return;
        if (c.tty && c.detach && (isShell || kind !== 'shell')) return; // -dit garde le conteneur vivant
        if (!c.cmdOverride || (isShell && c.cmd.length === 1) || (kind === 'python' && /^python3?$/.test(cmd)) || (kind === 'node' && cmd === 'node')) return this.exitCont(c, 0);
        this.runOneShot(c, im);
    }
  };
  /* exécute une ligne de shell dans le conteneur : gère ;, && et les redirections > >> */
  P.contLine = function (c, line) {
    const toks = tokenize(line);
    const outs = [];
    let cur = [];
    const flush = () => {
      if (!cur.length) return;
      const gt = cur.findIndex((t) => t && (t.op === '>' || t.op === '>>'));
      if (gt >= 0) {
        const r = this.contExec(c, cur.slice(0, gt));
        const im = this.findImage(c.imageRef) || c.imageSnap;
        let p = cur[gt + 1]; const cwd = c.cwd || im.workdir || '/';
        if (!p.startsWith('/')) p = (cwd === '/' ? '' : cwd) + '/' + p;
        const prev = cur[gt].op === '>>' ? (this.readInCont(c, p) || '') : '';
        this.writeInCont(c, p, prev + r + '\n');
      } else { const r = this.contExec(c, cur.filter((t) => typeof t === 'string')); if (r) outs.push(r); }
      cur = [];
    };
    for (const t of toks) { if (t && (t.op === ';' || t.op === '&&')) flush(); else cur.push(t); }
    flush();
    return outs.join('\n');
  };
  P.runOneShot = function (c, im) {
    let code = 0;
    try {
      const cmd = c.cmd;
      const r = /^(\/bin\/)?(sh|bash)$/.test(cmd[0]) && cmd[1] === '-c' ? this.contLine(c, cmd.slice(2).join(' ')) : this.contExec(c, cmd);
      if (r) c.logs.push(...r.split('\n'));
    } catch (e) { c.logs.push(String(e.message)); code = /not found/.test(e.message) ? 127 : 1; }
    this.exitCont(c, code);
  };
  P.exitCont = function (c, code) { c.status = 'exited'; c.exitCode = code; c.finished = Date.now(); };

  /* ---------- système de fichiers d'un conteneur ---------- */
  P.mountFor = function (c, path) {
    return c.mounts.filter((m) => path === m.dst || path.startsWith(m.dst.replace(/\/$/, '') + '/')).sort((a, b) => b.dst.length - a.dst.length)[0];
  };
  P.readInCont = function (c, path) {
    const m = this.mountFor(c, path);
    if (m) {
      const rel = path.slice(m.dst.replace(/\/$/, '').length);
      if (m.type === 'bind') { const hp = m.src + rel; return this.isFile(hp) ? this.s.fs[hp] : null; }
      const v = this.dk().volumes[m.src]; return v && v.files[rel || '/'] !== undefined ? v.files[rel] : null;
    }
    if (c.files[path] !== undefined) return c.files[path];
    const im = this.findImage(c.imageRef) || c.imageSnap;
    if (im.files[path] !== undefined) return im.files[path];
    if (path === '/etc/hostname') return short(c.id) + '\n';
    return null;
  };
  P.writeInCont = function (c, path, content) {
    const m = this.mountFor(c, path);
    if (m) {
      if (m.ro) fail(`sh: can't create ${path}: Read-only file system`);
      const rel = path.slice(m.dst.replace(/\/$/, '').length);
      if (m.type === 'bind') { this.s.fs[m.src + rel] = content; return; }
      this.dk().volumes[m.src].files[rel] = content; return;
    }
    c.files[path] = content;
  };
  P.listInCont = function (c, dir) {
    dir = dir.replace(/\/$/, '') || '/';
    const pre = dir === '/' ? '/' : dir + '/';
    const names = new Set();
    const im = this.findImage(c.imageRef) || c.imageSnap;
    const addFrom = (paths, base = '') => { for (const p of paths) { const full = base + p; if (full.startsWith(pre)) names.add(full.slice(pre.length).split('/')[0]); } };
    addFrom(Object.keys(im.files)); addFrom(Object.keys(c.files));
    for (const m of c.mounts) {
      if (m.dst.startsWith(pre)) names.add(m.dst.slice(pre.length).split('/')[0]);
      if (dir === m.dst.replace(/\/$/, '') || dir.startsWith(m.dst.replace(/\/$/, '') + '/')) {
        const rel = dir.slice(m.dst.replace(/\/$/, '').length);
        if (m.type === 'bind') { const hd = m.src + rel; if (this.isDir(hd)) this.children(hd).forEach(([n]) => names.add(n)); }
        else { const v = this.dk().volumes[m.src]; addFrom(Object.keys(v.files).map((k) => m.dst.replace(/\/$/, '') + k)); }
      }
    }
    if (dir === '/') ['bin', 'dev', 'etc', 'home', 'lib', 'proc', 'root', 'sys', 'tmp', 'usr', 'var'].forEach((n) => names.add(n));
    names.delete('');
    return [...names].sort();
  };

  /* ---------- commandes exécutées "dans" un conteneur ---------- */
  P.contExec = function (c, argv) {
    const [cmd, ...rest] = argv;
    const im = this.findImage(c.imageRef) || c.imageSnap;
    const cwd = c.cwd || im.workdir || '/';
    const abs = (p) => { if (!p) return cwd; if (!p.startsWith('/')) p = (cwd === '/' ? '' : cwd) + '/' + p; const o = []; for (const x of p.split('/')) { if (!x || x === '.') continue; if (x === '..') o.pop(); else o.push(x); } return '/' + o.join('/'); };
    switch (cmd) {
      case 'echo': return rest.join(' ');
      case 'ls': {
        const a = rest.filter((x) => !x.startsWith('-'));
        return (a.length ? a : ['.']).map((d) => { const p = abs(d); if (this.readInCont(c, p) !== null) return d; const l = this.listInCont(c, p); if (!l.length && p !== '/') fail(`ls: ${d}: No such file or directory`); return l.join('  '); }).join('\n');
      }
      case 'cat': return rest.map((f) => { const v = this.readInCont(c, abs(f)); if (v === null) fail(`cat: can't open '${f}': No such file or directory`); return v.replace(/\n$/, ''); }).join('\n');
      case 'pwd': return cwd;
      case 'cd': { const p = abs(rest[0] || '/root'); c.cwd = p; return ''; }
      case 'hostname': return c.hostname || short(c.id);
      case 'whoami': return c.user || im.user || 'root';
      case 'id': return (c.user || im.user) && (c.user || im.user) !== 'root' ? `uid=${c.user || im.user} gid=${c.user || im.user}` : 'uid=0(root) gid=0(root) groups=0(root)';
      case 'env': case 'printenv': {
        const e = Object.assign({}, im.env, c.env, { HOSTNAME: short(c.id), HOME: '/root' });
        return rest[0] ? (e[rest[0]] || '') : Object.entries(e).map(([k, v]) => `${k}=${v}`).join('\n');
      }
      case 'ps': return `PID   USER     TIME  COMMAND\n    1 ${(c.user || 'root').padEnd(8)} 0:00 ${c.cmd.join(' ')}\n   ${String(7 + c.logs.length % 20).padStart(2)} root      0:00 ps`;
      case 'date': return new Date().toUTCString();
      case 'uname': return rest.includes('-a') ? `Linux ${short(c.id)} 6.8.0-docker #1 SMP x86_64 Linux` : 'Linux';
      case 'touch': rest.forEach((f) => { if (this.readInCont(c, abs(f)) === null) this.writeInCont(c, abs(f), ''); }); return '';
      case 'mkdir': return '';
      case 'rm': rest.filter((x) => !x.startsWith('-')).forEach((f) => { const p = abs(f); const m = this.mountFor(c, p); if (m && m.type === 'volume') delete this.dk().volumes[m.src].files[p.slice(m.dst.length)]; else if (m) delete this.s.fs[m.src + p.slice(m.dst.length)]; else delete c.files[p]; }); return '';
      case 'sleep': return '';
      case 'apk': case 'apt-get': case 'apt': case 'yum': case 'dnf': case 'pip': case 'pip3': case 'npm':
        if (cmd === 'apt' || cmd === 'apt-get') { if (im.os === 'alpine') fail(`sh: ${cmd}: not found\n💡 Les images Alpine utilisent apk (apk add …)`); }
        if (cmd === 'apk' && im.os !== 'alpine') fail('bash: apk: command not found\n💡 Les images Debian/Ubuntu utilisent apt-get');
        if (cmd === 'apk' && (c.user || im.user)) fail('ERROR: Unable to lock database: Permission denied (utilisateur non-root)');
        return `(simulateur) ${cmd} ${rest.join(' ')} : paquets installés dans la couche du conteneur (perdus à sa suppression !)`;
      case 'python': case 'python3': {
        if (!['python'].includes(im.kind) && im.kind !== 'pyapp') fail(`sh: ${cmd}: not found`);
        if (!rest.length) return 'Python 3.12.8 (main) [GCC 12.2.0] on linux\n(simulateur : pas de REPL Python ici. Le parcours Python a une vraie console !)';
        if (rest[0] === '--version' || rest[0] === '-V') return 'Python 3.12.8';
        const m = rest.join(' ').match(/print\((['"])(.*?)\1\)/);
        return m ? m[2] : '(simulateur) script exécuté';
      }
      case 'node': return rest[0] === '--version' || rest[0] === '-v' ? 'v20.18.1' : '(simulateur) script exécuté';
      case 'nginx': return rest.includes('-v') ? 'nginx version: nginx/1.27.3' : '';
      case 'ping': case 'nslookup': case 'getent': {
        const host = rest.filter((x) => !x.startsWith('-') && !/^\d+$/.test(x)).pop();
        if (!host) fail('ping: usage error: Destination address required');
        const t = this.resolveFrom(c, host);
        if (!t) fail(`ping: bad address '${host}'${c.networks.includes('bridge') ? "\n💡 Sur le réseau « bridge » par défaut, il n'y a pas de résolution DNS par nom. Crée un réseau (docker network create) et connecte les conteneurs dessus." : ''}`);
        if (cmd === 'nslookup') return `Server:\t\t127.0.0.11\nAddress:\t127.0.0.11:53\n\nName:\t${host}\nAddress: ${t.ip}`;
        return `PING ${host} (${t.ip}): 56 data bytes\n64 bytes from ${t.ip}: seq=0 ttl=64 time=0.081 ms\n64 bytes from ${t.ip}: seq=1 ttl=64 time=0.095 ms\n\n--- ${host} ping statistics ---\n2 packets transmitted, 2 packets received, 0% packet loss`;
      }
      case 'curl': case 'wget': {
        const url = rest.filter((x) => !x.startsWith('-')).pop() || '';
        const m = url.match(/^(?:https?:\/\/)?([^:/]+)(?::(\d+))?(\/.*)?$/);
        if (!m) fail(`curl: (3) URL rejected: Malformed input to a URL function`);
        const [, host, port, path] = m;
        if (host === 'localhost' || host === '127.0.0.1') return this.httpTo(c, parseInt(port || '80', 10), path, true);
        const t = this.resolveFrom(c, host);
        if (!t) fail(`curl: (6) Could not resolve host: ${host}`);
        return this.httpTo(t.c, parseInt(port || '80', 10), path, true);
      }
      default:
        if (cmd && (cmd.startsWith('/') || cmd.startsWith('./')) && (this.readInCont(c, abs(cmd)) !== null)) return '(simulateur) programme exécuté';
        fail(`sh: ${cmd}: not found`);
    }
  };
  P.resolveFrom = function (c, host) {
    const D = this.dk();
    for (const net of c.networks) {
      if (net === 'bridge' || net === 'host' || net === 'none') continue;
      for (const o of D.containers) {
        if (o.status !== 'running' || !o.networks.includes(net)) continue;
        const names = [o.name, short(o.id), ...(o.aliases || [])];
        if (o.compose) names.push(o.compose.service);
        if (names.includes(host)) return { c: o, ip: this.contIP(o, net) };
      }
    }
    if (host === c.name || host === short(c.id)) return { c, ip: this.contIP(c) };
    return null;
  };
  /* Réponse HTTP d'un conteneur sur un port interne */
  P.httpTo = function (c, port, path, internal) {
    const im = this.findImage(c.imageRef) || c.imageSnap;
    path = path || '/';
    const ok = (body) => { c.logs.push(`172.17.0.1 - - [${new Date().toUTCString()}] "GET ${path} HTTP/1.1" 200 ${body.length} "-" "curl/8.5.0"`); return body.replace(/\n$/, ''); };
    const kinds = { nginx: 80, httpd: 80, pyapp: 5000, goapp: 8080, registry: 5000, redis: 6379, postgres: 5432, mysql: 3306 };
    const listen = kinds[im.kind];
    if (c.status !== 'running' || listen !== port) fail(`curl: (7) Failed to connect to ${internal ? 'host' : 'localhost'} port ${port} after 0 ms: Couldn't connect to server`);
    if (im.kind === 'nginx' || im.kind === 'httpd') {
      const root = im.kind === 'nginx' ? '/usr/share/nginx/html' : '/usr/local/apache2/htdocs';
      const file = root + (path.endsWith('/') ? path + 'index.html' : path);
      const v = this.readInCont(c, file);
      if (v === null) { c.logs.push(`"GET ${path} HTTP/1.1" 404`); return im.kind === 'nginx' ? '<html>\n<head><title>404 Not Found</title></head>\n<body>\n<center><h1>404 Not Found</h1></center>\n<hr><center>nginx/1.27.3</center>\n</body>\n</html>' : '<h1>Not Found</h1>'; }
      return ok(v);
    }
    if (im.kind === 'pyapp') {
      const src = this.readInCont(c, (im.workdir || '/app') + '/app.py') || '';
      const m = src.match(/return\s+(.+)\n/);
      let body = 'OK';
      if (m) body = m[1].replace(/os\.environ\.get\(\s*"(\w+)"\s*,\s*"([^"]*)"\s*\)/g, (_, k, d) => JSON.stringify(Object.assign({}, im.env, c.env)[k] || d)).split('+').map((p) => p.trim().replace(/^["']|["']$/g, '')).join('');
      return ok(body);
    }
    if (im.kind === 'goapp') return ok('Hello depuis un binaire Go de quelques Mo !');
    if (im.kind === 'registry') return ok('{}');
    fail(`curl: (52) Empty reply from server`);
  };

  /* ---------- shell interactif dans un conteneur ---------- */
  P.containerShell = function (argv) {
    const c = this.findCont(this.s.inContainer, true);
    if (!c || c.status !== 'running') { this.s.inContainer = null; return { text: '(le conteneur s\'est arrêté)' }; }
    const [cmd] = argv;
    if (cmd === 'exit' || cmd === 'logout') {
      const was = this.s.inContainer; this.s.inContainer = null;
      if (c.execSession) { c.execSession = false; return { text: '' }; }
      // quitter le processus principal arrête le conteneur
      this.exitCont(c, 0);
      if (c.autoRemove) this.dk().containers = this.dk().containers.filter((x) => x.id !== c.id);
      return { text: `(sortie du conteneur ${was} : son processus principal s'est terminé, il est maintenant arrêté)` };
    }
    if (cmd === 'clear') return { text: '', clear: true };
    if (cmd === 'docker') fail('sh: docker: not found\n💡 Tu es DANS le conteneur. Tape « exit » pour revenir sur l\'hôte.');
    return { text: this.contExec(c, argv) };
  };
  P.promptInfo = function () {
    if (this.s.inContainer) {
      const c = this.findCont(this.s.inContainer, true);
      if (c) { const im = this.findImage(c.imageRef) || c.imageSnap; return { container: true, text: `${c.user || im.user || 'root'}@${short(c.id)}:${c.cwd || im.workdir || '/'}${(c.user || im.user) ? '$' : '#'} ` }; }
    }
    return null;
  };
  /* Les redirections > dans le conteneur écrivent dans son système de fichiers */
  const baseRunPipeline = P.runPipeline;
  P.runPipeline = function (toks, raw) {
    if (this.s.inContainer) {
      const c = this.findCont(this.s.inContainer, true);
      const gt = toks.findIndex((t) => t && (t.op === '>' || t.op === '>>'));
      if (c && gt > 0) {
        const r = this.containerShell(toks.slice(0, gt));
        const im = this.findImage(c.imageRef) || c.imageSnap;
        let p = toks[gt + 1]; const cwd = c.cwd || im.workdir || '/';
        if (!p.startsWith('/')) p = (cwd === '/' ? '' : cwd) + '/' + p;
        const prev = toks[gt].op === '>>' ? (this.readInCont(c, p) || '') : '';
        this.writeInCont(c, p, prev + r.text + '\n');
        return { text: '' };
      }
    }
    return baseRunPipeline.call(this, toks, raw);
  };

  /* ------------------------------------------------------------------ */
  /* Commandes hôte spécifiques au parcours                               */
  /* ------------------------------------------------------------------ */
  P.trackCommand = function (cmd, rest, stdin) {
    if (this.track !== 'docker') return null;
    if (cmd === 'docker') return this.docker(rest, stdin);
    if (cmd === 'docker-compose') return this.compose(rest);
    if (cmd === 'podman') return { text: '(simulateur) podman accepte les mêmes commandes que docker. Ici, utilise « docker ».' };
    if (cmd === 'curl' || cmd === 'wget') {
      const url = rest.filter((x) => !x.startsWith('-')).pop() || '';
      const m = url.match(/^(?:https?:\/\/)?(localhost|127\.0\.0\.1|0\.0\.0\.0)(?::(\d+))?(\/.*)?$/);
      if (!m) fail(url ? `curl: (6) Could not resolve host: ${url.replace(/^https?:\/\//, '').split(/[/:]/)[0]}\n(simulateur : seul localhost est accessible)` : 'curl: try \'curl --help\' for more information');
      const port = parseInt(m[2] || '80', 10);
      const c = this.dk().containers.find((x) => x.status === 'running' && x.ports.some((p) => p.host === port));
      if (!c) fail(`curl: (7) Failed to connect to localhost port ${port} after 0 ms: Couldn't connect to server\n💡 Aucun conteneur en marche ne publie le port ${port} (option -p ${port}:<port_du_conteneur>).`);
      const pb = c.ports.find((p) => p.host === port);
      const body = this.httpTo(c, pb.cont, m[3], false);
      const out = rest.includes('-I') ? `HTTP/1.1 200 OK\nServer: ${(this.findImage(c.imageRef) || c.imageSnap).kind}\nContent-Type: text/html` : body;
      return { text: out };
    }
    return null;
  };

  P.docker = function (args, stdin) {
    const sub = args[0];
    const rest = args.slice(1);
    const T = (text) => ({ text });
    if (!sub || sub === '--help' || sub === 'help') return T(this.helpText());
    // alias "docker container X" / "docker image X"
    if (sub === 'container' && rest[0]) {
      const map = { ls: 'ps', list: 'ps', run: 'run', start: 'start', stop: 'stop', rm: 'rm', logs: 'logs', exec: 'exec', inspect: 'inspect', prune: 'cprune', create: 'create', restart: 'restart', kill: 'kill', port: 'port', top: 'top', stats: 'stats', rename: 'rename', cp: 'cp', pause: 'pause', unpause: 'unpause' };
      if (map[rest[0]]) return this.docker([map[rest[0]], ...rest.slice(1)], stdin);
    }
    if (sub === 'image' && rest[0]) {
      const map = { ls: 'images', list: 'images', pull: 'pull', push: 'push', rm: 'rmi', inspect: 'inspect', tag: 'tag', build: 'build', history: 'history', prune: 'iprune' };
      if (map[rest[0]]) return this.docker([map[rest[0]], ...rest.slice(1)], stdin);
    }
    if (sub === 'builder' && rest[0] === 'build') return this.docker(['build', ...rest.slice(1)], stdin);
    if (sub === 'buildx' && rest[0] === 'build') return this.docker(['build', ...rest.slice(1)], stdin);
    const D = this.dk();
    switch (sub) {
      case 'version': case '--version': case '-v':
        return T(sub === 'version' ? 'Client: Docker Engine - Community\n Version:           27.4.0\n API version:       1.47\n OS/Arch:           linux/amd64\n\nServer: Docker Engine - Community\n Engine:\n  Version:          27.4.0\n  API version:      1.47 (minimum version 1.24)\n containerd:\n  Version:          1.7.24\n runc:\n  Version:          1.2.2' : 'Docker version 27.4.0, build bde2b89');
      case 'info': {
        const r = D.containers.filter((c) => c.status === 'running').length;
        return T(`Client:\n Version:    27.4.0\n Context:    default\n\nServer:\n Containers: ${D.containers.length}\n  Running: ${r}\n  Paused: ${D.containers.filter((c) => c.status === 'paused').length}\n  Stopped: ${D.containers.filter((c) => c.status === 'exited' || c.status === 'created').length}\n Images: ${Object.keys(D.images).length}\n Server Version: 27.4.0\n Storage Driver: overlay2\n Cgroup Driver: systemd\n Default Runtime: runc\n Kernel Version: 6.8.0\n Operating System: Ubuntu 24.04.1 LTS\n CPUs: 4\n Total Memory: 7.6GiB\n Docker Root Dir: /var/lib/docker\n Registry: https://index.docker.io/v1/`);
      }
      case 'search': {
        const q = rest[0] || '';
        const rows = Object.keys(HUB).filter((k) => k.includes(q)).map((k) => [k, `Official image for ${k}`, Math.floor(hashStr(k, 4).length * 1000 + k.length * 731), '[OK]']);
        return T(table(rows, ['NAME', 'DESCRIPTION', 'STARS', 'OFFICIAL']));
      }
      case 'pull': {
        if (!rest[0]) fail('"docker pull" requires exactly 1 argument.');
        const out = []; this.pull(rest.filter((x) => !x.startsWith('-'))[0], out); return T(out.join('\n'));
      }
      case 'images': {
        const a = dargs(rest, new Set(['--filter', '-f', '--format']));
        let list = Object.values(D.images);
        if (a.pos[0]) list = list.filter((im) => im.repo === parseRef(a.pos[0]).repo);
        if (a.has('-q')) return T([...new Set(list.map((im) => short(im.id)))].join('\n'));
        const rows = list.sort((x, y) => y.created - x.created).map((im) => [im.repo, im.tag, short(im.id), createdAgo(im.created), fmtSize(im.size)]);
        return T(table(rows, ['REPOSITORY', 'TAG', 'IMAGE ID', 'CREATED', 'SIZE']));
      }
      case 'tag': {
        const [src, dst] = rest;
        if (!src || !dst) fail('"docker tag" requires exactly 2 arguments.');
        const im = this.findImage(src);
        if (!im) fail(`Error response from daemon: No such image: ${src}`);
        const { repo, tag } = parseRef(dst);
        D.images[refStr(repo, tag)] = Object.assign(clone(im), { repo, tag });
        return T('');
      }
      case 'rmi': {
        const a = dargs(rest, new Set());
        const out = [];
        for (const ref of a.pos) {
          const im = this.findImage(ref);
          if (!im) fail(`Error response from daemon: No such image: ${ref}`);
          const key = refStr(im.repo, im.tag);
          const user = D.containers.find((c) => c.imageRef === key || c.imageId === im.id);
          if (user && !a.has('-f', '--force')) fail(`Error response from daemon: conflict: unable to remove repository reference "${ref}" (must force) - container ${short(user.id)} is using its referenced image ${short(im.id)}\n💡 Supprime d'abord le conteneur (docker rm ${user.name}) ou utilise -f.`);
          delete D.images[key];
          out.push(`Untagged: ${key}`);
          if (!Object.values(D.images).some((x) => x.id === im.id)) out.push(`Deleted: sha256:${im.id}`);
        }
        return T(out.join('\n'));
      }
      case 'history': {
        const im = this.findImage(rest[0] || '');
        if (!im) fail(`Error response from daemon: No such image: ${rest[0]}`);
        const rows = im.layers.slice().reverse().map((l, i) => [i === 0 ? short(im.id) : '<missing>', createdAgo(im.created), l.cmd.length > 45 ? l.cmd.slice(0, 44) + '…' : l.cmd, fmtSize(l.size || 0).replace(/^0kB$/, '0B')]);
        return T(table(rows, ['IMAGE', 'CREATED', 'CREATED BY', 'SIZE']));
      }
      case 'login': {
        const a = dargs(rest, new Set(['-u', '--username', '-p', '--password']));
        const reg = a.pos[0] || 'docker.io';
        if (!a.get('-u', '--username')) fail('(simulateur) utilise : docker login -u <utilisateur> -p <mot-de-passe> [registre]');
        D.login = { user: a.get('-u', '--username'), reg };
        return T(`WARNING! Using --password via the CLI is insecure. Use --password-stdin.\nLogin Succeeded`);
      }
      case 'logout': D.login = null; return T('Removing login credentials for https://index.docker.io/v1/');
      case 'push': {
        const ref = rest.filter((x) => !x.startsWith('-'))[0];
        const im = ref && this.findImage(ref);
        if (!im) fail(`An image does not exist locally with the tag: ${ref}`);
        const { repo, tag } = parseRef(ref);
        if (repo.startsWith('localhost:5000/')) {
          if (!this.registryUp()) fail(`Get "http://localhost:5000/v2/": dial tcp 127.0.0.1:5000: connect: connection refused\n💡 Lance d'abord un registre : docker run -d -p 5000:5000 --name registry registry:2`);
          D.registry[refStr(repo, tag)] = clone(im);
        } else {
          if (!repo.includes('/')) fail(`denied: requested access to the resource is denied\n💡 Pour Docker Hub, l'image doit être nommée <ton-utilisateur>/${repo}:${tag} (docker tag ${ref} <utilisateur>/${repo}:${tag}).`);
          if (!D.login) fail('denied: requested access to the resource is denied\n💡 Connecte-toi d\'abord : docker login -u <utilisateur> -p <mot-de-passe>');
          if (repo.split('/')[0] !== D.login.user) fail(`denied: requested access to the resource is denied (tu es connecté en tant que ${D.login.user})`);
          D.pushed[refStr(repo, tag)] = clone(im);
        }
        return T(`The push refers to repository [${repo.includes('.') || repo.startsWith('localhost') ? repo : 'docker.io/' + repo}]\n${im.layers.slice(-3).map(() => `${rnd(12, HEX)}: Pushed`).join('\n')}\n${tag}: digest: sha256:${rnd(64, HEX)} size: ${1200 + im.layers.length * 200}`);
      }
      case 'create': case 'run': return this.dockerRun(rest, sub === 'create');
      case 'ps': {
        const a = dargs(rest, new Set(['--filter', '-f', '--format', '-n']));
        let list = D.containers.slice().reverse();
        if (!a.has('-a', '--all')) list = list.filter((c) => c.status === 'running' || c.status === 'paused');
        for (const f of a.all('--filter', '-f')) { const [k, v] = String(f).split('='); list = list.filter((c) => (k === 'status' ? c.status === v : k === 'name' ? c.name.includes(v) : k === 'ancestor' ? c.imageRef.startsWith(v) : true)); }
        if (a.has('-q', '--quiet')) return T(list.map((c) => short(c.id)).join('\n'));
        const fmt = a.get('--format');
        if (fmt) return T(list.map((c) => fmt.replace(/^table\s*/, '').replace(/\{\{\.Names\}\}/g, c.name).replace(/\{\{\.Image\}\}/g, c.imageRef).replace(/\{\{\.Status\}\}/g, this.statusText(c)).replace(/\{\{\.ID\}\}/g, short(c.id)).replace(/\{\{\.Ports\}\}/g, this.portsText(c)).replace(/\\t/g, '\t')).join('\n'));
        const rows = list.map((c) => [short(c.id), c.imageRef.replace(/:latest$/, ''), `"${c.cmd.join(' ').slice(0, 20)}${c.cmd.join(' ').length > 20 ? '…' : ''}"`, createdAgo(c.created), this.statusText(c), this.portsText(c), c.name]);
        return T(table(rows, ['CONTAINER ID', 'IMAGE', 'COMMAND', 'CREATED', 'STATUS', 'PORTS', 'NAMES']));
      }
      case 'logs': {
        const a = dargs(rest, new Set(['--tail', '-n', '--since']));
        const c = this.findCont(a.pos[0] || '');
        let l = c.logs.slice();
        const n = a.get('--tail', '-n');
        if (n) l = l.slice(-parseInt(n, 10));
        return T(l.join('\n') + (a.has('-f', '--follow') ? '\n(simulateur : -f suivrait les logs en continu, Ctrl+C pour arrêter)' : ''));
      }
      case 'stop': case 'kill': {
        const out = [];
        for (const k of rest.filter((x) => !x.startsWith('-') && !/^\d+$/.test(x))) {
          const c = this.findCont(k);
          if (c.status === 'running' || c.status === 'paused') { this.exitCont(c, sub === 'kill' ? 137 : (['nginx', 'httpd'].includes((this.findImage(c.imageRef) || c.imageSnap).kind) ? 0 : 143)); if (sub === 'stop') c.logs.push('(signal SIGTERM reçu, arrêt propre)'); }
          if (c.autoRemove) D.containers = D.containers.filter((x) => x.id !== c.id);
          out.push(k);
        }
        return T(out.join('\n'));
      }
      case 'start': case 'restart': {
        const a = dargs(rest, new Set());
        const out = [];
        for (const k of a.pos) {
          const c = this.findCont(k);
          if (sub === 'restart' || c.status !== 'running') { this.checkPorts(c); this.startCont(c); }
          out.push(k);
          if (a.has('-a', '-i') && c.status === 'running' && c.tty) { this.s.inContainer = c.name; return T(''); }
          if (a.has('-a') && c.status !== 'running') return T(c.logs.join('\n'));
        }
        return T(out.join('\n'));
      }
      case 'pause': case 'unpause': for (const k of rest) { const c = this.findCont(k); c.status = sub === 'pause' ? 'paused' : 'running'; } return T(rest.join('\n'));
      case 'rm': {
        const a = dargs(rest, new Set());
        const out = [];
        for (const k of a.pos) {
          const c = this.findCont(k);
          if ((c.status === 'running' || c.status === 'paused') && !a.has('-f', '--force')) fail(`Error response from daemon: cannot remove container "/${c.name}": container is running: stop the container before removing or force remove\n💡 docker stop ${c.name} puis docker rm ${c.name}, ou docker rm -f ${c.name}`);
          D.containers = D.containers.filter((x) => x.id !== c.id);
          if (a.has('-v')) for (const m of c.mounts) if (m.type === 'volume' && m.anonymous) delete D.volumes[m.src];
          out.push(k);
        }
        return T(out.join('\n'));
      }
      case 'cprune': case 'prune': {
        const gone = D.containers.filter((c) => c.status !== 'running' && c.status !== 'paused');
        D.containers = D.containers.filter((c) => !gone.includes(c));
        return T(`Deleted Containers:\n${gone.map((c) => c.id).join('\n')}\n\nTotal reclaimed space: ${gone.length * 1.1}kB`);
      }
      case 'iprune': {
        const used = new Set(D.containers.map((c) => c.imageRef));
        const all = rest.includes('-a') || rest.includes('--all');
        const gone = Object.keys(D.images).filter((k) => (all ? !used.has(k) : D.images[k].dangling));
        let mb = 0; gone.forEach((k) => { mb += D.images[k].size; delete D.images[k]; });
        return T(`${gone.length ? 'Deleted Images:\n' + gone.map((k) => 'untagged: ' + k).join('\n') + '\n\n' : ''}Total reclaimed space: ${fmtSize(mb)}`);
      }
      case 'exec': return this.dockerExec(rest);
      case 'inspect': return this.dockerInspect(rest);
      case 'port': {
        const c = this.findCont(rest[0] || '');
        return T(c.ports.map((p) => `${p.cont}/${p.proto} -> 0.0.0.0:${p.host}\n${p.cont}/${p.proto} -> [::]:${p.host}`).join('\n'));
      }
      case 'top': { const c = this.findCont(rest[0] || ''); if (c.status !== 'running') fail(`Error response from daemon: container ${short(c.id)} is not running`); return T(`UID    PID     PPID    C   STIME   TTY   TIME       CMD\nroot   ${2000 + D.containers.indexOf(c) * 37}    ${1990 + D.containers.indexOf(c) * 37}    0   09:00   ?     00:00:00   ${c.cmd.join(' ')}`); }
      case 'stats': {
        const rows = D.containers.filter((c) => c.status === 'running').map((c) => { const im = this.findImage(c.imageRef) || c.imageSnap; const mem = { nginx: 9.2, httpd: 12, postgres: 38, mysql: 380, redis: 4.1, pyapp: 31, goapp: 3.2 }[im.kind] || 1.2; const lim = c.memory ? c.memory : 7782; return [short(c.id), c.name, (Math.random() * 2).toFixed(2) + '%', `${mem}MiB / ${lim >= 1024 ? (lim / 1024).toFixed(2) + 'GiB' : lim + 'MiB'}`, ((mem / lim) * 100).toFixed(2) + '%', `${(c.logs.length * 0.7).toFixed(1)}kB / 0B`, '0B / 0B', String(im.kind === 'nginx' ? 5 : 1)]; });
        return T(table(rows, ['CONTAINER ID', 'NAME', 'CPU %', 'MEM USAGE / LIMIT', 'MEM %', 'NET I/O', 'BLOCK I/O', 'PIDS']) + (rest.includes('--no-stream') ? '' : '\n(simulateur : affichage figé, sur un vrai système stats se met à jour en continu)'));
      }
      case 'rename': { const c = this.findCont(rest[0] || ''); if (D.containers.some((x) => x.name === rest[1])) fail(`Error response from daemon: Conflict. The container name "/${rest[1]}" is already in use`); c.name = rest[1]; return T(''); }
      case 'cp': {
        const [src, dst] = rest.filter((x) => !x.startsWith('-'));
        if (!src || !dst) fail('"docker cp" requires exactly 2 arguments.');
        if (src.includes(':')) { const [cn, p] = src.split(':'); const c = this.findCont(cn); const v = this.readInCont(c, p); if (v === null) fail(`Error response from daemon: Could not find the file ${p} in container ${cn}`); let d = this.abs(dst); if (this.isDir(d)) d += '/' + p.split('/').pop(); this.s.fs[d] = v; return T(`Successfully copied ${v.length}B to ${dst}`); }
        const [cn, p] = dst.split(':'); const c = this.findCont(cn); const v = this.read(src); let target = p; if (this.listInCont(c, p).length || p.endsWith('/')) target = p.replace(/\/$/, '') + '/' + src.split('/').pop(); this.writeInCont(c, target, v); return T(`Successfully copied ${v.length}B to ${cn}:${p}`);
      }
      case 'build': return this.dockerBuild(rest);
      case 'volume': return this.dockerVolume(rest);
      case 'network': return this.dockerNetwork(rest);
      case 'compose': return this.compose(rest);
      case 'system': {
        if (rest[0] === 'df') {
          const imgs = Object.values(D.images); const used = new Set(D.containers.map((c) => c.imageRef));
          const sz = imgs.reduce((a, i) => a + i.size, 0);
          return T(table([['Images', imgs.length, imgs.filter((i) => used.has(refStr(i.repo, i.tag))).length, fmtSize(sz), fmtSize(imgs.filter((i) => !used.has(refStr(i.repo, i.tag))).reduce((a, i) => a + i.size, 0))], ['Containers', D.containers.length, D.containers.filter((c) => c.status === 'running').length, fmtSize(D.containers.length * 0.002), '0B'], ['Local Volumes', Object.keys(D.volumes).length, Object.keys(D.volumes).filter((v) => D.containers.some((c) => c.mounts.some((m) => m.src === v))).length, fmtSize(Object.keys(D.volumes).length * 48), '0B'], ['Build Cache', D.buildCache.length, 0, fmtSize(D.buildCache.length * 3), fmtSize(D.buildCache.length * 3)]], ['TYPE', 'TOTAL', 'ACTIVE', 'SIZE', 'RECLAIMABLE']));
        }
        if (rest[0] === 'prune') {
          const all = rest.includes('-a') || rest.includes('--all');
          const stopped = D.containers.filter((c) => c.status !== 'running' && c.status !== 'paused');
          D.containers = D.containers.filter((c) => !stopped.includes(c));
          const nets = Object.keys(D.networks).filter((n) => !D.networks[n].builtin && !D.containers.some((c) => c.networks.includes(n)));
          nets.forEach((n) => delete D.networks[n]);
          let imgs = [];
          if (all) { const used = new Set(D.containers.map((c) => c.imageRef)); imgs = Object.keys(D.images).filter((k) => !used.has(k)); imgs.forEach((k) => delete D.images[k]); }
          if (rest.includes('--volumes')) Object.keys(D.volumes).filter((v) => !D.containers.some((c) => c.mounts.some((m) => m.src === v))).forEach((v) => delete D.volumes[v]);
          D.buildCache = [];
          return T(`WARNING! This will remove:\n  - all stopped containers\n  - all networks not used by at least one container\n  - ${all ? 'all images without at least one container associated to them' : 'all dangling images'}\n  - all build cache\n\nDeleted Containers: ${stopped.length}\nDeleted Networks: ${nets.length}\nDeleted Images: ${imgs.length}\n\nTotal reclaimed space: ${fmtSize(stopped.length * 0.01 + imgs.length * 50)}`);
        }
        fail('docker system : df | prune');
      }
      default: fail(`docker: '${sub}' is not a docker command.\nSee 'docker --help'`);
    }
  };

  P.statusText = function (c) {
    if (c.status === 'running') return `Up ${ago(c.started)}`;
    if (c.status === 'paused') return `Up ${ago(c.started)} (Paused)`;
    if (c.status === 'created') return 'Created';
    return `Exited (${c.exitCode}) ${ago(c.finished).toLowerCase()} ago`;
  };
  P.portsText = function (c) {
    const im = this.findImage(c.imageRef) || c.imageSnap;
    const pub = c.ports.map((p) => `0.0.0.0:${p.host}->${p.cont}/${p.proto}`);
    const exp = (im.expose || []).filter((e) => !c.ports.some((p) => `${p.cont}/${p.proto}` === e));
    return c.status === 'running' ? [...pub, ...exp].join(', ') : '';
  };
  P.checkPorts = function (c) {
    for (const p of c.ports) {
      const other = this.dk().containers.find((x) => x !== c && x.status === 'running' && x.ports.some((q) => q.host === p.host));
      if (other) fail(`docker: Error response from daemon: driver failed programming external connectivity on endpoint ${c.name}: Bind for 0.0.0.0:${p.host} failed: port is already allocated.\n💡 Le port ${p.host} de l'hôte est déjà utilisé par « ${other.name} ». Choisis un autre port hôte (-p 8081:${p.cont}).`);
    }
  };

  P.dockerRun = function (rest, createOnly, extra) {
    const D = this.dk();
    const a = dargs(rest, RUN_FLAGS);
    const ref = a.pos[0];
    if (!ref) fail('"docker run" requires at least 1 argument.\nUsage:  docker run [OPTIONS] IMAGE [COMMAND] [ARG...]');
    const cmdArgs = a.pos.slice(1);
    const out = [];
    let { repo, tag } = parseRef(ref);
    let im = this.findImage(ref);
    if (!im || a.get('--pull') === 'always') {
      if (!im) out.push(`Unable to find image '${repo}:${tag}' locally`);
      im = this.pull(ref, out);
    }
    const name = a.get('--name') || (extra && extra.name) || `${['admiring', 'brave', 'eager', 'focused', 'jolly', 'nifty', 'quirky', 'vibrant', 'zen', 'happy'][Math.floor(Math.random() * 10)]}_${['turing', 'hopper', 'lovelace', 'torvalds', 'ritchie', 'curie', 'tesla', 'darwin', 'hypatia', 'noether'][Math.floor(Math.random() * 10)]}`;
    if (D.containers.some((c) => c.name === name)) fail(`docker: Error response from daemon: Conflict. The container name "/${name}" is already in use by container "${D.containers.find((c) => c.name === name).id}". You have to remove (or rename) that container to be able to reuse that name.\n💡 docker rm -f ${name}  (ou choisis un autre --name)`);
    const env = {};
    for (const e of a.all('-e', '--env')) { const i = String(e).indexOf('='); if (i > 0) env[e.slice(0, i)] = e.slice(i + 1); }
    for (const f of a.all('--env-file')) for (const line of this.read(f).split('\n')) { const i = line.indexOf('='); if (i > 0 && !line.startsWith('#')) env[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
    Object.assign(env, (extra && extra.env) || {});
    const ports = [];
    for (const p of a.all('-p', '--publish')) {
      const [spec, proto = 'tcp'] = String(p).split('/');
      const parts = spec.split(':');
      const cont = parseInt(parts[parts.length - 1], 10);
      const host = parts.length > 1 ? parseInt(parts[parts.length - 2], 10) : 32768 + Math.floor(Math.random() * 1000);
      if (!cont || !host) fail(`docker: invalid publish spec: ${p}`);
      ports.push({ host, cont, proto });
    }
    if (a.has('-P', '--publish-all')) for (const e of im.expose || []) ports.push({ host: 32768 + Math.floor(Math.random() * 1000), cont: parseInt(e, 10), proto: 'tcp' });
    const mounts = [];
    const addVol = (src, dst, ro) => {
      if (!dst) { dst = src; src = rnd(64, HEX); D.volumes[src] = D.volumes[src] || { created: Date.now(), files: {}, anonymous: true }; mounts.push({ type: 'volume', src, dst, anonymous: true }); return; }
      if (src.startsWith('/') || src.startsWith('.') || src.startsWith('~')) {
        const hp = this.abs(src);
        if (!this.isDir(hp) && !this.isFile(hp)) this.mkdirp(hp);
        mounts.push({ type: 'bind', src: hp, dst, ro });
      } else {
        if (!D.volumes[src]) D.volumes[src] = { created: Date.now(), files: {} };
        mounts.push({ type: 'volume', src, dst, ro });
      }
    };
    for (const v of a.all('-v', '--volume')) { const [src, dst, mode] = String(v).split(':'); addVol(src, dst, mode === 'ro'); }
    for (const m of a.all('--mount')) { const kv = Object.fromEntries(String(m).split(',').map((x) => x.split('='))); addVol(kv.source || kv.src, kv.target || kv.destination || kv.dst, 'readonly' in kv || kv.readonly === 'true'); }
    for (const v of (extra && extra.mounts) || []) addVol(v.src, v.dst, v.ro);
    for (const v of im.volumes || []) if (!mounts.some((m) => m.dst === v)) addVol(v);
    let net = a.get('--network', '--net') || (extra && extra.network) || 'bridge';
    if (!D.networks[net]) fail(`docker: Error response from daemon: network ${net} not found.`);
    const id = rnd(64, HEX);
    const c = {
      id, name, imageRef: refStr(im.repo, im.tag), imageId: im.id, imageSnap: clone(im),
      cmd: cmdArgs.length ? cmdArgs : (a.get('--entrypoint') ? [] : (im.entrypoint && !['nginx', 'postgres', 'mysql', 'registry'].includes(im.kind) ? [...im.entrypoint, ...im.cmd] : im.cmd.slice())),
      cmdOverride: cmdArgs.length > 0, env, ports, mounts, networks: [net], ips: {}, aliases: a.all('--network-alias'),
      status: 'created', exitCode: 0, created: Date.now(), started: null, finished: null, logs: [], files: {},
      tty: a.has('-t', '--tty'), interactive: a.has('-i', '--interactive'), detach: a.has('-d', '--detach'), autoRemove: a.has('--rm'),
      restart: a.get('--restart') || 'no', memory: a.get('-m', '--memory') ? parseInt(a.get('-m', '--memory'), 10) * (/g/i.test(a.get('-m', '--memory')) ? 1024 : 1) : null, cpus: a.get('--cpus') || null,
      user: a.get('-u', '--user') || '', hostname: a.get('--hostname', '-h') || null, cwd: a.get('-w', '--workdir') || null, compose: (extra && extra.compose) || null, labels: a.all('-l', '--label'),
    };
    if (a.get('--entrypoint')) c.cmd = [a.get('--entrypoint'), ...cmdArgs];
    c.ips[net] = net === 'host' || net === 'none' ? '' : this.nextIP(net);
    D.containers.push(c);
    if (createOnly) { out.push(id); return { text: out.join('\n') }; }
    this.checkPorts(c);
    this.startCont(c);
    if (c.status === 'exited' && c.autoRemove) D.containers = D.containers.filter((x) => x.id !== c.id);
    if (c.detach) {
      out.push(id);
      if (c.status === 'exited' && c.exitCode !== 0) out.push(`💡 Le conteneur s'est arrêté aussitôt (code ${c.exitCode}). Regarde pourquoi : docker logs ${name}`);
      else if (c.status === 'exited') out.push(`💡 Le conteneur a terminé tout de suite : son processus principal (${c.cmd.join(' ')}) n'a rien à faire en continu.`);
      return { text: out.join('\n') };
    }
    if (c.status === 'running' && c.tty && c.interactive) { this.s.inContainer = c.name; out.push(`(tu es maintenant dans le conteneur ${name} ; tape « exit » pour en sortir)`); return { text: out.join('\n') }; }
    out.push(...c.logs);
    if (c.status === 'running') out.push(`(simulateur : le conteneur tourne au premier plan. Sur un vrai terminal, ta session resterait bloquée ici et Ctrl+C l'arrêterait. Ajoute -d pour le lancer en arrière-plan. Il continue de tourner ici : docker ps)`);
    return { text: out.join('\n') };
  };
  P.nextIP = function (net) {
    const D = this.dk();
    const n = D.networks[net];
    const base = (n.subnet || '172.18.0.0/16').split('.').slice(0, 3).join('.');
    n.seq = (n.seq || 1) + 1;
    return `${base}.${n.seq}`;
  };

  P.dockerExec = function (rest) {
    const a = dargs(rest, Object.assign(new Set(['-e', '--env', '-w', '--workdir', '-u', '--user']), { stopAtPos: true }));
    const [name, ...cmd] = a.pos;
    if (!name || !cmd.length) fail('"docker exec" requires at least 2 arguments.\nUsage:  docker exec [OPTIONS] CONTAINER COMMAND [ARG...]');
    const c = this.findCont(name);
    if (c.status !== 'running') fail(`Error response from daemon: container ${c.id} is not running\n💡 docker start ${c.name}`);
    if (/^(\/bin\/)?(sh|bash|ash)$/.test(cmd[0]) && cmd.length === 1) {
      const im = this.findImage(c.imageRef) || c.imageSnap;
      if (cmd[0].endsWith('bash') && im.os === 'alpine') fail('OCI runtime exec failed: exec failed: unable to start container process: exec: "bash": executable file not found in $PATH: unknown\n💡 Les images Alpine n\'ont pas bash : utilise sh');
      if (!a.has('-i') || !a.has('-t')) return { text: '' };
      this.s.inContainer = c.name; c.execSession = true;
      return { text: `(shell ouvert dans ${c.name} ; « exit » pour revenir sur l'hôte, le conteneur continue de tourner)` };
    }
    if (/^(\/bin\/)?(sh|bash)$/.test(cmd[0]) && cmd[1] === '-c') return { text: this.contLine(c, cmd.slice(2).join(' ')) };
    return { text: this.contExec(c, cmd) };
  };

  P.dockerInspect = function (rest) {
    const a = dargs(rest, new Set(['-f', '--format', '--type']));
    const D = this.dk();
    const objs = a.pos.map((k) => {
      const c = this.findCont(k, true);
      if (c && a.get('--type') !== 'image') {
        const nets = {}; for (const n of c.networks) nets[n] = { IPAddress: c.ips[n] || '', NetworkID: (D.networks[n] || {}).id, Aliases: [c.name, ...(c.compose ? [c.compose.service] : [])] };
        return {
          Id: c.id, Created: new Date(c.created).toISOString(), Path: c.cmd[0], Args: c.cmd.slice(1), Name: '/' + c.name, Image: 'sha256:' + c.imageId,
          State: { Status: c.status, Running: c.status === 'running', Paused: c.status === 'paused', ExitCode: c.exitCode, StartedAt: c.started ? new Date(c.started).toISOString() : '', FinishedAt: c.finished ? new Date(c.finished).toISOString() : '0001-01-01T00:00:00Z' },
          HostConfig: { Binds: c.mounts.filter((m) => m.type === 'bind').map((m) => `${m.src}:${m.dst}${m.ro ? ':ro' : ''}`), NetworkMode: c.networks[0], PortBindings: Object.fromEntries(c.ports.map((p) => [`${p.cont}/${p.proto}`, [{ HostIp: '', HostPort: String(p.host) }]])), RestartPolicy: { Name: c.restart, MaximumRetryCount: 0 }, AutoRemove: c.autoRemove, Memory: c.memory ? c.memory * 1048576 : 0, NanoCpus: c.cpus ? Math.round(parseFloat(c.cpus) * 1e9) : 0 },
          Mounts: c.mounts.map((m) => ({ Type: m.type, Name: m.type === 'volume' ? m.src : undefined, Source: m.type === 'bind' ? m.src : `/var/lib/docker/volumes/${m.src}/_data`, Destination: m.dst, RW: !m.ro })),
          Config: { Hostname: short(c.id), User: c.user, Env: Object.entries(Object.assign({}, (c.imageSnap || {}).env, c.env)).map(([k, v]) => `${k}=${v}`), Cmd: c.cmd, Image: c.imageRef, WorkingDir: c.cwd || (c.imageSnap || {}).workdir || '', ExposedPorts: Object.fromEntries(((c.imageSnap || {}).expose || []).map((e) => [e, {}])), Labels: Object.fromEntries((c.labels || []).map((l) => String(l).split('='))) },
          NetworkSettings: { IPAddress: c.networks[0] === 'bridge' ? c.ips.bridge : '', Ports: Object.fromEntries(c.ports.map((p) => [`${p.cont}/${p.proto}`, [{ HostIp: '0.0.0.0', HostPort: String(p.host) }]])), Networks: nets },
        };
      }
      const im = this.findImage(k);
      if (im) return { Id: 'sha256:' + im.id, RepoTags: Object.values(D.images).filter((x) => x.id === im.id).map((x) => refStr(x.repo, x.tag)), Created: new Date(im.created).toISOString(), Size: Math.round(im.size * 1e6), Config: { User: im.user, Env: Object.entries(im.env).map(([x, y]) => `${x}=${y}`), Cmd: im.cmd, Entrypoint: im.entrypoint, WorkingDir: im.workdir, ExposedPorts: Object.fromEntries((im.expose || []).map((e) => [e, {}])), Volumes: im.volumes && im.volumes.length ? Object.fromEntries(im.volumes.map((v) => [v, {}])) : null }, RootFS: { Type: 'layers', Layers: im.layers.filter((l) => l.size > 0).map(() => 'sha256:' + rnd(64, HEX)) } };
      if (D.volumes[k]) return { Name: k, Driver: 'local', Mountpoint: `/var/lib/docker/volumes/${k}/_data`, Scope: 'local', CreatedAt: new Date(D.volumes[k].created).toISOString() };
      if (D.networks[k]) return this.netInspect(k);
      fail(`Error: No such object: ${k}`);
    });
    const fmt = a.get('-f', '--format');
    if (fmt) return { text: objs.map((o) => goTemplate(fmt, o)).join('\n') };
    return { text: JSON.stringify(objs, null, 4) };
  };
  function goTemplate(fmt, o) {
    return fmt.replace(/\{\{\s*(json\s+)?\.([\w.]*)\s*\}\}/g, (_, js, path) => {
      let v = o;
      for (const p of path.split('.').filter(Boolean)) { if (v == null) break; v = v[p]; }
      if (js) return JSON.stringify(v);
      if (v === undefined || v === null) return '<no value>';
      if (typeof v === 'object') return Array.isArray(v) ? `[${v.join(' ')}]` : `map[${Object.entries(v).map(([k, x]) => `${k}:${typeof x === 'object' ? JSON.stringify(x) : x}`).join(' ')}]`;
      return String(v);
    }).replace(/\{\{range[^}]*\}\}(.*?)\{\{end\}\}/g, '$1');
  }
  P.netInspect = function (n) {
    const D = this.dk(); const x = D.networks[n];
    return { Name: n, Id: x.id, Driver: x.driver, IPAM: { Config: x.subnet ? [{ Subnet: x.subnet }] : [] }, Containers: Object.fromEntries(D.containers.filter((c) => c.networks.includes(n) && c.status === 'running').map((c) => [c.id, { Name: c.name, IPv4Address: (c.ips[n] || '') + '/16' }])) };
  };

  P.dockerVolume = function (rest) {
    const D = this.dk();
    const [act, ...r] = rest;
    switch (act) {
      case 'create': { const n = r.filter((x) => !x.startsWith('-'))[0] || rnd(64, HEX); D.volumes[n] = D.volumes[n] || { created: Date.now(), files: {} }; return { text: n }; }
      case 'ls': return { text: table(Object.keys(D.volumes).map((v) => ['local', v]), ['DRIVER', 'VOLUME NAME']) };
      case 'inspect': return this.dockerInspect(r);
      case 'rm': {
        const out = [];
        for (const v of r.filter((x) => !x.startsWith('-'))) {
          if (!D.volumes[v]) fail(`Error response from daemon: get ${v}: no such volume`);
          const user = D.containers.find((c) => c.mounts.some((m) => m.src === v));
          if (user) fail(`Error response from daemon: remove ${v}: volume is in use - [${user.id}]\n💡 Supprime d'abord le conteneur ${user.name}.`);
          delete D.volumes[v]; out.push(v);
        }
        return { text: out.join('\n') };
      }
      case 'prune': {
        const all = r.includes('-a') || r.includes('--all');
        const gone = Object.keys(D.volumes).filter((v) => !D.containers.some((c) => c.mounts.some((m) => m.src === v)) && (all || D.volumes[v].anonymous));
        gone.forEach((v) => delete D.volumes[v]);
        return { text: `Deleted Volumes:\n${gone.join('\n')}\n\nTotal reclaimed space: ${gone.length * 24}kB` };
      }
      default: fail('Usage:  docker volume create|ls|inspect|rm|prune');
    }
  };
  P.dockerNetwork = function (rest) {
    const D = this.dk();
    const [act, ...r] = rest;
    const a = dargs(r, new Set(['-d', '--driver', '--subnet', '--alias']));
    switch (act) {
      case 'create': {
        const n = a.pos[0];
        if (!n) fail('"docker network create" requires exactly 1 argument.');
        if (D.networks[n]) fail(`Error response from daemon: network with name ${n} already exists`);
        const k = Object.keys(D.networks).length + 15;
        D.networks[n] = { id: rnd(64, HEX), driver: a.get('-d', '--driver') || 'bridge', subnet: a.get('--subnet') || `172.${k}.0.0/16` };
        return { text: D.networks[n].id };
      }
      case 'ls': return { text: table(Object.entries(D.networks).map(([n, x]) => [short(x.id), n, x.driver, 'local']), ['NETWORK ID', 'NAME', 'DRIVER', 'SCOPE']) };
      case 'inspect': return { text: JSON.stringify(a.pos.map((n) => { if (!D.networks[n]) fail(`Error response from daemon: network ${n} not found`); return this.netInspect(n); }), null, 4) };
      case 'rm': {
        for (const n of a.pos) {
          if (!D.networks[n]) fail(`Error response from daemon: network ${n} not found`);
          if (D.networks[n].builtin) fail(`Error response from daemon: ${n} is a pre-defined network and cannot be removed`);
          const u = D.containers.find((c) => c.networks.includes(n) && c.status === 'running');
          if (u) fail(`Error response from daemon: error while removing network: network ${n} id ${D.networks[n].id} has active endpoints (${u.name})`);
          delete D.networks[n];
        }
        return { text: a.pos.join('\n') };
      }
      case 'connect': case 'disconnect': {
        const [n, cn] = a.pos;
        if (!D.networks[n]) fail(`Error response from daemon: network ${n} not found`);
        const c = this.findCont(cn || '');
        if (act === 'connect') { if (!c.networks.includes(n)) { c.networks.push(n); c.ips[n] = this.nextIP(n); } if (a.get('--alias')) c.aliases = (c.aliases || []).concat(a.all('--alias')); }
        else { c.networks = c.networks.filter((x) => x !== n); delete c.ips[n]; }
        return { text: '' };
      }
      case 'prune': { const gone = Object.keys(D.networks).filter((n) => !D.networks[n].builtin && !D.containers.some((c) => c.networks.includes(n))); gone.forEach((n) => delete D.networks[n]); return { text: `Deleted Networks:\n${gone.join('\n')}` }; }
      default: fail('Usage:  docker network create|ls|inspect|connect|disconnect|rm|prune');
    }
  };

  /* ---------- docker build ---------- */
  P.dockerBuild = function (rest, opts = {}) {
    const D = this.dk();
    const a = dargs(rest, new Set(['-t', '--tag', '-f', '--file', '--build-arg', '--target', '--platform']));
    const ctx = this.abs(a.pos[0] || '');
    if (!a.pos[0] && !opts.ctx) fail('ERROR: "docker buildx build" requires exactly 1 argument.\nUsage:  docker build [OPTIONS] PATH\n💡 N\'oublie pas le point final : docker build -t monimage .');
    const ctxDir = opts.ctx || ctx;
    if (!this.isDir(ctxDir)) fail(`ERROR: unable to prepare context: path "${a.pos[0]}" not found`);
    const dfPath = a.get('-f', '--file') ? this.abs(a.get('-f', '--file')) : ctxDir + '/Dockerfile';
    if (!this.isFile(dfPath)) fail(`ERROR: failed to solve: failed to read dockerfile: open Dockerfile: no such file or directory`);
    const tags = a.all('-t', '--tag').concat(opts.tags || []);
    const buildArgs = Object.fromEntries(a.all('--build-arg').map((x) => String(x).split('=')));
    // ignore
    const ignore = this.isFile(ctxDir + '/.dockerignore') ? this.s.fs[ctxDir + '/.dockerignore'].split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')) : [];
    const ignored = (rel) => ignore.some((p) => { const re = new RegExp('^' + p.replace(/\/$/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '(/|$)'); return re.test(rel) || re.test(rel.split('/').pop()); });
    const ctxFiles = Object.keys(this.s.fs).filter((f) => f.startsWith(ctxDir + '/')).map((f) => f.slice(ctxDir.length + 1)).filter((r) => !ignored(r));
    // parse
    const lines = [];
    let buf = '';
    for (const raw of this.s.fs[dfPath].split('\n')) {
      const l = raw.trim();
      if (!buf && (!l || l.startsWith('#'))) continue;
      if (l.endsWith('\\')) { buf += l.slice(0, -1) + ' '; continue; }
      lines.push(buf + l); buf = '';
    }
    if (!lines.length || !/^FROM\s/i.test(lines.find((l) => !/^ARG\s/i.test(l)) || '')) fail('ERROR: failed to solve: dockerfile parse error: no build stage in current context (la première instruction doit être FROM)');
    const stages = [];
    let st = null;
    const out = [`[+] Building ${(1 + Math.random() * 6).toFixed(1)}s (${lines.length + 3}/${lines.length + 3}) FINISHED`, ' => [internal] load build definition from ' + dfPath.split('/').pop(), ' => [internal] load .dockerignore'];
    const stepsTotal = lines.length;
    let stepN = 0;
    let chain = '';
    let cachedAll = true;
    const vars = Object.assign({}, buildArgs);
    const sub = (s) => s.replace(/\$\{?(\w+)\}?/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    const parseCmd = (s) => { s = s.trim(); if (s.startsWith('[')) { try { return JSON.parse(s); } catch (e) { fail(`ERROR: dockerfile parse error: JSON invalide : ${s}`); } } return ['/bin/sh', '-c', s]; };
    for (const line of lines) {
      const m = line.match(/^(\w+)\s+([\s\S]*)$/);
      if (!m) fail(`ERROR: dockerfile parse error on line: ${line}`);
      const ins = m[1].toUpperCase();
      let arg = sub(m[2]);
      stepN++;
      const label = `[${st ? st.name || 'stage-' + (stages.length - 1) : 'stage'} ${stepN}/${stepsTotal}]`;
      if (ins === 'ARG') { const [k, v] = arg.split('='); if (vars[k] === undefined) vars[k] = v; continue; }
      if (ins === 'FROM') {
        const fm = arg.match(/^(\S+)(?:\s+AS\s+(\S+))?$/i);
        const base = fm[1];
        let bim = stages.find((s) => s.name === base);
        if (bim) bim = clone(bim.img);
        else {
          bim = this.findImage(base);
          out.push(` => [internal] load metadata for docker.io/library/${parseRef(base).repo}:${parseRef(base).tag}`);
          if (!bim) { const tmp = []; bim = this.pull(base, tmp, true); }
          bim = clone(bim);
        }
        st = { name: fm[2] || null, img: bim, layers: clone(bim.layers), size: bim.size, kind: bim.kind, pipOk: bim.pipOk || false };
        st.img.files = st.img.files || {};
        stages.push(st);
        chain = hashStr(bim.id + line, 16);
        out.push(` => [${st.name || 'stage-' + (stages.length - 1)} ${stepN}/${stepsTotal}] FROM docker.io/library/${base}`);
        continue;
      }
      if (!st) fail('ERROR: no FROM');
      const I = st.img;
      let size = 0;
      let key = chain + '|' + line;
      let dur = 0.1;
      switch (ins) {
        case 'WORKDIR': I.workdir = arg.startsWith('/') ? arg : (I.workdir || '/').replace(/\/$/, '') + '/' + arg; break;
        case 'ENV': { const kv = arg.includes('=') ? arg.match(/(\w+)=("[^"]*"|\S+)/g).map((x) => x.split('=')) : [arg.split(/\s+/, 2)]; for (const [k, v] of kv) { I.env[k] = v.replace(/^"|"$/g, ''); vars[k] = I.env[k]; } break; }
        case 'EXPOSE': I.expose = (I.expose || []).concat(arg.split(/\s+/).map((p) => (p.includes('/') ? p : p + '/tcp'))); break;
        case 'CMD': I.cmd = parseCmd(arg); break;
        case 'ENTRYPOINT': I.entrypoint = parseCmd(arg); break;
        case 'USER': I.user = arg; break;
        case 'LABEL': case 'MAINTAINER': case 'STOPSIGNAL': case 'SHELL': break;
        case 'HEALTHCHECK': I.healthcheck = arg; break;
        case 'VOLUME': I.volumes = (I.volumes || []).concat(parseCmd(arg)[0] === '/bin/sh' ? arg.split(/\s+/) : parseCmd(arg)); break;
        case 'COPY': case 'ADD': {
          const parts = arg.split(/\s+/);
          const from = parts[0].startsWith('--from=') ? parts.shift().slice(7) : null;
          while (parts[0] && parts[0].startsWith('--')) parts.shift();
          const dst0 = parts.pop();
          const dst = dst0.startsWith('/') ? dst0 : (I.workdir || '/').replace(/\/$/, '') + '/' + (dst0 === '.' || dst0 === './' ? '' : dst0);
          let contentKey = '';
          for (const srcp of parts) {
            if (from) {
              const sst = stages.find((s) => s.name === from) || stages[parseInt(from, 10)];
              if (!sst) fail(`ERROR: failed to solve: stage ${from} not found`);
              const files = Object.keys(sst.img.files).filter((f) => f === srcp || f.startsWith(srcp.replace(/\/$/, '') + '/'));
              if (!files.length) fail(`ERROR: failed to solve: failed to compute cache key: "${srcp}" not found in stage ${from}`);
              for (const f of files) { const target = dst.endsWith('/') ? dst + f.split('/').pop() : dst; I.files[target] = sst.img.files[f]; size += sst.img.files[f].length / 1e6 + (f.includes('/out/') ? 7.4 : 0); contentKey += sst.img.files[f]; }
              continue;
            }
            const s = srcp.replace(/^\.\//, '').replace(/\/$/, '');
            const matches = s === '.' || s === '' ? ctxFiles : ctxFiles.filter((r) => r === s || r.startsWith(s + '/') || (s.includes('*') && new RegExp('^' + s.replace(/\./g, '\\.').replace(/\*/g, '[^/]*') + '$').test(r)));
            if (!matches.length) fail(`ERROR: failed to solve: failed to compute cache key: failed to calculate checksum of ref: "/${s}": not found\n💡 « ${s} » n'existe pas dans le contexte de build (${ctxDir.replace(HOME, '~')}) ou il est exclu par .dockerignore.`);
            for (const r of matches) {
              const relInSrc = s === '.' || s === '' ? r : r === s ? r.split('/').pop() : r.slice(s.length + 1);
              const target = parts.length > 1 || dst.endsWith('/') || s === '.' || s === '' || r !== s ? dst.replace(/\/$/, '') + '/' + relInSrc : dst;
              I.files[target] = this.s.fs[ctxDir + '/' + r];
              size += I.files[target].length / 1e6;
              contentKey += r + this.s.fs[ctxDir + '/' + r];
            }
          }
          key += hashStr(contentKey, 16);
          dur = 0.1;
          break;
        }
        case 'RUN': {
          const cmd = arg;
          if (/pip3? install/.test(cmd)) {
            const req = cmd.match(/-r\s+(\S+)/);
            if (req) { const p = req[1].startsWith('/') ? req[1] : (I.workdir || '/').replace(/\/$/, '') + '/' + req[1]; if (I.files[p] === undefined) fail(`ERROR: failed to solve: process "/bin/sh -c ${cmd}" did not complete successfully: exit code: 1\nERROR: Could not open requirements file: [Errno 2] No such file or directory: '${req[1]}'\n💡 Copie le fichier requirements.txt AVANT cette instruction RUN (COPY requirements.txt .)`); key += hashStr(I.files[p], 8); }
            if (st.kind !== 'python' && st.kind !== 'pyapp') fail(`ERROR: process "/bin/sh -c ${cmd}" did not complete successfully: exit code: 127\n/bin/sh: pip: not found`);
            st.pipOk = true; size = 18 + (/no-cache-dir/.test(cmd) ? 0 : 9); dur = 7 + Math.random() * 3;
          } else if (/apt-get|apt |apk |dnf |yum /.test(cmd)) {
            if (/apk /.test(cmd) && I.os !== 'alpine') fail(`ERROR: process "/bin/sh -c ${cmd}" did not complete successfully: exit code: 127\n/bin/sh: 1: apk: not found\n💡 Image Debian/Ubuntu : utilise apt-get`);
            if (/apt/.test(cmd) && I.os === 'alpine') fail(`ERROR: process "/bin/sh -c ${cmd}" did not complete successfully: exit code: 127\n/bin/sh: apt-get: not found\n💡 Image Alpine : utilise apk add`);
            size = /rm -rf \/var\/lib\/apt\/lists|--no-cache/.test(cmd) ? 24 : 58; dur = 5 + Math.random() * 6;
          } else if (/go build/.test(cmd)) {
            const o = cmd.match(/-o\s+(\S+)/); I.files[o ? o[1] : '/src/app'] = '\u007fELF (binaire Go compilé)'; size = 7.4; dur = 9.5; st.kind = 'built-go';
          } else if (/npm (ci|install)/.test(cmd)) { size = 45; dur = 8; }
          else if (/useradd|adduser|addgroup|groupadd/.test(cmd)) { size = 0.01; }
          else if (/mkdir|chmod|chown|echo|touch/.test(cmd)) {
            const em = cmd.match(/echo\s+["']?(.*?)["']?\s*>\s*(\S+)/); if (em) I.files[em[2].startsWith('/') ? em[2] : (I.workdir || '/').replace(/\/$/, '') + '/' + em[2]] = em[1] + '\n';
            size = 0.001;
          } else size = 1;
          break;
        }
        default: fail(`ERROR: dockerfile parse error: unknown instruction: ${ins}`);
      }
      chain = hashStr(key, 16);
      const cached = D.buildCache.includes(chain);
      if (!cached) { cachedAll = false; D.buildCache.push(chain); }
      st.layers.push({ cmd: `${ins} ${arg}`.slice(0, 80), size });
      st.size += size;
      if (['RUN', 'COPY', 'ADD', 'WORKDIR'].includes(ins)) out.push(` => ${cached ? 'CACHED ' : ''}${label} ${ins} ${arg}${cached ? '' : `   ${dur.toFixed(1)}s`}`);
    }
    if (a.get('--target')) { const t = stages.find((s) => s.name === a.get('--target')); if (!t) fail(`ERROR: failed to solve: target stage "${a.get('--target')}" could not be found`); stages.push(t); }
    const fin = stages[stages.length - 1];
    const img = fin.img;
    img.layers = fin.layers; img.size = Math.round(fin.size * 10) / 10; img.created = Date.now(); img.pipOk = fin.pipOk;
    img.id = hex64(chain + JSON.stringify(img.cmd) + tags.join());
    // type d'application
    if (fin.kind === 'built-go' || Object.keys(img.files).some((f) => /\/app$/.test(f) && /ELF/.test(img.files[f]))) img.kind = 'goapp';
    else if ((fin.kind === 'python' || fin.kind === 'pyapp') && img.cmd && img.cmd.join(' ').includes('.py')) img.kind = 'pyapp';
    else img.kind = fin.kind;
    if (stages.length > 1) out.push(` => [${fin.name || 'stage-' + (stages.length - 1)}] (multi-stage : seule la dernière étape est gardée dans l'image finale)`);
    out.push(' => exporting to image', ' => => exporting layers', ` => => writing image sha256:${img.id}`);
    if (!tags.length) { img.repo = '<none>'; img.tag = '<none>'; img.dangling = true; D.images['<none>:' + short(img.id)] = img; out.push('💡 Aucune étiquette : utilise -t nom:tag pour nommer ton image.'); }
    for (const t of tags) {
      const { repo, tag } = parseRef(t);
      const prev = D.images[refStr(repo, tag)];
      if (prev && prev.id !== img.id) { prev.repo = '<none>'; prev.tag = '<none>'; prev.dangling = true; D.images['<none>:' + short(prev.id)] = prev; }
      D.images[refStr(repo, tag)] = Object.assign(clone(img), { repo, tag });
      out.push(` => => naming to docker.io/library/${repo}:${tag}`);
    }
    if (cachedAll) out.push('💡 Toutes les étapes viennent du cache : rien n\'a changé depuis le dernier build.');
    return { text: out.join('\n'), image: img };
  };

  /* ---------- docker compose ---------- */
  P.composeFile = function () {
    const f = ['compose.yaml', 'compose.yml', 'docker-compose.yml', 'docker-compose.yaml'].map((x) => this.s.cwd + '/' + x).find((x) => this.isFile(x));
    if (!f) fail('no configuration file provided: not found\n💡 Place-toi dans le dossier qui contient compose.yaml (ex : cd ~/docker-labs/compose-app)');
    let cfg;
    try { cfg = YAML.parse(this.s.fs[f]); } catch (e) { fail('yaml: ' + e.message); }
    if (!cfg || !cfg.services) fail(`${f.split('/').pop()}: services must be a mapping`);
    const project = this.s.cwd.split('/').pop().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return { cfg, project, file: f };
  };
  P.compose = function (rest) {
    const D = this.dk();
    const sub = rest[0];
    const r = rest.slice(1);
    if (!sub) fail('Usage:  docker compose [OPTIONS] COMMAND (up, down, ps, logs, exec, build, config, stop, start, restart)');
    const { cfg, project } = this.composeFile();
    const svcNames = Object.keys(cfg.services);
    const contName = (s) => `${project}-${s}-1`;
    const mine = () => D.containers.filter((c) => c.compose && c.compose.project === project);
    const order = () => { const done = []; const visit = (s, depth = 0) => { if (done.includes(s) || depth > 20) return; const dep = cfg.services[s].depends_on; for (const d of Array.isArray(dep) ? dep : Object.keys(dep || {})) visit(d, depth + 1); done.push(s); }; svcNames.forEach((s) => visit(s)); return done; };
    const out = [];
    switch (sub) {
      case 'config': return { text: YAML.dump(Object.assign({ name: project }, cfg)) };
      case 'ps': {
        const a = r.includes('-a');
        const rows = mine().filter((c) => a || c.status === 'running').map((c) => [c.name, c.imageRef, `"${c.cmd.join(' ').slice(0, 18)}"`, c.compose.service, createdAgo(c.created), this.statusText(c), this.portsText(c)]);
        return { text: table(rows, ['NAME', 'IMAGE', 'COMMAND', 'SERVICE', 'CREATED', 'STATUS', 'PORTS']) };
      }
      case 'logs': {
        const want = r.filter((x) => !x.startsWith('-'));
        return { text: mine().filter((c) => !want.length || want.includes(c.compose.service)).flatMap((c) => c.logs.map((l) => `${c.compose.service.padEnd(5)} | ${l}`)).join('\n') };
      }
      case 'build': {
        for (const s of svcNames) if (cfg.services[s].build) { const b = cfg.services[s].build; const ctx = this.abs(typeof b === 'string' ? b : b.context || '.'); out.push(this.dockerBuild([], { ctx, tags: [`${project}-${s}`] }).text); }
        return { text: out.join('\n') };
      }
      case 'exec': {
        const args = r.filter((x) => x !== '-it' && x !== '-i' && x !== '-t');
        const c = mine().find((x) => x.compose.service === args[0]);
        if (!c) fail(`service "${args[0]}" is not running`);
        return this.dockerExec(['-it', c.name, ...args.slice(1)]);
      }
      case 'stop': case 'start': case 'restart': {
        for (const c of mine()) { if (sub === 'stop') { this.exitCont(c, 0); } else { this.startCont(c); } out.push(` ✔ Container ${c.name}  ${sub === 'stop' ? 'Stopped' : 'Started'}`); }
        return { text: out.join('\n') };
      }
      case 'down': {
        const cs = mine();
        for (const c of cs) out.push(` ✔ Container ${c.name}  Removed`);
        D.containers = D.containers.filter((c) => !cs.includes(c));
        if (D.networks[project + '_default']) { delete D.networks[project + '_default']; out.push(` ✔ Network ${project}_default  Removed`); }
        if (r.includes('-v') || r.includes('--volumes')) for (const v of Object.keys(cfg.volumes || {})) if (D.volumes[`${project}_${v}`]) { delete D.volumes[`${project}_${v}`]; out.push(` ✔ Volume ${project}_${v}  Removed`); }
        return { text: `[+] Running ${out.length}/${out.length}\n` + out.join('\n') };
      }
      case 'up': {
        const detach = r.includes('-d') || r.includes('--detach');
        const build = r.includes('--build');
        const net = project + '_default';
        if (!D.networks[net]) { D.networks[net] = { id: rnd(64, HEX), driver: 'bridge', subnet: `172.${20 + Object.keys(D.networks).length}.0.0/16` }; out.push(` ✔ Network ${net}  Created`); }
        for (const v of Object.keys(cfg.volumes || {})) if (!D.volumes[`${project}_${v}`]) { D.volumes[`${project}_${v}`] = { created: Date.now(), files: {} }; out.push(` ✔ Volume "${project}_${v}"  Created`); }
        const buildOut = [];
        for (const s of order()) {
          const svc = cfg.services[s];
          let image = svc.image;
          if (svc.build) {
            const ctx = this.abs(typeof svc.build === 'string' ? svc.build : svc.build.context || '.');
            image = svc.image || `${project}-${s}`;
            if (build || !this.findImage(image)) buildOut.push(this.dockerBuild([], { ctx, tags: [image] }).text);
          }
          if (!image) fail(`service "${s}" has neither an image nor a build context specified: invalid compose project`);
          const existing = D.containers.find((c) => c.name === contName(s));
          if (existing && existing.status === 'running' && !build) { out.push(` ✔ Container ${existing.name}  Running`); continue; }
          if (existing) D.containers = D.containers.filter((c) => c !== existing);
          const env = {};
          const e = svc.environment;
          if (Array.isArray(e)) e.forEach((x) => { const i = String(x).indexOf('='); env[String(x).slice(0, i)] = String(x).slice(i + 1); });
          else Object.assign(env, Object.fromEntries(Object.entries(e || {}).map(([k, v]) => [k, String(v)])));
          const mounts = (svc.volumes || []).map((v) => { const [src, dst, mode] = String(v).split(':'); const named = !/^[.\/~]/.test(src); return { src: named ? `${project}_${src}` : src, dst, ro: mode === 'ro' }; });
          const args = [];
          for (const p of svc.ports || []) args.push('-p', String(p));
          if (svc.command) args.push('--entrypoint', '');
          const cmdArgs = svc.command ? (Array.isArray(svc.command) ? svc.command : String(svc.command).split(' ')) : [];
          this.dockerRun(['-d', '--name', contName(s), ...args, image, ...cmdArgs].filter((x) => x !== ''), false, { env, mounts, network: net, compose: { project, service: s } });
          const c = D.containers.find((x) => x.name === contName(s));
          if (c && svc.command) c.cmd = cmdArgs;
          out.push(` ✔ Container ${contName(s)}  ${c && c.status === 'running' ? 'Started' : 'Exited'}`);
        }
        const head = `[+] Running ${out.length}/${out.length}`;
        const text = (buildOut.length ? buildOut.join('\n') + '\n' : '') + head + '\n' + out.join('\n');
        return { text: text + (detach ? '' : '\n(simulateur : sans -d, Compose afficherait les logs de tous les services en continu. Les services tournent : docker compose ps)') };
      }
      default: fail(`unknown docker command: "compose ${sub}"`);
    }
  };

  /* ---------- API pour les missions ---------- */
  const baseApi = P.api;
  P.api = function (since) {
    const o = baseApi.call(this, since);
    if (this.track !== 'docker') return o;
    const self = this;
    const D = this.dk();
    o.container = (name) => D.containers.find((c) => c.name === name);
    o.running = (pred) => D.containers.some((c) => c.status === 'running' && (typeof pred === 'function' ? pred(c) : c.name === pred || c.imageRef.startsWith(pred)));
    o.image = (ref) => self.findImage(ref);
    o.volume = (n) => D.volumes[n];
    o.network = (n) => D.networks[n];
    o.containers = () => D.containers;
    o.http = (port) => { try { const c = D.containers.find((x) => x.status === 'running' && x.ports.some((p) => p.host === port)); if (!c) return null; return self.httpTo(c, c.ports.find((p) => p.host === port).cont, '/', false); } catch (e) { return null; } };
    o.inContainer = () => self.s.inContainer;
    o.pushed = (ref) => !!(D.registry[ref] || D.pushed[ref]);
    o.login = () => D.login;
    return o;
  };

  /* Expansion de $(pwd) / $PWD avant l'exécution */
  const baseExec = P.exec;
  P.exec = function (line) {
    if (this.track === 'docker') line = line.replace(/\$\(pwd\)|\$\{PWD\}|\$PWD/g, this.s.inContainer ? '/' : this.s.cwd);
    if (this.track === 'docker' && !this.s.inContainer) line = line.replace(/\$\(([^()]+)\)/g, (m, inner) => { try { const r = this.run ? baseExec.call(this, inner) : { out: '' }; return (r.out || '').trim().split(/\s+/).join(' '); } catch (e) { return ''; } });
    return baseExec.call(this, line);
  };

  /* complétion : sous-commandes docker */
  const baseComplete = P.complete;
  P.complete = function (line) {
    const toks = line.split(/\s+/);
    if (this.track === 'docker' && toks[0] === 'docker' && toks.length === 2) {
      const subs = ['run', 'ps', 'images', 'pull', 'push', 'build', 'exec', 'logs', 'stop', 'start', 'restart', 'rm', 'rmi', 'inspect', 'tag', 'login', 'volume', 'network', 'compose', 'system', 'history', 'port', 'stats', 'cp', 'top', 'version', 'info'];
      const c = subs.filter((s) => s.startsWith(toks[1]));
      if (c.length === 1) return { line: 'docker ' + c[0] + ' ', options: [] };
      return { line, options: c };
    }
    if (this.track === 'docker' && toks[0] === 'docker' && toks.length === 1) return { line: 'docker ', options: [] };
    return baseComplete.call(this, line);
  };

  window.DockerHub = HUB;
})();
