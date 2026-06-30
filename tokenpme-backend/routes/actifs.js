const express = require("express");
const multer = require("multer");
const Actif = require("../models/Actif");
const Transaction = require("../models/Transaction");
const User = require("../models/User");
const { auth, roleCheck } = require("../middleware/auth"); 
const router = express.Router();

// 🔹 Configuration Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname)
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype === "application/pdf") cb(null, true);
  else cb(new Error("Seuls les fichiers PDF sont acceptés"), false);
};

const upload = multer({ storage, fileFilter });

/* ============================
   ROUTES PME
============================ */

// ✅ Créer un actif
router.post("/", auth, roleCheck("PME"), async (req, res) => {
  try {
    const { nom, secteur, valeur, tokens } = req.body;
    const actif = new Actif({ 
      nom, 
      secteur, 
      valeur, 
      tokens, 
      owner: req.user.id,
      status: "En attente",
      documents: []
    });
    await actif.save();
    res.json(actif);
  } catch (err) {
    res.status(500).json({ error: "Erreur création actif" });
  }
});

// ✅ Upload des documents
router.post("/:id/upload", auth, roleCheck("PME"), upload.fields([
  { name: "registre", maxCount: 1 },
  { name: "financiers", maxCount: 1 },
  { name: "adresse", maxCount: 1 }
]), async (req, res) => {
  try {
    const actif = await Actif.findById(req.params.id);
    if (!actif) return res.status(404).json({ error: "Actif introuvable" });

    if (req.files.registre) actif.documents.push(req.files.registre[0].path);
    if (req.files.financiers) actif.documents.push(req.files.financiers[0].path);
    if (req.files.adresse) actif.documents.push(req.files.adresse[0].path);

    await actif.save();
    res.json({ message: "Documents uploadés avec succès", documents: actif.documents });
  } catch (err) {
    res.status(500).json({ error: "Erreur serveur lors de l'upload" });
  }
});

// ✅ Récupérer les actifs d'une PME connectée
router.get("/mes-actifs", auth, roleCheck("PME"), async (req, res) => {
  try {
    const actifs = await Actif.find({ owner: req.user.id })
      .populate("owner", "nom email");
    res.json(actifs);
  } catch (err) {
    res.status(500).json({ error: "Erreur récupération actifs PME" });
  }
});

/* ============================
   ROUTES INVESTISSEUR
============================ */

// ✅ Récupérer tous les actifs validés
router.get("/", auth, async (req, res) => {
  try {
    let actifs;
    if (req.user.role === "PME") {
      actifs = await Actif.find({ owner: req.user.id })
        .populate("owner", "nom email");
    } else {
      actifs = await Actif.find({ status: "Validé" })
        .populate("owner", "nom email");
    }
    res.json(actifs);
  } catch (err) {
    res.status(500).json({ error: "Erreur récupération actifs" });
  }
});

// ✅ Acheter des tokens d'un actif (Investisseur)
router.post("/:id/acheter", auth, roleCheck("Investisseur"), async (req, res) => {
  try {
    const actif = await Actif.findById(req.params.id);

    if (!actif) return res.status(404).json({ message: "Actif introuvable" });
    if (actif.status !== "Validé") {
      return res.status(400).json({ message: "Cet actif n'est pas disponible à l'achat" });
    }

    const quantite = req.body.quantite || 1;

    if (actif.tokens < quantite) {
      return res.status(400).json({ message: "Pas assez de tokens disponibles" });
    }

    actif.tokens -= quantite;

    const tokensInitiaux = actif.tokensInitiaux || actif.tokens + quantite;
    actif.tokensInitiaux = tokensInitiaux;
    actif.progress = Math.round(((tokensInitiaux - actif.tokens) / tokensInitiaux) * 100);

    await actif.save();

    const transaction = new Transaction({
      actif: actif._id,
      investisseur: req.user.id,
      quantite,
      montant: Number(actif.valeur) * quantite,
      type: "Achat",
      status: "Confirmé"
    });

    await transaction.save();

    res.status(201).json({ 
      message: "Achat effectué avec succès", 
      transaction,
      tokensRestants: actif.tokens,
      progress: actif.progress
    });
  } catch (err) {
    res.status(500).json({ error: "Erreur lors de l'achat", details: err.message });
  }
});

