# Ajouter un chapitre

1. Copier un fichier existant de `content/` (par exemple `content/ch02-packages.js`) en `content/chXX-sujet.js`.
2. Ajouter une ligne dans `index.html`, dans le bloc « Contenu » :
   ```html
   <script src="content/chXX-sujet.js"></script>
   ```
3. Remplir l'objet passé à `EX280.addChapter({...})` :

| Champ | Rôle |
|---|---|
| `track` | Parcours : `'openshift'` (défaut), `'docker'` ou `'python'` |
| `id`, `num`, `title`, `short`, `goal` | Identité du chapitre (`short` = titre court dans le menu). L'`id` doit être unique sur tout le site (`chXX`, `dkXX`, `pyXX`) |
| `level` | (Docker/Python) groupe dans la feuille de route : `'Débutant'`, `'Avancé'`… |
| `status` | `'complete'` ou `'partial'` (+ `pending` : texte affiché en bas du cours) |
| `sections` | `[{ id, title, blocks: [...] }]` |
| `commands` | Fiches commandes : `{ id, cmd, cat, summary, why, syntax, options: [[opt, desc]], examples: [[code, desc]], pitfalls?, exam? }` |
| `quiz` | `{ type: 'mcq', q, choices, answer, explain }` ou `{ type: 'cmd', q, answers: [...], match: [regex...], explain }` |
| `flashcards` | `[[recto, verso], ...]` (les commandes deviennent aussi des cartes automatiquement) |
| `missions` | `{ id, title, intro, steps: [{ text, hint, check: (s) => bool }] }` |
| `exercises` | (Python) `{ id, title, prompt, starter, solution, hint, check }` : `check` est du code Python exécuté après le code de l'élève, avec `assert … , 'message'` ; la sortie affichée est dans `__output__` |

## Types de blocs de cours

```js
{ t: 'p', h: 'Paragraphe <b>HTML</b>' }
{ t: 'h', h: 'Sous-titre' }
{ t: 'list', items: ['…', '…'] }
{ t: 'code', code: 'oc get pods', title: 'optionnel', try: true }   // try : bouton « ▶ terminal »
{ t: 'try', cmds: ['oc get pods', 'oc get all'] }                    // boutons à envoyer au terminal
{ t: 'callout', kind: 'info|tip|warn|exam', title: '…', h: '…' }
{ t: 'table', head: ['A', 'B'], rows: [['1', '2']] }
{ t: 'compare', left: { title, items }, right: { title, items } }
{ t: 'reveal', q: 'Question', a: 'Réponse cachée' }
{ t: 'py', code: 'print("salam")', title: 'optionnel', hint: 'optionnel' }   // cellule Python exécutable (parcours Python)
{ t: 'code', lang: 'py', code: '…' }                                  // code Python coloré, non exécutable
{ t: 'diagram', caption: '…', svg: () => D.svg(760, 200, [D.box(x, y, w, h, 'texte', 'accent|ok|warn|code|muted', 'sous-texte'), D.arrow(x1, y1, x2, y2, 'label')]) }
```

## API des missions (`check: (s) => ...`)

`s.user`, `s.project`, `s.cwd`, `s.hasProject(ns)`, `s.get(ns, kind, name)`, `s.count(ns, kind)`,
`s.ran(/regex/)` (commande réussie depuis le début de la mission), `s.repoVersion('nom-du-depot')`,
`s.podsHealthy(ns)`, `s.fileExists('nom')`.

Pour de nouveaux fichiers d'exercice, les ajouter dans `assets/labdata.js`.


Missions Docker, en plus : `s.container(nom)`, `s.running(nom)`, `s.image('nginx:alpine')`, `s.volume(nom)`, `s.network(nom)`, `s.containers()`, `s.http(port)`, `s.pushed(ref)`, `s.login()`.
