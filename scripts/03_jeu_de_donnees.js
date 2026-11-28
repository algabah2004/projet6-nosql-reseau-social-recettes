// =============================================================================
//  Script 03 : jeu de données de démonstration
//  8 utilisateurs · 60 ingrédients · 12 recettes · 32 commentaires · 5 collections · 16 abonnements
//  Les écritures passent par les fonctions métier (00) : les champs calculés sont donc exacts.
// =============================================================================
load(__dirname + "/00_fonctions_metier.js");
db = db.getSiblingDB("recettes_social");
const D = s => new Date(s);

// ---------------------------------------------------------------------------
// Utilisateurs
// ---------------------------------------------------------------------------
const statsVides = () => ({ nbAbonnes: 0, nbAbonnements: 0, nbRecettes: 0 });
const U = {};
[
  { pseudo: "moussa_cuisine", nomAffiche: "Moussa Diop", email: "moussa.diop@example.sn", pays: "SN", ville: "Dakar",
    bio: "Chef à domicile, je partage la cuisine sénégalaise de ma mère.", regimes: ["halal"], allergies: [], dateInscription: D("2025-03-14") },
  { pseudo: "awa_gourmande", nomAffiche: "Awa Ndiaye", email: "awa.ndiaye@example.sn", pays: "SN", ville: "Thiès",
    bio: "Allergique à l'arachide, j'adapte les grands classiques.", regimes: ["halal"], allergies: ["arachides"], dateInscription: D("2025-05-02") },
  { pseudo: "fatou_veggie", nomAffiche: "Fatou Sarr", email: "fatou.sarr@example.sn", pays: "SN", ville: "Saint-Louis",
    bio: "Végétarienne depuis 2019.", regimes: ["vegetarien", "halal"], allergies: [], dateInscription: D("2025-06-20") },
  { pseudo: "jean_patissier", nomAffiche: "Jean Martin", email: "jean.martin@example.fr", pays: "FR", ville: "Lyon",
    bio: "Pâtissier amateur, curieux de cuisines du monde.", regimes: [], allergies: [], dateInscription: D("2025-07-11") },
  { pseudo: "koffi_healthy", nomAffiche: "Koffi Kouassi", email: "koffi.k@example.ci", pays: "CI", ville: "Abidjan",
    bio: "Cuisine végétale et sportive.", regimes: ["vegan"], allergies: ["sesame"], dateInscription: D("2025-09-03") },
  { pseudo: "aminata_sg", nomAffiche: "Aminata Ba", email: "aminata.ba@example.sn", pays: "SN", ville: "Dakar",
    bio: "Cœliaque et intolérante au lactose.", regimes: ["halal"], allergies: ["gluten", "lait"], dateInscription: D("2025-11-18") },
  { pseudo: "claire_bio", nomAffiche: "Claire Dubois", email: "claire.dubois@example.fr", pays: "FR", ville: "Paris",
    bio: "Pescétarienne, produits de saison.", regimes: ["pescetarien"], allergies: ["crustaces"], dateInscription: D("2026-01-09") },
  { pseudo: "ibrahima_dev", nomAffiche: "Ibrahima Fall", email: "ibrahima.fall@example.sn", pays: "SN", ville: "Ziguinchor",
    bio: "Développeur le jour, cuisinier le soir.", regimes: [], allergies: [], dateInscription: D("2026-02-27") }
].forEach(u => {
  const { insertedId } = db.utilisateurs.insertOne({ ...u, stats: statsVides(), statut: "actif", schemaVersion: 1 });
  U[u.pseudo] = insertedId;
});

