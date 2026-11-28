// =============================================================================
//  Projet 6 — Réseau social de partage de recettes de cuisine
//  Script 01 : création des collections + schémas de validation $jsonSchema
//  Exécution : mongosh "mongodb://localhost:27017" 01_creation_collections_validation.js
// =============================================================================
db = db.getSiblingDB("recettes_social");
db.dropDatabase();

// ---------------------------------------------------------------------------
// Référentiels partagés (codes fermés réutilisés dans plusieurs schémas)
// ---------------------------------------------------------------------------
// Les 14 allergènes à déclaration obligatoire (règlement UE INCO n°1169/2011)
const ALLERGENES = [
  "gluten", "crustaces", "oeufs", "poisson", "arachides", "soja", "lait",
  "fruits_a_coque", "celeri", "moutarde", "sesame", "sulfites", "lupin", "mollusques"
];
// Régimes alimentaires déclarables par un utilisateur
const REGIMES = ["vegetarien", "vegan", "pescetarien", "halal", "casher", "sans_porc", "sans_alcool"];
// Unités de mesure autorisées dans une ligne d'ingrédient
const UNITES = ["g", "kg", "ml", "cl", "l", "c_a_soupe", "c_a_cafe", "piece", "pincee",
                "gousse", "botte", "tranche", "sachet", "verre", "au_gout"];

// Petit référentiel stocké en base pour que l'application (et le jury) puisse le lire
db.createCollection("referentiels");
db.referentiels.insertMany([
  { _id: "allergenes", valeurs: ALLERGENES, source: "Règlement (UE) n°1169/2011, annexe II" },
  { _id: "regimes", valeurs: REGIMES },
  { _id: "unites", valeurs: UNITES }
]);

// ---------------------------------------------------------------------------
// 1. utilisateurs
// ---------------------------------------------------------------------------
db.createCollection("utilisateurs", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      title: "Utilisateur du réseau social",
      required: ["pseudo", "email", "pays", "regimes", "allergies", "stats", "statut", "dateInscription", "schemaVersion"],
      properties: {
        _id: { bsonType: "objectId" },
        pseudo: { bsonType: "string", pattern: "^[a-z0-9_]{3,30}$",
                  description: "identifiant public, minuscules/chiffres/_ (3 à 30 car.)" },
        email: { bsonType: "string", pattern: "^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$" },
        nomAffiche: { bsonType: "string", maxLength: 80 },
        pays: { bsonType: "string", pattern: "^[A-Z]{2}$", description: "code ISO 3166-1 alpha-2 (SN, FR, CI…)" },
        ville: { bsonType: "string", maxLength: 80 },
        bio: { bsonType: "string", maxLength: 500 },
        avatarUrl: { bsonType: "string" },
        regimes: { bsonType: "array", uniqueItems: true, maxItems: 7,
                   items: { enum: REGIMES } },
        allergies: { bsonType: "array", uniqueItems: true, maxItems: 14,
                     items: { enum: ALLERGENES },
                     description: "codes d'allergènes déclarés — utilisés pour filtrer les recettes" },
        stats: {
          bsonType: "object",
          required: ["nbAbonnes", "nbAbonnements", "nbRecettes"],
          description: "compteurs calculés (Computed pattern), maintenus par $inc",
          properties: {
            nbAbonnes: { bsonType: "int", minimum: 0 },
            nbAbonnements: { bsonType: "int", minimum: 0 },
            nbRecettes: { bsonType: "int", minimum: 0 }
          }
        },
        statut: { enum: ["actif", "suspendu", "supprime"] },
        dateInscription: { bsonType: "date" },
        schemaVersion: { bsonType: "int", minimum: 1 }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

// ---------------------------------------------------------------------------
// 2. ingredients (catalogue de référence)
// ---------------------------------------------------------------------------
db.createCollection("ingredients", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      title: "Ingrédient du catalogue",
      required: ["nom", "nomNormalise", "categorie", "uniteParDefaut", "allergenes", "regimesIncompatibles", "schemaVersion"],
      properties: {
        nom: { bsonType: "string", minLength: 2, maxLength: 80 },
        nomNormalise: { bsonType: "string", pattern: "^[a-z0-9_]+$", description: "clé unique sans accent" },
        categorie: { enum: ["legume", "fruit", "cereale", "legumineuse", "viande", "volaille", "poisson",
                            "fruit_de_mer", "produit_laitier", "oeuf", "matiere_grasse", "epice", "herbe",
                            "condiment", "sucre", "boisson", "fruit_sec", "autre"] },
        uniteParDefaut: { enum: UNITES },
        allergenes: { bsonType: "array", uniqueItems: true, items: { enum: ALLERGENES } },
        regimesIncompatibles: { bsonType: "array", uniqueItems: true, items: { enum: REGIMES },
                                description: "régimes pour lesquels l'ingrédient est interdit" },
        substituts: {
          bsonType: "array", maxItems: 10,
          description: "substituts possibles (références étendues : id + nom recopié)",
          items: {
            bsonType: "object",
            required: ["ingredientId", "nom", "ratio"],
            properties: {
              ingredientId: { bsonType: "objectId" },
              nom: { bsonType: "string" },
              ratio: { bsonType: ["double", "int"], minimum: 0.1, maximum: 10,
                       description: "quantité de substitut pour 1 unité d'origine" },
              note: { bsonType: "string", maxLength: 200 }
            }
          }
        },
        schemaVersion: { bsonType: "int", minimum: 1 }
      }
    }
  }
});

