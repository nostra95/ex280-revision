/* Python · Module 11 : Python avancé */
EX280.addChapter({
  track: 'python',
  id: 'py11',
  num: 11,
  level: 'Avancé',
  title: 'Python avancé : itérateurs, générateurs, décorateurs',
  short: 'Python avancé',
  goal: 'Comprendre les itérateurs et générateurs (yield), écrire des décorateurs et des gestionnaires de contexte, utiliser itertools/functools et le typage moderne.',
  sections: [
    {
      id: 'generateurs',
      title: 'Itérateurs et générateurs',
      blocks: [
        { t: 'p', h: 'Un <b>générateur</b> produit ses valeurs <b>une par une, à la demande</b> (évaluation paresseuse) au lieu de tout stocker en mémoire. Idéal pour de gros fichiers ou des suites infinies. On l’écrit avec <code>yield</code>.' },
        { t: 'py', code: 'def compte_a_rebours(n):\n    while n > 0:\n        yield n          # met la fonction en pause et renvoie n\n        n -= 1\n\ngen = compte_a_rebours(3)\nprint(next(gen), next(gen), next(gen))\nfor x in compte_a_rebours(5):\n    print(x, end=" ")' },
        { t: 'py', code: 'import sys\nliste = [n ** 2 for n in range(1_000_000)]        # tout en mémoire\ngen = (n ** 2 for n in range(1_000_000))          # expression génératrice\nprint(sys.getsizeof(liste), "octets vs", sys.getsizeof(gen), "octets")\nprint(sum(n ** 2 for n in range(1_000_000)))' },
        { t: 'py', code: 'def fibonacci():                 # suite infinie\n    a, b = 0, 1\n    while True:\n        yield a\n        a, b = b, a + b\n\nfrom itertools import islice\nprint(list(islice(fibonacci(), 15)))' },
      ],
    },
    {
      id: 'decorateurs',
      title: 'Décorateurs',
      blocks: [
        { t: 'p', h: 'Un <b>décorateur</b> est une fonction qui <b>enveloppe</b> une autre fonction pour lui ajouter un comportement (chronométrage, cache, logs, contrôle d’accès…) sans modifier son code. Tu en as déjà utilisé : <code>@property</code>, <code>@dataclass</code>.' },
        { t: 'py', code: 'import time, functools\n\ndef chrono(fonction):\n    @functools.wraps(fonction)            # garde le nom et la docstring\n    def enveloppe(*args, **kwargs):\n        debut = time.perf_counter()\n        resultat = fonction(*args, **kwargs)\n        print(f"{fonction.__name__} : {(time.perf_counter() - debut) * 1000:.2f} ms")\n        return resultat\n    return enveloppe\n\n@chrono                                   # = somme = chrono(somme)\ndef somme(n):\n    return sum(range(n))\n\nprint(somme(1_000_000))' },
        { t: 'py', code: 'from functools import lru_cache\n\n@lru_cache(maxsize=None)                  # mémorise les résultats déjà calculés\ndef fib(n):\n    return n if n < 2 else fib(n - 1) + fib(n - 2)\n\nprint(fib(200))                           # instantané grâce au cache' },
      ],
    },
    {
      id: 'contexte-typage',
      title: 'Gestionnaires de contexte, itertools et typage',
      blocks: [
        { t: 'py', code: 'from contextlib import contextmanager\n\n@contextmanager\ndef etape(nom):\n    print(f"▶ début {nom}")\n    try:\n        yield                       # le bloc with s\'exécute ici\n    finally:\n        print(f"■ fin {nom}")\n\nwith etape("import des données"):\n    print("  … traitement …")' },
        { t: 'py', code: 'import itertools as it\nprint(list(it.combinations("ABC", 2)))\nprint(list(it.permutations([1, 2, 3], 2))[:4])\nprint(list(it.product("xy", [0, 1])))\nprint(list(it.chain([1, 2], [3], (4, 5))))\nfor cle, groupe in it.groupby(sorted(["ane", "arbre", "bus", "bol"]), key=lambda m: m[0]):\n    print(cle, list(groupe))' },
        { t: 'py', code: 'from typing import Optional\n\ndef trouver(eleves: dict[str, int], nom: str) -> Optional[int]:\n    """Renvoie la note de l\'élève, ou None."""\n    return eleves.get(nom)\n\ndef moyenne(notes: list[float]) -> float:\n    return sum(notes) / len(notes)\n\nprint(trouver({"Anas": 15}, "Anas"), moyenne([12.5, 15.0]))\nprint(moyenne.__annotations__)' },
        { t: 'callout', kind: 'tip', title: 'Les outils du pro', h: '<b>pytest</b> pour les tests, <b>ruff</b>/<b>black</b> pour le style, <b>mypy</b> pour vérifier les annotations, <b>logging</b> plutôt que des print en production.' },
      ],
    },
  ],
  commands: [
    { id: 'py-yield', cmd: 'yield / générateurs', cat: 'Avancé', summary: 'Produire des valeurs à la demande.', why: 'Économiser la mémoire, traiter des flux.', syntax: 'def gen():\n    yield valeur\n(expr for x in iterable)', options: [['next(g)', 'Valeur suivante'], ['yield from', 'Déléguer à un autre itérable']], examples: [['def pairs(n):\n    for i in range(0, n, 2):\n        yield i\nprint(list(pairs(10)))', '']] },
    { id: 'py-decorator', cmd: '@decorateur', cat: 'Avancé', summary: 'Envelopper une fonction pour lui ajouter un comportement.', why: 'Chronométrer, mettre en cache, journaliser sans toucher au code.', syntax: 'def deco(f):\n    @functools.wraps(f)\n    def w(*a, **k):\n        return f(*a, **k)\n    return w', options: [['@lru_cache', 'Mémoïsation'], ['@wraps', 'Conserver les métadonnées']], examples: [] },
    { id: 'py-with', cmd: 'with / @contextmanager', cat: 'Avancé', summary: 'Gestionnaire de contexte (avant / après un bloc).', why: 'Garantir un nettoyage : fichiers, connexions, verrous.', syntax: '@contextmanager\ndef ctx():\n    # avant\n    yield\n    # après', options: [], examples: [] },
    { id: 'py-itertools', cmd: 'itertools', cat: 'Avancé', summary: 'Outils de combinatoire et d’itération.', why: 'Combinaisons, produits cartésiens, regroupements, sans boucles imbriquées.', syntax: 'combinations(it, k)  permutations(it, k)  product(a, b)  chain(a, b)  groupby(it, key)  islice(it, n)', options: [], examples: [['from itertools import combinations\nprint(len(list(combinations(range(10), 3))))', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Que fait yield ?', choices: ['Renvoie une valeur et met la fonction en pause', 'Termine la fonction', 'Lève une exception', 'Crée une liste'], answer: 0 },
    { type: 'mcq', q: 'Avantage principal d’un générateur ?', choices: ['Il ne garde pas toutes les valeurs en mémoire', 'Il est plus rapide pour tout', 'Il trie automatiquement', 'Il est réutilisable à l’infini'], answer: 0 },
    { type: 'mcq', q: '@chrono au-dessus de def f() équivaut à…', choices: ['f = chrono(f)', 'chrono = f(chrono)', 'f(chrono)', 'import chrono'], answer: 0 },
    { type: 'cmd', q: 'Écris le décorateur de functools qui met en cache tous les résultats d’une fonction.', answers: ['@lru_cache(maxsize=None)'], match: ['^@(functools\\.)?(lru_cache(\\(maxsize ?= ?None\\))?|cache)$'] },
    { type: 'mcq', q: 'Combien d’éléments dans combinations("ABCD", 2) ?', choices: ['6', '12', '4', '16'], answer: 0 },
    { type: 'mcq', q: 'Différence entre [x for x in r] et (x for x in r) ?', choices: ['La 2e est un générateur paresseux', 'Aucune', 'La 2e est un tuple', 'La 1re est un set'], answer: 0 },
  ],
  flashcards: [
    ['Pourquoi functools.wraps dans un décorateur ?', 'Pour conserver le nom, la docstring et les métadonnées de la fonction décorée.'],
    ['Prendre les 10 premiers éléments d’un générateur infini ?', '<code>itertools.islice(gen, 10)</code>'],
    ['Annotation « int ou None » ?', '<code>Optional[int]</code> ou <code>int | None</code> (3.10+)'],
  ],
  exercises: [
    {
      id: 'py11-e1', title: 'Générateur de nombres pairs',
      prompt: '<p>Écris le <b>générateur</b> <code>pairs_jusqua(n)</code> qui produit (avec <code>yield</code>) les nombres pairs de 0 à n inclus.</p>',
      starter: 'def pairs_jusqua(n):\n    pass\n\nprint(list(pairs_jusqua(10)))',
      check: "import inspect\nassert inspect.isgeneratorfunction(pairs_jusqua), 'pairs_jusqua doit utiliser yield (être un générateur).'\nassert list(pairs_jusqua(10)) == [0, 2, 4, 6, 8, 10], 'Pour 10 : 0 2 4 6 8 10.'\nassert list(pairs_jusqua(7)) == [0, 2, 4, 6], 'Pour 7 : 0 2 4 6.'",
      hint: 'for i in range(0, n + 1, 2): yield i',
      solution: 'def pairs_jusqua(n):\n    for i in range(0, n + 1, 2):\n        yield i\n\nprint(list(pairs_jusqua(10)))',
    },
    {
      id: 'py11-e2', title: 'Décorateur compteur d’appels',
      prompt: '<p>Écris le décorateur <code>compter</code> qui ajoute à la fonction décorée un attribut <code>appels</code> incrémenté à chaque appel. Décore <code>saluer</code> avec.</p>',
      starter: 'import functools\n\ndef compter(fonction):\n    pass\n\n@compter\ndef saluer(nom):\n    return f"Salam {nom}"\n\nsaluer("Anas"); saluer("Sara")\nprint(saluer.appels)',
      check: "n0 = saluer.appels\nassert saluer('X') == 'Salam X', 'La fonction décorée doit toujours renvoyer son résultat.'\nassert saluer.appels == n0 + 1, 'appels doit augmenter de 1 à chaque appel.'\nassert saluer.__name__ == 'saluer', 'Utilise @functools.wraps pour garder le nom.'",
      hint: 'Dans enveloppe : enveloppe.appels += 1 ; avant le return du décorateur : enveloppe.appels = 0',
      solution: 'import functools\n\ndef compter(fonction):\n    @functools.wraps(fonction)\n    def enveloppe(*args, **kwargs):\n        enveloppe.appels += 1\n        return fonction(*args, **kwargs)\n    enveloppe.appels = 0\n    return enveloppe\n\n@compter\ndef saluer(nom):\n    return f"Salam {nom}"\n\nsaluer("Anas"); saluer("Sara")\nprint(saluer.appels)',
    },
    {
      id: 'py11-e3', title: 'Équipes possibles',
      prompt: '<p>Avec <code>itertools</code>, crée <code>equipes</code> : la liste de toutes les équipes de 3 personnes (tuples) possibles parmi <code>membres</code>, puis <code>nb</code> leur nombre.</p>',
      starter: 'membres = ["Anas", "Sara", "Ali", "Nora", "Omar"]\n\nequipes = []\nnb = 0\nprint(nb, equipes[:3])',
      check: "from itertools import combinations\nassert list(equipes) == list(combinations(membres, 3)), 'Utilise itertools.combinations(membres, 3).'\nassert nb == 10, 'Il y a 10 équipes possibles.'",
      hint: 'equipes = list(combinations(membres, 3))',
      solution: 'from itertools import combinations\nmembres = ["Anas", "Sara", "Ali", "Nora", "Omar"]\n\nequipes = list(combinations(membres, 3))\nnb = len(equipes)\nprint(nb, equipes[:3])',
    },
  ],
});