// ---------------------------------------------------------------------------
// Catalogue d'ingrédients : [clé, nom, catégorie, unité, allergènes, régimes incompatibles]
// ---------------------------------------------------------------------------
const NON_VEGE = ["vegetarien", "vegan"];
const VIANDE = ["vegetarien", "vegan", "pescetarien"];
const ANIMAL = ["vegan"];
const catalogue = [
  ["thiof", "Thiof (mérou blanc)", "poisson", "kg", ["poisson"], NON_VEGE],
  ["thon", "Thon en conserve", "poisson", "g", ["poisson"], NON_VEGE],
  ["crevette", "Crevettes décortiquées", "fruit_de_mer", "g", ["crustaces"], ["vegetarien", "vegan", "casher"]],
  ["poulet", "Poulet", "volaille", "kg", [], VIANDE],
  ["blanc_dinde", "Blanc de dinde fumé", "volaille", "g", [], VIANDE],
  ["boeuf", "Bœuf (paleron)", "viande", "kg", [], VIANDE],
  ["lardons", "Lardons fumés (porc)", "viande", "g", [], ["vegetarien", "vegan", "pescetarien", "halal", "casher", "sans_porc"]],
  ["riz_brise", "Riz brisé", "cereale", "kg", [], []],
  ["quinoa", "Quinoa", "cereale", "g", [], []],
  ["semoule_mil", "Semoule de mil (arraw)", "cereale", "g", [], []],
  ["farine_ble", "Farine de blé T55", "cereale", "g", ["gluten"], []],
  ["farine_riz", "Farine de riz", "cereale", "g", [], []],
  ["baguette", "Baguette de pain", "cereale", "piece", ["gluten"], []],
  ["niebe", "Haricots niébé", "legumineuse", "g", [], []],
  ["pois_chiches", "Pois chiches cuits", "legumineuse", "g", [], []],
  ["pate_arachide", "Pâte d'arachide", "condiment", "g", ["arachides"], []],
  ["huile_arachide", "Huile d'arachide", "matiere_grasse", "cl", ["arachides"], []],
  ["huile_tournesol", "Huile de tournesol", "matiere_grasse", "cl", [], []],
  ["huile_olive", "Huile d'olive", "matiere_grasse", "c_a_soupe", [], []],
  ["beurre", "Beurre doux", "produit_laitier", "g", ["lait"], ANIMAL],
  ["margarine_vegetale", "Margarine végétale", "matiere_grasse", "g", [], []],
  ["lait", "Lait entier", "produit_laitier", "ml", ["lait"], ANIMAL],
  ["lait_caille", "Lait caillé", "produit_laitier", "g", ["lait"], ANIMAL],
  ["lait_concentre", "Lait concentré sucré", "produit_laitier", "g", ["lait"], ANIMAL],
  ["creme_fraiche", "Crème fraîche épaisse", "produit_laitier", "cl", ["lait"], ANIMAL],
  ["lait_coco", "Lait de coco", "autre", "ml", [], []],
  ["oeuf", "Œuf", "oeuf", "piece", ["oeufs"], ANIMAL],
  ["graines_lin", "Graines de lin moulues", "autre", "c_a_soupe", [], []],
  ["oignon", "Oignon", "legume", "piece", [], []],
  ["ail", "Ail", "legume", "gousse", [], []],
  ["carotte", "Carotte", "legume", "piece", [], []],
  ["chou", "Chou blanc", "legume", "piece", [], []],
  ["manioc", "Manioc", "legume", "piece", [], []],
  ["aubergine", "Aubergine", "legume", "piece", [], []],
  ["patate_douce", "Patate douce", "legume", "piece", [], []],
  ["tomate", "Tomate", "legume", "piece", [], []],
  ["concentre_tomate", "Concentré de tomate", "condiment", "g", [], []],
  ["concombre", "Concombre", "legume", "piece", [], []],
  ["citron", "Citron vert", "fruit", "piece", [], []],
  ["piment", "Piment antillais", "epice", "piece", [], []],
  ["poivre", "Poivre noir", "epice", "pincee", [], []],
  ["muscade", "Noix de muscade", "epice", "pincee", [], []],
  ["sel", "Sel fin", "condiment", "pincee", [], []],
  ["netetou", "Nététou (néré fermenté)", "condiment", "c_a_cafe", [], []],
  ["moutarde", "Moutarde de Dijon", "condiment", "c_a_soupe", ["moutarde"], []],
  ["persil", "Persil plat", "herbe", "botte", [], []],
  ["menthe", "Menthe fraîche", "herbe", "botte", [], []],
  ["sucre", "Sucre en poudre", "sucre", "g", [], []],
  ["sucre_vanille", "Sucre vanillé", "sucre", "sachet", [], []],
  ["raisins_secs", "Raisins secs", "fruit_sec", "g", ["sulfites"], []],
  ["dattes", "Dattes dénoyautées", "fruit_sec", "g", [], []],
  ["graines_sesame", "Graines de sésame", "autre", "c_a_soupe", ["sesame"], []],
  ["fleur_oranger", "Eau de fleur d'oranger", "autre", "c_a_soupe", [], []],
  ["hibiscus", "Fleurs d'hibiscus séchées (bissap)", "autre", "g", [], []],
  ["eau", "Eau", "boisson", "l", [], []],
  ["levure_chimique", "Levure chimique", "autre", "sachet", [], []],
  ["vin_blanc", "Vin blanc sec", "boisson", "cl", ["sulfites"], ["halal", "sans_alcool"]],
  ["chocolat_noir", "Chocolat noir 70 %", "sucre", "g", ["soja"], []],
  ["poudre_amande", "Poudre d'amande", "fruit_sec", "g", ["fruits_a_coque"], []],
  ["bouillon_legumes", "Bouillon de légumes", "condiment", "ml", ["celeri"], []]
];
const I = {};
catalogue.forEach(([cle, nom, categorie, unite, allergenes, regimes]) => {
  I[cle] = db.ingredients.insertOne({ nom, nomNormalise: cle, categorie, uniteParDefaut: unite, allergenes,
                                      regimesIncompatibles: regimes, substituts: [], schemaVersion: 1 }).insertedId;
});
// Substituts (références étendues : id + nom recopié + ratio)
const sub = (cle, cible, ratio, note) => db.ingredients.updateOne({ _id: I[cle] }, { $push: { substituts:
  { ingredientId: I[cible], nom: db.ingredients.findOne({ _id: I[cible] }).nom, ratio, ...(note ? { note } : {}) } } });
