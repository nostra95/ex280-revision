/* Python · Module 13 : Pandas et Matplotlib */
EX280.addChapter({
  track: 'python',
  id: 'py13',
  num: 13,
  level: 'Data science',
  title: 'Analyser et visualiser des données : Pandas et Matplotlib',
  short: 'Pandas & graphiques',
  goal: 'Charger un tableau de données dans un DataFrame, l’explorer, le nettoyer, filtrer, grouper, joindre, puis tracer des graphiques avec Matplotlib.',
  sections: [
    {
      id: 'dataframe',
      title: 'Series et DataFrame',
      blocks: [
        { t: 'p', h: '<b>Pandas</b> est l’Excel du programmeur : un <b>DataFrame</b> est un tableau avec des colonnes nommées (chacune est une <b>Series</b>) et un index. On le crée depuis un dict, une liste, un CSV, Excel, SQL, JSON…' },
        { t: 'py', code: 'import pandas as pd\n\ndf = pd.DataFrame({\n    "ville": ["Casablanca", "Rabat", "Marrakech", "Fès", "Tanger", "Agadir"],\n    "region": ["Casa-Settat", "Rabat-Salé", "Marrakech-Safi", "Fès-Meknès", "Tanger-Tétouan", "Souss-Massa"],\n    "habitants": [3_360_000, 580_000, 930_000, 1_150_000, 950_000, 420_000],\n    "temp_moy": [18.5, 17.8, 20.1, 17.9, 18.0, 19.4],\n    "cote": [True, True, False, False, True, True],\n})\nprint(df)\nprint(df.shape, list(df.columns))', title: 'Le premier import de pandas prend quelques secondes' },
        { t: 'py', code: 'print(df.head(3))\nprint(df.dtypes)\nprint(df.describe().round(1))\nprint(df["habitants"].mean(), df["cote"].sum())' },
        { t: 'callout', kind: 'info', title: 'Lire un vrai fichier', h: '<code>pd.read_csv("fichier.csv", sep=";")</code>, <code>pd.read_excel("f.xlsx")</code>, <code>pd.read_json(…)</code>, et pour écrire : <code>df.to_csv("sortie.csv", index=False)</code>.' },
      ],
    },
    {
      id: 'selection',
      title: 'Sélectionner, filtrer, transformer',
      blocks: [
        { t: 'py', code: 'print(df["ville"])                       # une colonne → Series\nprint(df[["ville", "habitants"]])         # plusieurs → DataFrame\nprint(df.loc[0, "ville"], df.iloc[-1, 0]) # loc : par étiquette, iloc : par position\nprint(df[df["habitants"] > 900_000])      # filtre\nprint(df[(df["cote"]) & (df["temp_moy"] > 18)]["ville"].tolist())\nprint(df.query("habitants < 1e6 and not cote"))' },
        { t: 'py', code: 'df["habitants_k"] = (df["habitants"] / 1000).round()          # nouvelle colonne\ndf["taille"] = df["habitants"].apply(lambda h: "grande" if h > 1e6 else "moyenne")\ndf["ville_maj"] = df["ville"].str.upper()                    # méthodes texte\nprint(df.sort_values("habitants", ascending=False)[["ville", "habitants_k", "taille"]])' },
        { t: 'py', code: 'import numpy as np\nbrut = pd.DataFrame({"produit": ["thé", "café", None, "thé", "sucre"],\n                     "prix": [25, np.nan, 12, 25, 8]})\nprint(brut.isna().sum())                    # valeurs manquantes par colonne\npropre = brut.dropna(subset=["produit"]).drop_duplicates()\npropre["prix"] = propre["prix"].fillna(propre["prix"].mean())\nprint(propre)' },
      ],
    },
    {
      id: 'groupby',
      title: 'Grouper et joindre',
      blocks: [
        { t: 'py', code: 'ventes = pd.DataFrame({\n    "mois": ["jan", "jan", "fév", "fév", "mar", "mar", "mar"],\n    "magasin": ["Casa", "Rabat", "Casa", "Rabat", "Casa", "Rabat", "Casa"],\n    "montant": [1200, 800, 1500, 950, 1700, 1100, 300],\n})\nprint(ventes.groupby("magasin")["montant"].sum())\nprint(ventes.groupby(["mois", "magasin"])["montant"].agg(["sum", "count"]))\nprint(ventes.pivot_table(index="mois", columns="magasin", values="montant", aggfunc="sum", sort=False))' },
        { t: 'py', code: 'magasins = pd.DataFrame({"magasin": ["Casa", "Rabat"], "gerant": ["Anas", "Sara"]})\ncomplet = ventes.merge(magasins, on="magasin", how="left")   # comme un JOIN SQL\nprint(complet.head())\nprint(complet.groupby("gerant")["montant"].mean().round(1))' },
      ],
    },
    {
      id: 'matplotlib',
      title: 'Visualiser avec Matplotlib',
      blocks: [
        { t: 'p', h: '<b>Matplotlib</b> trace tous les graphiques classiques. Les figures s’affichent sous la cellule.' },
        { t: 'py', code: 'import matplotlib.pyplot as plt\nimport numpy as np\n\nx = np.linspace(0, 2 * np.pi, 100)\nfig, ax = plt.subplots(figsize=(6, 3))\nax.plot(x, np.sin(x), label="sin")\nax.plot(x, np.cos(x), "--", label="cos")\nax.set_title("Fonctions trigonométriques")\nax.set_xlabel("x")\nax.legend()\nax.grid(alpha=0.3)', title: 'Courbes' },
        { t: 'py', code: 'import matplotlib.pyplot as plt\nfig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9, 3.2))\ntotaux = ventes.groupby("magasin")["montant"].sum()\nax1.bar(totaux.index, totaux.values, color=["#3776ab", "#ffd43b"])\nax1.set_title("Ventes par magasin")\nax2.scatter(df["habitants"] / 1e6, df["temp_moy"], s=80, c="#3776ab")\nfor _, r in df.iterrows():\n    ax2.annotate(r["ville"], (r["habitants"] / 1e6, r["temp_moy"]), fontsize=8)\nax2.set_xlabel("millions d\'habitants"); ax2.set_ylabel("°C")\nfig.tight_layout()', title: 'Barres et nuage de points' },
        { t: 'py', code: 'import matplotlib.pyplot as plt\nimport numpy as np\nrng = np.random.default_rng(0)\ntailles = rng.normal(172, 8, 500)\nplt.figure(figsize=(6, 3))\nplt.hist(tailles, bins=25, color="#3776ab", edgecolor="white")\nplt.axvline(tailles.mean(), color="#ffd43b", lw=3, label=f"moyenne {tailles.mean():.1f} cm")\nplt.legend(); plt.title("Distribution des tailles")', title: 'Histogramme' },
        { t: 'callout', kind: 'tip', title: 'Pour aller plus loin', h: '<code>df.plot(kind="bar")</code> trace directement depuis Pandas. <b>Seaborn</b> simplifie les graphiques statistiques, <b>Plotly</b> les rend interactifs.' },
      ],
    },
  ],
  commands: [
    { id: 'pd-dataframe', cmd: 'pd.DataFrame / read_csv', cat: 'Pandas', summary: 'Créer ou charger un tableau de données.', why: 'Point de départ de toute analyse.', syntax: 'pd.DataFrame(dict)  pd.read_csv(f, sep=",")  df.to_csv(f, index=False)', options: [['head() / tail()', 'Premières / dernières lignes'], ['info() / describe()', 'Résumé'], ['shape / dtypes', 'Dimensions / types']], examples: [['import pandas as pd\nd = pd.DataFrame({"a": [1, 2], "b": ["x", "y"]})\nprint(d.shape, d.dtypes.to_dict())', '']] },
    { id: 'pd-select', cmd: 'df[col] / loc / iloc / filtres', cat: 'Pandas', summary: 'Sélectionner des colonnes, lignes, et filtrer.', why: 'Extraire la partie utile des données.', syntax: 'df["col"]  df[["a", "b"]]  df.loc[ligne, col]  df.iloc[i, j]\ndf[df["col"] > x]  df.query("col > x")', options: [['& | ~', 'Combiner des conditions (parenthèses)'], ['isin([...])', 'Appartenance']], examples: [['import pandas as pd\nd = pd.DataFrame({"n": [5, 15, 25]})\nprint(d[d["n"].between(10, 30)])', '']] },
    { id: 'pd-clean', cmd: 'isna / dropna / fillna / drop_duplicates', cat: 'Pandas', summary: 'Nettoyer les données.', why: 'Les vraies données sont sales : manquants, doublons, mauvais types.', syntax: 'df.isna().sum()  df.dropna()  df["c"].fillna(v)  df.drop_duplicates()  df["c"].astype(int)', options: [], examples: [] },
    { id: 'pd-groupby', cmd: 'groupby / agg / pivot_table / merge', cat: 'Pandas', summary: 'Agréger par groupe et joindre des tables.', why: 'Totaux par catégorie, tableaux croisés, jointures type SQL.', syntax: 'df.groupby("c")["v"].sum()\ndf.groupby("c").agg(total=("v", "sum"))\ndf.pivot_table(index=, columns=, values=, aggfunc=)\ndf.merge(autre, on="cle", how="left")', options: [['how', 'inner, left, right, outer']], examples: [] },
    { id: 'plt-plot', cmd: 'plt.subplots / plot / bar / hist / scatter', cat: 'Matplotlib', summary: 'Tracer des graphiques.', why: 'Comprendre et présenter les données.', syntax: 'fig, ax = plt.subplots()\nax.plot(x, y)  ax.bar(cat, val)  ax.hist(data, bins=20)  ax.scatter(x, y)\nax.set_title()  ax.legend()', options: [['figsize=(l, h)', 'Taille en pouces'], ['label + legend()', 'Légende']], examples: [] },
  ],
  quiz: [
    { type: 'mcq', q: 'Quelle est la différence entre loc et iloc ?', choices: ['loc utilise les étiquettes, iloc les positions', 'Aucune', 'iloc est pour les colonnes seulement', 'loc est obsolète'], answer: 0 },
    { type: 'cmd', q: 'Garde seulement les lignes de df où la colonne age est supérieure à 30.', answers: ['df[df["age"] > 30]'], match: ['^df\\[df\\[["\']age["\']\\] ?> ?30\\]$', '^df\\[df\\.age ?> ?30\\]$', '^df\\.query\\(["\']age ?> ?30["\']\\)$'] },
    { type: 'cmd', q: 'Calcule la somme de la colonne montant par magasin.', answers: ['df.groupby("magasin")["montant"].sum()'], match: ['^df\\.groupby\\(["\']magasin["\']\\)\\[["\']montant["\']\\]\\.sum\\(\\)$', '^df\\.groupby\\(["\']magasin["\']\\)\\.montant\\.sum\\(\\)$'] },
    { type: 'mcq', q: 'Comment compter les valeurs manquantes par colonne ?', choices: ['df.isna().sum()', 'df.count()', 'df.null()', 'len(df)'], answer: 0 },
    { type: 'mcq', q: 'merge(..., how="left") garde…', choices: ['toutes les lignes de la table de gauche', 'seulement les lignes communes', 'toutes les lignes des deux tables', 'les lignes de droite'], answer: 0 },
    { type: 'mcq', q: 'Quel graphique pour voir la distribution d’une variable numérique ?', choices: ['Un histogramme', 'Un camembert', 'Une carte', 'Un graphique en barres empilées'], answer: 0 },
  ],
  flashcards: [
    ['Résumé statistique d’un DataFrame ?', '<code>df.describe()</code>'],
    ['Trier par une colonne décroissante ?', '<code>df.sort_values("col", ascending=False)</code>'],
    ['Appliquer une fonction à chaque valeur d’une colonne ?', '<code>df["col"].apply(f)</code> (ou <code>.map</code>)'],
    ['Créer une figure avec 2 graphiques côte à côte ?', '<code>fig, (ax1, ax2) = plt.subplots(1, 2)</code>'],
  ],
  exercises: [
    {
      id: 'py13-e1', title: 'Explorer des ventes',
      prompt: '<p>À partir de <code>df</code>, calcule : <code>ca_total</code> (somme de <code>prix × qte</code>, ajoute d’abord une colonne <code>ca</code>), <code>top_produit</code> (le produit au plus gros chiffre d’affaires cumulé) et <code>ca_par_ville</code> (une Series ville → CA total).</p>',
      starter: 'import pandas as pd\ndf = pd.DataFrame({\n    "produit": ["thé", "café", "thé", "dattes", "café", "dattes", "thé"],\n    "ville": ["Casa", "Rabat", "Rabat", "Casa", "Casa", "Fès", "Fès"],\n    "prix": [25, 40, 25, 60, 40, 60, 25],\n    "qte": [10, 5, 8, 3, 7, 4, 6],\n})\n\nca_total = 0\ntop_produit = ""\nca_par_ville = None\nprint(ca_total, top_produit)\nprint(ca_par_ville)',
      check: "assert 'ca' in df.columns, 'Ajoute la colonne df[\"ca\"] = df[\"prix\"] * df[\"qte\"].'\nassert ca_total == 1500, f'ca_total attendu 1500, obtenu {ca_total}.'\nassert top_produit == 'thé', f'top_produit attendu \"thé\" (600), obtenu {top_produit!r}.'\nassert dict(ca_par_ville) == {'Casa': 710, 'Fès': 390, 'Rabat': 400}, f'ca_par_ville incorrect : {dict(ca_par_ville)}'",
      hint: 'df["ca"] = df["prix"] * df["qte"] ; df.groupby("produit")["ca"].sum().idxmax() ; df.groupby("ville")["ca"].sum()',
      solution: 'import pandas as pd\ndf = pd.DataFrame({\n    "produit": ["thé", "café", "thé", "dattes", "café", "dattes", "thé"],\n    "ville": ["Casa", "Rabat", "Rabat", "Casa", "Casa", "Fès", "Fès"],\n    "prix": [25, 40, 25, 60, 40, 60, 25],\n    "qte": [10, 5, 8, 3, 7, 4, 6],\n})\n\ndf["ca"] = df["prix"] * df["qte"]\nca_total = df["ca"].sum()\ntop_produit = df.groupby("produit")["ca"].sum().idxmax()\nca_par_ville = df.groupby("ville")["ca"].sum()\nprint(ca_total, top_produit)\nprint(ca_par_ville)',
    },
    {
      id: 'py13-e2', title: 'Nettoyage de données',
      prompt: '<p>Nettoie <code>brut</code> dans un nouveau DataFrame <code>propre</code> : supprime les lignes sans <code>nom</code>, supprime les doublons, remplace les <code>age</code> manquants par la <b>médiane</b> des âges, et convertis <code>age</code> en entier.</p>',
      starter: 'import pandas as pd\nimport numpy as np\nbrut = pd.DataFrame({\n    "nom": ["Anas", "Sara", None, "Ali", "Sara", "Nora"],\n    "age": [29, np.nan, 40, 35, np.nan, 22],\n})\n\npropre = brut\nprint(propre)',
      check: "assert propre['nom'].notna().all(), 'Il reste des noms manquants.'\nassert len(propre) == 4, f'On attend 4 lignes (Anas, Sara, Ali, Nora), tu en as {len(propre)}.'\nassert propre['age'].dtype.kind == 'i', 'Convertis age en entier avec .astype(int).'\nassert sorted(propre['age'].tolist()) == [22, 29, 29, 35], f'Âges obtenus : {sorted(propre[\"age\"].tolist())}. La médiane de 29, 35, 22 est 29.'",
      hint: 'propre = brut.dropna(subset=["nom"]).drop_duplicates().copy() ; propre["age"] = propre["age"].fillna(propre["age"].median()).astype(int)',
      solution: 'import pandas as pd\nimport numpy as np\nbrut = pd.DataFrame({\n    "nom": ["Anas", "Sara", None, "Ali", "Sara", "Nora"],\n    "age": [29, np.nan, 40, 35, np.nan, 22],\n})\n\npropre = brut.dropna(subset=["nom"]).drop_duplicates().copy()\npropre["age"] = propre["age"].fillna(propre["age"].median()).astype(int)\nprint(propre)',
    },
    {
      id: 'py13-e3', title: 'Graphique des ventes mensuelles',
      prompt: '<p>Crée la Series <code>par_mois</code> (somme de <code>montant</code> par <code>mois</code>, dans l’ordre jan, fév, mar) puis trace-la en <b>barres</b> avec un titre. La vérification contrôle les données et qu’une figure a été créée.</p>',
      starter: 'import pandas as pd\nimport matplotlib.pyplot as plt\nventes = pd.DataFrame({\n    "mois": ["jan", "jan", "fév", "fév", "mar", "mar"],\n    "montant": [1200, 800, 1500, 950, 1700, 1100],\n})\n\npar_mois = None\n',
      check: "import matplotlib.pyplot as plt\nassert list(par_mois.index) == ['jan', 'fév', 'mar'], 'Garde l’ordre jan, fév, mar (groupby(..., sort=False)).'\nassert list(par_mois.values) == [2000, 2450, 2800], f'Totaux attendus 2000, 2450, 2800 ; obtenus {list(par_mois.values)}.'\nassert plt.get_fignums(), 'Trace le graphique (plt.bar ou par_mois.plot(kind=\"bar\")).'\nax = plt.gcf().axes[0]\nassert ax.get_title(), 'Ajoute un titre avec plt.title(...) ou ax.set_title(...).'",
      hint: 'par_mois = ventes.groupby("mois", sort=False)["montant"].sum() ; plt.bar(par_mois.index, par_mois.values) ; plt.title("…")',
      solution: 'import pandas as pd\nimport matplotlib.pyplot as plt\nventes = pd.DataFrame({\n    "mois": ["jan", "jan", "fév", "fév", "mar", "mar"],\n    "montant": [1200, 800, 1500, 950, 1700, 1100],\n})\n\npar_mois = ventes.groupby("mois", sort=False)["montant"].sum()\nplt.bar(par_mois.index, par_mois.values, color="#3776ab")\nplt.title("Ventes mensuelles")',
    },
  ],
});
