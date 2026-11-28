// =============================================================================
//  Script 02 : index — chaque index est justifié par une requête fréquente
// =============================================================================
db = db.getSiblingDB("recettes_social");

// ---- utilisateurs ----------------------------------------------------------
db.utilisateurs.createIndex({ pseudo: 1 }, { unique: true, name: "ux_pseudo" });
db.utilisateurs.createIndex({ email: 1 }, { unique: true, name: "ux_email" });

// ---- ingredients -----------------------------------------------------------
db.ingredients.createIndex({ nomNormalise: 1 }, { unique: true, name: "ux_nom_normalise" });
db.ingredients.createIndex({ allergenes: 1 }, { name: "ix_allergenes" });

// ---- recettes --------------------------------------------------------------
db.recettes.createIndex({ slug: 1 }, { unique: true, name: "ux_slug" });
// Requête n°1 du domaine : catalogue filtré selon les allergies de l'utilisateur, trié par note.
// Index multiclé sur le tableau calculé sansAllergenes (égalité sur chaque allergène déclaré).
// NB : un index composé ne peut contenir qu'UN seul champ tableau → regimesCompatibles a son propre index.
db.recettes.createIndex(
  { statut: 1, sansAllergenes: 1, "stats.noteMoyenne": -1 },
  { name: "ix_filtre_allergies", partialFilterExpression: { statut: "publiee" } }
);
db.recettes.createIndex(
  { statut: 1, regimesCompatibles: 1, "stats.noteMoyenne": -1 },
  { name: "ix_filtre_regimes", partialFilterExpression: { statut: "publiee" } }
);
// Profil d'un auteur et fil d'actualité (recettes des comptes suivis, les plus récentes d'abord)
db.recettes.createIndex({ "auteur._id": 1, datePublication: -1 }, { name: "ix_auteur_date" });
// Navigation par catégorie
db.recettes.createIndex({ categories: 1, "stats.noteMoyenne": -1 }, { name: "ix_categorie_note" });
// Recalcul des champs calculés quand un ingrédient du catalogue change
db.recettes.createIndex({ "ingredients.ingredientId": 1 }, { name: "ix_ingredient" });
// Recherche plein texte en français
db.recettes.createIndex(
  { titre: "text", description: "text", "ingredients.nom": "text" },
  { name: "tx_recherche", default_language: "french", weights: { titre: 10, "ingredients.nom": 3, description: 1 } }
);

// ---- commentaires ----------------------------------------------------------
// Page recette : commentaires racines d'une recette, du plus récent au plus ancien
db.commentaires.createIndex({ recetteId: 1, parentId: 1, dateCreation: -1 }, { name: "ix_recette_parent_date" });
// Tout le sous-arbre d'un commentaire en une requête (Tree pattern)
db.commentaires.createIndex({ ancetres: 1 }, { name: "ix_ancetres" });
// Règle métier : un utilisateur ne note qu'une seule fois une recette (index unique PARTIEL :
// les réponses, sans note, ne sont pas concernées)
db.commentaires.createIndex(
  { recetteId: 1, "auteur._id": 1 },
  { unique: true, name: "ux_une_note_par_recette", partialFilterExpression: { note: { $exists: true } } }
);

// ---- collections_perso -----------------------------------------------------
db.collections_perso.createIndex({ "proprietaire._id": 1, nom: 1 }, { unique: true, name: "ux_proprio_nom" });
db.collections_perso.createIndex(
  { "recettes.recetteId": 1 },
  { name: "ix_recette_public", partialFilterExpression: { visibilite: "public" } }
);

// ---- abonnements -----------------------------------------------------------
// Unicité du couple (on ne suit pas deux fois la même personne) + « qui je suis »
db.abonnements.createIndex({ "abonne._id": 1, "suivi._id": 1 }, { unique: true, name: "ux_couple" });
// « Qui me suit », paginé par date — indispensable pour les comptes à plus de 10 000 abonnés
db.abonnements.createIndex({ "suivi._id": 1, dateAbonnement: -1 }, { name: "ix_suivi_date" });

["utilisateurs", "ingredients", "recettes", "commentaires", "collections_perso", "abonnements"].forEach(c => {
  print(c.padEnd(18) + db[c].getIndexes().map(i => i.name).join(", "));
});