sub("farine_ble", "farine_riz", 1, "Ajouter 1 c. à café de fécule pour le liant");
sub("beurre", "margarine_vegetale", 1);
sub("beurre", "huile_tournesol", 0.8, "En pâtisserie, réduire de 20 %");
sub("lait", "lait_coco", 1);
sub("creme_fraiche", "lait_coco", 1, "Utiliser la partie épaisse du lait de coco");
sub("lait_caille", "lait_coco", 1, "Ajouter un filet de citron pour l'acidité");
sub("oeuf", "graines_lin", 1, "1 c. à soupe de lin moulu + 3 c. à soupe d'eau, 10 min de repos");
sub("huile_arachide", "huile_tournesol", 1);
sub("lardons", "blanc_dinde", 1, "Version halal");
sub("vin_blanc", "citron", 0.1, "Jus d'un citron dilué dans un peu d'eau");
sub("raisins_secs", "dattes", 1, "Couper les dattes en petits morceaux");
sub("bouillon_legumes", "eau", 1, "Saler davantage");

// ---------------------------------------------------------------------------
// Recettes (12) — ligne d'ingrédient : L(clé, quantité, unité, préparation?, optionnel?)
// ---------------------------------------------------------------------------
const L = (cle, quantite, unite, preparation, optionnel) => {
  const l = { ingredientId: I[cle], quantite, unite };
  if (preparation) l.preparation = preparation;
  if (optionnel) l.optionnel = true;
  return l;
};
const E = (...textes) => textes.map((t, i) => (typeof t === "string" ? { ordre: i + 1, texte: t }
                                                                     : { ordre: i + 1, texte: t[0], dureeMin: t[1] }));
