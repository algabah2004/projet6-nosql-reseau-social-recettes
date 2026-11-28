# 🍲 Projet 6 — Réseau social de partage de recettes (MongoDB)

> Modélisation NoSQL orientée documents d'un réseau social culinaire : recettes, ingrédients et allergènes, commentaires imbriqués, collections personnelles et abonnements.

![MongoDB](https://img.shields.io/badge/MongoDB-%E2%89%A5%206-47A248?logo=mongodb&logoColor=white)
![mongosh](https://img.shields.io/badge/mongosh-%E2%89%A5%202-13AA52?logo=mongodb&logoColor=white)
![Validation](https://img.shields.io/badge/validation-%24jsonSchema-blue)
![Documents](https://img.shields.io/badge/jeu%20de%20donn%C3%A9es-133%20documents-orange)

**Cours :** Bases de données NoSQL — DIC1 / GIT — École Polytechnique de Thiès

**Membres du groupe :** Mame Goumba Amar · Mouhamadou Saliou Barry · Serigne Fallou Ngom · Algassimou Bah

---

## 📑 Sommaire

- [Livrables](#-livrables)
- [Modèle de données](#-modèle-de-données)
- [Design patterns utilisés](#-design-patterns-utilisés)
- [Structure du dépôt](#-structure-du-dépôt)
- [Installation et exécution](#-installation-et-exécution)
- [Requêtes de démonstration](#-requêtes-de-démonstration)

---

## 📦 Livrables

| # | Livrable | Emplacement |
| --- | --- | --- |
| 1 à 5 | Modèle commenté, justifications *embedded* / *référencé*, schémas `$jsonSchema`, deux design patterns, jeu de données | [`docs/01_Dossier_de_modelisation.pdf`](docs/01_Dossier_de_modelisation.pdf) |
| 6 | Les 4 questions fondamentales | [`docs/02_Les_4_questions_fondamentales.pdf`](docs/02_Les_4_questions_fondamentales.pdf) |
| — | Code mongosh exécutable | [`scripts/`](scripts/) |
| — | Jeu de données de démonstration (JSON, 133 documents) | [`donnees/`](donnees/) |

---

## 🗂 Modèle de données

Base `recettes_social` — 6 collections métier + 1 collection de référentiels.

```mermaid
erDiagram
    UTILISATEURS ||--o{ RECETTES : "publie (auteur)"
    UTILISATEURS ||--o{ COMMENTAIRES : "écrit"
    UTILISATEURS ||--o{ COLLECTIONS_PERSO : "possède"
    UTILISATEURS ||--o{ ABONNEMENTS : "abonné / suivi"
    RECETTES ||--o{ COMMENTAIRES : "reçoit"
    RECETTES }o--o{ COLLECTIONS_PERSO : "sauvegardée dans"
    INGREDIENTS ||--o{ RECETTES : "lignes d'ingrédients"
    COMMENTAIRES ||--o{ COMMENTAIRES : "réponses (parentId)"
```

| Collection | Rôle | Documents |
| --- | --- | ---: |
| `utilisateurs` | Profils, régimes alimentaires, allergies déclarées, compteurs calculés | 8 |
| `ingredients` | Catalogue de référence : allergènes (14 allergènes UE INCO), régimes incompatibles, substituts | 60 |
| `recettes` | Collection centrale : ingrédients embarqués, étapes, champs calculés (`allergenes`, `sansAllergenes`, `regimesCompatibles`, `stats`) | 12 |
| `commentaires` | Avis notés et fils de réponses imbriquées (`parentId` + `ancetres`) | 32 |
| `collections_perso` | Collections personnelles de recettes (publiques ou privées) | 5 |
| `abonnements` | Relation N-N « suit » entre utilisateurs | 16 |
| `referentiels` | Listes fermées : allergènes, régimes, unités | 3 |

**Choix structurants :**

- **Embarqué :** lignes d'ingrédients et étapes dans la recette (lues toujours ensemble, bornées).
- **Référencé :** commentaires, abonnements, collections perso (croissance non bornée → jamais de tableau d'abonnés ou de commentaires dans un document).
- **Validation stricte :** chaque collection est protégée par un validateur `$jsonSchema` (types, énumérations, motifs, bornes).
- **18 index justifiés**, chacun associé à une requête fréquente (index multiclé, texte français, index unique partiel « une note par utilisateur et par recette »…).

---

## 🧩 Design patterns utilisés

| Pattern | Où | Pourquoi |
| --- | --- | --- |
| **Computed** | `recettes.allergenes`, `sansAllergenes`, `regimesCompatibles`, `stats.noteMoyenne`, `utilisateurs.stats` | Le filtrage par allergies est la requête la plus fréquente : on précalcule à l'écriture plutôt qu'à chaque lecture. |
| **Tree** | `commentaires.parentId` + `commentaires.ancetres` | Récupérer tout un sous-arbre de réponses en **une seule requête indexée**, sans `$graphLookup` récursif. |
| **Extended Reference** | `auteur`, `nom` d'ingrédient, `suivi`, `abonne`… | Copier les quelques champs affichés pour éviter les `$lookup` sur les pages les plus consultées. |

Les écritures passent par des **fonctions métier** ([`00_fonctions_metier.js`](scripts/00_fonctions_metier.js)) exécutées en **transaction** sur un replica set, ce qui garantit la cohérence des champs calculés.

---

## 📁 Structure du dépôt

```
projet6-nosql-reseau-social-recettes/
├── README.md
├── docs/
│   ├── 01_Dossier_de_modelisation.pdf        # Livrables 1 à 5
│   └── 02_Les_4_questions_fondamentales.pdf  # Livrable 6
├── scripts/
│   ├── 00_fonctions_metier.js                # écritures : champs calculés, arbre, transactions
│   ├── 01_creation_collections_validation.js # 6 collections + validateurs $jsonSchema
│   ├── 02_index.js                           # 18 index justifiés
│   ├── 03_jeu_de_donnees.js                  # 133 documents de démonstration
│   ├── 04_requetes_demo.js                   # 11 requêtes métier + plans d'exécution
│   ├── 05_tests_validation.js                # 19 écritures invalides, toutes refusées
│   └── reinitialiser.sh                      # rejoue 01 → 05 depuis une base vide
└── donnees/                                  # export JSON (Extended JSON) des 6 collections
    ├── utilisateurs.json
    ├── ingredients.json
    ├── recettes.json
    ├── commentaires.json
    ├── collections_perso.json
    └── abonnements.json
```

---

## 🚀 Installation et exécution

**Prérequis :** MongoDB ≥ 6 (testé sur 8.3, replica set) et `mongosh` ≥ 2.

### Option 1 — Tout rejouer depuis une base vide (recommandé)

```bash
git clone https://github.com/algabah2004/projet6-nosql-reseau-social-recettes.git
cd projet6-nosql-reseau-social-recettes/scripts
./reinitialiser.sh                                                 # mongodb://localhost:27017 par défaut
./reinitialiser.sh "mongodb+srv://user:mdp@cluster.mongodb.net"    # MongoDB Atlas
```

> Sur un `mongod` autonome (sans replica set), les fonctions métier s'exécutent sans transaction ; tout le reste fonctionne à l'identique.

### Option 2 — Importer les données JSON sans exécuter le script 03

```bash
mongosh scripts/01_creation_collections_validation.js        # crée les validateurs
for c in utilisateurs ingredients recettes commentaires collections_perso abonnements; do
  mongoimport --db recettes_social --collection $c --jsonArray --file donnees/$c.json
done
mongosh scripts/02_index.js
```

---

## 🔎 Requêtes de démonstration

Le script [`04_requetes_demo.js`](scripts/04_requetes_demo.js) affiche le résultat **et le plan d'exécution** de chaque requête :

| # | Cas d'usage |
| --- | --- |
| Q1 | Catalogue filtré selon le profil d'un utilisateur (allergies + régimes) |
| Q2 | Recettes à adapter : allergène présent mais substitut disponible |
| Q3 | Page d'une recette : recette + 5 derniers commentaires racines |
| Q4 | Fil de réponses imbriquées : tout le sous-arbre d'un commentaire en une requête |
| Q5 | Nouvel avis noté → statistiques mises à jour sans recalcul |
| Q6 | Fil d'actualité : dernières recettes des comptes suivis |
| Q7 | Abonnés d'un compte populaire : compteur O(1) + pagination par curseur |
| Q8 | Recherche plein texte (français) combinée au filtre d'allergies |
| Q9 | Maintenance du Computed pattern quand un ingrédient change d'allergènes |
| Q10 | Statistiques : meilleurs auteurs |
| Q11 | Collections publiques contenant une recette donnée |

Le script [`05_tests_validation.js`](scripts/05_tests_validation.js) prouve que les schémas de validation refusent **19 écritures invalides** (pays hors ISO, allergène inconnu, note > 5, quantité négative…).
