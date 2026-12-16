/* Simulateur OpenShift / shell pour s'entraîner aux commandes oc.
 * Moteur pur (pas de DOM). Utilisé par terminal.js.
 * Ce n'est PAS un vrai cluster : il reproduit le comportement des commandes vues en cours. */
(function () {
  'use strict';
  const HOME = '/home/student';
  const API = 'https://api.lab.example.com:6443';
  const USERS = { developer: 'developer', admin: 'redhatocp' };
  const SAFE = 'bcdfghjklmnpqrstvwxz2456789';
  const HASHA = 'bcdfghkmt2456789';

  const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
  const rnd = (n, al = SAFE) => Array.from({ length: n }, () => al[Math.floor(Math.random() * al.length)]).join('');
  const b64 = (s) => btoa(unescape(encodeURIComponent(String(s))));
  const unb64 = (s) => { try { return decodeURIComponent(escape(atob(s))); } catch (e) { return s; } };
  function hashStr(s, n = 10) {
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619) >>> 0; h2 = Math.imul(h2 + s.charCodeAt(i), 2246822519) >>> 0; }
    let out = '', x = h1, y = h2;
    for (let i = 0; i < n; i++) { const v = (i % 2 ? x : y) & 15; out += HASHA[v]; if (i % 2) x = x >>> 4; else y = y >>> 4; }
    return out;
  }
  const deepEq = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
  function sortKeys(o) {
    if (Array.isArray(o)) return o.map(sortKeys);
    if (o && typeof o === 'object') { const r = {}; Object.keys(o).sort().forEach((k) => { r[k] = sortKeys(o[k]); }); return r; }
    return o;
  }
  function age(ts) {
    let s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
    if (s < 120) return s + 's';
    const m = Math.floor(s / 60); s %= 60;
    if (m < 10) return `${m}m${s}s`;
    if (m < 60) return m + 'm';
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h${m % 60 ? (m % 60) + 'm' : ''}`;
    return Math.floor(h / 24) + 'd';
  }
  function table(rows, head) {
    const all = [head, ...rows];
    const w = head.map((_, i) => Math.max(...all.map((r) => String(r[i] ?? '').length)));
    return all.map((r) => r.map((c, i) => (i === r.length - 1 ? String(c ?? '') : String(c ?? '').padEnd(w[i] + 3))).join('').replace(/\s+$/, '')).join('\n');
  }

  /* ---------------- types de ressources ---------------- */
  const KINDS = {
    pod: 'Pod', pods: 'Pod', po: 'Pod',
    deployment: 'Deployment', deployments: 'Deployment', deploy: 'Deployment', 'deployment.apps': 'Deployment', 'deployments.apps': 'Deployment',
    deploymentconfig: 'DeploymentConfig', deploymentconfigs: 'DeploymentConfig', dc: 'DeploymentConfig',
    replicaset: 'ReplicaSet', replicasets: 'ReplicaSet', rs: 'ReplicaSet',
    service: 'Service', services: 'Service', svc: 'Service',
    route: 'Route', routes: 'Route', 'route.route.openshift.io': 'Route',
    configmap: 'ConfigMap', configmaps: 'ConfigMap', cm: 'ConfigMap',
    secret: 'Secret', secrets: 'Secret',
    template: 'Template', templates: 'Template',
    project: 'Project', projects: 'Project', namespace: 'Project', namespaces: 'Project', ns: 'Project',
  };
  const PLURAL = { Pod: 'pods', Deployment: 'deployments.apps', DeploymentConfig: 'deploymentconfigs.apps.openshift.io', ReplicaSet: 'replicasets.apps', Service: 'services', Route: 'routes.route.openshift.io', ConfigMap: 'configmaps', Secret: 'secrets', Template: 'templates.template.openshift.io', Project: 'projects' };
  const REFNAME = { Pod: 'pod', Deployment: 'deployment.apps', DeploymentConfig: 'deploymentconfig.apps.openshift.io', ReplicaSet: 'replicaset.apps', Service: 'service', Route: 'route.route.openshift.io', ConfigMap: 'configmap', Secret: 'secret', Template: 'template.template.openshift.io', Project: 'project.project.openshift.io' };
  const WORKLOAD = (k) => k === 'Deployment' || k === 'DeploymentConfig';

  class SimError extends Error {}
  const fail = (m) => { throw new SimError(m); };

  /* ---------------- tokenizer ---------------- */
  function tokenize(line) {
    const toks = [];
    let cur = '', q = null, has = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === q) { q = null; continue; }
        if (c === '\\' && q === '"' && i + 1 < line.length && '"\\$'.includes(line[i + 1])) { cur += line[++i]; continue; }
        cur += c; continue;
      }
      if (c === "'" || c === '"') { q = c; has = true; continue; }
      if (c === '\\' && i + 1 < line.length) { cur += line[++i]; has = true; continue; }
      if (/\s/.test(c)) { if (cur || has) toks.push(cur); cur = ''; has = false; continue; }
      if (c === '|' || c === '>' || c === ';' || (c === '&' && line[i + 1] === '&')) {
        if (cur || has) toks.push(cur); cur = ''; has = false;
        if (c === '&') { i++; toks.push({ op: '&&' }); }
        else if (c === '>' && line[i + 1] === '>') { i++; toks.push({ op: '>>' }); }
        else toks.push({ op: c });
        continue;
      }
      cur += c; has = true;
    }
    if (q) fail('bash: fin de fichier inattendue en cherchant le « ' + q + ' » correspondant');
    if (cur || has) toks.push(cur);
    return toks;
  }

  /* ---------------- flags ---------------- */
  const VALUE_FLAGS = new Set(['-o', '--output', '-n', '--namespace', '-f', '--filename', '-k', '--kustomize', '-l', '--selector', '-p', '--patch', '--param', '-u', '--username', '--password', '--token', '--image', '--port', '--replicas', '--template', '--param-file', '--patch-file', '--type', '--to', '--keys', '--display-name', '--description', '--from-literal', '--from-file', '--from-env-file', '--from', '-c', '--container', '--branch', '-b', '--tail']);
  const ALIAS = { '--output': '-o', '--namespace': '-n', '--filename': '-f', '--kustomize': '-k', '--selector': '-l', '--patch': '-p', '--param': '-p', '--username': '-u', '--password': '-P', '--all-namespaces': '-A', '--recursive': '-R', '--branch': '-b' };
  function parseArgs(args) {
    const pos = [], flags = {};
    const add = (k, v) => { k = ALIAS[k] || k; (flags[k] = flags[k] || []).push(v); };
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-' || !a.startsWith('-') || /^-\d/.test(a)) { pos.push(a); continue; }
      if (a.startsWith('--')) {
        const eq = a.indexOf('=');
        if (eq > 0) { add(a.slice(0, eq), a.slice(eq + 1)); continue; }
        if (a === '--password') { add('-P', args[++i]); continue; }
        if (VALUE_FLAGS.has(a)) { add(a, args[++i]); continue; }
        add(a, true); continue;
      }
      // flag court
      const k = a.slice(0, 2);
      if (VALUE_FLAGS.has(k)) {
        if (a.length > 2) add(k, a.slice(2).replace(/^=/, ''));
        else add(k, args[++i]);
        continue;
      }
      for (const ch of a.slice(1)) add('-' + ch, true);
    }
    const get = (...ks) => { for (const k of ks) { const v = flags[ALIAS[k] || k]; if (v) return v[v.length - 1]; } return undefined; };
    const all = (...ks) => ks.flatMap((k) => flags[ALIAS[k] || k] || []);
    const has = (...ks) => ks.some((k) => flags[ALIAS[k] || k]);
    return { pos, flags, get, all, has };
  }

  /* ---------------- diff texte (LCS) ---------------- */
  function lineDiff(a, b) {
    const A = a.split('\n'), B = b.split('\n');
    const n = A.length, m = B.length;
    const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const ops = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { ops.push([' ', A[i]]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push(['-', A[i++]]);
      else ops.push(['+', B[j++]]);
    }
    while (i < n) ops.push(['-', A[i++]]);
    while (j < m) ops.push(['+', B[j++]]);
    // contexte de 2 lignes
    const keep = new Array(ops.length).fill(false);
    ops.forEach((o, k) => { if (o[0] !== ' ') for (let d = -2; d <= 2; d++) if (ops[k + d]) keep[k + d] = true; });
    const out = [];
    let last = -2;
    ops.forEach((o, k) => {
      if (!keep[k]) return;
      if (k !== last + 1) out.push('@@');
      out.push(o[0] + ' ' + o[1]);
      last = k;
    });
    return ops.some((o) => o[0] !== ' ') ? out.join('\n') : '';
  }

  /* ---------------- fusion stratégique ---------------- */
  function strategicMerge(target, patch) {
    if (patch === null) return undefined;
    if (Array.isArray(patch)) {
      if (Array.isArray(target) && patch.every((p) => p && typeof p === 'object' && 'name' in p) && target.every((t) => t && typeof t === 'object')) {
        const res = clone(target);
        for (const p of patch) {
          const idx = res.findIndex((t) => t.name === p.name);
          if (idx >= 0) res[idx] = strategicMerge(res[idx], p);
          else res.push(clone(p));
        }
        return res;
      }
      return clone(patch);
    }
    if (patch && typeof patch === 'object') {
      const res = target && typeof target === 'object' && !Array.isArray(target) ? clone(target) : {};
      for (const k of Object.keys(patch)) {
        const v = strategicMerge(res[k], patch[k]);
        if (v === undefined) delete res[k]; else res[k] = v;
      }
      return res;
    }
    return patch;
  }
  function jsonPatch(obj, ops) {
    const res = clone(obj);
    for (const op of ops) {
      const parts = String(op.path).split('/').slice(1).map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
      let cur = res;
      for (let i = 0; i < parts.length - 1; i++) {
        if (cur[parts[i]] === undefined) { if (op.op === 'add') cur[parts[i]] = {}; else fail(`error: jsonpatch ${op.op} operation does not apply: doc is missing path: "${op.path}"`); }
        cur = cur[parts[i]];
      }
      const last = parts[parts.length - 1];
      if (op.op === 'remove') { if (Array.isArray(cur)) cur.splice(+last, 1); else delete cur[last]; }
      else if (op.op === 'add' && Array.isArray(cur)) { if (last === '-') cur.push(op.value); else cur.splice(+last, 0, op.value); }
      else if (op.op === 'replace' || op.op === 'add') {
        if (op.op === 'replace' && !(last in cur)) fail(`error: jsonpatch replace operation does not apply: doc is missing key: ${op.path}`);
        cur[last] = op.value;
      }
    }
    return res;
  }

  /* ---------------- jsonpath simplifié ---------------- */
  function jsonpath(obj, expr) {
    expr = expr.replace(/^'|'$/g, '');
    return expr.replace(/\{([^}]*)\}/g, (_, p) => {
      p = p.trim();
      if (/^"(.*)"$/.test(p)) return JSON.parse(p);
      if (p.startsWith('range') || p === 'end') return '';
      let cur = obj;
      const parts = p.replace(/^\$?\./, '').match(/[^.\[\]]+|\[\d+\]|\[\*\]/g) || [];
      for (const part of parts) {
        if (cur === undefined || cur === null) break;
        if (part === '[*]') continue;
        const m = part.match(/^\[(\d+)\]$/);
        if (m) cur = cur[+m[1]];
        else if (Array.isArray(cur)) cur = cur.map((x) => x && x[part]);
        else cur = cur[part];
      }
      if (cur === undefined || cur === null) return '';
      if (Array.isArray(cur) && cur.every((x) => typeof x !== 'object')) return cur.join(' ');
      return typeof cur === 'object' ? JSON.stringify(cur) : String(cur);
    });
  }

  /* ---------------- explain ---------------- */
  const EXPLAIN = {
    deployment: ['Deployment', 'apps/v1', 'Deployment enables declarative updates for Pods and ReplicaSets.', ['apiVersion\t<string>', 'kind\t<string>', 'metadata\t<ObjectMeta>', 'spec\t<DeploymentSpec>', 'status\t<DeploymentStatus>']],
    'deployment.spec': ['Deployment', 'apps/v1', 'Specification of the desired behavior of the Deployment.', ['minReadySeconds\t<integer>', 'paused\t<boolean>', 'progressDeadlineSeconds\t<integer>', 'replicas\t<integer>', 'revisionHistoryLimit\t<integer>', 'selector\t<LabelSelector> -required-', 'strategy\t<DeploymentStrategy>', 'template\t<PodTemplateSpec> -required-']],
    'deployment.spec.replicas': ['Deployment', 'apps/v1', 'Number of desired pods. This is a pointer to distinguish between explicit zero and not specified. Defaults to 1.', []],
    'deployment.spec.selector': ['Deployment', 'apps/v1', 'Label selector for pods. Existing ReplicaSets whose pods are selected by this will be the ones affected by this deployment. It must match the pod template\'s labels.', ['matchExpressions\t<[]LabelSelectorRequirement>', 'matchLabels\t<map[string]string>']],
    'deployment.spec.strategy': ['Deployment', 'apps/v1', 'The deployment strategy to use to replace existing pods with new ones.', ['rollingUpdate\t<RollingUpdateDeployment>', 'type\t<string>  (Recreate | RollingUpdate)']],
    'deployment.spec.template': ['Deployment', 'apps/v1', 'Template describes the pods that will be created.', ['metadata\t<ObjectMeta>', 'spec\t<PodSpec>']],
    'deployment.spec.template.spec': ['Deployment', 'apps/v1', 'Specification of the desired behavior of the pod.', ['affinity\t<Affinity>', 'containers\t<[]Container> -required-', 'initContainers\t<[]Container>', 'nodeSelector\t<map[string]string>', 'restartPolicy\t<string>', 'securityContext\t<PodSecurityContext>', 'serviceAccountName\t<string>', 'tolerations\t<[]Toleration>', 'volumes\t<[]Volume>']],
    'deployment.spec.template.spec.containers': ['Deployment', 'apps/v1', 'List of containers belonging to the pod.', ['args\t<[]string>', 'command\t<[]string>', 'env\t<[]EnvVar>', 'envFrom\t<[]EnvFromSource>', 'image\t<string>', 'imagePullPolicy\t<string>', 'livenessProbe\t<Probe>', 'name\t<string> -required-', 'ports\t<[]ContainerPort>', 'readinessProbe\t<Probe>', 'resources\t<ResourceRequirements>', 'securityContext\t<SecurityContext>', 'volumeMounts\t<[]VolumeMount>']],
    'deployment.spec.template.spec.containers.env': ['Deployment', 'apps/v1', 'List of environment variables to set in the container.', ['name\t<string> -required-', 'value\t<string>', 'valueFrom\t<EnvVarSource>  (configMapKeyRef, secretKeyRef, fieldRef...)']],
    'deployment.spec.template.spec.containers.envfrom': ['Deployment', 'apps/v1', 'List of sources to populate environment variables in the container.', ['configMapRef\t<ConfigMapEnvSource>', 'prefix\t<string>', 'secretRef\t<SecretEnvSource>']],
    'deployment.spec.template.spec.containers.resources': ['Deployment', 'apps/v1', 'Compute Resources required by this container.', ['limits\t<map[string]Quantity>', 'requests\t<map[string]Quantity>']],
    'deployment.spec.template.spec.volumes': ['Deployment', 'apps/v1', 'List of volumes that can be mounted by containers belonging to the pod.', ['configMap\t<ConfigMapVolumeSource>', 'emptyDir\t<EmptyDirVolumeSource>', 'name\t<string> -required-', 'persistentVolumeClaim\t<PersistentVolumeClaimVolumeSource>', 'secret\t<SecretVolumeSource>']],
    route: ['Route', 'route.openshift.io/v1', 'A route allows developers to expose services through an HTTP(S) aware load balancing and proxy layer via a public DNS entry.', ['apiVersion\t<string>', 'kind\t<string>', 'metadata\t<ObjectMeta>', 'spec\t<RouteSpec> -required-', 'status\t<RouteStatus>']],
    'route.spec': ['Route', 'route.openshift.io/v1', 'spec is the desired state of the route', ['host\t<string>', 'path\t<string>', 'port\t<RoutePort>', 'tls\t<TLSConfig>', 'to\t<RouteTargetReference> -required-', 'wildcardPolicy\t<string>']],
    service: ['Service', 'v1', 'Service is a named abstraction of software service consisting of local port that the proxy listens on, and the selector that determines which pods will answer requests.', ['apiVersion\t<string>', 'kind\t<string>', 'metadata\t<ObjectMeta>', 'spec\t<ServiceSpec>', 'status\t<ServiceStatus>']],
    'service.spec': ['Service', 'v1', 'Spec defines the behavior of a service.', ['clusterIP\t<string>', 'ports\t<[]ServicePort>', 'selector\t<map[string]string>', 'type\t<string>  (ClusterIP | NodePort | LoadBalancer | ExternalName)']],
    secret: ['Secret', 'v1', 'Secret holds secret data of a certain type.', ['data\t<map[string]string>  (valeurs base64)', 'immutable\t<boolean>', 'stringData\t<map[string]string>  (valeurs en clair, encodées à l\'écriture)', 'type\t<string>']],
    configmap: ['ConfigMap', 'v1', 'ConfigMap holds configuration data for pods to consume.', ['binaryData\t<map[string]string>', 'data\t<map[string]string>', 'immutable\t<boolean>']],
    pod: ['Pod', 'v1', 'Pod is a collection of containers that can run on a host.', ['apiVersion\t<string>', 'kind\t<string>', 'metadata\t<ObjectMeta>', 'spec\t<PodSpec>', 'status\t<PodStatus>']],
    template: ['Template', 'template.openshift.io/v1', 'Template contains the inputs needed to produce a Config.', ['labels\t<map[string]string>', 'message\t<string>', 'metadata\t<ObjectMeta>', 'objects\t<[]RawExtension> -required-', 'parameters\t<[]Parameter>']],
  };

  /* ===================================================================== */
  class Sim {
    constructor(saved, opts) {
      this.track = (opts && opts.track) || 'openshift';
      if (saved) { try { this.s = JSON.parse(saved); if (this.s.v !== 3 || (this.s.track || 'openshift') !== this.track) this.reset(); return; } catch (e) { /* reset */ } }
      this.reset();
    }
    serialize() { return JSON.stringify(this.s); }

    reset() {
      const now = Date.now();
      this.s = { v: 3, track: this.track, user: null, project: null, cwd: HOME, prevCwd: HOME, fs: {}, dirs: [HOME], projects: {}, repos: {}, log: [], hist: [] };
      if (this.track !== 'openshift') { if (this.resetTrack) this.resetTrack(); return; }
      this.s.dirs.push(HOME + '/DO280', HOME + '/DO280/labs');
      for (const [path, r] of Object.entries(LABDATA.repos)) this.cloneRepo(path, path, r.initial);
      for (const [p, c] of Object.entries(LABDATA.files)) this.s.fs[p] = c;
      this.s.projects.openshift = { requester: 'system', created: now - 864e5 * 200, system: true, objs: {}, pods: [], rs: {} };
      for (const t of LABDATA.templates) {
        const o = clone(t); o.metadata.creationTimestamp = new Date(now - 864e5 * 200).toISOString();
        this.s.projects.openshift.objs['Template/' + o.metadata.name] = o;
      }
    }

    /* ---------- fichiers ---------- */
    abs(p) {
      if (!p) return this.s.cwd;
      if (p === '~' || p.startsWith('~/')) p = HOME + p.slice(1);
      if (!p.startsWith('/')) p = this.s.cwd + '/' + p;
      const out = [];
      for (const part of p.split('/')) { if (!part || part === '.') continue; if (part === '..') out.pop(); else out.push(part); }
      return '/' + out.join('/');
    }
    isFile(p) { return Object.prototype.hasOwnProperty.call(this.s.fs, p); }
    isDir(p) { return p === '/' || this.s.dirs.includes(p) || Object.keys(this.s.fs).some((f) => f.startsWith(p + '/')); }
    children(p) {
      const set = new Map();
      const pre = p === '/' ? '/' : p + '/';
      for (const f of Object.keys(this.s.fs).concat(this.s.dirs)) {
        if (!f.startsWith(pre) || f === p) continue;
        const rest = f.slice(pre.length);
        const name = rest.split('/')[0];
        const isDir = rest.includes('/') || this.s.dirs.includes(pre + name);
        if (!set.has(name) || isDir) set.set(name, isDir);
      }
      return [...set.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    }
    read(p) { const a = this.abs(p); if (this.isFile(a)) return this.s.fs[a]; if (this.isDir(a)) fail(`cat: ${p}: Is a directory`); fail(`${p}: No such file or directory`); }
    writeFile(p, content) { const a = this.abs(p); this.s.fs[a] = content; const d = a.slice(0, a.lastIndexOf('/')); this.mkdirp(d); }
    mkdirp(d) { const parts = d.split('/').filter(Boolean); let cur = ''; for (const x of parts) { cur += '/' + x; if (!this.s.dirs.includes(cur)) this.s.dirs.push(cur); } }
    cloneRepo(dest, src, ver) {
      const r = LABDATA.repos[src];
      for (const f of Object.keys(this.s.fs)) if (f.startsWith(dest + '/')) delete this.s.fs[f];
      const files = r.files(ver);
      for (const [rel, c] of Object.entries(files)) this.s.fs[dest + '/' + rel] = c;
      this.mkdirp(dest);
      this.s.repos[dest] = { src, ver };
    }
    repoOf(p) { return Object.keys(this.s.repos).filter((r) => p === r || p.startsWith(r + '/')).sort((a, b) => b.length - a.length)[0]; }

    /* ---------- cluster helpers ---------- */
    ns(n) { return this.s.projects[n]; }
    needLogin() { if (!this.s.user) fail('error: You must be logged in to the server (Unauthorized)\n(astuce : oc login -u developer -p developer ' + API + ')'); }
    canAccess(n) { const p = this.ns(n); if (!p) return false; return this.s.user === 'admin' || p.requester === this.s.user; }
    targetNs(a, verb = 'get', res = 'pods') {
      const n = a.get('-n') || this.s.project;
      if (!n) fail('error: no project is selected. Use "oc new-project <name>" to create one.');
      if (!this.ns(n)) {
        if (this.s.user === 'admin') fail(`Error from server (NotFound): namespaces "${n}" not found`);
        fail(`Error from server (Forbidden): ${res} is forbidden: User "${this.s.user}" cannot ${verb} resource "${res}" in API group "" in the namespace "${n}"`);
      }
      if (!this.canAccess(n) && !(n === 'openshift' && verb === 'list' && res.startsWith('templates')) && !(n === 'openshift' && verb === 'get' && res.startsWith('templates')))
        fail(`Error from server (Forbidden): ${res} is forbidden: User "${this.s.user}" cannot ${verb} resource "${res.split('.')[0]}" in API group "${res.includes('.') ? res.split('.').slice(1).join('.') : ''}" in the namespace "${n}"`);
      return n;
    }
    objsOf(n, kind) { return Object.values(this.ns(n).objs).filter((o) => o.kind === kind); }
    getObj(n, kind, name) { const p = this.ns(n); return p ? p.objs[kind + '/' + name] : undefined; }

    dataHash(n, kind, name) { const o = this.getObj(n, kind, name); return o ? hashStr(JSON.stringify(o.data || {}), 8) : 'missing'; }
    podRefs(tmpl) {
      const refs = new Set();
      for (const c of (tmpl.spec && tmpl.spec.containers) || []) {
        for (const ef of c.envFrom || []) { if (ef.configMapRef) refs.add('ConfigMap/' + ef.configMapRef.name); if (ef.secretRef) refs.add('Secret/' + ef.secretRef.name); }
        for (const e of c.env || []) { const vf = e.valueFrom || {}; if (vf.configMapKeyRef) refs.add('ConfigMap/' + vf.configMapKeyRef.name); if (vf.secretKeyRef) refs.add('Secret/' + vf.secretKeyRef.name); }
      }
      for (const v of (tmpl.spec && tmpl.spec.volumes) || []) { if (v.configMap) refs.add('ConfigMap/' + v.configMap.name); if (v.secret) refs.add('Secret/' + v.secret.secretName); }
      return [...refs];
    }
    snapshot(n, tmpl) { const snap = {}; for (const r of this.podRefs(tmpl)) { const [k, nm] = r.split('/'); snap[r] = this.dataHash(n, k, nm); } return snap; }
    makePod(n, wl, rsName) {
      const p = this.ns(n);
      p.pods.push({ name: `${rsName}-${rnd(5)}`, owner: wl.metadata.name, ownerKind: wl.kind, rs: rsName, created: Date.now(), snap: this.snapshot(n, wl.spec.template), image: ((wl.spec.template.spec.containers || [])[0] || {}).image, labels: clone((wl.spec.template.metadata || {}).labels || {}) });
    }
    rollout(n, wl) {
      const p = this.ns(n);
      const list = (p.rs[wl.metadata.name] = p.rs[wl.metadata.name] || []);
      const rev = list.length + 1;
      const rsName = wl.kind === 'DeploymentConfig' ? `${wl.metadata.name}-${rev}` : `${wl.metadata.name}-${rnd(rev % 2 ? 10 : 9)}`;
      list.forEach((r) => (r.active = false));
      list.push({ name: rsName, rev, created: Date.now(), template: clone(wl.spec.template), active: true });
      p.pods = p.pods.filter((x) => x.owner !== wl.metadata.name);
      const reps = wl.spec.replicas === undefined ? 1 : wl.spec.replicas;
      for (let i = 0; i < reps; i++) this.makePod(n, wl, rsName);
      wl.metadata.annotations = wl.metadata.annotations || {};
      if (wl.kind === 'Deployment') wl.metadata.annotations['deployment.kubernetes.io/revision'] = String(rev);
    }
    scalePods(n, wl) {
      const p = this.ns(n);
      const rs = (p.rs[wl.metadata.name] || []).find((r) => r.active);
      if (!rs) return this.rollout(n, wl);
      const mine = p.pods.filter((x) => x.owner === wl.metadata.name);
      const want = wl.spec.replicas === undefined ? 1 : wl.spec.replicas;
      if (mine.length > want) { const extra = mine.slice(want).map((x) => x.name); p.pods = p.pods.filter((x) => !extra.includes(x.name)); }
      for (let i = mine.length; i < want; i++) this.makePod(n, wl, rs.name);
    }
    podStale(n, pod) { return Object.entries(pod.snap).some(([r, h]) => { const [k, nm] = r.split('/'); return this.dataHash(n, k, nm) !== h; }); }
    podStatus(n, pod) {
      for (const r of Object.keys(pod.snap)) { const [k, nm] = r.split('/'); if (!this.getObj(n, k, nm)) return { st: 'CreateContainerConfigError', ready: '0/1', restarts: 0 }; }
      const wl = this.getObj(n, pod.ownerKind, pod.owner);
      const dep = wl && wl.metadata.annotations && wl.metadata.annotations['sim.ex280/depends-on'];
      if (dep) {
        const dpods = this.ns(n).pods.filter((x) => x.owner === dep);
        if (dpods.some((x) => this.podStale(n, x))) {
          const secs = (Date.now() - pod.created) / 1000;
          return { st: secs < 8 ? 'Error' : 'CrashLoopBackOff', ready: '0/1', restarts: `${Math.floor(secs / 15) + 1} (${Math.min(14, Math.floor(secs % 15)) + 1}s ago)` };
        }
      }
      if (Date.now() - pod.created < 3000) return { st: 'ContainerCreating', ready: '0/1', restarts: 0 };
      return { st: 'Running', ready: '1/1', restarts: 0 };
    }

    /* ---------- normalisation / stockage ---------- */
    normalize(o, n) {
      const x = clone(o);
      delete x.status;
      x.metadata = x.metadata || {};
      if (!x.metadata.name) fail('error: resource name may not be empty');
      if (x.kind === 'Secret') {
        x.data = x.data || {};
        for (const [k, v] of Object.entries(x.stringData || {})) x.data[k] = b64(v);
        delete x.stringData;
        x.type = x.type || 'Opaque';
      }
      if (x.kind === 'ConfigMap' && x.data) for (const k of Object.keys(x.data)) x.data[k] = String(x.data[k]);
      x.metadata.namespace = n;
      for (const k of ['uid', 'resourceVersion', 'creationTimestamp', 'generation', 'managedFields']) delete x.metadata[k];
      if (x.metadata.annotations) delete x.metadata.annotations['kubectl.kubernetes.io/last-applied-configuration'];
      if (x.metadata.annotations && !Object.keys(x.metadata.annotations).length) delete x.metadata.annotations;
      return x;
    }
    comparable(o) {
      const c = clone(o);
      const md = c.metadata || {};
      c.metadata = { name: md.name, namespace: md.namespace };
      if (md.labels) c.metadata.labels = md.labels;
      const ann = Object.fromEntries(Object.entries(md.annotations || {}).filter(([k]) => !k.startsWith('kubectl.kubernetes.io/last-applied') && !k.startsWith('deployment.kubernetes.io/')));
      if (Object.keys(ann).length) c.metadata.annotations = ann;
      delete c.status;
      return c;
    }
    fillDefaults(x, old) {
      if (!old) return x;
      if (x.kind === 'Service' && old.spec) { x.spec = x.spec || {}; if (!x.spec.clusterIP) x.spec.clusterIP = old.spec.clusterIP; if (!x.spec.type) x.spec.type = old.spec.type; }
      if (x.kind === 'Route' && old.spec) { x.spec = x.spec || {}; if (!x.spec.host) x.spec.host = old.spec.host; }
      return x;
    }
    nsFor(o, a) {
      const flagNs = a && a.get('-n');
      const objNs = o.metadata && o.metadata.namespace;
      if (objNs && flagNs && objNs !== flagNs) fail(`error: the namespace from the provided object "${objNs}" does not match the namespace "${flagNs}". You must pass '--namespace=${objNs}' to perform this operation.`);
      const n = objNs || flagNs || this.s.project;
      if (!n) fail('error: no project is selected');
      if (!this.ns(n)) fail(`Error from server (NotFound): error when creating: namespaces "${n}" not found`);
      if (!this.canAccess(n)) fail(`Error from server (Forbidden): User "${this.s.user}" cannot create resource "${PLURAL[o.kind] || o.kind}" in the namespace "${n}"` + (objNs ? `\n\n💡 Le manifeste contient « metadata.namespace: ${objNs} ». Supprime cette ligne (vi <fichier>) pour créer la ressource dans ton projet courant.` : ''));
      return n;
    }
    store(n, x, opts = {}) {
      const p = this.ns(n);
      const key = x.kind + '/' + x.metadata.name;
      const old = p.objs[key];
      const now = Date.now();
      if (!['Deployment', 'DeploymentConfig', 'Service', 'Route', 'ConfigMap', 'Secret', 'Template'].includes(x.kind)) fail(`error: le simulateur ne gère pas le type "${x.kind}"`);
      x.metadata.uid = old ? old.metadata.uid : `${rnd(8, '0123456789abcdef')}-${rnd(4, '0123456789abcdef')}-${rnd(4, '0123456789abcdef')}-${rnd(12, '0123456789abcdef')}`;
      x.metadata.creationTimestamp = old ? old.metadata.creationTimestamp : new Date(now).toISOString();
      x.metadata.resourceVersion = String(Math.floor(now / 1000) % 1e7);
      if (WORKLOAD(x.kind) || x.kind === 'Route') {
        x.metadata.generation = old ? (deepEq(old.spec, x.spec) ? old.metadata.generation : (old.metadata.generation || 1) + 1) : 1;
      }
      if (opts.lastApplied) { x.metadata.annotations = x.metadata.annotations || {}; x.metadata.annotations['kubectl.kubernetes.io/last-applied-configuration'] = JSON.stringify(opts.lastApplied) + '\n'; }
      else if (old && old.metadata.annotations && old.metadata.annotations['kubectl.kubernetes.io/last-applied-configuration'] && !opts.dropLast) {
        x.metadata.annotations = x.metadata.annotations || {};
        x.metadata.annotations['kubectl.kubernetes.io/last-applied-configuration'] = old.metadata.annotations['kubectl.kubernetes.io/last-applied-configuration'];
      }
      if (old && old.metadata.annotations && old.metadata.annotations['deployment.kubernetes.io/revision']) { x.metadata.annotations = x.metadata.annotations || {}; x.metadata.annotations['deployment.kubernetes.io/revision'] = old.metadata.annotations['deployment.kubernetes.io/revision']; }
      if (x.kind === 'Service') { x.spec = x.spec || {}; x.spec.clusterIP = old && old.spec.clusterIP ? old.spec.clusterIP : `172.30.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`; x.spec.type = x.spec.type || 'ClusterIP'; }
      if (x.kind === 'Route') { x.spec = x.spec || {}; if (!x.spec.host) x.spec.host = `${x.metadata.name}-${n}.apps.lab.example.com`; }
      p.objs[key] = x;
      if (WORKLOAD(x.kind)) {
        if (!old || !deepEq(old.spec.template, x.spec.template)) this.rollout(n, x);
        else if (old.spec.replicas !== x.spec.replicas) this.scalePods(n, x);
      }
      return old;
    }

    /* ---------- lecture de manifestes (-f / -k / stdin) ---------- */
    loadObjs(a, stdin) {
      const out = [];
      for (const f of a.all('-f')) {
        if (f === '-') { if (!stdin || !stdin.objects) fail('error: no objects passed to apply (stdin vide)'); out.push(...clone(stdin.objects)); continue; }
        if (/^https?:\/\//.test(f)) fail(`error: le simulateur n'a pas accès à Internet (${f})`);
        const p = this.abs(f);
        if (this.isFile(p)) out.push(...this.parseFile(p));
        else if (this.isDir(p)) {
          const rec = a.has('-R');
          const walk = (d) => {
            for (const [name, isDir] of this.children(d)) {
              const full = d + '/' + name;
              if (isDir) { if (rec) walk(full); }
              else if (/\.(ya?ml|json)$/.test(name) && name !== 'kustomization.yaml') out.push(...this.parseFile(full));
            }
          };
          walk(p);
        } else fail(`error: the path "${f}" does not exist`);
      }
      for (const k of a.all('-k')) out.push(...this.kustomize(this.abs(k)));
      if (!out.length && !a.has('-f') && !a.has('-k')) fail('error: must specify one of -f and -k');
      return out.filter((o) => o && typeof o === 'object');
    }
    parseFile(p) {
      let objs;
      try { objs = YAML.parseAll(this.s.fs[p]); } catch (e) { fail(`error: error parsing ${p}: ${e.message}`); }
      for (const o of objs) {
        if (!o || typeof o !== 'object' || !o.kind) fail(`error: error validating "${p}": error validating data: kind not set`);
        if (!o.apiVersion) fail(`error: error validating "${p}": error validating data: apiVersion not set`);
      }
      return objs;
    }

    /* ---------- Kustomize ---------- */
    kustomize(dir, depth = 0) {
      if (depth > 10) fail('error: cycle détecté dans les ressources kustomize');
      const kf = ['kustomization.yaml', 'kustomization.yml', 'Kustomization'].map((f) => dir + '/' + f).find((f) => this.isFile(f));
      if (!kf) fail(`error: unable to find one of 'kustomization.yaml', 'kustomization.yml' or 'Kustomization' in directory '${dir}'`);
      const k = YAML.parse(this.s.fs[kf]) || {};
      if (k.commonLabels) fail("error: commonLabels est obsolète ici : remplace-le par\nlabels:\n- pairs:\n    clé: valeur\n(la commande 'kustomize edit fix' n'existe que dans le binaire kustomize autonome)");
      let objs = [];
      for (const r of k.resources || []) {
        const p = this.abs(dir + '/' + r);
        if (this.isFile(p)) objs.push(...this.parseFile(p));
        else if (this.isDir(p)) objs.push(...this.kustomize(p, depth + 1));
        else fail(`error: accumulating resources: accumulation err='accumulating resources from '${r}': open ${p}: no such file or directory'`);
      }
      // générateurs
      const go = k.generatorOptions || {};
      const rename = {};
      const gen = (list, kind) => {
        for (const g of list || []) {
          const data = {};
          for (const l of g.literals || []) { const i = String(l).indexOf('='); let v = String(l).slice(i + 1); if (/^".*"$/.test(v)) v = v.slice(1, -1); data[String(l).slice(0, i)] = v; }
          for (const f of g.envs || []) { for (const line of this.read(dir + '/' + f).split('\n')) { if (!line.trim() || line.trim().startsWith('#')) continue; const i = line.indexOf('='); data[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^['"]|['"]$/g, ''); } }
          for (const f of g.files || []) { const [key, file] = String(f).includes('=') ? String(f).split('=') : [String(f).split('/').pop(), f]; data[key] = this.read(dir + '/' + file); }
          const o = { apiVersion: 'v1', kind, metadata: { name: g.name } };
          if (go.labels) o.metadata.labels = clone(go.labels);
          if (go.annotations) o.metadata.annotations = clone(go.annotations);
          if (kind === 'Secret') { o.type = g.type || 'Opaque'; o.data = Object.fromEntries(Object.entries(data).map(([a, b]) => [a, b64(b)])); }
          else o.data = data;
          const sorted = Object.fromEntries(Object.keys(o.data).sort().map((x) => [x, o.data[x]]));
          o.data = sorted;
          if (!go.disableNameSuffixHash && !(g.options && g.options.disableNameSuffixHash)) {
            const nn = `${g.name}-${hashStr(kind + JSON.stringify(o.data))}`;
            rename[kind + '/' + g.name] = nn;
            o.metadata.name = nn;
          }
          objs.push(o);
        }
      };
      gen(k.configMapGenerator, 'ConfigMap');
      gen(k.secretGenerator, 'Secret');
      // patches
      for (const pt of k.patches || []) {
        let body;
        if (pt.path) body = YAML.parseAll(this.read(dir + '/' + pt.path));
        else body = YAML.parseAll(String(pt.patch || ''));
        const isJson = body.length === 1 && Array.isArray(body[0]);
        const tgt = pt.target || {};
        if (!isJson && !pt.target) { // strategic merge : cible déduite du patch
          for (const b of body) {
            const idx = objs.findIndex((o) => o.kind === b.kind && o.metadata.name === (b.metadata || {}).name);
            if (idx < 0) fail(`error: no resource matches strategic merge patch "${b.kind}.${(b.metadata || {}).name}"`);
            objs[idx] = strategicMerge(objs[idx], b);
          }
          continue;
        }
        let matched = 0;
        objs = objs.map((o) => {
          if (tgt.kind && o.kind !== tgt.kind) return o;
          if (tgt.name && o.metadata.name !== tgt.name) return o;
          if (tgt.labelSelector) { const [lk, lv] = tgt.labelSelector.split('='); if (((o.metadata.labels || {})[lk]) !== lv) return o; }
          matched++;
          if (isJson) return jsonPatch(o, body[0]);
          let r = o;
          for (const b of body) {
            const bb = clone(b);
            if (bb.metadata && bb.metadata.name && bb.metadata.name !== o.metadata.name && !(pt.options && pt.options.allowNameChange)) bb.metadata.name = o.metadata.name;
            r = strategicMerge(r, bb);
          }
          return r;
        });
        if (!matched) fail(`error: no matches for target ${JSON.stringify(tgt)}`);
      }
      // références vers les générateurs
      const fixRefs = (o) => {
        const t = o.spec && o.spec.template && o.spec.template.spec;
        if (!t) return;
        const r = (kind, nm) => rename[kind + '/' + nm] || nm;
        for (const c of [...(t.containers || []), ...(t.initContainers || [])]) {
          for (const ef of c.envFrom || []) { if (ef.configMapRef) ef.configMapRef.name = r('ConfigMap', ef.configMapRef.name); if (ef.secretRef) ef.secretRef.name = r('Secret', ef.secretRef.name); }
          for (const e of c.env || []) { const vf = e.valueFrom || {}; if (vf.configMapKeyRef) vf.configMapKeyRef.name = r('ConfigMap', vf.configMapKeyRef.name); if (vf.secretKeyRef) vf.secretKeyRef.name = r('Secret', vf.secretKeyRef.name); }
        }
        for (const v of t.volumes || []) { if (v.configMap) v.configMap.name = r('ConfigMap', v.configMap.name); if (v.secret) v.secret.secretName = r('Secret', v.secret.secretName); }
      };
      objs.forEach(fixRefs);
      // transformations globales
      const pre = k.namePrefix || '', suf = k.nameSuffix || '';
      const labels = {};
      for (const l of k.labels || []) Object.assign(labels, l.pairs || {});
      for (const o of objs) {
        if (k.namespace) o.metadata.namespace = k.namespace;
        if (pre || suf) o.metadata.name = pre + o.metadata.name + suf;
        if (Object.keys(labels).length) {
          o.metadata.labels = Object.assign({}, o.metadata.labels, labels);
          if (o.spec && o.spec.selector) {
            if (o.spec.selector.matchLabels) Object.assign(o.spec.selector.matchLabels, labels);
            else if (o.kind === 'Service' || o.kind === 'DeploymentConfig') Object.assign(o.spec.selector, labels);
          }
          if (o.spec && o.spec.template && o.spec.template.metadata) o.spec.template.metadata.labels = Object.assign({}, o.spec.template.metadata.labels, labels);
        }
        if (k.commonAnnotations) o.metadata.annotations = Object.assign({}, o.metadata.annotations, k.commonAnnotations);
      }
      if (pre || suf) objs.forEach((o) => {
        const t = o.spec && o.spec.template && o.spec.template.spec;
        if (o.kind === 'Route' && o.spec.to) o.spec.to.name = pre + o.spec.to.name + suf;
        if (!t) return;
        for (const c of t.containers || []) { for (const ef of c.envFrom || []) { if (ef.configMapRef) ef.configMapRef.name = pre + ef.configMapRef.name + suf; if (ef.secretRef) ef.secretRef.name = pre + ef.secretRef.name + suf; } }
      });
      if (depth === 0) {
        const ord = ['Namespace', 'ConfigMap', 'Secret', 'Service', 'Deployment', 'DeploymentConfig', 'Route', 'Template'];
        const rank = (o) => { const i = ord.indexOf(o.kind); return i < 0 ? 99 : i; };
        objs = objs.map((o, i) => [o, i]).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map((x) => x[0]);
      }
      return objs;
    }

    /* ---------- exécution ---------- */
    exec(line) {
      line = line.trim();
      if (!line) return { out: '' };
      this.s.hist.push(line);
      if (this.s.hist.length > 200) this.s.hist.shift();
      const res = { out: '' };
      try {
        const toks = tokenize(line);
        // séquences ; et &&
        const seqs = [[]];
        for (const t of toks) { if (t && t.op && (t.op === ';' || t.op === '&&')) seqs.push([]); else seqs[seqs.length - 1].push(t); }
        const outs = [];
        for (const seq of seqs) {
          if (!seq.length) continue;
          const r = this.runPipeline(seq, line);
          if (r.clear) res.clear = true;
          if (r.edit) res.edit = r.edit;
          if (r.text) outs.push(r.text.replace(/\n$/, ''));
        }
        res.out = outs.join('\n');
      } catch (e) {
        if (e instanceof SimError) res.out = e.message, res.err = true;
        else { console.error(e); res.out = 'erreur interne du simulateur : ' + e.message; res.err = true; }
      }
      this.s.log.push({ cmd: line, t: Date.now(), err: !!res.err });
      if (this.s.log.length > 300) this.s.log.shift();
      return res;
    }
    runPipeline(toks, raw) {
      const cmds = [[]];
      let redirect = null;
      for (let i = 0; i < toks.length; i++) {
        const t = toks[i];
        if (t && t.op === '|') cmds.push([]);
        else if (t && (t.op === '>' || t.op === '>>')) { redirect = { file: toks[i + 1], append: t.op === '>>' }; i++; if (typeof redirect.file !== 'string') fail('bash: erreur de syntaxe près du symbole inattendu « newline »'); }
        else cmds[cmds.length - 1].push(t);
      }
      let stdin = null, result = { text: '' };
      for (const c of cmds) {
        if (!c.length) fail('bash: erreur de syntaxe près du symbole inattendu « | »');
        result = this.run(c, stdin) || { text: '' };
        stdin = result;
      }
      if (redirect) {
        const p = this.abs(redirect.file);
        const dir = p.slice(0, p.lastIndexOf('/')) || '/';
        if (!this.isDir(dir)) fail(`bash: ${redirect.file}: No such file or directory`);
        const prev = redirect.append && this.isFile(p) ? this.s.fs[p] : '';
        this.s.fs[p] = prev + (result.text.endsWith('\n') || !result.text ? result.text : result.text + '\n');
        return { text: '' };
      }
      return result;
    }
    run(argv, stdin) {
      const [cmd, ...rest] = argv;
      const T = (text, extra) => Object.assign({ text }, extra || {});
      if (this.s.inContainer && this.containerShell) return this.containerShell(argv, stdin);
      if (this.track !== 'openshift' && this.trackCommand) { const r = this.trackCommand(cmd, rest, stdin); if (r) return r; }
      switch (cmd) {
        case 'oc': case 'kubectl':
          if (this.track !== 'openshift') fail(`bash: ${cmd}: command not found\n(tu es dans le parcours ${this.track} : oc est dans l'onglet OpenShift)`);
          return this.oc(rest, stdin);
        case 'clear': return { text: '', clear: true };
        case 'help': return T(this.helpText ? this.helpText() : HELP);
        case 'pwd': return T(this.s.cwd);
        case 'whoami': return T('student');
        case 'hostname': return T(this.track === 'openshift' ? 'workstation.lab.example.com' : 'devbox');
        case 'cd': {
          let t = rest[0] || '~';
          if (t === '-') t = this.s.prevCwd;
          const p = this.abs(t);
          if (!this.isDir(p)) fail(`bash: cd: ${rest[0]}: No such file or directory`);
          this.s.prevCwd = this.s.cwd; this.s.cwd = p; return T('');
        }
        case 'ls': case 'll': {
          const a = parseArgs(rest);
          const long = cmd === 'll' || a.has('-l');
          const targets = a.pos.length ? a.pos : ['.'];
          return T(targets.map((t) => {
            const p = this.abs(t);
            if (this.isFile(p)) return t;
            if (!this.isDir(p)) fail(`ls: cannot access '${t}': No such file or directory`);
            let ch = this.children(p);
            if (a.has('-a') || a.has('-A')) ch = [['.git', true], ...ch];
            if (long) return `total ${ch.length * 4}\n` + ch.map(([n, d]) => `${d ? 'drwxr-xr-x.' : '-rw-r--r--.'} 1 student student ${String(d ? 4096 : (this.s.fs[p + '/' + n] || '').length).padStart(5)} Dec 15 09:00 ${n}`).join('\n');
            return ch.map(([n, d]) => (d ? n + '/' : n)).join('  ');
          }).join('\n'));
        }
        case 'tree': {
          const root = this.abs(rest[0] || '.');
          if (!this.isDir(root)) fail(`${rest[0]} [error opening dir]`);
          const lines = [rest[0] || '.'];
          let nd = 0, nf = 0;
          const walk = (d, pre) => {
            const ch = this.children(d);
            ch.forEach(([n, isD], i) => {
              const last = i === ch.length - 1;
              lines.push(pre + (last ? '└── ' : '├── ') + n);
              if (isD) { nd++; walk(d + '/' + n, pre + (last ? '    ' : '│   ')); } else nf++;
            });
          };
          walk(root, '');
          lines.push('', `${nd} directories, ${nf} files`);
          return T(lines.join('\n'));
        }
        case 'cat': {
          if (!rest.length && stdin) return stdin;
          return T(rest.map((f) => this.read(f)).join('').replace(/\n$/, ''));
        }
        case 'echo': return T(rest.join(' '));
        case 'mkdir': { for (const d of rest.filter((x) => !x.startsWith('-'))) this.mkdirp(this.abs(d)); return T(''); }
        case 'touch': { for (const f of rest) if (!this.isFile(this.abs(f))) this.writeFile(f, ''); return T(''); }
        case 'rm': {
          for (const f of rest.filter((x) => !x.startsWith('-'))) {
            const p = this.abs(f);
            if (this.isFile(p)) delete this.s.fs[p];
            else if (this.isDir(p) && /r/.test(rest.filter((x) => x.startsWith('-')).join(''))) { for (const k of Object.keys(this.s.fs)) if (k.startsWith(p + '/')) delete this.s.fs[k]; this.s.dirs = this.s.dirs.filter((d) => d !== p && !d.startsWith(p + '/')); }
            else fail(`rm: cannot remove '${f}': ${this.isDir(p) ? 'Is a directory' : 'No such file or directory'}`);
          }
          return T('');
        }
        case 'cp': {
          const [src, dst] = rest.filter((x) => !x.startsWith('-'));
          if (!src || !dst) fail('cp: missing file operand');
          const c = this.read(src);
          let d = this.abs(dst);
          if (this.isDir(d)) d += '/' + src.split('/').pop();
          this.s.fs[d] = c; return T('');
        }
        case 'vi': case 'vim': case 'nano': case 'edit': case 'gedit': {
          if (!rest[0]) fail(`${cmd}: indique un fichier`);
          const p = this.abs(rest[0]);
          const dir = p.slice(0, p.lastIndexOf('/'));
          if (!this.isDir(dir)) fail(`${cmd}: ${dir}: No such file or directory`);
          return { text: '', edit: { path: p, content: this.isFile(p) ? this.s.fs[p] : '' } };
        }
        case 'grep': {
          const a = parseArgs(rest);
          const pat = a.pos[0];
          if (pat === undefined) fail('Usage: grep [OPTION]... PATTERNS [FILE]...');
          const src = a.pos[1] ? this.read(a.pos[1]) : (stdin && stdin.text) || '';
          let re; try { re = new RegExp(pat, a.has('-i') ? 'i' : ''); } catch (e) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); }
          return T(src.split('\n').filter((l) => re.test(l) !== a.has('-v')).join('\n'));
        }
        case 'head': case 'tail': {
          const a = parseArgs(rest);
          const n = parseInt(a.get('-n') || (a.pos[0] && /^-?\d+$/.test(a.pos[0]) ? a.pos.shift() : 10), 10);
          const src = a.pos[0] ? this.read(a.pos[0]) : (stdin && stdin.text) || '';
          const ls = src.split('\n');
          return T((cmd === 'head' ? ls.slice(0, n) : ls.slice(-n)).join('\n'));
        }
        case 'wc': { const src = rest.find((x) => !x.startsWith('-')); const t = src ? this.read(src) : (stdin && stdin.text) || ''; return T(String(t.split('\n').filter(Boolean).length)); }
        case 'less': case 'more': return stdin || T(this.read(rest[0]));
        case 'base64': { const d = rest.includes('-d') || rest.includes('--decode'); const t = (stdin && stdin.text || '').trim(); return T(d ? unb64(t) : b64(t)); }
        case 'history': return T(this.s.hist.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`).join('\n'));
        case 'watch': {
          const sub = rest.filter((x, i) => !(x === '-n' || rest[i - 1] === '-n'));
          if (!sub.length) fail('watch: indique une commande');
          const r = this.run(sub, stdin);
          return T(`Every 2.0s: ${sub.join(' ')}\n\n${r.text}\n\n(simulateur : watch s'exécute une seule fois ; sur le vrai système, Ctrl+C pour quitter)`);
        }
        case 'git': return this.git(rest);
        case 'lab': if (this.track !== 'openshift') fail('bash: lab: command not found'); return this.lab(rest);
        case 'sleep': return T('');
        case 'exit': case 'logout': return T('(simulateur) Il n’y a nulle part où aller, reste réviser 😉');
        case 'tab': return T('');
        default:
          fail(`bash: ${cmd}: command not found\n(tape « help » pour la liste des commandes du simulateur)`);
      }
    }

    git(args) {
      const sub = args[0];
      const T = (text) => ({ text });
      if (sub === 'clone') {
        const a = parseArgs(args.slice(1));
        const url = a.pos[0];
        const src = Object.entries(LABDATA.repos).find(([, r]) => r.url === url || r.url === url + '.git');
        if (!src) fail(`Cloning into '${(url || '').split('/').pop().replace(/\.git$/, '')}'...\nfatal: repository '${url}' not found (le simulateur ne connaît que les dépôts des exercices)`);
        const name = a.pos[1] || url.split('/').pop().replace(/\.git$/, '');
        const dest = this.abs(name);
        if (this.isDir(dest)) fail(`fatal: destination path '${name}' already exists and is not an empty directory.`);
        const ver = a.get('-b') || src[1].initial;
        if (!src[1].versions.includes(ver)) fail(`fatal: Remote branch ${ver} not found in upstream origin`);
        this.cloneRepo(dest, src[0], ver);
        return T(`Cloning into '${name}'...\nremote: Enumerating objects: 24, done.\nReceiving objects: 100% (24/24), done.`);
      }
      const repo = this.repoOf(this.s.cwd);
      if (!repo) fail('fatal: not a git repository (or any of the parent directories): .git');
      const R = this.s.repos[repo];
      const def = LABDATA.repos[R.src];
      switch (sub) {
        case 'checkout': case 'switch': {
          const v = args.filter((x) => !x.startsWith('-'))[1];
          if (!def.versions.includes(v)) fail(`error: pathspec '${v}' did not match any file(s) known to git\n(branches disponibles : ${def.versions.join(', ')})`);
          if (v === R.ver) return T(`Already on '${v}'`);
          this.cloneRepo(repo, R.src, v);
          return T(`branch '${v}' set up to track 'origin/${v}'.\nSwitched to a new branch '${v}'`);
        }
        case 'branch': return T(def.versions.map((v) => (v === R.ver ? '* ' : '  ') + v).join('\n') + (args.includes('-a') ? '\n' + def.versions.map((v) => '  remotes/origin/' + v).join('\n') : ''));
        case 'status': return T(`On branch ${R.ver}\nYour branch is up to date with 'origin/${R.ver}'.\n\nnothing to commit, working tree clean`);
        case 'log': {
          const idx = def.versions.indexOf(R.ver);
          return T(def.versions.slice(0, idx + 1).reverse().map((v, i) => `${hashStr(v, 7)} ${i === 0 ? `(HEAD -> ${v}, origin/${v}) ` : ''}${v === def.versions[0] ? 'Initial version' : 'Release ' + v}`).join('\n'));
        }
        case 'show': case 'diff': {
          const idx = def.versions.indexOf(R.ver);
          if (idx === 0) return T(`commit ${[0,1,2,3].map((i) => hashStr(R.ver + i, 10)).join('')}\n\n    Initial version`);
          const prev = def.files(def.versions[idx - 1]), cur = def.files(R.ver);
          let out = `commit ${[0,1,2,3].map((i) => hashStr(R.ver + i, 10)).join('')} (HEAD -> ${R.ver})\n\n    Release ${R.ver}\n`;
          for (const f of Object.keys(cur)) {
            if (prev[f] === cur[f]) continue;
            const d = lineDiff(prev[f] || '', cur[f]);
            out += `\ndiff --git a/${f} b/${f}\n--- a/${f}\n+++ b/${f}\n${d.replace(/^([+-]) /gm, '$1').replace(/^  /gm, ' ')}\n`;
          }
          return T(out);
        }
        case 'pull': case 'fetch': return T('Already up to date.');
        default: fail(`git ${sub} : non géré par le simulateur (checkout, branch, log, show, status, clone)`);
      }
    }

    lab(args) {
      const [act, ex] = args;
      if (act === 'status') return { text: 'Simulateur : aucun exercice réel. Utilise les missions (bouton 🎯).' };
      if (!['start', 'finish', 'grade'].includes(act) || !ex) fail('Usage: lab start|grade|finish <exercice>');
      if (act === 'finish') {
        for (const n of Object.keys(this.s.projects)) if (n.startsWith(ex)) delete this.s.projects[n];
        if (this.s.project && !this.ns(this.s.project)) this.s.project = null;
        return { text: `Finishing lab.\n\n · Deleting project ${ex} ............................... SUCCESS\n\nFinish lab completed.` };
      }
      if (act === 'grade') return { text: `Grading lab.\n\n(simulateur : pour la notation, utilise les missions 🎯 qui vérifient automatiquement ton travail)` };
      return { text: `Starting lab.\n\n · Checking lab systems ......................... SUCCESS\n · Verifying the OpenShift cluster is available .. SUCCESS\n · Copying exercise files ........................ SUCCESS\n\nLab started.` };
    }

    /* ======================= oc ======================= */
    oc(args, stdin) {
      const sub = args[0];
      const a = parseArgs(args.slice(1));
      const T = (text, objects) => ({ text, objects });
      if (!sub || sub === 'help' || a.has('-h', '--help')) return T(OC_HELP);
      if (sub === 'version') return T('Client Version: 4.22.0\nKustomize Version: v5.5.0\nServer Version: 4.22.0\nKubernetes Version: v1.35.2');
      if (sub === 'login') {
        const u = a.get('-u'), p = a.get('-P') || a.get('-p');
        const server = a.pos[0] || API;
        if (!/api\.lab\.example\.com:6443/.test(server)) fail(`error: dial tcp: lookup ${server.replace(/^https?:\/\//, '')}: no such host`);
        if (!u) fail('error: le simulateur a besoin de -u <utilisateur> -p <mot de passe>');
        if (USERS[u] !== p) fail('Login failed (401 Unauthorized)\nVerify you have provided the correct credentials.');
        this.s.user = u;
        const mine = Object.keys(this.s.projects).filter((n) => this.canAccess(n) && !this.ns(n).system);
        if (this.s.project && !this.canAccess(this.s.project)) this.s.project = null;
        if (!this.s.project && mine.length) this.s.project = mine[0];
        let out = 'Login successful.\n\n';
        out += mine.length ? `You have access to the following projects and can switch between them with 'oc project <projectname>':\n\n${mine.map((n) => (n === this.s.project ? '  * ' : '    ') + n).join('\n')}\n\nUsing project "${this.s.project}".` : "You don't have any projects. You can try to create a new project, by running\n\n    oc new-project <projectname>";
        return T(out);
      }
      if (sub === 'kustomize') { const d = this.abs(a.pos[0] || '.'); const objs = this.kustomize(d); return T(YAML.dumpAll(objs), objs); }
      if (sub === 'logout') { const u = this.s.user; this.needLogin(); this.s.user = null; return T(`Logged "${u}" out on "${API}"`); }
      this.needLogin();
      switch (sub) {
        case 'whoami':
          if (a.has('--show-server')) return T(API);
          if (a.has('--show-console')) return T('https://console-openshift-console.apps.lab.example.com');
          if (a.has('-t', '--show-token')) return T('sha256~' + rnd(43, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'));
          return T(this.s.user);
        case 'project': {
          if (!a.pos[0]) { if (!this.s.project) fail('error: no project has been set'); return T(a.has('-q') ? this.s.project : `Using project "${this.s.project}" on server "${API}".`); }
          const n = a.pos[0];
          if (!this.ns(n) || (!this.canAccess(n) && n !== 'openshift')) fail(`error: You are not a member of project "${n}".\nYou have one of the following projects available: ${this.myProjects().join(', ') || '(aucun)'}`);
          this.s.project = n;
          return T(`Now using project "${n}" on server "${API}".`);
        }
        case 'projects': {
          const ps = this.myProjects();
          if (!ps.length) return T("You don't have any projects. You can try to create a new project, by running\n\n    oc new-project <projectname>");
          return T(`You have access to the following projects and can switch between them with ' project <projectname>':\n\n${ps.map((n) => (n === this.s.project ? '  * ' : '    ') + n).join('\n')}\n\nUsing project "${this.s.project}" on server "${API}".`);
        }
        case 'new-project': {
          const n = a.pos[0];
          if (!n) fail('error: must have exactly one argument');
          if (!/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(n)) fail(`error: The ProjectRequest "${n}" is invalid: metadata.name: Invalid value: "${n}": a lowercase RFC 1123 label must consist of lower case alphanumeric characters or '-'`);
          if (this.ns(n)) fail(`Error from server (AlreadyExists): project.project.openshift.io "${n}" already exists`);
          this.s.projects[n] = { requester: this.s.user, created: Date.now(), objs: {}, pods: [], rs: {}, display: a.get('--display-name') || '', desc: a.get('--description') || '' };
          this.s.project = n;
          return T(`Now using project "${n}" on server "${API}".\n\nYou can add applications to this project with the 'new-app' command. For example, try:\n\n    oc new-app rails-postgresql-example\n\nto build a new example application in Ruby. Or use kubectl to deploy a simple Kubernetes application:\n\n    kubectl create deployment hello-node --image=registry.k8s.io/e2e-test-images/agnhost:2.43 -- /agnhost serve-hostname`);
        }
        case 'get': return this.ocGet(a);
        case 'describe': return this.ocDescribe(a);
        case 'explain': return this.ocExplain(a);
        case 'create': return this.ocCreate(a, stdin, args.slice(1));
        case 'apply': return this.ocApply(a, stdin);
        case 'diff': return this.ocDiff(a, stdin);
        case 'delete': return this.ocDelete(a, stdin);
        case 'patch': return this.ocPatch(a);
        case 'set': return this.ocSet(a);
        case 'scale': return this.ocScale(a);
        case 'rollout': return this.ocRollout(a);
        case 'process': return this.ocProcess(a, stdin);
        case 'new-app': return this.ocNewApp(a);
        case 'extract': return this.ocExtract(a);
        case 'logs': {
          const n = this.targetNs(a, 'get', 'pods');
          let name = a.pos[0] || ''; name = name.replace(/^(pod|pods|deployment|deploy)\//, '');
          const pod = this.ns(n).pods.find((p) => p.name === name || p.owner === name);
          if (!pod) fail(`Error from server (NotFound): pods "${name}" not found`);
          const st = this.podStatus(n, pod).st;
          if (st === 'CrashLoopBackOff' || st === 'Error') return T('Connecting to database...\nFATAL: password authentication failed for user "' + (this.dbUser(n) || 'user') + '"\nError: cannot connect to database, exiting');
          return T(`Starting ${pod.owner}...\nListening on :8080\n(simulateur : journaux fictifs)`);
        }
        case 'status': {
          const n = this.targetNs(a);
          const p = this.ns(n);
          const lines = [`In project ${n} on server ${API}`, ''];
          for (const r of this.objsOf(n, 'Route')) lines.push(`https://${r.spec.host} to pod port ${(r.spec.port || {}).targetPort || '8080'}`);
          for (const d of [...this.objsOf(n, 'Deployment'), ...this.objsOf(n, 'DeploymentConfig')]) { const pods = p.pods.filter((x) => x.owner === d.metadata.name); lines.push(`  ${d.kind.toLowerCase()}/${d.metadata.name} deploys ${pods[0] ? pods[0].image : ''}`, `    ${pods.length} pod(s)`); }
          return T(lines.join('\n'));
        }
        case 'expose': fail('oc expose : sera ajouté au simulateur avec les chapitres réseau.');
        case 'adm': case 'policy': fail(`oc ${sub} : sera ajouté au simulateur avec les chapitres correspondants.`);
        default: fail(`error: unknown command "${sub}" for "oc"\n(le simulateur gère : login, whoami, project(s), new-project, get, describe, explain, create, apply, diff, delete, patch, set env, scale, rollout, kustomize, process, new-app, extract, logs, status)`);
      }
    }
    dbUser(n) {
      const s = this.objsOf(n, 'Secret').find((x) => x.data && (x.data.DB_USER || x.data['database-user']));
      return s ? unb64(s.data.DB_USER || s.data['database-user']) : null;
    }
    myProjects() { return Object.keys(this.s.projects).filter((n) => this.canAccess(n) && !this.ns(n).system).sort(); }

    /* ---------- get ---------- */
    resolveKinds(spec) {
      if (spec === 'all') return ['Pod', 'Service', 'Deployment', 'DeploymentConfig', 'ReplicaSet', 'Route'];
      return spec.split(',').map((k) => { const K = KINDS[k.toLowerCase()]; if (!K) fail(`error: the server doesn't have a resource type "${k}"`); return K; });
    }
    listKind(n, K) {
      const p = this.ns(n);
      if (K === 'Pod') return p.pods.map((pod) => this.podObj(n, pod));
      if (K === 'ReplicaSet') {
        const out = [];
        for (const [owner, list] of Object.entries(p.rs)) {
          const wl = this.getObj(n, 'Deployment', owner);
          if (!wl) continue;
          for (const r of list) out.push({ apiVersion: 'apps/v1', kind: 'ReplicaSet', metadata: { name: r.name, namespace: n, creationTimestamp: new Date(r.created).toISOString(), labels: clone(r.template.metadata && r.template.metadata.labels) }, spec: { replicas: r.active ? (wl.spec.replicas ?? 1) : 0 }, __owner: owner });
        }
        return out;
      }
      if (K === 'Project') return this.myProjects().map((x) => ({ kind: 'Project', metadata: { name: x }, __disp: this.ns(x).display }));
      return this.objsOf(n, K).map(clone);
    }
    podObj(n, pod) {
      const wl = this.getObj(n, pod.ownerKind, pod.owner);
      const st = this.podStatus(n, pod);
      return { apiVersion: 'v1', kind: 'Pod', metadata: { name: pod.name, namespace: n, labels: pod.labels, creationTimestamp: new Date(pod.created).toISOString() }, spec: wl ? clone(wl.spec.template.spec) : {}, status: { phase: st.st === 'Running' ? 'Running' : st.st === 'ContainerCreating' ? 'Pending' : 'Running', containerStatuses: [{ ready: st.ready === '1/1', state: st.st }] }, __pod: pod, __st: st };
    }
    selectorMatch(o, sel) {
      if (!sel) return true;
      return sel.split(',').every((c) => { const [k, v] = c.split('='); return ((o.metadata.labels || {})[k]) === v; });
    }
    ocGet(a) {
      if (!a.pos[0]) fail('You must specify the type of resource to get. Use "oc api-resources" for a complete list of supported resources.\n\nerror: Required resource not specified.');
      let spec = a.pos[0], names = a.pos.slice(1);
      if (spec.includes('/')) { const [k, nm] = spec.split('/'); spec = k; names = [nm]; }
      const kinds = this.resolveKinds(spec);
      const out = a.get('-o');
      const multi = kinds.length > 1 || spec === 'all';
      let nss;
      if (kinds[0] === 'Project') nss = [null];
      else if (a.has('-A')) { if (this.s.user !== 'admin') fail(`Error from server (Forbidden): ${PLURAL[kinds[0]]} is forbidden: User "${this.s.user}" cannot list resource "${PLURAL[kinds[0]].split('.')[0]}" in API group "" at the cluster scope`); nss = Object.keys(this.s.projects); }
      else nss = [this.targetNs(a, names.length ? 'get' : 'list', PLURAL[kinds[0]])];
      const blocks = [];
      const objs = [];
      let warn = '';
      for (const K of kinds) {
        let list = [];
        for (const n of nss) list.push(...this.listKind(n, K).map((o) => Object.assign(o, { __ns: n })));
        list = list.filter((o) => this.selectorMatch(o, a.get('-l')));
        if (names.length) {
          const found = list.filter((o) => names.includes(o.metadata.name));
          for (const nm of names) if (!found.some((o) => o.metadata.name === nm)) fail(`Error from server (NotFound): ${PLURAL[K]} "${nm}" not found`);
          list = found;
        }
        if (K === 'DeploymentConfig' && spec === 'all' && this.s.user) warn = 'Warning: apps.openshift.io/v1 DeploymentConfig is deprecated in v4.14+, unavailable no sooner than v6.0+\n';
        if (!list.length) continue;
        objs.push(...list);
        if (!out || out === 'wide') blocks.push(this.renderTable(K, list, multi, a.has('-A')));
      }
      const clean = (o) => { const c = clone(o); for (const k of Object.keys(c)) if (k.startsWith('__')) delete c[k]; if (c.metadata && c.metadata.annotations) { delete c.metadata.annotations['sim.ex280/depends-on']; if (!Object.keys(c.metadata.annotations).length) delete c.metadata.annotations; } return c; };
      if (out === 'yaml' || out === 'json') {
        const data = objs.length === 1 && names.length ? clean(objs[0]) : { apiVersion: 'v1', items: objs.map(clean), kind: 'List', metadata: { resourceVersion: '' } };
        return { text: out === 'yaml' ? YAML.dump(data) : JSON.stringify(data, null, 4), objects: objs.map(clean) };
      }
      if (out === 'name') return { text: objs.map((o) => `${REFNAME[o.kind]}/${o.metadata.name}`).join('\n') };
      if (out && out.startsWith('jsonpath')) {
        const expr = out.replace(/^jsonpath=?/, '');
        const target = objs.length === 1 && names.length ? clean(objs[0]) : { items: objs.map(clean) };
        return { text: jsonpath(target, expr) };
      }
      if (out && out !== 'wide') fail(`error: unable to match a printer suitable for the output format "${out}"`);
      if (!blocks.length) return { text: warn + (nss[0] ? `No resources found in ${nss[0]} namespace.` : 'No resources found') };
      return { text: warn + blocks.join('\n\n') };
    }
    renderTable(K, list, prefix, showNs) {
      const nm = (o) => (prefix ? `${REFNAME[K]}/` : '') + o.metadata.name;
      const ag = (o) => age(Date.parse(o.metadata.creationTimestamp) || Date.now());
      let head, rows;
      switch (K) {
        case 'Pod': head = ['NAME', 'READY', 'STATUS', 'RESTARTS', 'AGE']; rows = list.map((o) => [nm(o), o.__st.ready, o.__st.st, o.__st.restarts, ag(o)]); break;
        case 'Deployment': head = ['NAME', 'READY', 'UP-TO-DATE', 'AVAILABLE', 'AGE']; rows = list.map((o) => { const pods = this.ns(o.__ns).pods.filter((p) => p.owner === o.metadata.name); const ok = pods.filter((p) => this.podStatus(o.__ns, p).st === 'Running').length; return [nm(o), `${ok}/${o.spec.replicas ?? 1}`, pods.length, ok, ag(o)]; }); break;
        case 'DeploymentConfig': head = ['NAME', 'REVISION', 'DESIRED', 'CURRENT', 'TRIGGERED BY']; rows = list.map((o) => [nm(o), (this.ns(o.__ns).rs[o.metadata.name] || []).length, o.spec.replicas ?? 1, this.ns(o.__ns).pods.filter((p) => p.owner === o.metadata.name).length, 'config']); break;
        case 'ReplicaSet': head = ['NAME', 'DESIRED', 'CURRENT', 'READY', 'AGE']; rows = list.map((o) => [nm(o), o.spec.replicas, o.spec.replicas, this.ns(o.__ns).pods.filter((p) => p.rs === o.metadata.name && this.podStatus(o.__ns, p).st === 'Running').length, ag(o)]); break;
        case 'Service': head = ['NAME', 'TYPE', 'CLUSTER-IP', 'EXTERNAL-IP', 'PORT(S)', 'AGE']; rows = list.map((o) => [nm(o), o.spec.type, o.spec.clusterIP, '<none>', (o.spec.ports || []).map((p) => `${p.port}/${p.protocol || 'TCP'}`).join(','), ag(o)]); break;
        case 'Route': head = ['NAME', 'HOST/PORT', 'PATH', 'SERVICES', 'PORT', 'TERMINATION', 'WILDCARD']; rows = list.map((o) => [nm(o), o.spec.host, o.spec.path || '', o.spec.to.name, (o.spec.port || {}).targetPort || '<all>', (o.spec.tls || {}).termination || '', 'None']); break;
        case 'ConfigMap': head = ['NAME', 'DATA', 'AGE']; rows = list.map((o) => [nm(o), Object.keys(o.data || {}).length, ag(o)]); break;
        case 'Secret': head = ['NAME', 'TYPE', 'DATA', 'AGE']; rows = list.map((o) => [nm(o), o.type, Object.keys(o.data || {}).length, ag(o)]); break;
        case 'Template': head = ['NAME', 'DESCRIPTION', 'PARAMETERS', 'OBJECTS']; rows = list.map((o) => { const ps = o.parameters || []; const blank = ps.filter((p) => !p.value && !p.generate).length; const gen = ps.filter((p) => p.generate).length; const d = ((o.metadata.annotations || {}).description || '').slice(0, 45); return [nm(o), d + (d.length >= 45 ? '...' : ''), `${ps.length} (${gen ? gen + ' generated' : blank + ' blank'})`, (o.objects || []).length]; }); break;
        case 'Project': head = ['NAME', 'DISPLAY NAME', 'STATUS']; rows = list.map((o) => [o.metadata.name, o.__disp || '', 'Active']); break;
        default: head = ['NAME']; rows = list.map((o) => [nm(o)]);
      }
      if (showNs) { head = ['NAMESPACE', ...head]; rows = rows.map((r, i) => [list[i].__ns, ...r]); }
      return table(rows, head);
    }

    /* ---------- describe ---------- */
    ocDescribe(a) {
      let [spec, name] = a.pos;
      if (!spec) fail('error: You must specify the type of resource to describe.');
      if (spec.includes('/')) [spec, name] = spec.split('/');
      const K = this.resolveKinds(spec)[0];
      const n = this.targetNs(a, 'get', PLURAL[K]);
      const list = this.listKind(n, K).filter((o) => !name || o.metadata.name === name || (K === 'Pod' && o.metadata.name.startsWith(name)));
      if (!list.length) fail(`Error from server (NotFound): ${PLURAL[K]} "${name}" not found`);
      return { text: list.map((o) => this.describeOne(n, o)).join('\n\n') };
    }
    describeOne(n, o) {
      const L = (m) => Object.entries(m || {}).map(([k, v]) => `${k}=${v}`).join('\n              ') || '<none>';
      if (o.kind === 'Template') {
        const ps = (o.parameters || []).map((p) => `    Name:\t\t${p.name}\n    Display Name:\t${p.displayName || ''}\n    Description:\t${p.description || ''}\n    Required:\t\t${!!p.required}\n` + (p.generate ? `    Generated:\t\t${p.generate}\n    From:\t\t${p.from}\n` : `    Value:\t\t${p.value ?? '<none>'}\n`)).join('\n');
        return `Name:\t\t${o.metadata.name}\nNamespace:\t${n}\nCreated:\t${age(Date.parse(o.metadata.creationTimestamp))} ago\nLabels:\t\t${L(o.metadata.labels)}\nDescription:\t${(o.metadata.annotations || {}).description || ''}\nAnnotations:\ticonClass=${(o.metadata.annotations || {}).iconClass || ''}\n\nParameters:\n${ps}\nObject Labels:\t${L(o.labels)}\n\nMessage:\t${o.message || ''}\n\nObjects:\n${(o.objects || []).map((x) => `    ${(x.kind || '?').padEnd(30)}${(x.metadata || {}).name || ''}`).join('\n')}`;
      }
      if (o.kind === 'Pod') {
        const c = (o.spec.containers || [])[0] || {};
        return `Name:         ${o.metadata.name}\nNamespace:    ${n}\nNode:         master01/192.168.50.10\nLabels:       ${L(o.metadata.labels)}\nStatus:       ${o.__st.st === 'Running' ? 'Running' : 'Running'}\nControlled By:  ReplicaSet/${o.__pod.rs}\nContainers:\n  ${c.name}:\n    Image:          ${c.image}\n    State:          ${o.__st.st === 'Running' ? 'Running' : 'Waiting\n      Reason:       ' + o.__st.st}\n    Ready:          ${o.__st.ready === '1/1'}\n    Restart Count:  ${String(o.__st.restarts).split(' ')[0]}\n    Environment Variables from:\n${(c.envFrom || []).map((e) => `      ${(e.configMapRef || e.secretRef).name}  ${e.configMapRef ? 'ConfigMap' : 'Secret'}  Optional: false`).join('\n') || '      <none>'}\nEvents:  <simulateur>`;
      }
      if (WORKLOAD(o.kind)) {
        const c = o.spec.template.spec.containers || [];
        const pods = this.ns(n).pods.filter((p) => p.owner === o.metadata.name);
        return `Name:                   ${o.metadata.name}\nNamespace:              ${n}\nCreationTimestamp:      ${o.metadata.creationTimestamp}\nLabels:                 ${L(o.metadata.labels)}\nAnnotations:            ${Object.entries(o.metadata.annotations || {}).filter(([k]) => !k.includes('last-applied')).map(([k, v]) => `${k}: ${v}`).join('\n                        ') || '<none>'}\nSelector:               ${L((o.spec.selector || {}).matchLabels || o.spec.selector)}\nReplicas:               ${o.spec.replicas ?? 1} desired | ${pods.length} updated | ${pods.length} total\nStrategyType:           RollingUpdate\nPod Template:\n  Labels:  ${L((o.spec.template.metadata || {}).labels)}\n  Containers:\n${c.map((x) => `   ${x.name}:\n    Image:      ${x.image}\n    Port:       ${((x.ports || [])[0] || {}).containerPort || '<none>'}/TCP\n    Environment Variables from:\n${(x.envFrom || []).map((e) => `      ${(e.configMapRef || e.secretRef).name}  ${e.configMapRef ? 'ConfigMap' : 'Secret'}`).join('\n') || '      <none>'}\n    Environment:\n${(x.env || []).map((e) => `      ${e.name}:  ${e.value !== undefined ? e.value : e.valueFrom ? `<set to the key '${(e.valueFrom.secretKeyRef || e.valueFrom.configMapKeyRef || {}).key}' in ${e.valueFrom.secretKeyRef ? 'secret' : 'config map'} '${(e.valueFrom.secretKeyRef || e.valueFrom.configMapKeyRef || {}).name}'>` : ''}`).join('\n') || '      <none>'}`).join('\n')}\n  Volumes:   ${(o.spec.template.spec.volumes || []).map((v) => v.name).join(', ') || '<none>'}`;
      }
      if (o.kind === 'Secret') return `Name:         ${o.metadata.name}\nNamespace:    ${n}\nLabels:       ${L(o.metadata.labels)}\n\nType:  ${o.type}\n\nData\n====\n${Object.entries(o.data || {}).map(([k, v]) => `${k}:  ${unb64(v).length} bytes`).join('\n')}`;
      if (o.kind === 'ConfigMap') return `Name:         ${o.metadata.name}\nNamespace:    ${n}\nLabels:       ${L(o.metadata.labels)}\n\nData\n====\n${Object.entries(o.data || {}).map(([k, v]) => `${k}:\n----\n${v}`).join('\n\n')}`;
      const c = clone(o); for (const k of Object.keys(c)) if (k.startsWith('__')) delete c[k];
      return YAML.dump(c);
    }

    ocExplain(a) {
      const key = (a.pos[0] || '').toLowerCase().replace(/^deployments?\b/, 'deployment').replace(/^(svc|services)\b/, 'service').replace(/^routes\b/, 'route').replace(/^(cm|configmaps)\b/, 'configmap').replace(/^(secrets)\b/, 'secret').replace(/^(pods|po)\b/, 'pod').replace(/^templates\b/, 'template');
      if (!key) fail('error: You must specify the type of resource to explain.');
      const e = EXPLAIN[key];
      if (!e) {
        const root = key.split('.')[0];
        if (!EXPLAIN[root]) fail(`error: the server doesn't have a resource type "${root}"`);
        return { text: `GROUP:      ${EXPLAIN[root][1].includes('/') ? EXPLAIN[root][1].split('/')[0] : ''}\nKIND:       ${EXPLAIN[root][0]}\n\nFIELD: ${key.split('.').pop()}\n\n(simulateur : description non disponible pour ce champ précis. Sur un vrai cluster, oc explain ${key} affiche la documentation complète.)` };
      }
      const [kind, ver, desc, fields] = e;
      const isField = key.includes('.');
      return { text: `${ver.includes('/') ? 'GROUP:      ' + ver.split('/')[0] + '\n' : ''}KIND:       ${kind}\nVERSION:    ${ver.split('/').pop()}\n\n${isField ? 'FIELD: ' + key.split('.').pop() + '\n\n' : ''}DESCRIPTION:\n    ${desc}\n${fields.length ? '\nFIELDS:\n' + fields.map((f) => '  ' + f.replace('\t', '\t')).join('\n') : ''}` };
    }

    /* ---------- create ---------- */
    ocCreate(a, stdin) {
      const what = a.pos[0];
      const dry = a.get('--dry-run');
      const out = a.get('-o');
      const emit = (objs, verb) => {
        if (dry === 'client' || (out && dry)) {
          if (out === 'yaml') return { text: YAML.dumpAll(objs), objects: objs };
          if (out === 'json') return { text: JSON.stringify(objs.length === 1 ? objs[0] : { kind: 'List', items: objs }, null, 2), objects: objs };
          return { text: objs.map((o) => `${REFNAME[o.kind] || o.kind.toLowerCase()}/${o.metadata.name} ${verb} (dry run)`).join('\n'), objects: objs };
        }
        const lines = [];
        for (const o of objs) {
          const n = this.nsFor(o, a);
          const x = this.normalize(o, n);
          if (this.getObj(n, x.kind, x.metadata.name)) fail(`Error from server (AlreadyExists): ${PLURAL[x.kind]} "${x.metadata.name}" already exists`);
          if (dry === 'server') { lines.push(`${REFNAME[x.kind]}/${x.metadata.name} ${verb} (server dry run)`); continue; }
          this.store(n, x, a.has('--save-config') ? { lastApplied: this.comparable(x) } : {});
          lines.push(`${REFNAME[x.kind]}/${x.metadata.name} ${verb}`);
        }
        return { text: out === 'yaml' ? YAML.dumpAll(objs) : lines.join('\n'), objects: objs };
      };
      if (a.has('-f') || a.has('-k')) return emit(this.loadObjs(a, stdin), 'created');
      if (what === 'deployment' || what === 'deploy') {
        const name = a.pos[1];
        const img = a.get('--image');
        if (!name) fail('error: exactly one NAME is required, got 0');
        if (!img) fail('error: required flag(s) "image" not set');
        const c = { image: img, name: img.split('/').pop().split(':')[0].split('@')[0], resources: {} };
        if (a.get('--port')) c.ports = [{ containerPort: parseInt(a.get('--port'), 10) }];
        const o = { apiVersion: 'apps/v1', kind: 'Deployment', metadata: { creationTimestamp: null, labels: { app: name }, name }, spec: { replicas: parseInt(a.get('--replicas') || '1', 10), selector: { matchLabels: { app: name } }, strategy: {}, template: { metadata: { creationTimestamp: null, labels: { app: name } }, spec: { containers: [c] } } }, status: {} };
        if (a.has('--save-config') && dry === 'client') o.metadata.annotations = { 'kubectl.kubernetes.io/last-applied-configuration': JSON.stringify({ kind: 'Deployment', apiVersion: 'apps/v1', metadata: { name, labels: { app: name } }, spec: o.spec }) + '\n' };
        return emit([o], 'created');
      }
      if (what === 'configmap' || what === 'cm' || (what === 'secret' && a.pos[1] === 'generic')) {
        const isSecret = what === 'secret';
        const name = isSecret ? a.pos[2] : a.pos[1];
        if (!name) fail('error: exactly one NAME is required, got 0');
        const data = {};
        for (const l of a.all('--from-literal')) { const i = l.indexOf('='); data[l.slice(0, i)] = l.slice(i + 1); }
        for (const f of a.all('--from-file')) { const [k, p] = f.includes('=') ? f.split('=') : [f.split('/').pop(), f]; data[k] = this.read(p); }
        for (const f of a.all('--from-env-file')) for (const line of this.read(f).split('\n')) { if (!line.includes('=')) continue; const i = line.indexOf('='); data[line.slice(0, i)] = line.slice(i + 1); }
        const o = isSecret ? { apiVersion: 'v1', kind: 'Secret', metadata: { creationTimestamp: null, name }, type: 'Opaque', data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, b64(v)])) } : { apiVersion: 'v1', kind: 'ConfigMap', metadata: { creationTimestamp: null, name }, data };
        return emit([o], 'created');
      }
      fail(`error: le simulateur gère : oc create deployment, oc create configmap, oc create secret generic, oc create -f`);
    }

    /* ---------- apply ---------- */
    ocApply(a, stdin) {
      const objs = this.loadObjs(a, stdin);
      const dry = a.get('--dry-run');
      const lines = [];
      if (dry === 'client') return { text: objs.map((o) => `${REFNAME[o.kind] || o.kind}/${o.metadata.name} configured (dry run)`).join('\n') };
      for (const o of objs) {
        const n = this.nsFor(o, a);
        const old = this.getObj(n, o.kind, o.metadata.name);
        const x = this.fillDefaults(this.normalize(o, n), old);
        let verb;
        if (!old) verb = 'created';
        else verb = deepEq(this.comparable(old), this.comparable(x)) ? 'unchanged' : 'configured';
        if (dry === 'server') { lines.push(`${REFNAME[x.kind]}/${x.metadata.name} ${verb} (server dry run)`); continue; }
        if (verb !== 'unchanged') {
          // champs supprimés : on remplace la config par celle du manifeste (simplification de la fusion 3 voies)
          if (old && !old.metadata.annotations?.['kubectl.kubernetes.io/last-applied-configuration']) lines.push(`Warning: resource ${PLURAL[x.kind]}/${x.metadata.name} is missing the kubectl.kubernetes.io/last-applied-configuration annotation which is required by oc apply. oc apply should only be used on resources created declaratively by either oc create --save-config or oc apply. The missing annotation will be patched automatically.`);
          this.store(n, x, { lastApplied: this.comparable(x) });
        }
        lines.push(`${REFNAME[x.kind]}/${x.metadata.name} ${verb}`);
      }
      return { text: lines.join('\n') };
    }

    /* ---------- diff ---------- */
    ocDiff(a, stdin) {
      const objs = this.loadObjs(a, stdin);
      const parts = [];
      const id = rnd(10, '0123456789');
      for (const o of objs) {
        const n = this.nsFor(o, a);
        const old = this.getObj(n, o.kind, o.metadata.name);
        const x = this.fillDefaults(this.normalize(o, n), old);
        const view = (obj, gen) => {
          const c = this.comparable(obj);
          if (gen !== undefined) c.metadata = Object.assign({ generation: gen }, c.metadata);
          if (c.kind === 'Secret') c.data = Object.fromEntries(Object.keys(c.data || {}).map((k) => [k, '***']));
          return c;
        };
        let before = '', after;
        if (old) {
          const g = old.metadata.generation;
          const specChanged = WORKLOAD(x.kind) && !deepEq(old.spec, x.spec);
          const bv = view(old, g), av = view(x, g !== undefined ? (specChanged ? g + 1 : g) : undefined);
          if (x.kind === 'Secret') for (const k of Object.keys(x.data || {})) if ((old.data || {})[k] !== x.data[k] && (old.data || {})[k] !== undefined) { bv.data[k] = '*** (before)'; av.data[k] = '*** (after)'; }
          before = YAML.dump(bv); after = YAML.dump(av);
        } else after = YAML.dump(view(x));
        const d = lineDiff(before, after);
        if (!d) continue;
        const path = `${(x.apiVersion || 'v1').replace('/', '.')}.${x.kind}.${n}.${x.metadata.name}`;
        parts.push(`diff -u -N /tmp/LIVE-${id}/${path} /tmp/MERGED-${id}/${path}\n--- /tmp/LIVE-${id}/${path}\n+++ /tmp/MERGED-${id}/${path}\n${d.replace(/^([+-]) /gm, '$1').replace(/^  /gm, ' ').replace(/^@@$/gm, '@@ ... @@')}`);
      }
      return { text: parts.join('\n') };
    }

    /* ---------- delete ---------- */
    ocDelete(a, stdin) {
      const lines = [];
      if (a.has('-f') || a.has('-k')) {
        for (const o of this.loadObjs(a, stdin)) {
          const n = o.metadata.namespace || a.get('-n') || this.s.project;
          if (!this.ns(n) || !this.getObj(n, o.kind, o.metadata.name)) { lines.push(`Error from server (NotFound): ${PLURAL[o.kind]} "${o.metadata.name}" not found`); continue; }
          this.removeObj(n, o.kind, o.metadata.name);
          lines.push(`${(REFNAME[o.kind] || o.kind).replace(/\.apps$/, '.apps')} "${o.metadata.name}" deleted`);
        }
        return { text: lines.join('\n') };
      }
      let [spec, ...names] = a.pos;
      if (!spec) fail('error: You must provide one or more resources by argument or filename.');
      if (spec.includes('/')) { const [k, nm] = spec.split('/'); spec = k; names = [nm]; }
      const kinds = this.resolveKinds(spec);
      if (kinds[0] === 'Project') {
        for (const nm of names) {
          if (!this.ns(nm) || !this.canAccess(nm)) fail(`Error from server (Forbidden): projects.project.openshift.io "${nm}" is forbidden: User "${this.s.user}" cannot delete resource "projects" in API group "project.openshift.io" in the namespace "${nm}"`);
          delete this.s.projects[nm];
          if (this.s.project === nm) this.s.project = null;
          lines.push(`project.project.openshift.io "${nm}" deleted`);
        }
        return { text: lines.join('\n') };
      }
      const n = this.targetNs(a, 'delete', PLURAL[kinds[0]]);
      for (const K of kinds) {
        let list = this.listKind(n, K).filter((o) => this.selectorMatch(o, a.get('-l')));
        if (!a.has('--all') && !a.get('-l')) {
          if (!names.length) fail('error: resource(s) were provided, but no name was specified');
          for (const nm of names) if (!list.some((o) => o.metadata.name === nm)) fail(`Error from server (NotFound): ${PLURAL[K]} "${nm}" not found`);
          list = list.filter((o) => names.includes(o.metadata.name));
        }
        for (const o of list) { this.removeObj(n, K, o.metadata.name); lines.push(`${REFNAME[K]} "${o.metadata.name}" deleted`); }
      }
      return { text: lines.join('\n') || 'No resources found' };
    }
    removeObj(n, K, name) {
      const p = this.ns(n);
      if (K === 'Pod') {
        const pod = p.pods.find((x) => x.name === name);
        p.pods = p.pods.filter((x) => x.name !== name);
        const wl = pod && this.getObj(n, pod.ownerKind, pod.owner);
        if (wl) this.makePod(n, wl, pod.rs); // le Deployment recrée un pod (config relue)
        return;
      }
      if (K === 'ReplicaSet') return;
      delete p.objs[K + '/' + name];
      if (WORKLOAD(K)) { p.pods = p.pods.filter((x) => x.owner !== name); delete p.rs[name]; }
    }

    /* ---------- patch / set / scale / rollout ---------- */
    wlFromArgs(a, verb) {
      let [spec, name] = a.pos;
      if (spec && spec.includes('/')) [spec, name] = spec.split('/');
      if (!spec || !name) fail(`error: you must specify a resource type and name (ex : deployment/hello)`);
      const K = this.resolveKinds(spec)[0];
      const n = this.targetNs(a, verb, PLURAL[K]);
      const o = this.getObj(n, K, name);
      if (!o) fail(`Error from server (NotFound): ${PLURAL[K]} "${name}" not found`);
      return { n, o, K };
    }
    ocPatch(a) {
      const { n, o, K } = this.wlFromArgs(a, 'patch');
      let body;
      const raw = a.get('-p') || (a.get('--patch-file') && this.read(a.get('--patch-file')));
      if (!raw) fail('error: must specify -p to patch');
      try { body = YAML.parseAll(raw)[0]; } catch (e) { fail('error: unable to parse "' + raw + '": ' + e.message); }
      if (body === undefined || body === null || typeof body !== 'object') fail(`error: unable to parse "${raw}": yaml: did not find expected node content`);
      const type = a.get('--type') || 'strategic';
      let x;
      if (type === 'json') x = jsonPatch(o, body);
      else if (type === 'merge') { const m = (t, p) => { if (p && typeof p === 'object' && !Array.isArray(p)) { const r = Object.assign({}, t); for (const k of Object.keys(p)) { if (p[k] === null) delete r[k]; else r[k] = m(r[k], p[k]); } return r; } return p; }; x = m(clone(o), body); }
      else x = strategicMerge(o, body);
      const ref = `${REFNAME[K]}/${o.metadata.name}`;
      if (deepEq(this.comparable(o), this.comparable(x))) return { text: `${ref} patched (no change)` };
      this.store(n, this.normalize(x, n));
      return { text: `${ref} patched` };
    }
    ocSet(a) {
      if (a.pos[0] !== 'env') fail('error: le simulateur gère seulement « oc set env »');
      a.pos.shift();
      const kv = a.pos.filter((p, i) => i > 0 && (p.includes('=') || p.endsWith('-')));
      if (a.pos[0] && !a.pos[0].includes('/')) a.pos.splice(0, 2, a.pos[0] + '/' + a.pos[1]);
      const { n, o, K } = this.wlFromArgs({ ...a, pos: [a.pos[0]] }, 'patch');
      const cs = o.spec.template.spec.containers;
      if (a.has('--list')) return { text: cs.map((c) => `# ${K.toLowerCase()}s/${o.metadata.name}, container ${c.name}\n` + (c.env || []).map((e) => `${e.name}=${e.value !== undefined ? e.value : '<from ref>'}`).join('\n')).join('\n') };
      const x = clone(o);
      for (const c of x.spec.template.spec.containers) {
        c.env = c.env || [];
        for (const p of kv) {
          if (p.endsWith('-') && !p.includes('=')) { c.env = c.env.filter((e) => e.name !== p.slice(0, -1)); continue; }
          const i = p.indexOf('=');
          const k = p.slice(0, i), v = p.slice(i + 1);
          const ex = c.env.find((e) => e.name === k);
          if (ex) { ex.value = v; delete ex.valueFrom; } else c.env.push({ name: k, value: v });
        }
        const from = a.get('--from');
        if (from) { const [fk, fn] = from.split('/'); c.envFrom = c.envFrom || []; c.envFrom.push(fk.startsWith('secret') ? { secretRef: { name: fn } } : { configMapRef: { name: fn } }); }
        if (!c.env.length) delete c.env;
      }
      this.store(n, this.normalize(x, n));
      return { text: `${REFNAME[K]}/${o.metadata.name} updated` };
    }
    ocScale(a) {
      const r = a.get('--replicas');
      if (r === undefined) fail('error: required flag(s) "replicas" not set');
      const { n, o, K } = this.wlFromArgs(a, 'patch');
      const x = clone(o); x.spec.replicas = parseInt(r, 10);
      this.store(n, this.normalize(x, n));
      return { text: `${REFNAME[K]}/${o.metadata.name} scaled` };
    }
    ocRollout(a) {
      const act = a.pos.shift();
      const { n, o, K } = this.wlFromArgs(a, 'patch');
      const ref = `${REFNAME[K]}/${o.metadata.name}`;
      const list = this.ns(n).rs[o.metadata.name] || [];
      switch (act) {
        case 'restart': {
          const x = clone(o);
          x.spec.template.metadata = x.spec.template.metadata || {};
          x.spec.template.metadata.annotations = Object.assign({}, x.spec.template.metadata.annotations, { 'kubectl.kubernetes.io/restartedAt': new Date().toISOString() });
          this.store(n, this.normalize(x, n));
          return { text: `${ref} restarted` };
        }
        case 'status': return { text: `Waiting for deployment "${o.metadata.name}" rollout to finish: 1 of ${o.spec.replicas ?? 1} updated replicas are available...\ndeployment "${o.metadata.name}" successfully rolled out` };
        case 'history': return { text: `${ref}\nREVISION  CHANGE-CAUSE\n${list.map((r) => `${String(r.rev).padEnd(10)}<none>`).join('\n')}` };
        case 'undo': {
          if (list.length < 2) fail(`error: no rollout history found for ${ref}`);
          const prev = list[list.length - 2];
          const x = clone(o); x.spec.template = clone(prev.template);
          this.store(n, this.normalize(x, n));
          return { text: `${ref} rolled back` };
        }
        default: fail('error: le simulateur gère : oc rollout restart|status|history|undo');
      }
    }

    /* ---------- templates ---------- */
    findTemplate(a, stdin, forProcess) {
      if (a.has('-f')) {
        const objs = this.loadObjs({ all: (k) => (k === '-f' ? a.all('-f') : []), has: (k) => k === '-f', get: () => undefined }, stdin);
        const t = objs.find((o) => o.kind === 'Template');
        if (!t) fail('error: no template found in file');
        return t;
      }
      const name = a.pos[0];
      if (!name) fail('error: Must pass a template name or -f');
      const n = a.get('-n') || this.s.project;
      const t = this.ns(n) && this.getObj(n, 'Template', name);
      if (!t) fail(`error: unable to locate any templates loaded in accessible projects with name "${name}"`);
      if (forProcess && !this.canAccess(n)) fail(`Error from server (Forbidden): processedtemplates.template.openshift.io is forbidden: User "${this.s.user}" cannot create resource "processedtemplates" in API group "template.openshift.io" in the namespace "${n}"\n\n💡 Il faut le droit d'écriture sur le namespace du template. Copie-le d'abord dans ton projet :\n   oc get template ${name} -o yaml -n ${n} > ${name}.yaml   puis   oc create -f ${name}.yaml`);
      return t;
    }
    genFrom(expr) {
      return expr.replace(/\[([^\]]+)\]\{(\d+)\}/g, (_, set, n) => {
        let chars = '';
        set.replace(/(\w)-(\w)|(\w)/g, (m, a1, b1, c1) => { if (c1) chars += c1; else for (let c = a1.charCodeAt(0); c <= b1.charCodeAt(0); c++) chars += String.fromCharCode(c); return m; });
        return rnd(+n, chars);
      });
    }
    processTemplate(t, a) {
      const vals = {};
      const defs = t.parameters || [];
      const set = (k, v) => { if (!defs.some((p) => p.name === k)) fail(`error: unknown parameter name "${k}"`); vals[k] = v; };
      for (const f of a.all('--param-file')) for (const line of this.read(f).split('\n')) { if (!line.trim() || line.startsWith('#')) continue; const i = line.indexOf('='); set(line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^'(.*)'$|^"(.*)"$/, '$1$2')); }
      for (const p of a.all('-p')) { const i = p.indexOf('='); if (i < 0) fail(`error: invalid parameter assignment in "${p}": expected KEY=VALUE`); set(p.slice(0, i), p.slice(i + 1)); }
      for (const p of defs) {
        if (vals[p.name] !== undefined) continue;
        if (p.generate === 'expression') vals[p.name] = this.genFrom(p.from || '[a-z]{8}');
        else if (p.value !== undefined) vals[p.name] = String(p.value);
        else if (p.required) fail(`error: template.parameters[...]: Required value: template.parameters[${p.name}]: parameter ${p.name} is required and must be specified`);
        else vals[p.name] = '';
      }
      const sub = (v) => {
        if (typeof v === 'string') return v.replace(/\$\{(\w+)\}/g, (m, k) => (k in vals ? vals[k] : m));
        if (Array.isArray(v)) return v.map(sub);
        if (v && typeof v === 'object') { const r = {}; for (const k of Object.keys(v)) r[sub(k)] = sub(v[k]); return r; }
        return v;
      };
      if (t.__placeholder) fail('(simulateur) seul le template postgresql-ephemeral est complet ici. Essaie avec lui.');
      return (t.objects || []).map((o) => {
        const x = sub(clone(o));
        if (t.labels) x.metadata.labels = Object.assign({}, x.metadata.labels, t.labels);
        return x;
      });
    }
    ocProcess(a, stdin) {
      const t = this.findTemplate(a, stdin, !a.has('--parameters'));
      if (a.has('--parameters')) {
        const rows = (t.parameters || []).map((p) => [p.name, (p.description || '').slice(0, 40) + ((p.description || '').length > 40 ? '...' : ''), p.generate || '', p.generate ? p.from : (p.value ?? '')]);
        return { text: table(rows, ['NAME', 'DESCRIPTION', 'GENERATOR', 'VALUE']) };
      }
      const objs = this.processTemplate(t, a);
      const list = { kind: 'List', apiVersion: 'v1', metadata: {}, items: objs };
      return { text: a.get('-o') === 'yaml' ? YAML.dump(list) : JSON.stringify(list, null, 4), objects: objs };
    }
    ocNewApp(a) {
      const name = a.get('--template');
      if (!name) fail('error: le simulateur gère seulement « oc new-app --template <nom> [-p K=V] »');
      const n = this.targetNs({ get: () => undefined }, 'create', 'deployments');
      const t = (this.ns(n) && this.getObj(n, 'Template', name)) || this.getObj('openshift', 'Template', name);
      if (!t) fail(`error: unable to locate any templates loaded in accessible projects with name "${name}"`);
      const objs = this.processTemplate(t, a);
      const lines = [`--> Deploying template "${t.metadata.namespace || n}/${name}" to project ${n}`, '', `     ${name}`, '     ---------', `     ${(t.metadata.annotations || {}).description || ''}`, '', '--> Creating resources ...'];
      for (const o of objs) {
        const x = this.normalize(o, n);
        if (this.getObj(n, x.kind, x.metadata.name)) fail(`    error: ${PLURAL[x.kind]} "${x.metadata.name}" already exists`);
        this.store(n, x);
        lines.push(`    ${(REFNAME[x.kind] || x.kind).split('.')[0]} "${x.metadata.name}" created`);
      }
      lines.push('--> Success', '    Run \'oc status\' to view your app.');
      return { text: lines.join('\n') };
    }
    ocExtract(a) {
      let [spec] = a.pos;
      if (!spec || !spec.includes('/')) fail('error: extract requires a resource in the form TYPE/NAME (ex : secret/db-secrets)');
      const [k, name] = spec.split('/');
      const K = KINDS[k];
      if (K !== 'Secret' && K !== 'ConfigMap') fail('error: extract ne gère que secret/ et configmap/');
      const n = this.targetNs(a, 'get', PLURAL[K]);
      const o = this.getObj(n, K, name);
      if (!o) fail(`Error from server (NotFound): ${PLURAL[K]} "${name}" not found`);
      const keys = a.get('--keys') ? a.get('--keys').split(',') : Object.keys(o.data || {});
      const val = (key) => (K === 'Secret' ? unb64(o.data[key]) : o.data[key]);
      const to = a.get('--to');
      if (to === '-') return { text: keys.map((key) => `# ${key}\n${val(key)}`).join('\n') };
      const dir = this.abs(to || '.');
      if (!this.isDir(dir)) fail(`error: ${to} is not a directory`);
      const out = [];
      for (const key of keys) { const p = dir + '/' + key; if (this.isFile(p) && !a.has('--confirm')) fail(`error: ${p} already exists (use --confirm to overwrite)`); this.s.fs[p] = val(key); out.push((to ? to.replace(/\/$/, '') + '/' : '') + key); }
      return { text: out.join('\n') };
    }

    /* ---------- complétion ---------- */
    complete(line) {
      const toks = line.split(/\s+/);
      const last = toks[toks.length - 1];
      const ocSubs = ['login', 'logout', 'whoami', 'project', 'projects', 'new-project', 'get', 'describe', 'explain', 'create', 'apply', 'diff', 'delete', 'patch', 'set', 'scale', 'rollout', 'kustomize', 'process', 'new-app', 'extract', 'logs', 'status'];
      let cands = [];
      if (toks.length === 1) cands = ['oc', 'cd', 'ls', 'cat', 'tree', 'pwd', 'clear', 'help', 'git', 'lab', 'watch', 'grep', 'history', 'vi', 'cp', 'mkdir', 'echo'].filter((c) => c.startsWith(last));
      else if (toks[0] === 'oc' && toks.length === 2) cands = ocSubs.filter((c) => c.startsWith(last));
      else if (toks[0] === 'oc' && ['get', 'describe', 'delete'].includes(toks[1]) && toks.length === 3) cands = ['all', 'pods', 'deployments', 'services', 'routes', 'configmaps', 'secrets', 'replicasets', 'templates', 'projects'].filter((c) => c.startsWith(last));
      else {
        const slash = last.lastIndexOf('/');
        const dirPart = slash >= 0 ? last.slice(0, slash + 1) : '';
        const base = slash >= 0 ? last.slice(slash + 1) : last;
        const d = this.abs(dirPart || '.');
        if (this.isDir(d)) cands = this.children(d).filter(([nm]) => nm.startsWith(base)).map(([nm, isD]) => dirPart + nm + (isD ? '/' : ''));
      }
      if (!cands.length) return { line, options: [] };
      let common = cands[0];
      for (const c of cands) while (!c.startsWith(common)) common = common.slice(0, -1);
      const newLast = common.length > last.length ? common : last;
      const done = cands.length === 1 && !newLast.endsWith('/');
      return { line: toks.slice(0, -1).concat(newLast).join(' ') + (done ? ' ' : ''), options: cands.length > 1 ? cands : [] };
    }

    /* ---------- API pour les missions ---------- */
    api(since) {
      const self = this;
      const log = this.s.log.filter((l) => l.t >= since && !l.err);
      return {
        get user() { return self.s.user; },
        get project() { return self.s.project; },
        get cwd() { return self.s.cwd; },
        hasProject: (n) => !!self.ns(n),
        get: (n, k, nm) => self.getObj(n, k, nm),
        ran: (re) => log.some((l) => re.test(l.cmd)),
        repoVersion: (name) => { const r = Object.keys(self.s.repos).find((p) => p.endsWith('/' + name)); return r && self.s.repos[r].ver; },
        podsHealthy: (n) => { const p = self.ns(n); return !!p && p.pods.length > 0 && p.pods.every((x) => { const st = self.podStatus(n, x).st; return st === 'Running' || st === 'ContainerCreating'; }); },
        count: (n, k) => (self.ns(n) ? self.objsOf(n, k).length : 0),
        fileExists: (name) => Object.keys(self.s.fs).some((f) => f.endsWith('/' + name)),
      };
    }
  }

  const HELP = `Simulateur de terminal EX280 : commandes disponibles

  Shell   : ls [-l] · cd · pwd · cat · tree · mkdir · cp · rm · echo · grep · head · tail
            vi/nano/edit <fichier> (éditeur intégré) · history · clear · watch <cmd>
  Git     : git clone · git checkout <branche> · git branch · git log · git show · git status
  Labo    : lab start|finish <exercice>
  oc      : login · logout · whoami · project(s) · new-project · get · describe · explain
            create (deployment|configmap|secret generic|-f) · apply (-f|-k) · diff (-f|-k)
            delete · patch · set env · scale · rollout (restart|status|history|undo)
            kustomize · process · new-app --template · extract · logs · status

  Opérateurs : | (pipe) · > et >> (redirection) · ; et && · \\ en fin de ligne (multiligne)
  Raccourcis : ↑/↓ historique · Tab complétion · Ctrl+L effacer · Ctrl+C annuler la ligne

  Fichiers d'exercices : ~/DO280/labs/  (declarative-manifests, declarative-review, packaged-templates)
  Comptes : developer/developer · admin/redhatocp`;

  const OC_HELP = `OpenShift Client (simulateur EX280)

Basic Commands:
  login           Log in to a server
  new-project     Request a new project
  project         Switch to another project
  projects        Display existing projects
  explain         Get documentation for a resource

Application Management Commands:
  create          Create a resource from a file or from stdin
  apply           Apply a configuration to a resource by file name or stdin
  get             Display one or many resources
  describe        Show details of a specific resource or group of resources
  delete          Delete resources by file names, stdin, resources and names, or by resources and label selector
  diff            Diff the live version against a would-be applied version
  patch           Update fields of a resource
  set env         Update environment variables on a pod template
  scale           Set a new size for a deployment
  rollout         Manage the rollout of a resource
  kustomize       Build a kustomization target from a directory
  process         Process a template into list of resources
  new-app         Create a new application (--template)
  extract         Extract secrets or config maps to disk
  logs            Print the logs for a container in a pod`;

  window.OCSim = Sim;
  window.OCSimUtil = { tokenize, parseArgs, lineDiff, hashStr, fail, table, age, rnd, clone, SimError, b64, deepEq };
})();