// ---------------------------------------------------------------------------
// 3. recettes (collection centrale)
// ---------------------------------------------------------------------------
const ligneIngredient = {
  bsonType: "object",
  required: ["ingredientId", "nom", "quantite", "unite", "allergenes"],
  properties: {
    ingredientId: { bsonType: "objectId", description: "référence vers ingredients._id" },
    nom: { bsonType: "string", description: "copie du nom (Extended Reference) pour l'affichage" },
    quantite: { bsonType: ["double", "int"], minimum: 0, maximum: 100000 },
    unite: { enum: UNITES },
    preparation: { bsonType: "string", maxLength: 100, description: "ex. « émincé », « en dés »" },
    optionnel: { bsonType: "bool" },
    allergenes: { bsonType: "array", uniqueItems: true, items: { enum: ALLERGENES },
                  description: "copie des allergènes du catalogue au moment de l'écriture" }
  }
};

db.createCollection("recettes", {
  validator: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Recette publiée sur le réseau",
          required: ["titre", "slug", "auteur", "ingredients", "etapes", "temps", "portions", "difficulte",
                     "categories", "allergenes", "sansAllergenes", "regimesCompatibles", "stats", "statut",
                     "dateCreation", "schemaVersion"],
          properties: {
            titre: { bsonType: "string", minLength: 3, maxLength: 120 },
            slug: { bsonType: "string", pattern: "^[a-z0-9-]+$" },
            description: { bsonType: "string", maxLength: 2000 },
            auteur: {
              bsonType: "object", required: ["_id", "pseudo"],
              description: "Extended Reference vers utilisateurs",
              properties: { _id: { bsonType: "objectId" }, pseudo: { bsonType: "string" } }
            },
            cuisine: { bsonType: "string", maxLength: 50, description: "origine culinaire (sénégalaise, française…)" },
            ingredients: { bsonType: "array", minItems: 5, maxItems: 30, items: ligneIngredient,
                           description: "contrainte métier : 5 à 30 ingrédients" },
            etapes: {
              bsonType: "array", minItems: 1, maxItems: 40,
              items: {
                bsonType: "object", required: ["ordre", "texte"],
                properties: {
                  ordre: { bsonType: "int", minimum: 1 },
                  texte: { bsonType: "string", minLength: 5, maxLength: 1500 },
                  dureeMin: { bsonType: "int", minimum: 0, maximum: 1440 }
                }
              }
            },
            temps: {
              bsonType: "object", required: ["preparationMin", "cuissonMin", "totalMin"],
              properties: {
                preparationMin: { bsonType: "int", minimum: 0, maximum: 1440 },
                cuissonMin: { bsonType: "int", minimum: 0, maximum: 1440 },
                reposMin: { bsonType: "int", minimum: 0, maximum: 4320 },
                totalMin: { bsonType: "int", minimum: 1, maximum: 7200 }
              }
            },
            portions: { bsonType: "int", minimum: 1, maximum: 100 },
            difficulte: { enum: ["facile", "moyen", "difficile"] },
            categories: { bsonType: "array", minItems: 1, maxItems: 8, uniqueItems: true,
                          items: { enum: ["entree", "plat", "dessert", "boisson", "petit_dejeuner", "gouter",
                                          "accompagnement", "sauce", "street_food", "fete"] } },
            photos: {
              bsonType: "array", maxItems: 10,
              items: { bsonType: "object", required: ["url"],
                       properties: { url: { bsonType: "string" }, legende: { bsonType: "string" },
                                     principale: { bsonType: "bool" } } }
            },
            // ---- champs calculés (Computed pattern) ----
            allergenes: { bsonType: "array", uniqueItems: true, items: { enum: ALLERGENES },
                          description: "union des allergènes des ingrédients (affichage)" },
            sansAllergenes: { bsonType: "array", uniqueItems: true, items: { enum: ALLERGENES },
                              description: "complément : allergènes ABSENTS — sert au filtrage indexé" },
            regimesCompatibles: { bsonType: "array", uniqueItems: true, items: { enum: REGIMES } },
            stats: {
              bsonType: "object",
              required: ["nbNotes", "sommeNotes", "noteMoyenne", "nbCommentaires", "nbSauvegardes"],
              properties: {
                nbNotes: { bsonType: "int", minimum: 0 },
                sommeNotes: { bsonType: "int", minimum: 0 },
                noteMoyenne: { bsonType: ["double", "int"], minimum: 0, maximum: 5 },
                nbCommentaires: { bsonType: "int", minimum: 0 },
                nbSauvegardes: { bsonType: "int", minimum: 0 }
              }
            },
            statut: { enum: ["brouillon", "publiee", "archivee"] },
            dateCreation: { bsonType: "date" },
            datePublication: { bsonType: "date" },
            dateMaj: { bsonType: "date" },
            schemaVersion: { bsonType: "int", minimum: 1 }
          }
        }
      },
      // Règle inter-champs impossible en $jsonSchema seul : le temps total couvre préparation + cuisson
      { $expr: { $gte: ["$temps.totalMin", { $add: ["$temps.preparationMin", "$temps.cuissonMin"] }] } }
    ]
  },
  validationLevel: "strict",
  validationAction: "error"
});

