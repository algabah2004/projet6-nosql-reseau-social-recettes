// =============================================================================
//  Script 05 : preuves que les schémas de validation refusent les documents invalides
//  Chaque test tente une écriture interdite et vérifie qu'elle est rejetée (code 121).
// =============================================================================
db = db.getSiblingDB("recettes_social");
let ok = 0, ko = 0;
function doitEchouer(libelle, ecriture) {
  try { ecriture(); print("  ✗ ACCEPTÉ (anormal) : " + libelle); ko++; }
  catch (e) { print("  ✓ refusé [" + (e.code || "?") + "] " + libelle); ok++; }
}
const u = db.utilisateurs.findOne({ pseudo: "moussa_cuisine" });
const r = db.recettes.findOne({ slug: "yassa-poulet" });
const c = db.commentaires.findOne({ recetteId: r._id, parentId: null });
const base = (({ _id, ...x }) => x)(r);              // copie valide de la recette, sans _id

print("— utilisateurs");
doitEchouer("pays hors code ISO (« Senegal »)", () => db.utilisateurs.insertOne({ ...(({ _id, ...x }) => x)(u),
  pseudo: "test_pays", email: "t1@example.sn", pays: "Senegal" }));
doitEchouer("allergie inconnue (« fraise »)", () => db.utilisateurs.updateOne({ _id: u._id }, { $push: { allergies: "fraise" } }));
doitEchouer("compteur d'abonnés négatif", () => db.utilisateurs.updateOne({ _id: u._id }, { $set: { "stats.nbAbonnes": -1 } }));

print("— recettes");
doitEchouer("moins de 5 ingrédients", () => db.recettes.insertOne({ ...base, slug: "t-4-ing", ingredients: base.ingredients.slice(0, 4) }));
doitEchouer("plus de 30 ingrédients", () => db.recettes.insertOne({ ...base, slug: "t-31-ing",
  ingredients: Array.from({ length: 31 }, () => base.ingredients[0]) }));
doitEchouer("difficulté hors liste (« extreme »)", () => db.recettes.updateOne({ _id: r._id }, { $set: { difficulte: "extreme" } }));
doitEchouer("unité inconnue (« poignée »)", () => db.recettes.updateOne({ _id: r._id }, { $set: { "ingredients.0.unite": "poignee" } }));
doitEchouer("quantité négative", () => db.recettes.updateOne({ _id: r._id }, { $set: { "ingredients.0.quantite": -2 } }));
doitEchouer("note moyenne > 5", () => db.recettes.updateOne({ _id: r._id }, { $set: { "stats.noteMoyenne": 7 } }));
doitEchouer("temps total < préparation + cuisson ($expr)", () => db.recettes.updateOne({ _id: r._id }, { $set: { "temps.totalMin": 10 } }));
doitEchouer("champ calculé obligatoire absent (sansAllergenes)", () => db.recettes.updateOne({ _id: r._id }, { $unset: { sansAllergenes: "" } }));

print("— commentaires");
const commentaire = { recetteId: r._id, auteur: { _id: u._id, pseudo: u.pseudo }, texte: "Test", nbReponses: 0,
                      statut: "visible", dateCreation: new Date(), schemaVersion: 1 };
doitEchouer("note = 6", () => db.commentaires.insertOne({ ...commentaire, parentId: null, ancetres: [], profondeur: 0, note: 6 }));
doitEchouer("réponse portant une note (oneOf)", () => db.commentaires.insertOne({ ...commentaire, parentId: c._id,
  ancetres: [c._id], profondeur: 1, note: 5 }));
doitEchouer("racine avec profondeur 1 (oneOf)", () => db.commentaires.insertOne({ ...commentaire, parentId: null, ancetres: [], profondeur: 1 }));
doitEchouer("profondeur ≠ nombre d'ancêtres ($expr)", () => db.commentaires.insertOne({ ...commentaire, parentId: c._id,
  ancetres: [c._id], profondeur: 2 }));
doitEchouer("statut hors liste (« archive »)", () => db.commentaires.updateOne({ _id: c._id }, { $set: { statut: "archive" } }));

print("— collections_perso");
doitEchouer("visibilité hors liste (« amis »)", () => db.collections_perso.updateOne({}, { $set: { visibilite: "amis" } }));

print("— abonnements");
doitEchouer("s'abonner à soi-même ($expr)", () => db.abonnements.insertOne({ abonne: { _id: u._id, pseudo: u.pseudo },
  suivi: { _id: u._id, pseudo: u.pseudo }, dateAbonnement: new Date() }));
const ab = db.abonnements.findOne();
doitEchouer("doublon d'abonnement (index unique)", () => db.abonnements.insertOne((({ _id, ...x }) => x)(ab)));

print("\nRésultat : " + ok + " écritures invalides refusées, " + ko + " acceptées à tort.");