const R = {};
const recettes = [
  { cle: "thieb", auteurId: U.moussa_cuisine, titre: "Thiéboudienne (riz au poisson)", slug: "thieboudienne-riz-au-poisson",
    cuisine: "sénégalaise", description: "Le plat national sénégalais : riz cassé cuit dans un bouillon de poisson et de légumes, servi avec le xooñ.",
    ingredients: [L("thiof", 1.2, "kg", "en darnes"), L("riz_brise", 1, "kg", "rincé 3 fois"), L("huile_arachide", 20, "cl"),
      L("concentre_tomate", 140, "g"), L("oignon", 3, "piece", "émincés"), L("ail", 6, "gousse"), L("persil", 1, "botte"),
      L("piment", 2, "piece"), L("carotte", 4, "piece"), L("chou", 1, "piece", "en quartiers"), L("manioc", 1, "piece"),
      L("aubergine", 2, "piece"), L("netetou", 1, "c_a_cafe", null, true), L("poivre", 2, "pincee"), L("sel", 3, "pincee")],
    etapes: E(["Piler ail, persil, piment et poivre ; farcir les darnes de poisson avec ce rof.", 15],
              ["Faire frire le poisson dans l'huile chaude puis le réserver.", 15],
              ["Faire revenir les oignons et le concentré de tomate dilué jusqu'à caraméliser.", 20],
              ["Ajouter 3 l d'eau, les légumes et le poisson ; cuire à feu moyen.", 45],
              ["Retirer légumes et poisson, cuire le riz dans le bouillon à couvert.", 35],
              "Servir le riz avec le poisson, les légumes et le xooñ (gratin du fond de la marmite)."),
    temps: { preparationMin: 45, cuissonMin: 120, totalMin: 165 }, portions: 8, difficulte: "difficile",
    categories: ["plat", "fete"], photos: [{ url: "https://cdn.example.sn/recettes/thieb.jpg", legende: "Thiéboudienne", principale: true }],
    statut: "publiee", dateCreation: D("2026-01-10"), datePublication: D("2026-01-12") },
  { cle: "yassa", auteurId: U.moussa_cuisine, titre: "Yassa poulet", slug: "yassa-poulet", cuisine: "sénégalaise",
    description: "Poulet mariné au citron et à la moutarde, compotée d'oignons confits.",
    ingredients: [L("poulet", 1.5, "kg", "en morceaux"), L("oignon", 8, "piece", "émincés"), L("citron", 5, "piece", "pressés"),
      L("moutarde", 3, "c_a_soupe"), L("ail", 4, "gousse"), L("huile_arachide", 10, "cl"), L("piment", 1, "piece"),
      L("poivre", 2, "pincee"), L("sel", 2, "pincee"), L("riz_brise", 0.6, "kg")],
    etapes: E(["Mariner le poulet avec oignons, citron, moutarde, ail et poivre une nuit au frais.", 10],
              ["Griller les morceaux de poulet au four ou au barbecue.", 25],
              ["Faire confire les oignons de la marinade dans l'huile.", 30],
              ["Remettre le poulet dans la sauce et mijoter ; servir avec le riz blanc.", 20]),
    temps: { preparationMin: 20, cuissonMin: 75, reposMin: 720, totalMin: 815 }, portions: 6, difficulte: "moyen",
    categories: ["plat"], photos: [{ url: "https://cdn.example.sn/recettes/yassa.jpg", principale: true }],
    statut: "publiee", dateCreation: D("2026-02-01"), datePublication: D("2026-02-01") },
  { cle: "mafe", auteurId: U.moussa_cuisine, titre: "Mafé de bœuf", slug: "mafe-de-boeuf", cuisine: "sénégalaise",
    description: "Ragoût de bœuf onctueux à la pâte d'arachide et aux légumes.",
    ingredients: [L("boeuf", 1, "kg", "en cubes"), L("pate_arachide", 250, "g"), L("concentre_tomate", 70, "g"),
      L("oignon", 2, "piece"), L("ail", 3, "gousse"), L("carotte", 3, "piece"), L("patate_douce", 2, "piece"),
      L("chou", 0.5, "piece"), L("huile_arachide", 5, "cl"), L("riz_brise", 0.6, "kg"), L("piment", 1, "piece", null, true), L("sel", 2, "pincee")],
    etapes: E(["Faire dorer la viande dans l'huile avec oignons et ail.", 15],
              ["Ajouter le concentré de tomate puis la pâte d'arachide délayée dans 1,5 l d'eau.", 10],
              ["Ajouter les légumes et laisser mijoter jusqu'à ce que l'huile remonte.", 75],
              "Servir avec le riz blanc."),
    temps: { preparationMin: 25, cuissonMin: 100, totalMin: 125 }, portions: 6, difficulte: "moyen",
    categories: ["plat"], statut: "publiee", dateCreation: D("2026-03-05"), datePublication: D("2026-03-06") },
  { cle: "ndambe", auteurId: U.moussa_cuisine, titre: "Ndambé (haricots niébé)", slug: "ndambe-haricots-niebe",
    cuisine: "sénégalaise", description: "Le petit-déjeuner de rue dakarois : niébé mijotés, à manger en sandwich.",
    ingredients: [L("niebe", 500, "g", "trempés une nuit"), L("oignon", 2, "piece"), L("concentre_tomate", 70, "g"),
      L("huile_arachide", 8, "cl"), L("piment", 1, "piece"), L("ail", 3, "gousse"), L("poivre", 1, "pincee"),
      L("sel", 2, "pincee"), L("baguette", 2, "piece", null, true)],
    etapes: E(["Cuire les niébé à l'eau jusqu'à ce qu'ils soient tendres.", 60],
              ["Préparer une sauce oignons-tomate-ail dans l'huile.", 15],
              ["Mélanger haricots et sauce, laisser compoter.", 20],
              "Servir tel quel ou dans une demi-baguette."),
    temps: { preparationMin: 15, cuissonMin: 95, reposMin: 600, totalMin: 710 }, portions: 4, difficulte: "facile",
    categories: ["petit_dejeuner", "street_food"], statut: "publiee", dateCreation: D("2026-04-02"), datePublication: D("2026-04-02") },
  { cle: "thiakry", auteurId: U.awa_gourmande, titre: "Thiakry", slug: "thiakry", cuisine: "sénégalaise",
    description: "Dessert frais de semoule de mil au lait caillé, parfumé à la muscade.",
    ingredients: [L("semoule_mil", 400, "g"), L("lait_caille", 1000, "g"), L("lait_concentre", 200, "g"), L("sucre", 80, "g"),
      L("sucre_vanille", 2, "sachet"), L("muscade", 1, "pincee"), L("raisins_secs", 60, "g", null, true)],
    etapes: E(["Cuire la semoule de mil à la vapeur deux fois, en l'égrenant entre les cuissons.", 40],
              ["Fouetter le lait caillé avec le lait concentré, le sucre et la vanille.", 5],
              ["Mélanger la semoule refroidie à la crème, ajouter muscade et raisins.", 5],
              ["Réserver au frais au moins 2 heures.", 120]),
    temps: { preparationMin: 15, cuissonMin: 40, reposMin: 120, totalMin: 175 }, portions: 8, difficulte: "facile",
    categories: ["dessert", "fete"], photos: [{ url: "https://cdn.example.sn/recettes/thiakry.jpg", principale: true }],
    statut: "publiee", dateCreation: D("2026-03-20"), datePublication: D("2026-03-21") },
  { cle: "bissap", auteurId: U.fatou_veggie, titre: "Jus de bissap à la menthe", slug: "jus-de-bissap-menthe",
    cuisine: "sénégalaise", description: "Infusion glacée de fleurs d'hibiscus, la boisson de toutes les fêtes.",
    ingredients: [L("hibiscus", 150, "g"), L("eau", 2, "l"), L("sucre", 250, "g"), L("menthe", 1, "botte"),
      L("fleur_oranger", 1, "c_a_soupe"), L("sucre_vanille", 1, "sachet")],
    etapes: E(["Rincer les fleurs, les faire infuser dans l'eau froide avec la menthe.", 60],
              "Filtrer, sucrer et parfumer à la fleur d'oranger et à la vanille.",
              ["Servir très frais.", 60]),
    temps: { preparationMin: 10, cuissonMin: 0, reposMin: 120, totalMin: 130 }, portions: 10, difficulte: "facile",
    categories: ["boisson", "fete"], statut: "publiee", dateCreation: D("2026-02-14"), datePublication: D("2026-02-14") },
  { cle: "pastels", auteurId: U.ibrahima_dev, titre: "Pastels au thon", slug: "pastels-au-thon", cuisine: "sénégalaise",
    description: "Chaussons frits farcis au thon pimenté, servis avec une sauce tomate.",
    ingredients: [L("farine_ble", 500, "g"), L("levure_chimique", 1, "sachet"), L("oeuf", 1, "piece"), L("thon", 280, "g"),
      L("oignon", 2, "piece", "hachés"), L("persil", 0.5, "botte"), L("piment", 1, "piece"), L("huile_tournesol", 50, "cl", "pour la friture"),
      L("sel", 2, "pincee"), L("poivre", 1, "pincee")],
    etapes: E(["Préparer une pâte ferme avec farine, levure, œuf, sel et eau ; reposer 30 min.", 15],
              ["Faire revenir oignons, thon émietté, persil et piment.", 10],
              "Étaler finement la pâte, découper des disques, garnir et souder en demi-lune.",
              ["Frire dans l'huile chaude jusqu'à coloration dorée.", 20]),
    temps: { preparationMin: 45, cuissonMin: 30, reposMin: 30, totalMin: 105 }, portions: 6, difficulte: "moyen",
    categories: ["entree", "street_food"], statut: "publiee", dateCreation: D("2026-04-25"), datePublication: D("2026-04-26") },
  { cle: "quiche", auteurId: U.jean_patissier, titre: "Quiche lorraine", slug: "quiche-lorraine", cuisine: "française",
    description: "La vraie quiche : pâte brisée maison, lardons, crème et œufs, sans fromage.",
    ingredients: [L("farine_ble", 250, "g"), L("beurre", 125, "g", "froid, en dés"), L("oeuf", 4, "piece"), L("creme_fraiche", 30, "cl"),
      L("lait", 100, "ml"), L("lardons", 200, "g"), L("muscade", 1, "pincee"), L("sel", 1, "pincee"), L("poivre", 1, "pincee")],
    etapes: E(["Sabler farine et beurre, ajouter un jaune et un peu d'eau ; reposer 1 h.", 15],
              ["Foncer le moule et cuire la pâte à blanc.", 15],
              ["Faire revenir les lardons, battre œufs, crème, lait, muscade.", 10],
              ["Garnir et cuire 30 min à 180 °C.", 30]),
    temps: { preparationMin: 30, cuissonMin: 45, reposMin: 60, totalMin: 135 }, portions: 6, difficulte: "moyen",
    categories: ["plat", "entree"], statut: "publiee", dateCreation: D("2026-01-25"), datePublication: D("2026-01-25") },
  { cle: "crepes", auteurId: U.jean_patissier, titre: "Crêpes de la Chandeleur", slug: "crepes-chandeleur", cuisine: "française",
    description: "Pâte à crêpes fine et légère, parfumée à la fleur d'oranger.",
    ingredients: [L("farine_ble", 250, "g"), L("oeuf", 4, "piece"), L("lait", 500, "ml"), L("sucre", 30, "g"),
      L("beurre", 50, "g", "fondu"), L("sel", 1, "pincee"), L("fleur_oranger", 1, "c_a_soupe", null, true)],
    etapes: E("Mélanger farine, sucre et sel, creuser un puits et ajouter les œufs.",
              "Verser le lait progressivement en fouettant, puis le beurre fondu.",
              ["Laisser reposer la pâte 1 h.", 60],
              ["Cuire les crêpes une à une dans une poêle chaude beurrée.", 30]),
    temps: { preparationMin: 10, cuissonMin: 30, reposMin: 60, totalMin: 100 }, portions: 6, difficulte: "facile",
    categories: ["dessert", "gouter"], statut: "publiee", dateCreation: D("2026-02-02"), datePublication: D("2026-02-02") },
  { cle: "fondant", auteurId: U.jean_patissier, titre: "Fondant au chocolat et amande", slug: "fondant-chocolat-amande",
    cuisine: "française", description: "Cœur coulant, poudre d'amande pour le moelleux. Recette en cours de test.",
    ingredients: [L("chocolat_noir", 200, "g"), L("beurre", 150, "g"), L("oeuf", 4, "piece"), L("sucre", 120, "g"),
      L("farine_ble", 40, "g"), L("poudre_amande", 50, "g"), L("sel", 1, "pincee")],
    etapes: E(["Fondre chocolat et beurre au bain-marie.", 10], "Blanchir œufs et sucre, incorporer le chocolat.",
              "Ajouter farine et poudre d'amande.", ["Cuire 12 min à 200 °C.", 12]),
    temps: { preparationMin: 15, cuissonMin: 12, totalMin: 27 }, portions: 6, difficulte: "facile",
    categories: ["dessert"], statut: "brouillon", dateCreation: D("2026-10-30") },
  { cle: "quinoa", auteurId: U.koffi_healthy, titre: "Salade de quinoa et pois chiches", slug: "salade-quinoa-pois-chiches",
    cuisine: "fusion", description: "Bol complet et vegan, riche en protéines végétales.",
    ingredients: [L("quinoa", 200, "g"), L("pois_chiches", 250, "g"), L("concombre", 1, "piece", "en dés"), L("tomate", 3, "piece"),
      L("citron", 2, "piece"), L("huile_olive", 3, "c_a_soupe"), L("persil", 1, "botte"), L("graines_sesame", 1, "c_a_soupe", "torréfiées", true),
      L("sel", 1, "pincee"), L("poivre", 1, "pincee")],
    etapes: E(["Rincer et cuire le quinoa 12 min à l'eau salée, laisser refroidir.", 15],
              "Couper concombre et tomates, ciseler le persil.",
              "Mélanger avec les pois chiches, assaisonner citron-huile d'olive, parsemer de sésame."),
    temps: { preparationMin: 15, cuissonMin: 15, totalMin: 30 }, portions: 4, difficulte: "facile",
    categories: ["entree", "plat"], statut: "publiee", dateCreation: D("2026-05-10"), datePublication: D("2026-05-10") },
  { cle: "crevettes", auteurId: U.claire_bio, titre: "Crevettes sautées à l'ail et au vin blanc", slug: "crevettes-ail-vin-blanc",
    cuisine: "française", description: "Plat express de bistrot, prêt en 15 minutes.",
    ingredients: [L("crevette", 400, "g"), L("ail", 4, "gousse", "hachées"), L("beurre", 40, "g"), L("persil", 0.5, "botte"),
      L("citron", 1, "piece"), L("vin_blanc", 10, "cl"), L("piment", 0.5, "piece", null, true), L("sel", 1, "pincee")],
    etapes: E(["Faire mousser le beurre, ajouter l'ail.", 2], ["Saisir les crevettes 2 min de chaque côté.", 4],
              ["Déglacer au vin blanc, réduire, finir avec persil et citron.", 4]),
    temps: { preparationMin: 5, cuissonMin: 10, totalMin: 15 }, portions: 2, difficulte: "facile",
    categories: ["plat"], statut: "publiee", dateCreation: D("2026-06-03"), datePublication: D("2026-06-03") }
];
recettes.forEach(r => { const cle = r.cle; delete r.cle; R[cle] = publierRecette(r); });