// ✅ Revendre des tokens — crédite automatiquement le solde de l'investisseur
router.post("/:id/revendre", auth, roleCheck("Investisseur"), async (req, res) => {
  try {
    const actif = await Actif.findById(req.params.id);
    if (!actif) return res.status(404).json({ message: "Actif introuvable" });

    const quantite = req.body.quantite || 1;
    const montant = Number(actif.valeur) * quantite;

    // ✅ Remettre les tokens dans l'actif
    actif.tokens += quantite;

    // ✅ Recalculer la progression
    const tokensInitiaux = actif.tokensInitiaux || actif.tokens;
    actif.progress = Math.round(((tokensInitiaux - actif.tokens) / tokensInitiaux) * 100);

    await actif.save();

    // ✅ Créer la transaction de vente
    const transaction = new Transaction({
      actif: actif._id,
      investisseur: req.user.id,
      quantite,
      montant,
      type: "Vente",
      status: "Confirmé"
    });
    await transaction.save();

    // ✅ Créditer le solde de l'investisseur automatiquement
    const investisseur = await User.findById(req.user.id);
    if (!investisseur) return res.status(404).json({ message: "Investisseur introuvable" });

    investisseur.solde = (investisseur.solde || 0) + montant;
    await investisseur.save();

    res.status(201).json({ 
      message: `Revente effectuée avec succès. ${Number(montant).toLocaleString()} FCFA crédités sur votre solde.`, 
      montant, 
      transaction,
      tokensDisponibles: actif.tokens,
      nouveauSolde: investisseur.solde
    });
  } catch (err) {
    res.status(500).json({ error: "Erreur lors de la revente", details: err.message });
  }
});

/* ============================
   ROUTES ADMIN
============================ */

// ✅ Récupérer tous les projets avec info PME
router.get("/projects", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const projets = await Actif.find()
      .populate("owner", "nom email");
    res.json(projets);
  } catch (err) {
    res.status(500).json({ error: "Erreur récupération projets" });
  }
});

// ✅ Récupérer les statistiques globales
router.get("/stats", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const pending = await Actif.countDocuments({ status: "En attente" });
    const validated = await Actif.countDocuments({ status: "Validé" });
    const rejected = await Actif.countDocuments({ status: "Rejeté" });
    const totalVolume = await Actif.aggregate([
      { $group: { _id: null, sum: { $sum: "$valeur" } } }
    ]);

    res.json({
      pending,
      validated,
      rejected,
      totalVolume: totalVolume[0]?.sum || 0
    });
  } catch (err) {
    res.status(500).json({ error: "Erreur récupération statistiques" });
  }
});

// ✅ Mettre à jour le statut d'un projet
router.put("/pme/:id/status", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const { status } = req.body;
    if (!["En attente", "Validé", "Rejeté"].includes(status)) {
      return res.status(400).json({ error: "Statut invalide" });
    }

    const actif = await Actif.findByIdAndUpdate(
      req.params.id, 
      { status }, 
      { new: true }
    );
    if (!actif) return res.status(404).json({ error: "Actif introuvable" });

    res.json({ message: "Statut mis à jour", actif });
  } catch (err) {
    res.status(500).json({ error: "Erreur mise à jour statut" });
  }
});

// ✅ Supprimer un actif (Admin)
router.delete("/:id", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const actif = await Actif.findByIdAndDelete(req.params.id);
    if (!actif) return res.status(404).json({ error: "Actif introuvable" });

    res.json({ message: "Actif supprimé avec succès" });
  } catch (err) {
    res.status(500).json({ error: "Erreur lors de la suppression de l'actif" });
  }
});

module.exports = router;