/* Python · Module 4 : Boucles */
EX280.addChapter({
  track: 'python',
  id: 'py04',
  num: 4,
  level: 'Débutant',
  title: 'Répéter : boucles for et while',
  short: 'Boucles',
  goal: 'Répéter des actions avec for et while, utiliser range, enumerate et zip, contrôler une boucle avec break et continue.',
  sections: [
    {
      id: 'for',
      title: 'La boucle for',
      blocks: [
        { t: 'p', h: '<code>for</code> parcourt <b>chaque élément</b> d’une séquence (chaîne, liste, range…).' },
        { t: 'py', code: 'for lettre in "Salam":\n    print(lettre)\n\nfor ville in ["Rabat", "Fès", "Agadir"]:\n    print("Je visite", ville)' },
        { t: 'py', code: '# range(debut, fin, pas) : fin EXCLUE\nprint(list(range(5)))          # 0..4\nprint(list(range(2, 10, 2)))   # 2 4 6 8\nprint(list(range(10, 0, -3)))  # 10 7 4 1\n\ntotal = 0\nfor i in range(1, 101):\n    total += i\nprint("Somme de 1 à 100 :", total)' },
        { t: 'py', code: '# enumerate : l\'index ET la valeur\nfruits = ["pomme", "datte", "figue"]\nfor i, f in enumerate(fruits, start=1):\n    print(i, f)\n\n# zip : parcourir plusieurs listes en parallèle\nnoms = ["Anas", "Sara", "Youssef"]\nnotes = [15, 18, 12]\nfor nom, note in zip(noms, notes):\n    print(f"{nom:8} {note}")' },
      ],
    },
    {
      id: 'while',
      title: 'La boucle while',
      blocks: [
        { t: 'p', h: '<code>while</code> répète <b>tant qu’une condition est vraie</b>. Utile quand on ne connaît pas le nombre de tours à l’avance.' },
        { t: 'py', code: 'capital = 1000\nannees = 0\nwhile capital < 2000:\n    capital *= 1.05      # +5 % par an\n    annees += 1\nprint(f"Capital doublé en {annees} ans : {capital:.2f}")' },
        { t: 'callout', kind: 'warn', title: 'Boucle infinie', h: 'Si la condition ne devient jamais fausse, la boucle ne s’arrête pas. Vérifie que quelque chose change à chaque tour (ici <code>capital</code>).' },
      ],
    },
    {
      id: 'controle',
      title: 'break, continue, else et boucles imbriquées',
      blocks: [
        { t: 'py', code: 'for n in range(1, 20):\n    if n % 2 == 0:\n        continue          # passe au tour suivant\n    if n > 9:\n        break             # sort de la boucle\n    print(n, end=" ")' },
        { t: 'py', code: '# else de boucle : exécuté si on n\'est PAS sorti par break\nnombre = 29\nfor d in range(2, nombre):\n    if nombre % d == 0:\n        print(nombre, "divisible par", d)\n        break\nelse:\n    print(nombre, "est premier")' },
        { t: 'py', code: '# Table de multiplication (boucles imbriquées)\nfor i in range(1, 6):\n    ligne = ""\n    for j in range(1, 6):\n        ligne += f"{i * j:4}"\n    print(ligne)' },
        { t: 'reveal', q: 'Combien de fois s’exécute le corps de for i in range(3, 15, 4) ?', a: '3 fois : i = 3, 7, 11.' },
      ],
    },
  ],
  commands: [
    { id: 'py-for', cmd: 'for x in iterable', cat: 'Boucles', summary: 'Parcourir chaque élément d’une séquence.', why: 'Traiter tous les éléments d’une liste, d’un fichier, d’un range…', syntax: 'for element in sequence:\n    ...', options: [], examples: [['for c in "abc":\n    print(c.upper())', '']] },
    { id: 'py-range', cmd: 'range()', cat: 'Boucles', summary: 'Générer une suite d’entiers.', why: 'Répéter N fois, parcourir des index.', syntax: 'range(fin)  range(debut, fin)  range(debut, fin, pas)', options: [['fin', 'Toujours exclue'], ['pas négatif', 'Compte à rebours']], examples: [['print(list(range(5, 0, -1)))', '']] },
    { id: 'py-enumerate-zip', cmd: 'enumerate() / zip()', cat: 'Boucles', summary: 'Index + valeur, ou plusieurs séquences en parallèle.', why: 'Éviter les range(len(…)) peu lisibles.', syntax: 'for i, x in enumerate(liste, start=0): ...\nfor a, b in zip(l1, l2): ...', options: [['start', 'Index de départ'], ['zip', 'S’arrête à la plus courte']], examples: [['for i, (a, b) in enumerate(zip("abc", [1, 2, 3])):\n    print(i, a, b)', '']] },
    { id: 'py-while', cmd: 'while condition', cat: 'Boucles', summary: 'Répéter tant qu’une condition est vraie.', why: 'Nombre de tours inconnu à l’avance.', syntax: 'while condition:\n    ...', options: [['break', 'Sortir'], ['continue', 'Tour suivant'], ['else', 'Si pas de break']], examples: [['n = 100\nwhile n > 1:\n    n //= 2\nprint(n)', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Que contient list(range(1, 5)) ?', choices: ['[1, 2, 3, 4]', '[1, 2, 3, 4, 5]', '[0, 1, 2, 3, 4]', '[1, 5]'], answer: 0 },
    { type: 'mcq', q: 'Que fait continue ?', choices: ['Passe directement au tour suivant', 'Sort de la boucle', 'Arrête le programme', 'Recommence la boucle depuis le début'], answer: 0 },
    { type: 'mcq', q: 'Le else d’une boucle for s’exécute…', choices: ['si la boucle se termine sans break', 'toujours', 'si la liste est vide seulement', 'si une erreur survient'], answer: 0 },
    { type: 'cmd', q: 'Écris l’en-tête de boucle qui parcourt les index et valeurs de la liste notes (variables i et note).', answers: ['for i, note in enumerate(notes):'], match: ['^for i, ?note in enumerate\\(notes\\):?$'] },
    { type: 'mcq', q: 'zip([1,2,3], "ab") produit combien de paires ?', choices: ['2', '3', '5', 'Erreur'], answer: 0 },
    { type: 'mcq', q: 'Quelle boucle choisir pour « demander un mot de passe jusqu’à ce qu’il soit correct » ?', choices: ['while', 'for avec range(10)', 'for sur une liste', 'aucune'], answer: 0 },
  ],
  flashcards: [
    ['Parcourir une liste avec l’index ?', '<code>for i, x in enumerate(liste):</code>'],
    ['range(2, 10, 3) ?', '2, 5, 8'],
    ['break vs continue ?', '<code>break</code> sort de la boucle ; <code>continue</code> saute au tour suivant.'],
  ],
  exercises: [
    {
      id: 'py04-e1', title: 'FizzBuzz',
      prompt: '<p>Le classique des entretiens ! Remplis la liste <code>resultat</code> pour les nombres de 1 à 30 : <code>"Fizz"</code> si divisible par 3, <code>"Buzz"</code> par 5, <code>"FizzBuzz"</code> par les deux, sinon le nombre lui-même (en <code>str</code>).</p>',
      starter: 'resultat = []\nfor n in range(1, 31):\n    pass  # à toi\n\nprint(resultat)',
      check: "attendu = ['FizzBuzz' if n % 15 == 0 else 'Fizz' if n % 3 == 0 else 'Buzz' if n % 5 == 0 else str(n) for n in range(1, 31)]\nassert len(resultat) == 30, f'La liste doit contenir 30 éléments (elle en a {len(resultat)}).'\nfor n, (a, b) in enumerate(zip(resultat, attendu), 1):\n    assert a == b, f'Pour {n}, on attend {b!r}, tu as {a!r}.'",
      hint: 'Teste d’abord n % 15 == 0 (les deux), puis 3, puis 5. Ajoute avec resultat.append(...).',
      solution: 'resultat = []\nfor n in range(1, 31):\n    if n % 15 == 0:\n        resultat.append("FizzBuzz")\n    elif n % 3 == 0:\n        resultat.append("Fizz")\n    elif n % 5 == 0:\n        resultat.append("Buzz")\n    else:\n        resultat.append(str(n))\n\nprint(resultat)',
    },
    {
      id: 'py04-e2', title: 'Somme des chiffres',
      prompt: '<p>Calcule <code>somme</code>, la somme des chiffres de l’entier <code>n</code> avec une boucle <code>while</code> (sans convertir en texte). Exemple : 2026 → 2+0+2+6 = 10.</p>',
      starter: 'n = 98765\n\nsomme = 0\nprint(somme)',
      check: "assert somme == sum(int(c) for c in str(98765)), f'On attend {sum(int(c) for c in str(98765))}, tu as {somme}.'",
      hint: 'Tant que n > 0 : ajoute n % 10 à somme, puis n //= 10.',
      solution: 'n = 98765\n\nsomme = 0\nwhile n > 0:\n    somme += n % 10\n    n //= 10\nprint(somme)',
    },
    {
      id: 'py04-e3', title: 'Nombres premiers',
      prompt: '<p>Construis la liste <code>premiers</code> de tous les nombres premiers inférieurs à 50 (2, 3, 5, 7…).</p>',
      starter: 'premiers = []\n\nprint(premiers)',
      check: "attendu = [n for n in range(2, 50) if all(n % d for d in range(2, n))]\nassert premiers == attendu, f'On attend {attendu}.'",
      hint: 'Pour chaque n de 2 à 49, teste les diviseurs de 2 à n-1 ; utilise un for … else.',
      solution: 'premiers = []\nfor n in range(2, 50):\n    for d in range(2, n):\n        if n % d == 0:\n            break\n    else:\n        premiers.append(n)\nprint(premiers)',
    },
  ],
});