// ---------------------------------------------------------------------------
// Abonnements (16)
// ---------------------------------------------------------------------------
[["awa_gourmande", "moussa_cuisine", "2025-05-03"], ["fatou_veggie", "moussa_cuisine", "2025-06-21"],
 ["jean_patissier", "moussa_cuisine", "2025-07-12"], ["koffi_healthy", "moussa_cuisine", "2025-09-04"],
 ["aminata_sg", "moussa_cuisine", "2025-11-18"], ["claire_bio", "moussa_cuisine", "2026-01-10"],
 ["ibrahima_dev", "moussa_cuisine", "2026-02-28"], ["awa_gourmande", "fatou_veggie", "2025-06-25"],
 ["fatou_veggie", "awa_gourmande", "2025-06-25"], ["awa_gourmande", "jean_patissier", "2025-08-01"],
 ["jean_patissier", "claire_bio", "2026-01-15"], ["claire_bio", "jean_patissier", "2026-01-16"],
 ["koffi_healthy", "fatou_veggie", "2025-10-02"], ["aminata_sg", "awa_gourmande", "2025-12-01"],
 ["ibrahima_dev", "koffi_healthy", "2026-03-01"], ["fatou_veggie", "koffi_healthy", "2026-03-04"]
].forEach(([a, s, d]) => suivre(U[a], U[s], D(d)));

