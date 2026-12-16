/* Python · Module 5 : Listes et tuples */
EX280.addChapter({
  track: 'python',
  id: 'py05',
  num: 5,
  level: 'Structures de données',
  title: 'Listes, tuples et compréhensions',
  short: 'Listes & tuples',
  goal: 'Stocker des collections ordonnées, les modifier, les trier, et écrire des compréhensions de listes, l’outil le plus « pythonique » qui soit.',
  sections: [
    {
      id: 'listes',
      title: 'Les listes',
      blocks: [
        { t: 'p', h: 'Une <b>liste</b> est une collection <b>ordonnée</b> et <b>modifiable</b> (mutable) d’éléments, entre crochets. Elle peut contenir n’importe quoi, même d’autres listes.' },
        { t: 'py', code: 'notes = [12, 15, 9, 18]\nprint(notes[0], notes[-1], notes[1:3], len(notes))\n\nnotes.append(14)          # ajoute à la fin\nnotes.insert(0, 10)       # insère à l\'index 0\nnotes[2] = 16             # modifie\nprint(notes)\n\ndernier = notes.pop()     # retire et renvoie le dernier\nnotes.remove(9)           # retire la première occurrence de 9\nprint(notes, dernier)\nprint(sum(notes), max(notes), min(notes), 18 in notes)' },
        { t: 'py', code: 'villes = ["Rabat", "agadir", "Fès", "Casablanca"]\nprint(sorted(villes))                    # nouvelle liste triée\nprint(sorted(villes, key=str.lower))     # tri insensible à la casse\nprint(sorted(villes, key=len, reverse=True))\nvilles.sort()                             # trie EN PLACE (renvoie None)\nvilles.reverse()\nprint(villes)' },
        { t: 'callout', kind: 'warn', title: 'Piège : copier une liste', h: '<code>b = a</code> ne copie pas : <code>a</code> et <code>b</code> désignent la <b>même</b> liste. Pour une copie : <code>b = a.copy()</code> ou <code>b = a[:]</code> (et <code>copy.deepcopy</code> pour des listes de listes).' },
        { t: 'py', code: 'a = [1, 2, 3]\nb = a           # même objet\nc = a.copy()    # vraie copie\na.append(4)\nprint(a, b, c)\nprint(b is a, c is a)' },
      ],
    },
    {
      id: 'tuples',
      title: 'Les tuples et le déballage',
      blocks: [
        { t: 'p', h: 'Un <b>tuple</b> ressemble à une liste mais est <b>immuable</b>, entre parenthèses. Idéal pour des données qui vont ensemble et ne changent pas (coordonnées, couleur RGB, ligne d’un tableau).' },
        { t: 'py', code: 'point = (3, 4)\nrgb = (255, 212, 59)\nx, y = point                      # déballage (unpacking)\nprint(x, y)\n\npremier, *reste = [1, 2, 3, 4, 5]  # étoile = « le reste »\nprint(premier, reste)\n\ndef min_max(liste):\n    return min(liste), max(liste)  # renvoie un tuple\nbas, haut = min_max([5, 2, 9])\nprint(bas, haut)' },
        { t: 'compare',
          left: { title: 'Liste [ ]', items: ['Modifiable', 'Collection homogène qui grandit (notes, utilisateurs…)', 'Méthodes : append, remove, sort…'] },
          right: { title: 'Tuple ( )', items: ['Immuable', 'Enregistrement de taille fixe (x, y), (nom, age)', 'Utilisable comme clé de dictionnaire'] } },
      ],
    },
    {
      id: 'comprehensions',
      title: 'Compréhensions de listes',
      blocks: [
        { t: 'p', h: 'Une compréhension construit une liste en <b>une ligne</b> : <code>[expression for x in iterable if condition]</code>. Tu en verras partout en data science.' },
        { t: 'py', code: 'carres = [n ** 2 for n in range(10)]\npairs = [n for n in range(20) if n % 2 == 0]\nmots = ["python", "docker", "openshift"]\nmajuscules = [m.upper() for m in mots]\nlongueurs = [(m, len(m)) for m in mots]\nprint(carres, pairs, majuscules, longueurs, sep="\\n")' },
        { t: 'py', code: '# Équivalent avec une boucle classique :\ncarres = []\nfor n in range(10):\n    carres.append(n ** 2)\n\n# Avec if/else dans l\'expression :\nnotes = [8, 12, 15, 9]\nprint(["admis" if n >= 10 else "refusé" for n in notes])\n\n# Matrice 3x3 et aplatissement\nmatrice = [[i * 3 + j for j in range(3)] for i in range(3)]\nplat = [x for ligne in matrice for x in ligne]\nprint(matrice, plat)' },
        { t: 'reveal', q: 'Écris en compréhension la liste des longueurs des mots de la liste mots.', a: '<code>[len(m) for m in mots]</code>' },
      ],
    },
  ],
  commands: [
    { id: 'py-list-methods', cmd: 'append() insert() pop() remove()', cat: 'Listes', summary: 'Ajouter et retirer des éléments d’une liste.', why: 'Faire évoluer une collection.', syntax: 'l.append(x)  l.insert(i, x)  l.extend(autre)\nl.pop()  l.pop(i)  l.remove(x)  del l[i]  l.clear()', options: [['extend', 'Ajoute tous les éléments d’une autre liste'], ['index(x)', 'Position de x'], ['count(x)', 'Nombre d’occurrences']], examples: [['l = [1, 2]\nl.extend([3, 4]); l.insert(0, 0); print(l, l.pop(1), l)', '']] },
    { id: 'py-sort', cmd: 'sorted() / list.sort()', cat: 'Listes', summary: 'Trier une collection.', why: 'Classements, affichages ordonnés.', syntax: 'sorted(iterable, key=fonction, reverse=False)\nliste.sort(key=..., reverse=...)', options: [['key=len', 'Trier selon une fonction'], ['key=lambda x: x[1]', 'Trier des tuples par 2e élément'], ['reverse=True', 'Ordre décroissant']], examples: [['eleves = [("Anas", 15), ("Sara", 18), ("Ali", 12)]\nprint(sorted(eleves, key=lambda e: e[1], reverse=True))', '']] },
    { id: 'py-listcomp', cmd: '[expr for x in it if cond]', cat: 'Listes', summary: 'Compréhension de liste.', why: 'Transformer et filtrer en une ligne lisible.', syntax: '[expression for element in iterable if condition]', options: [['if final', 'Filtre'], ['a if c else b', 'Transformation conditionnelle']], examples: [['print([x * 10 for x in range(5) if x != 2])', '']] },
    { id: 'py-unpacking', cmd: 'a, b = ... / *reste', cat: 'Listes', summary: 'Déballer une séquence dans des variables.', why: 'Code plus clair, fonctions qui renvoient plusieurs valeurs.', syntax: 'a, b = (1, 2)\npremier, *reste = liste\na, b = b, a', options: [], examples: [['*debut, dernier = "python"\nprint(debut, dernier)', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Que renvoie liste.sort() ?', choices: ['None (la liste est triée en place)', 'Une nouvelle liste triée', 'True', 'La liste triée'], answer: 0 },
    { type: 'mcq', q: 'Après a = [1]; b = a; b.append(2), que vaut a ?', choices: ['[1, 2]', '[1]', '[2]', 'Erreur'], answer: 0 },
    { type: 'mcq', q: 'Quelle différence principale entre liste et tuple ?', choices: ['Le tuple est immuable', 'Le tuple est ordonné, pas la liste', 'La liste ne peut contenir qu’un type', 'Aucune'], answer: 0 },
    { type: 'cmd', q: 'Écris la compréhension qui donne les carrés des nombres de 0 à 9.', answers: ['[n ** 2 for n in range(10)]'], match: ['^\\[(\\w+) ?\\*\\* ?2 for \\1 in range\\((0, ?)?10\\)\\]$', '^\\[(\\w+) ?\\* ?\\1 for \\1 in range\\((0, ?)?10\\)\\]$'] },
    { type: 'mcq', q: 'premier, *reste = [7, 8, 9] : que vaut reste ?', choices: ['[8, 9]', '(8, 9)', '8', '[7, 8, 9]'], answer: 0 },
    { type: 'cmd', q: 'Trie la liste mots par longueur (nouvelle liste).', answers: ['sorted(mots, key=len)'], match: ['^sorted\\(mots, ?key ?= ?len\\)$'] },
  ],
  flashcards: [
    ['Copier une liste ?', '<code>b = a.copy()</code> ou <code>a[:]</code> (deepcopy pour les listes imbriquées).'],
    ['sorted() vs .sort() ?', '<code>sorted()</code> renvoie une nouvelle liste ; <code>.sort()</code> trie en place et renvoie None.'],
    ['Forme d’une compréhension avec filtre ?', '<code>[f(x) for x in data if cond(x)]</code>'],
  ],
  exercises: [
    {
      id: 'py05-e1', title: 'Statistiques de notes',
      prompt: '<p>À partir de <code>notes</code>, calcule <code>moyenne</code> (float), <code>meilleure</code>, <code>pire</code> et <code>admis</code> : le <b>nombre</b> de notes ≥ 10.</p>',
      starter: 'notes = [12, 7, 15.5, 9, 18, 10, 13]\n\nmoyenne = 0\nmeilleure = 0\npire = 0\nadmis = 0\nprint(moyenne, meilleure, pire, admis)',
      check: "assert abs(moyenne - sum(notes) / len(notes)) < 1e-9, 'moyenne = somme / nombre de notes.'\nassert meilleure == max(notes) and pire == min(notes), 'Utilise max() et min().'\nassert admis == len([n for n in notes if n >= 10]), 'admis doit compter les notes >= 10.'",
      hint: 'sum(notes) / len(notes) ; admis = len([n for n in notes if n >= 10])',
      solution: 'notes = [12, 7, 15.5, 9, 18, 10, 13]\n\nmoyenne = sum(notes) / len(notes)\nmeilleure = max(notes)\npire = min(notes)\nadmis = len([n for n in notes if n >= 10])\nprint(moyenne, meilleure, pire, admis)',
    },
    {
      id: 'py05-e2', title: 'Compréhensions',
      prompt: '<p>En utilisant des <b>compréhensions</b> : <code>longs</code> = les mots de plus de 5 lettres en majuscules ; <code>initiales</code> = la première lettre de chaque mot.</p>',
      starter: 'mots = ["python", "ia", "docker", "data", "kubernetes", "api"]\n\nlongs = []\ninitiales = []\nprint(longs, initiales)',
      check: "assert longs == [m.upper() for m in mots if len(m) > 5], 'longs : mots de plus de 5 lettres, en majuscules.'\nassert initiales == [m[0] for m in mots], 'initiales : la première lettre de chaque mot.'",
      hint: '[m.upper() for m in mots if len(m) > 5]',
      solution: 'mots = ["python", "ia", "docker", "data", "kubernetes", "api"]\n\nlongs = [m.upper() for m in mots if len(m) > 5]\ninitiales = [m[0] for m in mots]\nprint(longs, initiales)',
    },
    {
      id: 'py05-e3', title: 'Classement',
      prompt: '<p><code>eleves</code> est une liste de tuples (nom, note). Crée <code>podium</code> : la liste des <b>noms</b> des 3 meilleurs, du meilleur au moins bon.</p>',
      starter: 'eleves = [("Anas", 15), ("Sara", 18), ("Ali", 12), ("Nora", 17), ("Omar", 9)]\n\npodium = []\nprint(podium)',
      check: "assert podium == ['Sara', 'Nora', 'Anas'], f'On attend [\"Sara\", \"Nora\", \"Anas\"], tu as {podium}.'",
      hint: 'sorted(eleves, key=lambda e: e[1], reverse=True)[:3] puis garde seulement les noms.',
      solution: 'eleves = [("Anas", 15), ("Sara", 18), ("Ali", 12), ("Nora", 17), ("Omar", 9)]\n\nclasses = sorted(eleves, key=lambda e: e[1], reverse=True)\npodium = [nom for nom, note in classes[:3]]\nprint(podium)',
    },
  ],
});
