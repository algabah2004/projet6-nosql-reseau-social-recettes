// =============================================================================
//  Script 00 : fonctions métier d'écriture (chargées par 03 et 04)
//  Elles montrent COMMENT les champs calculés et l'arbre de commentaires restent
//  cohérents : tout est mis à jour au moment de l'écriture, jamais à la lecture.
// =============================================================================
db = db.getSiblingDB("recettes_social");

const TOUS_ALLERGENES = db.referentiels.findOne({ _id: "allergenes" }).valeurs;
const TOUS_REGIMES = db.referentiels.findOne({ _id: "regimes" }).valeurs;

// Exécute `travail(d)` dans une transaction si le serveur est un replica set
// (Atlas, rs local) ; sinon directement (mongod autonome de TP).
function avecTransaction(travail) {
  const estReplicaSet = !!db.hello().setName;
  if (!estReplicaSet) return travail(db);
  const session = db.getMongo().startSession();
  let resultat;
  try {
    session.withTransaction(() => { resultat = travail(session.getDatabase(db.getName())); });
  } finally { session.endSession(); }
  return resultat;
}

// Computed pattern — calcule les champs dérivés d'une recette à partir du catalogue
function calculerChampsDerives(d, lignes) {
  const ids = lignes.map(l => l.ingredientId);
  const catalogue = d.ingredients.find({ _id: { $in: ids } }).toArray();
  if (catalogue.length !== new Set(ids.map(String)).size) throw new Error("Ingrédient inconnu du catalogue");
  const parId = Object.fromEntries(catalogue.map(c => [String(c._id), c]));
  const allergenes = new Set(), regimesExclus = new Set();
  lignes.forEach(l => {
    const c = parId[String(l.ingredientId)];
    l.nom = c.nom;                         // Extended Reference : copie du nom
    l.allergenes = c.allergenes;           // copie des allergènes de la ligne
    c.allergenes.forEach(a => allergenes.add(a));
    c.regimesIncompatibles.forEach(r => regimesExclus.add(r));
  });
  return {
    allergenes: TOUS_ALLERGENES.filter(a => allergenes.has(a)),
    sansAllergenes: TOUS_ALLERGENES.filter(a => !allergenes.has(a)),
    regimesCompatibles: TOUS_REGIMES.filter(r => !regimesExclus.has(r))
  };
}

// Publie une recette : champs calculés + compteur de l'auteur, en une transaction
function publierRecette(recette) {
  return avecTransaction(d => {
    const auteur = d.utilisateurs.findOne({ _id: recette.auteurId }, { pseudo: 1 });
    const { auteurId, ...reste } = recette;
    const doc = {
      ...reste,
      auteur: { _id: auteur._id, pseudo: auteur.pseudo },
      ...calculerChampsDerives(d, recette.ingredients),
      stats: { nbNotes: 0, sommeNotes: 0, noteMoyenne: 0, nbCommentaires: 0, nbSauvegardes: 0 },
      schemaVersion: 1
    };
    const { insertedId } = d.recettes.insertOne(doc);
    if (doc.statut === "publiee") d.utilisateurs.updateOne({ _id: auteur._id }, { $inc: { "stats.nbRecettes": 1 } });
    return insertedId;
  });
}

