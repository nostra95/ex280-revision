/* Python · Module 3 : Conditions */
EX280.addChapter({
  track: 'python',
  id: 'py03',
  num: 3,
  level: 'Débutant',
  title: 'Prendre des décisions : if, elif, else',
  short: 'Conditions',
  goal: 'Comparer des valeurs, combiner des conditions avec and/or/not et écrire des branches if/elif/else bien indentées.',
  sections: [
    {
      id: 'comparaisons',
      title: 'Comparaisons et booléens',
      blocks: [
        { t: 'table', head: ['Opérateur', 'Sens'], rows: [
          ['<code>==</code> / <code>!=</code>', 'égal / différent (⚠️ <code>=</code> est l’affectation)'],
          ['<code>&lt; &lt;= &gt; &gt;=</code>', 'inférieur, supérieur…'],
          ['<code>in</code> / <code>not in</code>', 'appartenance (chaîne, liste, dict…)'],
          ['<code>is</code> / <code>is not</code>', 'même objet (à utiliser avec <code>None</code>)'],
          ['<code>and</code> / <code>or</code> / <code>not</code>', 'combiner des conditions'],
        ] },
        { t: 'py', code: 'age = 20\nprint(age >= 18, age == 20, age != 20)\nprint(18 <= age < 30)                  # comparaison chaînée !\nprint("a" in "Anas", "A" in "Anas")\nprint(age > 18 and age < 25, not age > 18)\nx = None\nprint(x is None)' },
        { t: 'callout', kind: 'info', title: 'Truthy / Falsy', h: 'Dans une condition, ces valeurs comptent comme <b>False</b> : <code>False</code>, <code>None</code>, <code>0</code>, <code>0.0</code>, <code>""</code>, <code>[]</code>, <code>{}</code>, <code>set()</code>. Tout le reste est <b>True</b>. D’où l’idiome <code>if liste:</code> (« si la liste n’est pas vide »).' },
      ],
    },
    {
      id: 'if',
      title: 'if / elif / else et l’indentation',
      blocks: [
        { t: 'p', h: 'En Python, les <b>blocs</b> sont définis par l’<b>indentation</b> (4 espaces), après un <code>:</code>. Pas d’accolades.' },
        { t: 'py', code: 'note = 14\n\nif note >= 16:\n    mention = "Très bien"\nelif note >= 14:\n    mention = "Bien"\nelif note >= 12:\n    mention = "Assez bien"\nelif note >= 10:\n    mention = "Passable"\nelse:\n    mention = "Ajourné"\n\nprint(f"Note {note} → {mention}")', hint: 'Change la note et relance' },
        { t: 'diagram', caption: 'Python teste les conditions dans l’ordre et exécute la PREMIÈRE branche vraie.',
          svg: () => D.svg(760, 150, [
            D.box(10, 50, 120, 50, 'note >= 16 ?', 'accent'), D.arrow(130, 75, 190, 75, 'non'),
            D.box(190, 50, 120, 50, 'note >= 14 ?', 'accent'), D.arrow(310, 75, 370, 75, 'non'),
            D.box(370, 50, 120, 50, 'note >= 12 ?', 'accent'), D.arrow(490, 75, 550, 75, 'non'),
            D.box(550, 50, 90, 50, '…', 'muted'), D.arrow(640, 75, 680, 75, ''), D.box(680, 50, 70, 50, 'else', 'warn'),
            D.arrow(70, 100, 70, 135, 'oui', { dx: 18, dy: 4 }), D.arrow(250, 100, 250, 135, 'oui', { dx: 18, dy: 4 }), D.arrow(430, 100, 430, 135, 'oui', { dx: 18, dy: 4 }),
          ], 'if elif else') },
        { t: 'py', code: '# Expression conditionnelle (ternaire) sur une ligne\nage = 16\nstatut = "majeur" if age >= 18 else "mineur"\nprint(statut)' },
        { t: 'py', code: '# ERREUR volontaire : indentation incohérente\nif True:\n    print("ok")\n      print("trop indenté")' },
      ],
    },
    {
      id: 'match',
      title: 'match / case (Python 3.10+)',
      blocks: [
        { t: 'p', h: 'Quand on compare une même valeur à plusieurs cas, <code>match</code> est plus lisible qu’une longue chaîne de <code>elif</code>.' },
        { t: 'py', code: 'commande = "start"\n\nmatch commande:\n    case "start" | "run":\n        print("Démarrage…")\n    case "stop":\n        print("Arrêt.")\n    case _:\n        print("Commande inconnue")' },
        { t: 'reveal', q: 'Que vaut bool("False") ?', a: '<b>True</b> : c’est une chaîne non vide ! Seule la chaîne vide "" est falsy.' },
      ],
    },
  ],
  commands: [
    { id: 'py-if', cmd: 'if / elif / else', cat: 'Contrôle', summary: 'Exécuter du code selon des conditions.', why: 'La base de toute logique.', syntax: 'if condition:\n    ...\nelif autre:\n    ...\nelse:\n    ...', options: [['elif', 'Autant que nécessaire'], ['else', 'Optionnel']], examples: [['x = 7\nif x % 2 == 0:\n    print("pair")\nelse:\n    print("impair")', '']] },
    { id: 'py-ternaire', cmd: 'a if cond else b', cat: 'Contrôle', summary: 'Choisir une valeur selon une condition, en une ligne.', why: 'Plus compact pour une affectation simple.', syntax: 'valeur = A if condition else B', options: [], examples: [['n = -3\nprint("positif" if n > 0 else "négatif ou nul")', '']] },
    { id: 'py-logique', cmd: 'and / or / not / in', cat: 'Contrôle', summary: 'Combiner et tester des conditions.', why: 'Écrire des règles complexes.', syntax: 'a and b   a or b   not a   x in collection', options: [['court-circuit', 'and/or s’arrêtent dès que le résultat est connu']], examples: [['ville = "Rabat"\nprint(ville in ["Rabat", "Fès"] and len(ville) > 3)', '']] },
    { id: 'py-match', cmd: 'match / case', cat: 'Contrôle', summary: 'Filtrage par motif (Python 3.10+).', why: 'Remplacer de longues séries de elif sur une même valeur.', syntax: 'match valeur:\n    case motif1 | motif2:\n        ...\n    case _:\n        ...', options: [['_', 'Cas par défaut'], ['|', 'Plusieurs motifs']], examples: [['code = 404\nmatch code:\n    case 200: print("OK")\n    case 404: print("Introuvable")\n    case _: print("Autre")', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Quelle valeur est « falsy » ?', choices: ['[]', '"0"', '[0]', '-1'], answer: 0 },
    { type: 'mcq', q: 'Quelle est la bonne façon de tester si x vaut None ?', choices: ['x is None', 'x == "None"', 'x = None', 'None(x)'], answer: 0 },
    { type: 'mcq', q: 'Avec note = 15, quel bloc s’exécute ? if note >= 10: A / elif note >= 14: B', choices: ['A seulement', 'B seulement', 'A et B', 'Aucun'], answer: 0, explain: 'La première condition vraie gagne : l’ordre des elif compte !' },
    { type: 'mcq', q: 'Comment Python délimite-t-il un bloc ?', choices: ['Par l’indentation', 'Par des accolades', 'Par begin/end', 'Par des points-virgules'], answer: 0 },
    { type: 'cmd', q: 'Écris la condition « x est entre 1 et 10 inclus » en une comparaison chaînée.', answers: ['1 <= x <= 10'], match: ['^1 ?<= ?x ?<= ?10$'] },
    { type: 'mcq', q: 'Que vaut 5 > 3 and "a" in "abc" ?', choices: ['True', 'False', '"a"', 'Erreur'], answer: 0 },
  ],
  flashcards: [
    ['Valeurs falsy ?', '<code>False, None, 0, 0.0, "", [], {}, set()</code>'],
    ['== vs is ?', '<code>==</code> compare les valeurs ; <code>is</code> compare l’identité (à réserver à None).'],
    ['Ternaire en Python ?', '<code>a if condition else b</code>'],
  ],
  exercises: [
    {
      id: 'py03-e1', title: 'Pair ou impair',
      prompt: '<p>Crée la variable <code>resultat</code> qui vaut <code>"pair"</code> si <code>n</code> est pair, sinon <code>"impair"</code>.</p>',
      starter: 'n = 17\n\nresultat = ""\nprint(resultat)',
      check: "assert resultat == ('pair' if n % 2 == 0 else 'impair'), f'Pour n = {n}, on attend ' + ('pair' if n % 2 == 0 else 'impair')",
      hint: 'Un nombre est pair si n % 2 == 0.',
      solution: 'n = 17\n\nif n % 2 == 0:\n    resultat = "pair"\nelse:\n    resultat = "impair"\nprint(resultat)',
    },
    {
      id: 'py03-e2', title: 'Année bissextile',
      prompt: '<p>Une année est bissextile si elle est divisible par 4 mais pas par 100, <b>ou</b> si elle est divisible par 400. Crée le booléen <code>bissextile</code> pour <code>annee</code>. (2024 → True, 1900 → False, 2000 → True)</p>',
      starter: 'annee = 2000\n\nbissextile = False\nprint(annee, bissextile)',
      check: "attendu = (annee % 4 == 0 and annee % 100 != 0) or annee % 400 == 0\nassert bissextile == attendu, f'Pour {annee}, on attend {attendu}.'\nassert annee == 2000, 'Garde annee = 2000 pour la vérification.'",
      hint: 'bissextile = (annee % 4 == 0 and annee % 100 != 0) or annee % 400 == 0',
      solution: 'annee = 2000\n\nbissextile = (annee % 4 == 0 and annee % 100 != 0) or annee % 400 == 0\nprint(annee, bissextile)',
    },
    {
      id: 'py03-e3', title: 'Tarif du cinéma',
      prompt: '<p>Calcule <code>prix</code> selon l’âge : moins de 12 ans → 30 DH, de 12 à 25 ans inclus → 45 DH, plus de 65 ans → 35 DH, sinon 60 DH. Si <code>etudiant</code> est True, retire 10 DH (sauf pour les moins de 12 ans).</p>',
      starter: 'age = 22\netudiant = True\n\nprix = 0\nprint(prix)',
      check: "def ref(a, e):\n    if a < 12: return 30\n    p = 45 if a <= 25 else 35 if a > 65 else 60\n    return p - 10 if e else p\nassert prix == ref(age, etudiant), f'Pour age={age}, etudiant={etudiant}, on attend {ref(age, etudiant)} DH.'",
      hint: 'Calcule d’abord le prix de base avec if/elif/else, puis applique la réduction si etudiant and age >= 12.',
      solution: 'age = 22\netudiant = True\n\nif age < 12:\n    prix = 30\nelif age <= 25:\n    prix = 45\nelif age > 65:\n    prix = 35\nelse:\n    prix = 60\nif etudiant and age >= 12:\n    prix -= 10\nprint(prix)',
    },
  ],
});