// ---------------------------------------------------------------------------
// Commentaires (32) — arbres de réponses jusqu'à la profondeur 2
// ---------------------------------------------------------------------------
const C = (cleRecette, pseudo, texte, opts = {}) => ajouterCommentaire({
  recetteId: R[cleRecette], auteurId: U[pseudo], texte, note: opts.note, parentId: opts.parent || null, date: D(opts.date) });

const c1 = C("thieb", "awa_gourmande", "Exactement le goût de chez ma grand-mère à Thiès ! J'ai remplacé l'huile d'arachide par du tournesol (allergie) et c'est parfait.", { note: 5, date: "2026-01-14" });
const c1r1 = C("thieb", "moussa_cuisine", "Merci Awa ! Le tournesol marche très bien, laisse juste bien caraméliser le concentré.", { parent: c1, date: "2026-01-14T18:00" });
C("thieb", "awa_gourmande", "Noté, je le laisserai plus longtemps la prochaine fois.", { parent: c1r1, date: "2026-01-15" });
C("thieb", "fatou_veggie", "Tu as mis du nététou aussi ? Ma mère n'en met jamais.", { parent: c1, date: "2026-01-16" });
const c2 = C("thieb", "jean_patissier", "Premier plat sénégalais pour moi : réussi mais long ! Le riz a un peu collé.", { note: 4, date: "2026-01-20" });
C("thieb", "moussa_cuisine", "Rince le riz brisé trois fois et cuis-le à couvert, à feu doux.", { parent: c2, date: "2026-01-20T21:00" });
C("thieb", "claire_bio", "Une merveille, toute la famille a adoré. Le xooñ a disparu en deux minutes.", { note: 5, date: "2026-02-08" });
C("thieb", "aminata_sg", "Sans gluten et sans lait, enfin un plat de fête que je peux manger sans me poser de question.", { note: 5, date: "2026-03-01" });