// ---------------------------------------------------------------------------
// 4. commentaires (Tree pattern : parentId + tableau d'ancêtres)
// ---------------------------------------------------------------------------
db.createCollection("commentaires", {
  validator: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Commentaire ou réponse sur une recette",
          required: ["recetteId", "auteur", "texte", "parentId", "ancetres", "profondeur",
                     "nbReponses", "statut", "dateCreation", "schemaVersion"],
          properties: {
            recetteId: { bsonType: "objectId" },
            auteur: { bsonType: "object", required: ["_id", "pseudo"],
                      properties: { _id: { bsonType: "objectId" }, pseudo: { bsonType: "string" } } },
            texte: { bsonType: "string", minLength: 1, maxLength: 3000 },
            note: { bsonType: "int", minimum: 1, maximum: 5 },
            parentId: { bsonType: ["objectId", "null"], description: "null = commentaire racine" },
            ancetres: { bsonType: "array", maxItems: 5, items: { bsonType: "objectId" },
                        description: "chemin depuis la racine (Tree pattern — Array of Ancestors)" },
            profondeur: { bsonType: "int", minimum: 0, maximum: 5 },
            nbReponses: { bsonType: "int", minimum: 0 },
            statut: { enum: ["visible", "masque", "supprime"] },
            dateCreation: { bsonType: "date" },
            dateModif: { bsonType: "date" },
            schemaVersion: { bsonType: "int", minimum: 1 }
          },
          // Règle métier : seul un commentaire racine peut porter une note ; une réponse a un parent.
          oneOf: [
            { properties: { parentId: { bsonType: "null" }, profondeur: { enum: [0] } } },
            { properties: { parentId: { bsonType: "objectId" }, profondeur: { minimum: 1 } },
              not: { required: ["note"] } }
          ]
        }
      },
      // Cohérence de l'arbre : profondeur = nombre d'ancêtres
      { $expr: { $eq: ["$profondeur", { $size: "$ancetres" }] } }
    ]
  }
});

// ---------------------------------------------------------------------------
// 5. collections_perso (« Collections » personnelles de recettes)
//    Nommée ainsi pour ne pas confondre avec la notion de collection MongoDB.
// ---------------------------------------------------------------------------
db.createCollection("collections_perso", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["proprietaire", "nom", "visibilite", "recettes", "nbRecettes", "dateCreation", "schemaVersion"],
      properties: {
        proprietaire: { bsonType: "object", required: ["_id", "pseudo"],
                        properties: { _id: { bsonType: "objectId" }, pseudo: { bsonType: "string" } } },
        nom: { bsonType: "string", minLength: 1, maxLength: 60 },
        description: { bsonType: "string", maxLength: 300 },
        visibilite: { enum: ["public", "prive"] },
        recettes: {
          bsonType: "array", maxItems: 500,
          description: "références étendues vers recettes (borné à 500)",
          items: { bsonType: "object", required: ["recetteId", "titre", "dateAjout"],
                   properties: { recetteId: { bsonType: "objectId" }, titre: { bsonType: "string" },
                                 photoUrl: { bsonType: "string" }, dateAjout: { bsonType: "date" } } }
        },
        nbRecettes: { bsonType: "int", minimum: 0, maximum: 500 },
        dateCreation: { bsonType: "date" },
        dateMaj: { bsonType: "date" },
        schemaVersion: { bsonType: "int", minimum: 1 }
      }
    }
  }
});

// ---------------------------------------------------------------------------
// 6. abonnements (relation N-N « suit » entre utilisateurs)
// ---------------------------------------------------------------------------
db.createCollection("abonnements", {
  validator: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          required: ["abonne", "suivi", "dateAbonnement"],
          properties: {
            abonne: { bsonType: "object", required: ["_id", "pseudo"],
                      properties: { _id: { bsonType: "objectId" }, pseudo: { bsonType: "string" } } },
            suivi: { bsonType: "object", required: ["_id", "pseudo"],
                     properties: { _id: { bsonType: "objectId" }, pseudo: { bsonType: "string" } } },
            dateAbonnement: { bsonType: "date" }
          }
        }
      },
      // On ne peut pas s'abonner à soi-même
      { $expr: { $ne: ["$abonne._id", "$suivi._id"] } }
    ]
  }
});

print("Collections créées : " + db.getCollectionNames().sort().join(", "));
