/* Python · Module 7 : Fonctions */
EX280.addChapter({
  track: 'python',
  id: 'py07',
  num: 7,
  level: 'Intermédiaire',
  title: 'Écrire ses propres fonctions',
  short: 'Fonctions',
  goal: 'Découper un programme en fonctions réutilisables : paramètres, valeurs par défaut, *args/**kwargs, portée des variables, lambdas, récursivité et docstrings.',
  sections: [
    {
      id: 'def',
      title: 'Définir et appeler une fonction',
      blocks: [
        { t: 'py', code: 'def saluer(nom):\n    """Renvoie un message de bienvenue."""   # docstring\n    return f"Salam {nom} !"\n\nmessage = saluer("Anas")\nprint(message)\nprint(saluer("Sara"))\nhelp(saluer)' },
        { t: 'callout', kind: 'warn', title: 'return ≠ print', h: '<code>print</code> <b>affiche</b> ; <code>return</code> <b>renvoie</b> une valeur à l’appelant, qui peut la stocker et la réutiliser. Une fonction sans <code>return</code> renvoie <code>None</code>. Une fonction s’arrête au premier <code>return</code> rencontré.' },
        { t: 'py', code: 'def aire_rectangle(largeur, hauteur=1):     # valeur par défaut\n    return largeur * hauteur\n\nprint(aire_rectangle(4, 3))\nprint(aire_rectangle(4))                 # hauteur = 1\nprint(aire_rectangle(hauteur=2, largeur=5))  # arguments nommés' },
        { t: 'callout', kind: 'warn', title: 'Piège : valeur par défaut mutable', h: 'N’écris jamais <code>def f(x, liste=[])</code> : la même liste est partagée entre tous les appels ! Utilise <code>liste=None</code> puis <code>if liste is None: liste = []</code>.' },
      ],
    },
    {
      id: 'args',
      title: '*args, **kwargs et annotations',
      blocks: [
        { t: 'py', code: 'def moyenne(*nombres):                 # nombre variable d\'arguments → tuple\n    return sum(nombres) / len(nombres)\n\nprint(moyenne(10, 15, 20))\n\ndef profil(nom, **infos):              # arguments nommés libres → dict\n    print(nom, infos)\n\nprofil("Anas", ville="Casa", langage="Python")\n\nvaleurs = [4, 8, 12]\nprint(moyenne(*valeurs))               # * déballe une liste en arguments' },
        { t: 'py', code: 'def prix_ttc(ht: float, tva: float = 0.20) -> float:\n    """Calcule un prix TTC.\n\n    ht  : prix hors taxe\n    tva : taux (0.20 = 20 %)\n    """\n    return round(ht * (1 + tva), 2)\n\nprint(prix_ttc(100), prix_ttc(100, tva=0.1))' },
        { t: 'callout', kind: 'info', title: 'Annotations de type', h: '<code>ht: float</code> et <code>-> float</code> sont des <b>indications</b> pour les lecteurs et les outils (éditeur, mypy). Python ne les vérifie pas à l’exécution.' },
      ],
    },
    {
      id: 'portee',
      title: 'Portée, lambda et récursivité',
      blocks: [
        { t: 'py', code: 'compteur = 0          # variable globale\n\ndef incrementer():\n    global compteur   # nécessaire pour MODIFIER une globale (à éviter)\n    compteur += 1\n\ndef locale():\n    x = 42            # n\'existe que dans la fonction\n    return x\n\nincrementer(); incrementer()\nprint(compteur, locale())' },
        { t: 'py', code: '# lambda : petite fonction anonyme d\'une seule expression\ncarre = lambda x: x ** 2\nprint(carre(7))\n\nmots = ["kiwi", "ananas", "fig"]\nprint(sorted(mots, key=lambda m: len(m)))\nprint(list(map(str.upper, mots)), list(filter(lambda m: "a" in m, mots)))' },
        { t: 'py', code: '# Récursivité : une fonction qui s\'appelle elle-même\ndef factorielle(n):\n    if n <= 1:             # cas de base (indispensable !)\n        return 1\n    return n * factorielle(n - 1)\n\nprint([factorielle(i) for i in range(8)])' },
        { t: 'reveal', q: 'Que renvoie une fonction qui ne contient que print("ok") ?', a: '<code>None</code> (elle affiche « ok » mais ne renvoie rien).' },
      ],
    },
  ],
  commands: [
    { id: 'py-def', cmd: 'def f(params): return', cat: 'Fonctions', summary: 'Définir une fonction.', why: 'Réutiliser du code, le tester, le rendre lisible.', syntax: 'def nom(a, b=defaut, *args, **kwargs) -> type:\n    """docstring"""\n    return valeur', options: [['b=defaut', 'Paramètre optionnel'], ['*args', 'Arguments positionnels en plus (tuple)'], ['**kwargs', 'Arguments nommés en plus (dict)']], examples: [['def puissance(x, n=2):\n    return x ** n\nprint(puissance(3), puissance(2, n=10))', '']] },
    { id: 'py-lambda', cmd: 'lambda', cat: 'Fonctions', summary: 'Fonction anonyme d’une expression.', why: 'Passer une petite fonction en argument (key=, map, filter).', syntax: 'lambda params: expression', options: [], examples: [['points = [(1, 5), (3, 2), (2, 8)]\nprint(max(points, key=lambda p: p[1]))', '']] },
    { id: 'py-map-filter', cmd: 'map() / filter()', cat: 'Fonctions', summary: 'Appliquer une fonction / filtrer une séquence.', why: 'Style fonctionnel (les compréhensions sont souvent plus lisibles).', syntax: 'map(fonction, iterable)\nfilter(fonction, iterable)', options: [], examples: [['print(list(map(int, ["1", "2", "3"])))', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Que renvoie une fonction sans instruction return ?', choices: ['None', '0', 'Une erreur', 'La dernière valeur calculée'], answer: 0 },
    { type: 'mcq', q: 'Dans def f(*args), quel est le type de args ?', choices: ['tuple', 'list', 'dict', 'set'], answer: 0 },
    { type: 'mcq', q: 'Pourquoi éviter def f(x, liste=[]) ?', choices: ['La liste par défaut est partagée entre les appels', 'Les listes sont interdites en paramètre', 'C’est plus lent', 'Ce n’est pas un problème'], answer: 0 },
    { type: 'cmd', q: 'Écris une lambda qui renvoie le double de x.', answers: ['lambda x: x * 2'], match: ['^lambda x: ?(x ?\\* ?2|2 ?\\* ?x|x ?\\+ ?x)$'] },
    { type: 'mcq', q: 'Qu’est-ce qui est obligatoire dans une fonction récursive ?', choices: ['Un cas de base qui arrête les appels', 'Une boucle', 'Une variable globale', 'Un return None'], answer: 0 },
    { type: 'mcq', q: 'f(hauteur=2, largeur=5) utilise…', choices: ['des arguments nommés', 'des arguments positionnels', '*args', 'une lambda'], answer: 0 },
  ],
  flashcards: [
    ['*args et **kwargs ?', '<code>*args</code> : tuple des arguments positionnels en plus ; <code>**kwargs</code> : dict des arguments nommés en plus.'],
    ['Documenter une fonction ?', 'Une <b>docstring</b> <code>"""…"""</code> juste après le def ; lisible avec <code>help(f)</code>.'],
    ['Déballer une liste en arguments ?', '<code>f(*liste)</code> ; un dict en arguments nommés : <code>f(**d)</code>.'],
  ],
  exercises: [
    {
      id: 'py07-e1', title: 'Fonction IMC',
      prompt: '<p>Écris la fonction <code>imc(poids, taille)</code> qui renvoie l’indice de masse corporelle arrondi à 1 décimale : poids / taille². Puis <code>categorie(valeur)</code> qui renvoie <code>"maigreur"</code> (&lt; 18.5), <code>"normal"</code> (&lt; 25), <code>"surpoids"</code> (&lt; 30) ou <code>"obésité"</code>.</p>',
      starter: 'def imc(poids, taille):\n    pass\n\ndef categorie(valeur):\n    pass\n\nprint(imc(70, 1.75), categorie(imc(70, 1.75)))',
      check: "assert imc(70, 1.75) == 22.9, f'imc(70, 1.75) doit valoir 22.9 (tu renvoies {imc(70, 1.75)!r}).'\nassert imc(90, 1.80) == 27.8, 'imc(90, 1.80) doit valoir 27.8.'\nfor v, c in [(17, 'maigreur'), (18.5, 'normal'), (24.9, 'normal'), (25, 'surpoids'), (31, 'obésité')]:\n    assert categorie(v) == c, f'categorie({v}) doit renvoyer {c!r}.'",
      hint: 'return round(poids / taille ** 2, 1). Pour categorie, une suite de if … return.',
      solution: 'def imc(poids, taille):\n    return round(poids / taille ** 2, 1)\n\ndef categorie(valeur):\n    if valeur < 18.5:\n        return "maigreur"\n    if valeur < 25:\n        return "normal"\n    if valeur < 30:\n        return "surpoids"\n    return "obésité"\n\nprint(imc(70, 1.75), categorie(imc(70, 1.75)))',
    },
    {
      id: 'py07-e2', title: 'Statistiques variables',
      prompt: '<p>Écris <code>stats(*nombres)</code> qui renvoie un <b>tuple</b> (minimum, maximum, moyenne). Si aucun nombre n’est donné, renvoie <code>None</code>.</p>',
      starter: 'def stats(*nombres):\n    pass\n\nprint(stats(4, 8, 15, 16, 23, 42))',
      check: "assert stats(4, 8, 15, 16, 23, 42) == (4, 42, 18.0), f'stats(4, 8, 15, 16, 23, 42) doit renvoyer (4, 42, 18.0), tu renvoies {stats(4, 8, 15, 16, 23, 42)!r}.'\nassert stats(5) == (5, 5, 5.0), 'Avec un seul nombre : (5, 5, 5.0).'\nassert stats() is None, 'Sans argument, renvoie None.'",
      hint: 'if not nombres: return None ; sinon return min(nombres), max(nombres), sum(nombres) / len(nombres)',
      solution: 'def stats(*nombres):\n    if not nombres:\n        return None\n    return min(nombres), max(nombres), sum(nombres) / len(nombres)\n\nprint(stats(4, 8, 15, 16, 23, 42))',
    },
    {
      id: 'py07-e3', title: 'Fibonacci récursif',
      prompt: '<p>Écris la fonction <b>récursive</b> <code>fib(n)</code> : fib(0) = 0, fib(1) = 1, fib(n) = fib(n-1) + fib(n-2).</p>',
      starter: 'def fib(n):\n    pass\n\nprint([fib(i) for i in range(10)])',
      check: "assert [fib(i) for i in range(12)] == [0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89], 'Les 12 premières valeurs doivent être 0 1 1 2 3 5 8 13 21 34 55 89.'",
      hint: 'Cas de base : if n < 2: return n',
      solution: 'def fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n\nprint([fib(i) for i in range(10)])',
    },
  ],
});