// Tree pattern + Computed pattern — ajoute un commentaire (note facultative) ou une réponse
function ajouterCommentaire({ recetteId, auteurId, texte, note, parentId = null, date = new Date() }) {
  return avecTransaction(d => {
    const recette = d.recettes.findOne({ _id: recetteId }, { "auteur._id": 1, statut: 1 });
    if (!recette || recette.statut !== "publiee") throw new Error("Recette introuvable ou non publiée");
    const auteur = d.utilisateurs.findOne({ _id: auteurId }, { pseudo: 1 });
    let ancetres = [];
    if (parentId) {
      const parent = d.commentaires.findOne({ _id: parentId }, { ancetres: 1, recetteId: 1 });
      if (!parent || !parent.recetteId.equals(recetteId)) throw new Error("Parent invalide");
      ancetres = [...parent.ancetres, parent._id];       // chemin complet depuis la racine
    }
    if (note !== undefined && recette.auteur._id.equals(auteurId))
      throw new Error("L'auteur ne peut pas noter sa propre recette");

    const doc = { recetteId, auteur: { _id: auteur._id, pseudo: auteur.pseudo }, texte,
                  parentId, ancetres, profondeur: ancetres.length, nbReponses: 0,
                  statut: "visible", dateCreation: date, schemaVersion: 1 };
    if (note !== undefined) doc.note = note;   // le validateur refuse une note sur une réponse
    const { insertedId } = d.commentaires.insertOne(doc);

    if (parentId) d.commentaires.updateOne({ _id: parentId }, { $inc: { nbReponses: 1 } });
    // Mise à jour atomique des statistiques (pipeline d'update) : pas de recalcul à la lecture
    d.recettes.updateOne({ _id: recetteId }, [
      { $set: {
          "stats.nbCommentaires": { $add: ["$stats.nbCommentaires", 1] },
          "stats.nbNotes": { $add: ["$stats.nbNotes", note !== undefined ? 1 : 0] },
          "stats.sommeNotes": { $add: ["$stats.sommeNotes", note !== undefined ? note : 0] } } },
      { $set: {
          "stats.noteMoyenne": { $cond: [{ $gt: ["$stats.nbNotes", 0] },
            { $round: [{ $divide: ["$stats.sommeNotes", "$stats.nbNotes"] }, 2] }, 0] } } }
    ]);
    return insertedId;
  });
}

// Abonnement : 1 document dans abonnements + 2 compteurs (jamais de tableau d'abonnés)
function suivre(abonneId, suiviId, date = new Date()) {
  return avecTransaction(d => {
    const a = d.utilisateurs.findOne({ _id: abonneId }, { pseudo: 1 });
    const s = d.utilisateurs.findOne({ _id: suiviId }, { pseudo: 1 });
    d.abonnements.insertOne({ abonne: { _id: a._id, pseudo: a.pseudo },
                              suivi: { _id: s._id, pseudo: s.pseudo }, dateAbonnement: date });
    d.utilisateurs.updateOne({ _id: abonneId }, { $inc: { "stats.nbAbonnements": 1 } });
    d.utilisateurs.updateOne({ _id: suiviId }, { $inc: { "stats.nbAbonnes": 1 } });
  });
}

function seDesabonner(abonneId, suiviId) {
  return avecTransaction(d => {
    const r = d.abonnements.deleteOne({ "abonne._id": abonneId, "suivi._id": suiviId });
    if (r.deletedCount === 1) {
      d.utilisateurs.updateOne({ _id: abonneId }, { $inc: { "stats.nbAbonnements": -1 } });
      d.utilisateurs.updateOne({ _id: suiviId }, { $inc: { "stats.nbAbonnes": -1 } });
    }
    return r.deletedCount;
  });
}

// Ajoute une recette à une collection personnelle (sans doublon) + compteur de sauvegardes
function ajouterACollection(collectionId, recetteId, date = new Date()) {
  return avecTransaction(d => {
    const r = d.recettes.findOne({ _id: recetteId }, { titre: 1, photos: 1 });
    const ligne = { recetteId, titre: r.titre, dateAjout: date };
    if (r.photos && r.photos.length) ligne.photoUrl = r.photos[0].url;
    const res = d.collections_perso.updateOne(
      { _id: collectionId, "recettes.recetteId": { $ne: recetteId }, nbRecettes: { $lt: 500 } },
      { $push: { recettes: ligne }, $inc: { nbRecettes: 1 }, $set: { dateMaj: date } });
    if (res.modifiedCount === 1) d.recettes.updateOne({ _id: recetteId }, { $inc: { "stats.nbSauvegardes": 1 } });
    return res.modifiedCount;
  });
}
