# EX280 · OpenShift · Docker · Python

Site d'apprentissage interactif en **3 parcours** (onglets en haut de la page, chacun avec son thème et son logo) :

- **EX280 · OpenShift** : révision de la formation **DO280 — Red Hat OpenShift Administration II** pour la certification **EX280**, avec un terminal `oc` simulé.
- **Docker** : 10 étapes, des conteneurs à Docker Compose et à la mise en production, avec un **terminal docker simulé** (run, build, volumes, réseaux, registres, compose) et 10 missions vérifiées automatiquement.
- **Python** : 15 modules du débutant à l'IA (bases, structures de données, fonctions, objets, NumPy, Pandas, Matplotlib, scikit-learn, réseaux de neurones). Le code est du **vrai Python** exécuté dans le navigateur grâce à [Pyodide](https://pyodide.org) : cellules modifiables, console `>>>`, 45 exercices auto-corrigés.

👉 Site en ligne : https://nostra95.github.io/ex280-revision/

## Ce que contient le site

- **Cours résumé** par chapitre, avec schémas SVG, encadrés « examen » et pièges courants.
- **Fiches commandes** : à quoi sert chaque commande, syntaxe, options utiles, exemples.
- **Terminal `oc` simulé** (dans le navigateur, sans cluster) avec les fichiers des exercices du cours
  (`~/DO280/labs/...`), un éditeur (`vi fichier`), l'historique, la complétion Tab, les pipes et redirections.
- **Missions guidées** : reprennent les exercices du cours et vérifient chaque étape automatiquement.
- **Quiz** par chapitre (QCM + « tape la commande ») et **examen blanc** aléatoire.
- **Flashcards** avec suivi « je savais / à revoir ».
- Progression enregistrée dans le navigateur (localStorage).

## Avancement du parcours OpenShift

| Chapitre | Statut |
|---|---|
| 0 · Introduction & environnement de labo | ✅ |
| 1 · Gestion déclarative des ressources (manifestes, oc apply/diff/patch, Kustomize) | ✅ |
| 2 · Applications empaquetées : templates OpenShift | ✅ |
| 2 · Applications empaquetées : charts Helm | ⏳ à venir |
| Chapitres suivants | ⏳ au fil de la formation |

## Lancer en local

Aucun build : ce sont des fichiers statiques.

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Ajouter un chapitre

Voir [AJOUTER-UN-CHAPITRE.md](AJOUTER-UN-CHAPITRE.md).

## Structure

```
index.html                 page unique (les chapitres sont chargés par <script>)
assets/
  core.js                  registre des chapitres + progression
  diagram.js               mini moteur de schémas SVG
  yaml.js                  mini parseur YAML
  labdata.js               fichiers des exercices et templates du simulateur
  sim.js                   simulateur oc / shell (sans DOM)
  docker-sim.js            extension docker du simulateur (images, conteneurs, build, compose…)
  pyconsole.js             Python dans le navigateur (Pyodide) : cellules, console, exercices
  terminal.js              interface du terminal + missions (un terminal par parcours)
  img/                     logos des parcours
  app.js                   routeur, pages, quiz, flashcards, recherche
  style.css
content/
  ch00-environnement.js    un fichier par chapitre
  ch01-declaratif.js
  ch02-packages.js
  docker/dk01-….js … dk10  parcours Docker
  python/py01-….js … py15  parcours Python
```

> Notes personnelles de révision. Le simulateur imite le comportement des commandes vues en cours ; il ne remplace pas la pratique sur un vrai cluster.

## Schémas animés, pas à pas Python, connexion

- **Schéma en direct** (Docker et OpenShift) : panneau `👁` au-dessus du terminal (`assets/visual.js`). Il redessine conteneurs, réseaux, ports, volumes (Docker) ou projets, routes, services, déploiements et pods (OpenShift) après chaque commande, avec une explication en français.
- **Pas à pas Python** : bouton « 👁 Pas à pas » sur chaque bloc de code. Il exécute le code ligne par ligne (traceur `sys.settrace` dans Pyodide) et montre les variables, les appels de fonctions et la sortie.
- **Connexion** (`assets/auth.js`) : écran d'entrée simple, côté navigateur. Ce n'est **pas** une vraie sécurité (le site est statique et public). La progression est stockée dans le navigateur (`localStorage`) ; le menu 👤 permet de télécharger une sauvegarde et de la restaurer sur un autre appareil.
