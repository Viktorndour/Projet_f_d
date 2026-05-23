const express = require("express");
const router = express.Router();
const { auth } = require("../middleware/auth");
const Transaction = require("../models/Transaction");
const Actif = require("../models/Actif");

// GET : portefeuille de l'investisseur connecté
router.get("/portefeuille", auth, async (req, res) => {
  try {
    const transactions = await Transaction.find({ 
      investisseur: req.user.id,
      type: "Achat",
      status: "Confirmé"
    })
      .populate("actif", "nom secteur valeur rendement")
      .sort({ createdAt: -1 });
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// GET : toutes les transactions (Admin)
router.get("/all", auth, async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Accès refusé" });
    }
    const transactions = await Transaction.find()
      .populate("actif", "nom secteur valeur")
      .populate("investisseur", "nom email")
      .sort({ createdAt: -1 });
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// GET : transactions liées aux actifs d'une PME connectée
router.get("/pme", auth, async (req, res) => {
  try {
    if (req.user.role !== "PME") {
      return res.status(403).json({ message: "Accès refusé" });
    }
    const actifsPME = await Actif.find({ owner: req.user.id }).select("_id");
    const ids = actifsPME.map(a => a._id);
    if (ids.length === 0) return res.json([]);
    const transactions = await Transaction.find({ actif: { $in: ids } })
      .populate("actif", "nom secteur valeur tokens")
      .populate("investisseur", "nom email telephone")
      .sort({ createdAt: -1 });
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// GET : toutes les transactions de l'investisseur connecté
router.get("/", auth, async (req, res) => {
  try {
    const transactions = await Transaction.find({ investisseur: req.user.id })
      .populate("actif", "nom secteur valeur")
      .sort({ createdAt: -1 });
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// POST : créer une transaction manuellement
router.post("/", auth, async (req, res) => {
  try {
    const { actif, quantite, montant, type } = req.body;
    const transaction = new Transaction({
      actif,
      investisseur: req.user.id,
      quantite: quantite || 1,
      montant,
      type: type || "Achat",
      status: "Confirmé"
    });
    await transaction.save();
    res.status(201).json(transaction);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// PUT : annuler une transaction avec pénalité de 3%
router.put("/:id/annuler", auth, async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ message: "Transaction introuvable" });
    }
    if (transaction.investisseur.toString() !== req.user.id) {
      return res.status(403).json({ message: "Accès refusé" });
    }
    if (transaction.status !== "Confirmé") {
      return res.status(400).json({ 
        message: "Impossible d'annuler une transaction avec le statut " + transaction.status
      });
    }
    const penalite = Math.round(transaction.montant * 0.03);
    const montantRembourse = transaction.montant - penalite;
    const actif = await Actif.findById(transaction.actif);
    if (actif) {
      actif.tokens += transaction.quantite;
      const tokensInitiaux = actif.tokensInitiaux || actif.tokens;
      actif.progress = Math.round(((tokensInitiaux - actif.tokens) / tokensInitiaux) * 100);
      if (actif.progress < 0) actif.progress = 0;
      await actif.save();
    }
    transaction.status = "Annulé";
    transaction.dateAnnulation = new Date();
    transaction.penalite = penalite;
    transaction.montantRembourse = montantRembourse;
    await transaction.save();
    res.json({ 
      message: "Transaction annulée avec succès",
      montantInitial: transaction.montant,
      penalite: penalite,
      montantRembourse: montantRembourse,
      transaction
    });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ DELETE : supprimer une transaction annulée ou une vente
router.delete("/:id", auth, async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id);

    if (!transaction) {
      return res.status(404).json({ message: "Transaction introuvable" });
    }

    // ✅ Autoriser suppression si Annulé OU type Vente
    if (transaction.status !== "Annulé" && transaction.type !== "Vente") {
      return res.status(400).json({ 
        message: "Seules les transactions annulées ou les ventes peuvent être supprimées" 
      });
    }

    await Transaction.findByIdAndDelete(req.params.id);
    res.json({ message: "Transaction supprimée avec succès" });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

module.exports = router;