const c5 = C("yassa", "aminata_sg", "La marinade d'une nuit change tout. Recette validée !", { note: 5, date: "2026-02-05" });
C("yassa", "moussa_cuisine", "Merci ! Tu peux aussi griller le poulet au feu de bois.", { parent: c5, date: "2026-02-05T20:00" });
C("yassa", "ibrahima_dev", "Bon mais trop acide à mon goût, je mettrai 3 citrons la prochaine fois.", { note: 4, date: "2026-03-12" });
C("yassa", "jean_patissier", "Les oignons confits sont incroyables.", { note: 5, date: "2026-04-02" });

C("mafe", "jean_patissier", "Onctueux, réconfortant. Je l'ai fait avec de l'agneau, très bon aussi.", { note: 5, date: "2026-03-15" });
C("mafe", "ibrahima_dev", "Le meilleur mafé testé ici.", { note: 5, date: "2026-04-10" });
const c9 = C("mafe", "claire_bio", "Existe-t-il une version sans viande ?", { date: "2026-06-10" });
C("mafe", "moussa_cuisine", "Oui, remplace le bœuf par de la patate douce et du gombo, cuisson réduite à 40 min.", { parent: c9, date: "2026-06-11" });

C("ndambe", "ibrahima_dev", "Ça me rappelle les matins à Ziguinchor.", { note: 5, date: "2026-04-05" });

