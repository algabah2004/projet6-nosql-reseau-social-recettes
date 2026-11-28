// =============================================================================
//  Script 04 : requêtes de démonstration (les cas d'usage qui ont guidé le modèle)
// =============================================================================
load(__dirname + "/00_fonctions_metier.js");
db = db.getSiblingDB("recettes_social");
const titre = t => print("\n=== " + t + " " + "=".repeat(Math.max(0, 70 - t.length)));
const planUtilise = curseur => {
  const ex = curseur.explain("executionStats");
  const p = JSON.stringify(ex.queryPlanner.winningPlan), st = ex.executionStats;
  const idx = (p.match(/"indexName":"([^"]+)"/) || [])[1];
  return (idx ? "IXSCAN sur " + idx : (p.includes("COLLSCAN") ? "COLLSCAN" : "?")) +
         " — " + st.totalKeysExamined + " clés / " + st.totalDocsExamined + " documents examinés pour " + st.nReturned + " résultat(s)";
};

// ---------------------------------------------------------------------------
titre("Q1. Catalogue filtré selon le profil d'un utilisateur (allergies + régimes)");
// Contrainte métier : « on filtre très souvent les recettes selon les allergies déclarées »
const awa = db.utilisateurs.findOne({ pseudo: "awa_gourmande" }, { allergies: 1, regimes: 1 });
const filtreProfil = u => ({
  statut: "publiee",
  sansAllergenes: { $all: u.allergies },         // chaque allergie déclarée doit être ABSENTE
  regimesCompatibles: { $all: u.regimes }
});
const q1 = db.recettes.find(filtreProfil(awa), { titre: 1, allergenes: 1, "stats.noteMoyenne": 1, _id: 0 })
                      .sort({ "stats.noteMoyenne": -1 }).limit(10);
q1.forEach(r => print(" -", r.titre, "| note", r.stats.noteMoyenne, "| allergènes", JSON.stringify(r.allergenes)));
print("   plan :", planUtilise(db.recettes.find(filtreProfil(awa)).sort({ "stats.noteMoyenne": -1 })));

// Comparaison à filtre identique (allergies seules) : complément indexé vs formulation « naïve » $nin
print("   allergies seules, $all sur sansAllergenes :",
      planUtilise(db.recettes.find({ statut: "publiee", sansAllergenes: { $all: awa.allergies } })));
print("   allergies seules, $nin sur allergenes     :",
      planUtilise(db.recettes.find({ statut: "publiee", allergenes: { $nin: awa.allergies } })));

// ---------------------------------------------------------------------------
titre("Q2. Recettes à adapter : allergène présent MAIS substitut disponible");
// Pour Awa (arachides) : quelles recettes deviennent possibles grâce aux substituts du catalogue ?
db.recettes.aggregate([
  { $match: { statut: "publiee", allergenes: { $in: awa.allergies } } },
  { $unwind: "$ingredients" },
  { $match: { "ingredients.allergenes": { $in: awa.allergies } } },
  { $lookup: { from: "ingredients", localField: "ingredients.ingredientId", foreignField: "_id",
               as: "cat", pipeline: [{ $project: { substituts: 1 } }] } },
  { $set: { substituts: { $ifNull: [{ $first: "$cat.substituts.nom" }, []] } } },
  { $group: { _id: "$titre",
              aRemplacer: { $push: { ingredient: "$ingredients.nom", substituts: "$substituts" } },
              adaptable: { $min: { $gt: [{ $size: "$substituts" }, 0] } } } },
  { $sort: { adaptable: -1, _id: 1 } }
]).forEach(r => print(" -", r._id, r.adaptable ? "→ ADAPTABLE" : "→ non adaptable", JSON.stringify(r.aRemplacer)));

