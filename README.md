# EX280 · Référentiel de révision OpenShift

Site de révision interactif pour la formation **DO280 — Red Hat OpenShift Administration II** et la certification **EX280**.

👉 Site en ligne : https://nostra95.github.io/ex280-revision/ (une fois GitHub Pages activé)

## Ce que contient le site

- **Cours résumé** par chapitre, avec schémas SVG, encadrés « examen » et pièges courants.
- **Fiches commandes** : à quoi sert chaque commande, syntaxe, options utiles, exemples.
- **Terminal `oc` simulé** (dans le navigateur, sans cluster) avec les fichiers des exercices du cours
  (`~/DO280/labs/...`), un éditeur (`vi fichier`), l'historique, la complétion Tab, les pipes et redirections.
- **Missions guidées** : reprennent les exercices du cours et vérifient chaque étape automatiquement.
- **Quiz** par chapitre (QCM + « tape la commande ») et **examen blanc** aléatoire.
- **Flashcards** avec suivi « je savais / à revoir ».
- Progression enregistrée dans le navigateur (localStorage).

## Avancement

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
  terminal.js              interface du terminal + missions
  app.js                   routeur, pages, quiz, flashcards, recherche
  style.css
content/
  ch00-environnement.js    un fichier par chapitre
  ch01-declaratif.js
  ch02-packages.js
```

> Notes personnelles de révision. Le simulateur imite le comportement des commandes vues en cours ; il ne remplace pas la pratique sur un vrai cluster.
