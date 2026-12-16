/* Python · Module 9 : Fichiers et exceptions */
EX280.addChapter({
  track: 'python',
  id: 'py09',
  num: 9,
  level: 'Intermédiaire',
  title: 'Fichiers, CSV, JSON et gestion des erreurs',
  short: 'Fichiers & erreurs',
  goal: 'Lire et écrire des fichiers texte, CSV et JSON avec with, et rendre un programme robuste avec try/except/else/finally et ses propres exceptions.',
  sections: [
    {
      id: 'fichiers',
      title: 'Lire et écrire des fichiers',
      blocks: [
        { t: 'p', h: 'On ouvre un fichier avec <code>open()</code>, toujours dans un bloc <code>with</code> qui le <b>ferme automatiquement</b>, même en cas d’erreur. (Ici les fichiers sont stockés dans un disque virtuel du navigateur.)' },
        { t: 'py', code: 'with open("courses.txt", "w", encoding="utf-8") as f:\n    f.write("dattes\\n")\n    f.write("lait\\n")\n    f.writelines(["thé\\n", "menthe\\n"])\n\nwith open("courses.txt", "a", encoding="utf-8") as f:   # a = ajouter à la fin\n    print("pain", file=f)\n\nwith open("courses.txt", encoding="utf-8") as f:        # r = lecture (défaut)\n    for numero, ligne in enumerate(f, 1):\n        print(numero, ligne.strip())' },
        { t: 'table', head: ['Mode', 'Effet'], rows: [
          ['<code>"r"</code>', 'Lecture (erreur si le fichier n’existe pas)'],
          ['<code>"w"</code>', 'Écriture : crée ou <b>écrase</b> le fichier'],
          ['<code>"a"</code>', 'Ajout à la fin'],
          ['<code>"x"</code>', 'Création exclusive (erreur s’il existe)'],
          ['<code>"b"</code>', 'Binaire (<code>"rb"</code>, <code>"wb"</code>) pour images, PDF…'],
        ] },
        { t: 'py', code: 'with open("courses.txt", encoding="utf-8") as f:\n    contenu = f.read()           # tout le fichier en une chaîne\nprint(repr(contenu[:20]))\nwith open("courses.txt", encoding="utf-8") as f:\n    lignes = f.read().splitlines()  # liste de lignes sans \\n\nprint(lignes)' },
      ],
    },
    {
      id: 'csv-json',
      title: 'CSV et JSON',
      blocks: [
        { t: 'py', code: 'import csv\neleves = [{"nom": "Anas", "note": 15}, {"nom": "Sara", "note": 18}, {"nom": "Ali", "note": 11}]\n\nwith open("notes.csv", "w", newline="", encoding="utf-8") as f:\n    w = csv.DictWriter(f, fieldnames=["nom", "note"])\n    w.writeheader()\n    w.writerows(eleves)\n\nwith open("notes.csv", encoding="utf-8") as f:\n    print(f.read())\n\nwith open("notes.csv", encoding="utf-8") as f:\n    for ligne in csv.DictReader(f):\n        print(ligne["nom"], int(ligne["note"]) + 1)   # tout est lu comme du texte !' },
        { t: 'py', code: 'import json\nconfig = {"utilisateur": "anas", "parcours": ["python", "docker"], "niveau": 9}\nwith open("config.json", "w", encoding="utf-8") as f:\n    json.dump(config, f, indent=2, ensure_ascii=False)\nwith open("config.json", encoding="utf-8") as f:\n    relu = json.load(f)\nprint(relu["parcours"], relu == config)' },
        { t: 'callout', kind: 'tip', title: 'dump/load vs dumps/loads', h: '<code>json.dump(obj, fichier)</code> / <code>json.load(fichier)</code> travaillent avec un fichier ; <code>json.dumps(obj)</code> / <code>json.loads(texte)</code> (avec un <b>s</b> pour <i>string</i>) avec une chaîne.' },
      ],
    },
    {
      id: 'exceptions',
      title: 'Gérer les erreurs : try / except',
      blocks: [
        { t: 'py', code: 'def division(a, b):\n    try:\n        resultat = a / b\n    except ZeroDivisionError:\n        print("Division par zéro !")\n        return None\n    except TypeError as e:\n        print("Mauvais type :", e)\n        return None\n    else:                  # seulement si AUCUNE exception\n        return resultat\n    finally:               # TOUJOURS exécuté (nettoyage)\n        print("fin du calcul")\n\nprint(division(10, 2))\nprint(division(1, 0))\nprint(division("a", 2))' },
        { t: 'py', code: '# Demander jusqu\'à obtenir un entier valide\nsaisies = ["douze", "", "12"]      # simule input()\nfor s in saisies:\n    try:\n        age = int(s)\n        break\n    except ValueError:\n        print(f"{s!r} n\'est pas un nombre, recommence")\nprint("Âge :", age)' },
        { t: 'py', code: '# Lever ses propres exceptions\nclass SoldeInsuffisant(Exception):\n    pass\n\ndef retirer(solde, montant):\n    if montant <= 0:\n        raise ValueError("Le montant doit être positif")\n    if montant > solde:\n        raise SoldeInsuffisant(f"Solde {solde} < {montant}")\n    return solde - montant\n\ntry:\n    retirer(100, 250)\nexcept SoldeInsuffisant as e:\n    print("Refusé :", e)' },
        { t: 'table', head: ['Exception', 'Cause typique'], rows: [
          ['<code>ValueError</code>', '<code>int("abc")</code>'], ['<code>TypeError</code>', '<code>"a" + 1</code>'],
          ['<code>KeyError</code>', 'Clé absente d’un dict'], ['<code>IndexError</code>', 'Index hors de la liste'],
          ['<code>FileNotFoundError</code>', 'Fichier inexistant'], ['<code>ZeroDivisionError</code>', 'Division par zéro'],
          ['<code>AttributeError</code>', 'Méthode/attribut inexistant'], ['<code>NameError</code>', 'Variable non définie'],
        ] },
        { t: 'callout', kind: 'warn', title: 'N’attrape pas tout aveuglément', h: '<code>except:</code> ou <code>except Exception:</code> sans rien faire cache les vrais bugs. Attrape les exceptions <b>précises</b> que tu sais gérer.' },
      ],
    },
  ],
  commands: [
    { id: 'py-open', cmd: 'with open(...) as f', cat: 'Fichiers', summary: 'Ouvrir un fichier et le fermer automatiquement.', why: 'Lire/écrire des données de façon sûre.', syntax: 'with open(chemin, mode="r", encoding="utf-8") as f:\n    f.read() | f.readlines() | for ligne in f | f.write(txt)', options: [['r w a x', 'Lecture, écriture, ajout, création'], ['b', 'Binaire'], ['encoding="utf-8"', 'Toujours le préciser pour du texte']], examples: [['with open("demo.txt", "w") as f:\n    f.write("salam")\nprint(open("demo.txt").read())', '']] },
    { id: 'py-csv', cmd: 'csv.DictReader / DictWriter', cat: 'Fichiers', summary: 'Lire et écrire des fichiers CSV.', why: 'Échanger des tableaux avec Excel, des bases…', syntax: 'csv.DictReader(f)  csv.DictWriter(f, fieldnames=[...])', options: [['newline=""', 'À l’ouverture en écriture'], ['delimiter=";"', 'Séparateur']], examples: [] },
    { id: 'py-json', cmd: 'json.dump / load', cat: 'Fichiers', summary: 'Convertir entre objets Python et JSON.', why: 'Config, API web, sauvegarde de données.', syntax: 'json.dump(obj, f, indent=2)  json.load(f)\njson.dumps(obj)  json.loads(txt)', options: [['indent', 'Joli affichage'], ['ensure_ascii=False', 'Garder les accents']], examples: [['import json\nprint(json.loads(\'{"a": [1, 2]}\')["a"])', '']] },
    { id: 'py-try', cmd: 'try / except / else / finally', cat: 'Erreurs', summary: 'Intercepter et gérer les exceptions.', why: 'Programme robuste face aux erreurs prévisibles.', syntax: 'try:\n    ...\nexcept TypeErreur as e:\n    ...\nelse:\n    ...\nfinally:\n    ...', options: [['raise', 'Lever une exception'], ['raise … from e', 'Chaîner']], examples: [['try:\n    print([1, 2][5])\nexcept IndexError as e:\n    print("Oups :", e)', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'Quel mode d’ouverture écrase le contenu existant ?', choices: ['"w"', '"a"', '"r"', '"x"'], answer: 0 },
    { type: 'mcq', q: 'Avantage principal de with open(...) ?', choices: ['Le fichier est fermé automatiquement', 'C’est plus rapide', 'Il crée le dossier', 'Il gère l’encodage'], answer: 0 },
    { type: 'mcq', q: 'Le bloc else d’un try s’exécute…', choices: ['si aucune exception n’a été levée', 'toujours', 'si une exception a été levée', 'jamais'], answer: 0 },
    { type: 'mcq', q: 'int("12a") lève…', choices: ['ValueError', 'TypeError', 'KeyError', 'SyntaxError'], answer: 0 },
    { type: 'cmd', q: 'Convertis la chaîne JSON texte en objet Python.', answers: ['json.loads(texte)'], match: ['^json\\.loads\\(texte\\)$'] },
    { type: 'cmd', q: 'Lève une ValueError avec le message "négatif".', answers: ['raise ValueError("négatif")'], match: ['^raise ValueError\\(["\']négatif["\']\\)$'] },
  ],
  flashcards: [
    ['Lire un fichier ligne par ligne sans \\n ?', '<code>f.read().splitlines()</code> ou <code>[l.rstrip("\\n") for l in f]</code>'],
    ['finally sert à quoi ?', 'Code de nettoyage exécuté dans tous les cas (erreur ou pas).'],
    ['Créer sa propre exception ?', '<code>class MonErreur(Exception): pass</code> puis <code>raise MonErreur("…")</code>'],
  ],
  exercises: [
    {
      id: 'py09-e1', title: 'Compter les mots d’un fichier',
      prompt: '<p>Le code de départ crée <code>poeme.txt</code>. Lis-le et crée <code>nb_lignes</code>, <code>nb_mots</code> et <code>mot_long</code> (le mot le plus long, sans ponctuation).</p>',
      starter: 'with open("poeme.txt", "w", encoding="utf-8") as f:\n    f.write("Le désert est beau\\nles étoiles luisent\\nsur Merzouga ce soir\\n")\n\nnb_lignes = 0\nnb_mots = 0\nmot_long = ""\nprint(nb_lignes, nb_mots, mot_long)',
      check: "assert nb_lignes == 3, f'3 lignes attendues, tu as {nb_lignes}.'\nassert nb_mots == 11, f'11 mots attendus, tu as {nb_mots}.'\nassert mot_long == 'Merzouga', f'Le mot le plus long est Merzouga, tu as {mot_long!r}.'",
      hint: 'lignes = f.read().splitlines() ; mots = " ".join(lignes).split() ; max(mots, key=len)',
      solution: 'with open("poeme.txt", "w", encoding="utf-8") as f:\n    f.write("Le désert est beau\\nles étoiles luisent\\nsur Merzouga ce soir\\n")\n\nwith open("poeme.txt", encoding="utf-8") as f:\n    lignes = f.read().splitlines()\nmots = " ".join(lignes).split()\nnb_lignes = len(lignes)\nnb_mots = len(mots)\nmot_long = max(mots, key=len)\nprint(nb_lignes, nb_mots, mot_long)',
    },
    {
      id: 'py09-e2', title: 'Conversion sûre',
      prompt: '<p>Écris <code>en_entier(texte, defaut=0)</code> qui renvoie <code>int(texte)</code>, ou <code>defaut</code> si la conversion échoue (ValueError ou TypeError). Puis crée <code>total</code> = somme des conversions de <code>valeurs</code>.</p>',
      starter: 'valeurs = ["10", "abc", "5", None, "-3", "2.5"]\n\ndef en_entier(texte, defaut=0):\n    pass\n\ntotal = 0\nprint(total)',
      check: "assert en_entier('42') == 42 and en_entier('x') == 0 and en_entier(None, -1) == -1, 'en_entier doit gérer ValueError et TypeError.'\nassert total == 12, f'total doit valoir 12 (10 + 5 - 3), tu as {total}.'",
      hint: 'try: return int(texte) / except (ValueError, TypeError): return defaut',
      solution: 'valeurs = ["10", "abc", "5", None, "-3", "2.5"]\n\ndef en_entier(texte, defaut=0):\n    try:\n        return int(texte)\n    except (ValueError, TypeError):\n        return defaut\n\ntotal = sum(en_entier(v) for v in valeurs)\nprint(total)',
    },
    {
      id: 'py09-e3', title: 'Moyennes depuis un CSV',
      prompt: '<p>Lis <code>notes.csv</code> (créé par le code de départ) avec <code>csv.DictReader</code> et crée <code>moyennes</code> : un dictionnaire nom → moyenne (float) de ses notes.</p>',
      starter: 'import csv\nwith open("notes.csv", "w", encoding="utf-8") as f:\n    f.write("nom,matiere,note\\nAnas,python,15\\nSara,python,18\\nAnas,docker,17\\nSara,docker,14\\nAli,python,12\\n")\n\nmoyennes = {}\nprint(moyennes)',
      check: "assert {k: round(v, 2) for k, v in moyennes.items()} == {'Anas': 16.0, 'Sara': 16.0, 'Ali': 12.0}, f'Obtenu : {moyennes}'",
      hint: 'Accumule les notes dans un dict de listes (setdefault), en convertissant avec float(), puis calcule les moyennes.',
      solution: 'import csv\nwith open("notes.csv", "w", encoding="utf-8") as f:\n    f.write("nom,matiere,note\\nAnas,python,15\\nSara,python,18\\nAnas,docker,17\\nSara,docker,14\\nAli,python,12\\n")\n\nnotes = {}\nwith open("notes.csv", encoding="utf-8") as f:\n    for ligne in csv.DictReader(f):\n        notes.setdefault(ligne["nom"], []).append(float(ligne["note"]))\nmoyennes = {nom: sum(n) / len(n) for nom, n in notes.items()}\nprint(moyennes)',
    },
  ],
});