// ---------------------------------------------------------------------------
titre("Q3. Page d'une recette : recette + 5 derniers commentaires racines");
const thieb = db.recettes.findOne({ slug: "thieboudienne-riz-au-poisson" });
print(" ", thieb.titre, "—", thieb.ingredients.length, "ingrédients,", thieb.etapes.length, "étapes, note",
      thieb.stats.noteMoyenne, "(" + thieb.stats.nbNotes + " notes)");
const q3 = db.commentaires.find({ recetteId: thieb._id, parentId: null }, { texte: 1, note: 1, "auteur.pseudo": 1, nbReponses: 1 })
                          .sort({ dateCreation: -1 }).limit(5);
q3.forEach(c => print("   •", c.auteur.pseudo, c.note ? "★" + c.note : "", "(" + c.nbReponses + " réponse·s)", c.texte.slice(0, 60)));
print("   plan :", planUtilise(db.commentaires.find({ recetteId: thieb._id, parentId: null }).sort({ dateCreation: -1 })));

// ---------------------------------------------------------------------------
titre("Q4. Fil de réponses imbriquées : tout le sous-arbre d'un commentaire en UNE requête");
const racine = db.commentaires.findOne({ recetteId: thieb._id, parentId: null, "auteur.pseudo": "awa_gourmande" });
const sousArbre = db.commentaires.find({ ancetres: racine._id }).sort({ profondeur: 1, dateCreation: 1 }).toArray();
// Reconstruction de l'arbre côté application (indentation = profondeur)
const parParent = {};
sousArbre.forEach(c => (parParent[String(c.parentId)] ||= []).push(c));
const afficher = (c, niveau) => { print("   " + "    ".repeat(niveau) + "↳ " + c.auteur.pseudo + " : " + c.texte.slice(0, 55));
                                  (parParent[String(c._id)] || []).forEach(e => afficher(e, niveau + 1)); };
print("   " + racine.auteur.pseudo + " : " + racine.texte.slice(0, 60));
(parParent[String(racine._id)] || []).forEach(e => afficher(e, 1));
print("   plan :", planUtilise(db.commentaires.find({ ancetres: racine._id })));

// Variante sans le tableau d'ancêtres : $graphLookup récursif sur parentId (plus coûteux)
const viaGraph = db.commentaires.aggregate([
  { $match: { _id: racine._id } },
  { $graphLookup: { from: "commentaires", startWith: "$_id", connectFromField: "_id",
                    connectToField: "parentId", as: "descendants", maxDepth: 5 } },
  { $project: { nb: { $size: "$descendants" } } }
]).next();
print("   $graphLookup retrouve le même nombre de descendants :", viaGraph.nb, "=", sousArbre.length);

// ---------------------------------------------------------------------------
titre("Q5. Écriture : nouvel avis noté → statistiques mises à jour sans recalcul");
const avant = db.recettes.findOne({ _id: thieb._id }, { stats: 1 }).stats;
const ibra = db.utilisateurs.findOne({ pseudo: "ibrahima_dev" });
const idAvis = ajouterCommentaire({ recetteId: thieb._id, auteurId: ibra._id, texte: "Testé ce week-end, excellent.", note: 4 });
const apres = db.recettes.findOne({ _id: thieb._id }, { stats: 1 }).stats;
print("   avant :", JSON.stringify(avant));
print("   après :", JSON.stringify(apres));
// Contrôle : la valeur maintenue = la valeur recalculée à partir des commentaires
const verif = db.commentaires.aggregate([{ $match: { recetteId: thieb._id, note: { $exists: true } } },
  { $group: { _id: null, n: { $sum: 1 }, moy: { $avg: "$note" } } }]).next();
print("   contrôle par agrégation : n =", verif.n, ", moyenne =", Math.round(verif.moy * 100) / 100);
// Règle « une note par utilisateur et par recette » : un second avis noté est refusé par l'index unique partiel
try { ajouterCommentaire({ recetteId: thieb._id, auteurId: ibra._id, texte: "Encore !", note: 5 }); print("   ÉCHEC : doublon accepté"); }
catch (e) { print("   second avis noté refusé :", e.codeName || e.message.slice(0, 60)); }
// Nettoyage pour que le script soit rejouable
avecTransaction(d => { d.commentaires.deleteOne({ _id: idAvis });
  d.recettes.updateOne({ _id: thieb._id }, { $set: { stats: avant } }); });

