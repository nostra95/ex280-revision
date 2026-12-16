/* Python · Module 6 : Dictionnaires et ensembles */
EX280.addChapter({
  track: 'python',
  id: 'py06',
  num: 6,
  level: 'Structures de données',
  title: 'Dictionnaires et ensembles',
  short: 'Dict & set',
  goal: 'Associer des clés à des valeurs avec les dictionnaires, éliminer les doublons et faire des opérations ensemblistes avec les sets, et manipuler des données imbriquées (comme du JSON).',
  sections: [
    {
      id: 'dict',
      title: 'Les dictionnaires',
      blocks: [
        { t: 'p', h: 'Un <b>dictionnaire</b> (<code>dict</code>) associe des <b>clés</b> uniques à des <b>valeurs</b>. Recherche ultra rapide par clé. C’est la structure qu’on retrouve dans le JSON, les API, la config…' },
        { t: 'py', code: 'eleve = {"nom": "Anas", "age": 29, "ville": "Casablanca"}\nprint(eleve["nom"])\neleve["age"] = 30                 # modifier\neleve["email"] = "anas@example.com"  # ajouter\ndel eleve["ville"]                # supprimer\nprint(eleve)\nprint(len(eleve), "nom" in eleve, "ville" in eleve)' },
        { t: 'py', code: 'eleve = {"nom": "Anas", "age": 30}\n# get : pas d\'erreur si la clé n\'existe pas\nprint(eleve.get("telephone"), eleve.get("telephone", "inconnu"))\n\n# Parcourir\nfor cle, valeur in eleve.items():\n    print(f"{cle} -> {valeur}")\nprint(list(eleve.keys()), list(eleve.values()))' },
        { t: 'py', code: '# ERREUR volontaire : KeyError\neleve = {"nom": "Anas"}\nprint(eleve["age"])', hint: 'Utilise .get("age") pour éviter l’erreur' },
        { t: 'callout', kind: 'info', title: 'Clés possibles', h: 'Une clé doit être <b>immuable</b> (hashable) : str, int, float, tuple… Pas de liste. Depuis Python 3.7, les dictionnaires conservent l’<b>ordre d’insertion</b>.' },
      ],
    },
    {
      id: 'patterns',
      title: 'Compter, grouper, fusionner',
      blocks: [
        { t: 'py', code: 'texte = "le chat et le chien et le lapin"\ncompte = {}\nfor mot in texte.split():\n    compte[mot] = compte.get(mot, 0) + 1\nprint(compte)\n\nfrom collections import Counter\nprint(Counter(texte.split()).most_common(2))' },
        { t: 'py', code: '# Compréhension de dictionnaire\ncarres = {n: n ** 2 for n in range(6)}\nprint(carres)\n\n# Inverser clé/valeur\ncapitales = {"Maroc": "Rabat", "France": "Paris"}\npays_de = {v: k for k, v in capitales.items()}\nprint(pays_de["Rabat"])\n\n# Fusionner (3.9+)\na = {"x": 1, "y": 2}\nb = {"y": 20, "z": 30}\nprint(a | b)        # b gagne en cas de conflit' },
        { t: 'py', code: '# Données imbriquées (comme une réponse d\'API JSON)\nclasse = {\n    "nom": "DO280",\n    "eleves": [\n        {"nom": "Anas", "notes": [15, 17]},\n        {"nom": "Sara", "notes": [18, 16]},\n    ],\n}\nfor e in classe["eleves"]:\n    moyenne = sum(e["notes"]) / len(e["notes"])\n    print(f"{e[\'nom\']} : {moyenne}")\n\nimport json\nprint(json.dumps(classe, indent=2, ensure_ascii=False)[:120], "…")' },
      ],
    },
    {
      id: 'sets',
      title: 'Les ensembles (set)',
      blocks: [
        { t: 'p', h: 'Un <b>set</b> est une collection <b>sans doublons</b> et <b>sans ordre</b>. Test d’appartenance très rapide et opérations mathématiques d’ensembles.' },
        { t: 'py', code: 'visiteurs = ["anas", "sara", "anas", "ali", "sara"]\nuniques = set(visiteurs)\nprint(uniques, len(uniques))\n\npython = {"anas", "sara", "nora"}\ndocker = {"sara", "ali", "nora"}\nprint(python & docker)   # intersection : les deux\nprint(python | docker)   # union : au moins un\nprint(python - docker)   # différence : python mais pas docker\nprint(python ^ docker)   # l\'un OU l\'autre, pas les deux' },
        { t: 'table', head: ['Structure', 'Ordonnée', 'Modifiable', 'Doublons', 'Syntaxe'], rows: [
          ['list', '✅', '✅', '✅', '<code>[1, 2]</code>'],
          ['tuple', '✅', '❌', '✅', '<code>(1, 2)</code>'],
          ['dict', '✅ (insertion)', '✅', 'clés uniques', '<code>{"a": 1}</code>'],
          ['set', '❌', '✅', '❌', '<code>{1, 2}</code> (vide : <code>set()</code>)'],
        ] },
        { t: 'reveal', q: 'Que vaut type({}) ?', a: '<code>dict</code> ! Un set vide s’écrit <code>set()</code>.' },
      ],
    },
  ],
  commands: [
    { id: 'py-dict', cmd: 'dict : d[k] / get / items', cat: 'Dictionnaires', summary: 'Lire, écrire et parcourir un dictionnaire.', why: 'Stocker des données structurées par clé.', syntax: 'd[cle] = v   d.get(cle, defaut)   del d[cle]\nfor k, v in d.items(): ...', options: [['setdefault(k, v)', 'Lire ou créer'], ['pop(k)', 'Retirer et renvoyer'], ['update(autre)', 'Fusionner'], ['d1 | d2', 'Fusion (3.9+)']], examples: [['stock = {"pommes": 3}\nstock["pommes"] += 2\nstock.setdefault("poires", 0)\nprint(stock)', '']] },
    { id: 'py-dictcomp', cmd: '{k: v for ...}', cat: 'Dictionnaires', summary: 'Compréhension de dictionnaire.', why: 'Construire ou transformer un dict en une ligne.', syntax: '{cle: valeur for x in iterable if condition}', options: [], examples: [['prix = {"a": 10, "b": 25}\nprint({k: v * 1.2 for k, v in prix.items() if v > 15})', '']] },
    { id: 'py-counter', cmd: 'Counter / defaultdict', cat: 'Dictionnaires', summary: 'Compter et grouper facilement (module collections).', why: 'Évite le code répétitif de comptage.', syntax: 'from collections import Counter, defaultdict\nCounter(iterable).most_common(n)\ndefaultdict(list)', options: [], examples: [['from collections import defaultdict\ngroupes = defaultdict(list)\nfor mot in ["ane", "arbre", "bus"]:\n    groupes[mot[0]].append(mot)\nprint(dict(groupes))', '']] },
    { id: 'py-set', cmd: 'set : & | - ^', cat: 'Ensembles', summary: 'Ensembles sans doublons et opérations.', why: 'Dédoublonner, comparer des groupes.', syntax: 's = set(liste)\na & b  a | b  a - b  a ^ b\ns.add(x)  s.discard(x)', options: [], examples: [['print(set("mississippi"))', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Que renvoie d.get("x") si la clé "x" n’existe pas ?', choices: ['None', 'KeyError', '""', '0'], answer: 0 },
    { type: 'mcq', q: 'Quel type ne peut PAS être une clé de dictionnaire ?', choices: ['list', 'tuple', 'str', 'int'], answer: 0 },
    { type: 'mcq', q: '{1, 2, 3} & {2, 3, 4} vaut…', choices: ['{2, 3}', '{1, 2, 3, 4}', '{1}', '{1, 4}'], answer: 0 },
    { type: 'cmd', q: 'Écris la boucle (en-tête) qui parcourt clés et valeurs du dictionnaire d (variables k, v).', answers: ['for k, v in d.items():'], match: ['^for k, ?v in d\\.items\\(\\):?$'] },
    { type: 'mcq', q: 'Comment créer un ensemble vide ?', choices: ['set()', '{}', '[]', 'set[]'], answer: 0 },
    { type: 'cmd', q: 'Supprime les doublons de la liste noms (résultat : un set).', answers: ['set(noms)'], match: ['^set\\(noms\\)$'] },
  ],
  flashcards: [
    ['Compter des occurrences en une ligne ?', '<code>Counter(liste)</code> (module collections)'],
    ['Lire une clé sans risquer KeyError ?', '<code>d.get(cle, defaut)</code>'],
    ['Différence symétrique de deux sets ?', '<code>a ^ b</code> : dans l’un ou l’autre mais pas les deux.'],
    ['Convertir un dict en JSON ?', '<code>json.dumps(d, indent=2)</code> ; l’inverse : <code>json.loads(texte)</code>.'],
  ],
  exercises: [
    {
      id: 'py06-e1', title: 'Fréquence des lettres',
      prompt: '<p>Crée le dictionnaire <code>freq</code> qui compte combien de fois apparaît chaque lettre de <code>mot</code> (sans utiliser Counter).</p>',
      starter: 'mot = "abracadabra"\n\nfreq = {}\nprint(freq)',
      check: "from collections import Counter\nassert isinstance(freq, dict), 'freq doit être un dictionnaire.'\nassert dict(freq) == dict(Counter(mot)), f'On attend {dict(Counter(mot))}.'",
      hint: 'for lettre in mot: freq[lettre] = freq.get(lettre, 0) + 1',
      solution: 'mot = "abracadabra"\n\nfreq = {}\nfor lettre in mot:\n    freq[lettre] = freq.get(lettre, 0) + 1\nprint(freq)',
    },
    {
      id: 'py06-e2', title: 'Annuaire inversé',
      prompt: '<p>À partir de <code>villes</code> (nom → ville), crée <code>par_ville</code> : un dictionnaire ville → <b>liste</b> des noms, dans l’ordre d’apparition.</p>',
      starter: 'villes = {"Anas": "Casablanca", "Sara": "Rabat", "Ali": "Casablanca", "Nora": "Fès", "Omar": "Rabat"}\n\npar_ville = {}\nprint(par_ville)',
      check: "assert dict(par_ville) == {'Casablanca': ['Anas', 'Ali'], 'Rabat': ['Sara', 'Omar'], 'Fès': ['Nora']}, f'Résultat obtenu : {dict(par_ville)}'",
      hint: 'for nom, ville in villes.items(): par_ville.setdefault(ville, []).append(nom)',
      solution: 'villes = {"Anas": "Casablanca", "Sara": "Rabat", "Ali": "Casablanca", "Nora": "Fès", "Omar": "Rabat"}\n\npar_ville = {}\nfor nom, ville in villes.items():\n    par_ville.setdefault(ville, []).append(nom)\nprint(par_ville)',
    },
    {
      id: 'py06-e3', title: 'Compétences communes',
      prompt: '<p>Avec des opérations d’ensembles, crée <code>communes</code> (compétences de anas ET sara), <code>toutes</code> (au moins l’un des deux) et <code>a_apprendre</code> (ce que sara sait et pas anas).</p>',
      starter: 'anas = {"python", "docker", "linux", "openshift"}\nsara = {"python", "sql", "linux", "pandas"}\n\ncommunes = set()\ntoutes = set()\na_apprendre = set()\nprint(communes, toutes, a_apprendre)',
      check: "assert communes == anas & sara, 'communes = intersection (&).'\nassert toutes == anas | sara, 'toutes = union (|).'\nassert a_apprendre == sara - anas, 'a_apprendre = sara - anas.'",
      hint: 'Utilise &, | et -.',
      solution: 'anas = {"python", "docker", "linux", "openshift"}\nsara = {"python", "sql", "linux", "pandas"}\n\ncommunes = anas & sara\ntoutes = anas | sara\na_apprendre = sara - anas\nprint(communes, toutes, a_apprendre)',
    },
  ],
});