const c12 = C("thiakry", "moussa_cuisine", "Bien dosé en sucre, bravo Awa.", { note: 5, date: "2026-03-25" });
C("thiakry", "awa_gourmande", "Merci chef ! Les raisins secs sont facultatifs.", { parent: c12, date: "2026-03-25T19:00" });
C("thiakry", "fatou_veggie", "Très bon, j'ai ajouté un peu de noix de coco râpée.", { note: 4, date: "2026-04-01" });

C("bissap", "moussa_cuisine", "Indispensable pour le ftour.", { note: 5, date: "2026-02-20" });
C("bissap", "koffi_healthy", "Je réduis le sucre de moitié, toujours aussi bon.", { note: 5, date: "2026-03-02" });
C("bissap", "jean_patissier", "Belle couleur, goût surprenant pour un Lyonnais !", { note: 4, date: "2026-03-30" });

const c17 = C("pastels", "moussa_cuisine", "Pâte bien fine, il faut juste plus de piment.", { note: 4, date: "2026-05-01" });
C("pastels", "ibrahima_dev", "C'est noté, j'ai mis la version douce pour les enfants.", { parent: c17, date: "2026-05-01T22:00" });

C("quiche", "claire_bio", "La vraie, sans gruyère. Parfaite avec une salade verte.", { note: 4, date: "2026-02-10" });
C("quiche", "ibrahima_dev", "Un peu salée avec les lardons fumés.", { note: 3, date: "2026-02-18" });

const c20 = C("crepes", "fatou_veggie", "Les plus fines que j'aie réussies.", { note: 5, date: "2026-02-03" });
C("crepes", "jean_patissier", "Le secret : le repos d'une heure !", { parent: c20, date: "2026-02-03T12:00" });
C("crepes", "awa_gourmande", "Parfaites pour le goûter des enfants.", { note: 5, date: "2026-02-09" });

C("quinoa", "fatou_veggie", "Frais et rassasiant, je l'emporte au bureau.", { note: 5, date: "2026-05-15" });
C("crevettes", "jean_patissier", "Rapide et délicieux, le vin blanc fait tout.", { note: 5, date: "2026-06-05" });

// ---------------------------------------------------------------------------
// Collections personnelles (5)
// ---------------------------------------------------------------------------
const nouvelleCollection = (pseudo, nom, visibilite, description, date, cles) => {
  const p = db.utilisateurs.findOne({ _id: U[pseudo] }, { pseudo: 1 });
  const { insertedId } = db.collections_perso.insertOne({ proprietaire: { _id: p._id, pseudo: p.pseudo }, nom, description,
    visibilite, recettes: [], nbRecettes: 0, dateCreation: D(date), dateMaj: D(date), schemaVersion: 1 });
  cles.forEach(c => ajouterACollection(insertedId, R[c], D(date)));
};
nouvelleCollection("awa_gourmande", "Sans arachide", "public", "Classiques sénégalais adaptables sans arachide", "2026-04-01", ["thieb", "yassa", "thiakry", "bissap"]);
nouvelleCollection("fatou_veggie", "Ftour du Ramadan", "public", "Pour rompre le jeûne", "2026-02-18", ["bissap", "thiakry", "pastels", "ndambe"]);
nouvelleCollection("jean_patissier", "À tester : cuisine sénégalaise", "prive", "Liste perso", "2026-01-13", ["thieb", "mafe", "yassa"]);
nouvelleCollection("aminata_sg", "Sans gluten ni lactose", "public", "Testées et approuvées", "2026-03-02", ["thieb", "yassa", "bissap", "quinoa"]);
nouvelleCollection("koffi_healthy", "100 % végétal", "public", "Recettes vegan", "2026-05-12", ["quinoa", "bissap"]);

// ---------------------------------------------------------------------------
const total = ["utilisateurs", "ingredients", "recettes", "commentaires", "collections_perso", "abonnements"]
  .map(c => { const n = db[c].countDocuments(); print(c.padEnd(18) + n); return n; }).reduce((a, b) => a + b, 0);
print("TOTAL documents : " + total);