// ---------------------------------------------------------------------------
titre("Q6. Fil d'actualité : dernières recettes des comptes suivis (fan-out à la lecture)");
const jean = db.utilisateurs.findOne({ pseudo: "jean_patissier" });
const suivis = db.abonnements.find({ "abonne._id": jean._id }, { "suivi._id": 1 }).toArray().map(a => a.suivi._id);
db.recettes.find({ "auteur._id": { $in: suivis }, statut: "publiee" }, { titre: 1, "auteur.pseudo": 1, datePublication: 1 })
  .sort({ datePublication: -1 }).limit(5)
  .forEach(r => print(" -", r.datePublication.toISOString().slice(0, 10), r.auteur.pseudo, ":", r.titre));

// ---------------------------------------------------------------------------
titre("Q7. Abonnés d'un compte populaire : compteur O(1) + liste paginée");
const moussa = db.utilisateurs.findOne({ pseudo: "moussa_cuisine" }, { stats: 1 });
print("   nbAbonnes (champ calculé, lu sans compter) :", moussa.stats.nbAbonnes);
const page1 = db.abonnements.find({ "suivi._id": moussa._id }, { "abonne.pseudo": 1, dateAbonnement: 1 })
                            .sort({ dateAbonnement: -1 }).limit(3).toArray();
print("   page 1 :", page1.map(a => a.abonne.pseudo).join(", "));
// Page suivante par curseur (keyset pagination) plutôt que skip(), qui ralentit au-delà de 10 000
const page2 = db.abonnements.find({ "suivi._id": moussa._id, dateAbonnement: { $lt: page1.at(-1).dateAbonnement } },
                                  { "abonne.pseudo": 1 }).sort({ dateAbonnement: -1 }).limit(3).toArray();
print("   page 2 :", page2.map(a => a.abonne.pseudo).join(", "));
print("   plan :", planUtilise(db.abonnements.find({ "suivi._id": moussa._id }).sort({ dateAbonnement: -1 })));

// ---------------------------------------------------------------------------
titre("Q8. Recherche plein texte (français) combinée au filtre d'allergies");
const aminata = db.utilisateurs.findOne({ pseudo: "aminata_sg" });
db.recettes.find({ $text: { $search: "poulet riz citron" }, ...filtreProfil(aminata) },
                 { titre: 1, score: { $meta: "textScore" } })
  .sort({ score: { $meta: "textScore" } })
  .forEach(r => print(" -", r.titre, "(score " + r.score.toFixed(2) + ")"));

