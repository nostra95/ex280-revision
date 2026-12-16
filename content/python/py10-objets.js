/* Python · Module 10 : Programmation orientée objet */
EX280.addChapter({
  track: 'python',
  id: 'py10',
  num: 10,
  level: 'Avancé',
  title: 'Programmation orientée objet',
  short: 'Classes & objets',
  goal: 'Modéliser avec des classes : attributs, méthodes, __init__, héritage, méthodes spéciales (__str__, __len__…), propriétés et dataclasses.',
  sections: [
    {
      id: 'classes',
      title: 'Classes, objets et méthodes',
      blocks: [
        { t: 'p', h: 'Une <b>classe</b> est un plan (comme une image Docker 😉) ; un <b>objet</b> (instance) est une réalisation concrète de ce plan, avec ses propres données (<b>attributs</b>) et comportements (<b>méthodes</b>).' },
        { t: 'py', code: 'class CompteBancaire:\n    banque = "BanquePy"                 # attribut de CLASSE (partagé)\n\n    def __init__(self, titulaire, solde=0):   # constructeur\n        self.titulaire = titulaire      # attributs d\'INSTANCE\n        self.solde = solde\n\n    def deposer(self, montant):\n        self.solde += montant\n        return self.solde\n\n    def retirer(self, montant):\n        if montant > self.solde:\n            raise ValueError("Solde insuffisant")\n        self.solde -= montant\n\ncompte_anas = CompteBancaire("Anas", 100)\ncompte_sara = CompteBancaire("Sara")\ncompte_anas.deposer(50)\nprint(compte_anas.titulaire, compte_anas.solde, compte_sara.solde, compte_anas.banque)' },
        { t: 'callout', kind: 'info', title: 'self', h: '<code>self</code> désigne l’objet sur lequel la méthode est appelée. <code>compte_anas.deposer(50)</code> est équivalent à <code>CompteBancaire.deposer(compte_anas, 50)</code>.' },
        { t: 'diagram', caption: 'Une classe, plusieurs instances indépendantes.',
          svg: () => D.svg(760, 170, [
            D.box(20, 50, 220, 80, 'class CompteBancaire', 'code', '__init__, deposer, retirer'),
            D.arrow(240, 75, 380, 40, 'CompteBancaire("Anas", 100)'), D.arrow(240, 105, 380, 135, 'CompteBancaire("Sara")', { dy: 16 }),
            D.box(380, 15, 260, 55, 'compte_anas', 'ok', 'titulaire="Anas", solde=150'),
            D.box(380, 105, 260, 55, 'compte_sara', 'ok', 'titulaire="Sara", solde=0'),
          ], 'Classe et instances') },
      ],
    },
    {
      id: 'heritage',
      title: 'Héritage et polymorphisme',
      blocks: [
        { t: 'py', code: 'class Animal:\n    def __init__(self, nom):\n        self.nom = nom\n\n    def parler(self):\n        return "..."\n\n    def presenter(self):\n        return f"{self.nom} dit {self.parler()}"\n\nclass Chat(Animal):              # Chat hérite d\'Animal\n    def parler(self):            # redéfinition (override)\n        return "Miaou"\n\nclass Chameau(Animal):\n    def __init__(self, nom, bosses=1):\n        super().__init__(nom)    # appelle le constructeur parent\n        self.bosses = bosses\n\n    def parler(self):\n        return "Blblbl"\n\nfor a in [Chat("Mimi"), Chameau("Saïd", 2), Animal("???")]:\n    print(a.presenter())        # polymorphisme : même appel, comportements différents\nprint(isinstance(Chat("x"), Animal))' },
      ],
    },
    {
      id: 'speciales',
      title: 'Méthodes spéciales, propriétés et dataclasses',
      blocks: [
        { t: 'py', code: 'class Vecteur:\n    def __init__(self, x, y):\n        self.x, self.y = x, y\n    def __repr__(self):                 # affichage technique\n        return f"Vecteur({self.x}, {self.y})"\n    def __str__(self):                  # affichage pour print\n        return f"({self.x}, {self.y})"\n    def __add__(self, autre):           # v1 + v2\n        return Vecteur(self.x + autre.x, self.y + autre.y)\n    def __eq__(self, autre):            # v1 == v2\n        return (self.x, self.y) == (autre.x, autre.y)\n    def __abs__(self):                  # abs(v)\n        return (self.x ** 2 + self.y ** 2) ** 0.5\n\nv = Vecteur(3, 4) + Vecteur(1, 1)\nprint(v, repr(v), abs(Vecteur(3, 4)), v == Vecteur(4, 5))' },
        { t: 'py', code: 'class Temperature:\n    def __init__(self, celsius):\n        self.celsius = celsius\n\n    @property                           # se lit comme un attribut\n    def fahrenheit(self):\n        return self.celsius * 9 / 5 + 32\n\n    @property\n    def celsius(self):\n        return self._celsius\n\n    @celsius.setter                     # validation à l\'écriture\n    def celsius(self, valeur):\n        if valeur < -273.15:\n            raise ValueError("Impossible : sous le zéro absolu")\n        self._celsius = valeur\n\nt = Temperature(25)\nprint(t.fahrenheit)\nt.celsius = 40\nprint(t.fahrenheit)' },
        { t: 'py', code: 'from dataclasses import dataclass, field\n\n@dataclass                               # génère __init__, __repr__, __eq__\nclass Produit:\n    nom: str\n    prix: float\n    quantite: int = 0\n    tags: list = field(default_factory=list)\n\n    def total(self):\n        return self.prix * self.quantite\n\np = Produit("Thé", 25.0, 3)\nprint(p, p.total(), p == Produit("Thé", 25.0, 3))' },
        { t: 'callout', kind: 'tip', title: 'Conventions', h: 'Classes en <code>PascalCase</code>. Un attribut préfixé par <code>_</code> est « privé par convention ». Préfère la <b>composition</b> (un objet contient d’autres objets) à des hiérarchies d’héritage profondes.' },
      ],
    },
  ],
  commands: [
    { id: 'py-class', cmd: 'class / __init__ / self', cat: 'Objets', summary: 'Définir une classe et son constructeur.', why: 'Regrouper données et comportements.', syntax: 'class Nom(Parent):\n    def __init__(self, a):\n        self.a = a\n    def methode(self):\n        ...', options: [['super().__init__()', 'Appeler le parent'], ['@classmethod', 'Méthode de classe (cls)'], ['@staticmethod', 'Fonction rangée dans la classe']], examples: [['class Point:\n    def __init__(self, x, y):\n        self.x, self.y = x, y\n    def distance(self):\n        return (self.x ** 2 + self.y ** 2) ** 0.5\nprint(Point(3, 4).distance())', '']] },
    { id: 'py-dunder', cmd: '__str__ __repr__ __len__ __eq__', cat: 'Objets', summary: 'Méthodes spéciales (« dunder »).', why: 'Faire fonctionner print, len, +, ==, for… avec tes objets.', syntax: '__str__ __repr__ __len__ __getitem__ __iter__ __add__ __eq__ __lt__ __call__', options: [['__lt__', 'Permet sorted()'], ['__getitem__', 'obj[i]'], ['__call__', 'obj()']], examples: [['class Playlist:\n    def __init__(self, titres):\n        self.titres = titres\n    def __len__(self):\n        return len(self.titres)\nprint(len(Playlist(["a", "b"])))', '']] },
    { id: 'py-property', cmd: '@property', cat: 'Objets', summary: 'Attribut calculé ou validé.', why: 'Garder une interface simple tout en contrôlant les valeurs.', syntax: '@property\ndef x(self): ...\n@x.setter\ndef x(self, v): ...', options: [], examples: [] },
    { id: 'py-dataclass', cmd: '@dataclass', cat: 'Objets', summary: 'Classe de données sans code répétitif.', why: 'Génère __init__, __repr__, __eq__ automatiquement.', syntax: '@dataclass\nclass Nom:\n    champ: type = defaut', options: [['frozen=True', 'Immuable'], ['order=True', 'Comparaisons'], ['field(default_factory=list)', 'Défaut mutable']], examples: [['from dataclasses import dataclass\n@dataclass(order=True)\nclass Note:\n    valeur: float\n    eleve: str\nprint(sorted([Note(15, "Anas"), Note(12, "Ali")]))', '']] },
  ],
  quiz: [
    { type: 'mcq', q: 'À quoi sert __init__ ?', choices: ['Initialiser les attributs d’un nouvel objet', 'Détruire l’objet', 'Importer la classe', 'Afficher l’objet'], answer: 0 },
    { type: 'mcq', q: 'Que représente self ?', choices: ['L’instance sur laquelle la méthode est appelée', 'La classe parente', 'Le module', 'Un mot-clé réservé obligatoire'], answer: 0 },
    { type: 'mcq', q: 'Quelle méthode est utilisée par print(obj) ?', choices: ['__str__', '__init__', '__len__', '__print__'], answer: 0 },
    { type: 'mcq', q: 'class Chat(Animal) signifie…', choices: ['Chat hérite d’Animal', 'Animal hérite de Chat', 'Chat contient un Animal', 'Chat est une instance d’Animal'], answer: 0 },
    { type: 'cmd', q: 'Écris le décorateur qui génère automatiquement __init__ et __repr__ pour une classe de données.', answers: ['@dataclass'], match: ['^@(dataclasses\\.)?dataclass(\\(\\))?$'] },
    { type: 'mcq', q: 'Dans le constructeur d’une sous-classe, comment appeler celui du parent ?', choices: ['super().__init__(...)', 'parent.__init__()', 'self.__init__()', 'Animal()'], answer: 0 },
  ],
  flashcards: [
    ['Attribut de classe vs d’instance ?', 'Classe : partagé par tous les objets. Instance : propre à chaque objet (<code>self.x</code>).'],
    ['__repr__ vs __str__ ?', '<code>__repr__</code> : représentation technique (debug) ; <code>__str__</code> : affichage lisible (print).'],
    ['Polymorphisme ?', 'Même appel de méthode, comportement différent selon la classe de l’objet.'],
  ],
  exercises: [
    {
      id: 'py10-e1', title: 'Classe Rectangle',
      prompt: '<p>Crée la classe <code>Rectangle</code> avec <code>largeur</code> et <code>hauteur</code>, les méthodes <code>aire()</code>, <code>perimetre()</code>, <code>est_carre()</code> et une méthode <code>__str__</code> qui renvoie <code>"Rectangle 3x4"</code>.</p>',
      starter: 'class Rectangle:\n    pass\n\nr = Rectangle(3, 4)\nprint(r, r.aire(), r.perimetre(), r.est_carre())',
      check: "r = Rectangle(3, 4)\nassert r.largeur == 3 and r.hauteur == 4, 'Stocke largeur et hauteur dans self.'\nassert r.aire() == 12 and r.perimetre() == 14, 'aire = l * h ; périmètre = 2 * (l + h).'\nassert r.est_carre() is False and Rectangle(5, 5).est_carre() is True, 'est_carre doit renvoyer un booléen.'\nassert str(r) == 'Rectangle 3x4', f'str(r) doit valoir \"Rectangle 3x4\", tu as {str(r)!r}.'",
      hint: 'def __init__(self, largeur, hauteur): self.largeur = largeur … ; def __str__(self): return f"Rectangle {self.largeur}x{self.hauteur}"',
      solution: 'class Rectangle:\n    def __init__(self, largeur, hauteur):\n        self.largeur = largeur\n        self.hauteur = hauteur\n\n    def aire(self):\n        return self.largeur * self.hauteur\n\n    def perimetre(self):\n        return 2 * (self.largeur + self.hauteur)\n\n    def est_carre(self):\n        return self.largeur == self.hauteur\n\n    def __str__(self):\n        return f"Rectangle {self.largeur}x{self.hauteur}"\n\nr = Rectangle(3, 4)\nprint(r, r.aire(), r.perimetre(), r.est_carre())',
    },
    {
      id: 'py10-e2', title: 'Héritage : employés',
      prompt: '<p>Complète : <code>Employe(nom, salaire)</code> a une méthode <code>salaire_annuel()</code> (12 × salaire). <code>Manager</code> hérite d’<code>Employe</code>, reçoit en plus une <code>prime</code>, et son salaire annuel = 12 × salaire + prime.</p>',
      starter: 'class Employe:\n    pass\n\nclass Manager(Employe):\n    pass\n\nequipe = [Employe("Ali", 8000), Manager("Sara", 12000, 20000)]\nprint([e.salaire_annuel() for e in equipe])',
      check: "assert issubclass(Manager, Employe), 'Manager doit hériter de Employe.'\nassert Employe('A', 8000).salaire_annuel() == 96000, 'Employe : 12 × salaire.'\nm = Manager('S', 12000, 20000)\nassert m.nom == 'S' and m.salaire_annuel() == 164000, 'Manager : 12 × salaire + prime (utilise super().__init__).'",
      hint: 'Dans Manager.__init__ : super().__init__(nom, salaire) puis self.prime = prime. Dans salaire_annuel : return super().salaire_annuel() + self.prime',
      solution: 'class Employe:\n    def __init__(self, nom, salaire):\n        self.nom = nom\n        self.salaire = salaire\n\n    def salaire_annuel(self):\n        return 12 * self.salaire\n\nclass Manager(Employe):\n    def __init__(self, nom, salaire, prime):\n        super().__init__(nom, salaire)\n        self.prime = prime\n\n    def salaire_annuel(self):\n        return super().salaire_annuel() + self.prime\n\nequipe = [Employe("Ali", 8000), Manager("Sara", 12000, 20000)]\nprint([e.salaire_annuel() for e in equipe])',
    },
    {
      id: 'py10-e3', title: 'Panier avec dataclass',
      prompt: '<p>Crée une <code>@dataclass</code> <code>Article(nom: str, prix: float, qte: int = 1)</code> et une classe <code>Panier</code> avec <code>ajouter(article)</code>, <code>total()</code> et <code>__len__</code> (nombre total d’unités).</p>',
      starter: 'from dataclasses import dataclass\n\n# Article et Panier ici\n\np = Panier()\np.ajouter(Article("Thé", 25.0, 2))\np.ajouter(Article("Dattes", 60.0))\nprint(p.total(), len(p))',
      check: "a = Article('X', 10.0)\nassert a.qte == 1 and a == Article('X', 10.0, 1), 'Article doit être une dataclass avec qte = 1 par défaut.'\np = Panier(); p.ajouter(Article('Thé', 25.0, 2)); p.ajouter(Article('Dattes', 60.0))\nassert p.total() == 110.0, f'total attendu 110.0, obtenu {p.total()}.'\nassert len(p) == 3, f'len(p) doit compter les unités : 3, obtenu {len(p)}.'",
      hint: 'Panier garde une liste self.articles ; total = sum(a.prix * a.qte …) ; __len__ = sum(a.qte …).',
      solution: 'from dataclasses import dataclass\n\n@dataclass\nclass Article:\n    nom: str\n    prix: float\n    qte: int = 1\n\nclass Panier:\n    def __init__(self):\n        self.articles = []\n\n    def ajouter(self, article):\n        self.articles.append(article)\n\n    def total(self):\n        return sum(a.prix * a.qte for a in self.articles)\n\n    def __len__(self):\n        return sum(a.qte for a in self.articles)\n\np = Panier()\np.ajouter(Article("Thé", 25.0, 2))\np.ajouter(Article("Dattes", 60.0))\nprint(p.total(), len(p))',
    },
  ],
});