// ---------------------------------------------------------------------------
titre("Q9. Maintenance du Computed pattern : un ingrédient du catalogue change d'allergènes");
// Ex. : le fournisseur de « Bouillon de légumes » ajoute du gluten. On met à jour le catalogue puis
// on recalcule, EN BASE, toutes les recettes qui l'utilisent (agrégation + $merge).
function recalculerRecettes(filtre) {
  db.recettes.aggregate([
    { $match: filtre },
    { $lookup: { from: "ingredients", localField: "ingredients.ingredientId", foreignField: "_id", as: "cat",
                 pipeline: [{ $project: { allergenes: 1, regimesIncompatibles: 1 } }] } },
    { $set: {
        ingredients: { $map: { input: "$ingredients", as: "l", in: { $mergeObjects: ["$$l", {
          allergenes: { $first: { $map: { input: { $filter: { input: "$cat", cond: { $eq: ["$$this._id", "$$l.ingredientId"] } } },
                                          in: "$$this.allergenes" } } } }] } } },
        _present: { $setUnion: { $reduce: { input: "$cat.allergenes", initialValue: [], in: { $setUnion: ["$$value", "$$this"] } } } },
        _exclus: { $reduce: { input: "$cat.regimesIncompatibles", initialValue: [], in: { $setUnion: ["$$value", "$$this"] } } } } },
    { $set: {
        allergenes: { $filter: { input: TOUS_ALLERGENES, cond: { $in: ["$$this", "$_present"] } } },
        sansAllergenes: { $filter: { input: TOUS_ALLERGENES, cond: { $not: { $in: ["$$this", "$_present"] } } } },
        regimesCompatibles: { $filter: { input: TOUS_REGIMES, cond: { $not: { $in: ["$$this", "$_exclus"] } } } },
        dateMaj: "$$NOW" } },
    { $project: { cat: 0, _present: 0, _exclus: 0 } },
    { $merge: { into: "recettes", on: "_id", whenMatched: "replace", whenNotMatched: "discard" } }
  ]);
}
// Démonstration sur la quiche : on vérifie que le recalcul global retrouve exactement les mêmes valeurs
const avantQ = db.recettes.findOne({ slug: "quiche-lorraine" }, { allergenes: 1, sansAllergenes: 1, regimesCompatibles: 1, _id: 0 });
recalculerRecettes({ slug: "quiche-lorraine" });
const apresQ = db.recettes.findOne({ slug: "quiche-lorraine" }, { allergenes: 1, sansAllergenes: 1, regimesCompatibles: 1, _id: 0 });
print("   recalcul identique à l'écriture initiale :", JSON.stringify(avantQ) === JSON.stringify(apresQ));
// Cas réel : le catalogue change → seules les recettes concernées sont recalculées (index ix_ingredient)
const lardons = db.ingredients.findOne({ nomNormalise: "lardons" });
db.ingredients.updateOne({ _id: lardons._id }, { $addToSet: { allergenes: "sulfites" } });   // nitrites/sulfites ajoutés
recalculerRecettes({ "ingredients.ingredientId": lardons._id });
print("   quiche après ajout de sulfites aux lardons :", JSON.stringify(db.recettes.findOne({ slug: "quiche-lorraine" }).allergenes));
db.ingredients.updateOne({ _id: lardons._id }, { $pull: { allergenes: "sulfites" } });         // retour à l'état initial
recalculerRecettes({ "ingredients.ingredientId": lardons._id });

// ---------------------------------------------------------------------------
titre("Q10. Statistiques : meilleurs auteurs (agrégation sur les champs calculés)");
db.recettes.aggregate([
  { $match: { statut: "publiee" } },
  { $group: { _id: "$auteur.pseudo", recettes: { $sum: 1 }, notes: { $sum: "$stats.nbNotes" },
              somme: { $sum: "$stats.sommeNotes" }, sauvegardes: { $sum: "$stats.nbSauvegardes" } } },
  { $set: { moyenne: { $round: [{ $cond: [{ $gt: ["$notes", 0] }, { $divide: ["$somme", "$notes"] }, 0] }, 2] } } },
  { $sort: { moyenne: -1, notes: -1 } }
]).forEach(a => print(" -", a._id.padEnd(16), a.recettes, "recette·s,", a.notes, "notes, moyenne", a.moyenne, ",", a.sauvegardes, "sauvegardes"));

// ---------------------------------------------------------------------------
titre("Q11. Collections publiques qui contiennent une recette donnée");
db.collections_perso.find({ visibilite: "public", "recettes.recetteId": thieb._id }, { nom: 1, "proprietaire.pseudo": 1, nbRecettes: 1 })
  .forEach(c => print(" -", c.nom, "par", c.proprietaire.pseudo, "(" + c.nbRecettes + " recettes)"));
print("   plan :", planUtilise(db.collections_perso.find({ visibilite: "public", "recettes.recetteId": thieb._id })));
