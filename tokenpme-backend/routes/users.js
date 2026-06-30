const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const { auth, roleCheck } = require("../middleware/auth");
const User = require("../models/User");

// ✅ GET : récupérer les infos de l'utilisateur connecté
router.get("/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) return res.status(404).json({ message: "Utilisateur non trouvé" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ PUT : modifier les infos de l'utilisateur connecté
router.put("/me", auth, async (req, res) => {
  try {
    const { nom, prenom, email, telephone, motDePasse, secteurActivite, adresse } = req.body;
    const updates = { nom, prenom, email, telephone, secteurActivite, adresse };
    if (motDePasse) {
      const salt = await bcrypt.genSalt(10);
      updates.password = await bcrypt.hash(motDePasse, salt);
    }
    const user = await User.findByIdAndUpdate(
      req.user.id, updates, { new: true }
    ).select("-password");
    if (!user) return res.status(404).json({ message: "Utilisateur non trouvé" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ POST : retrait vers Orange Money ou Wave
router.post("/retrait", auth, roleCheck("Investisseur"), async (req, res) => {
  try {
    const { montant, modePaiement, telephone } = req.body;

    // Validations
    if (!montant || montant <= 0) {
      return res.status(400).json({ message: "Montant invalide." });
    }
    if (!modePaiement || !["Orange Money", "Wave"].includes(modePaiement)) {
      return res.status(400).json({ message: "Mode de paiement invalide." });
    }
    if (!telephone || telephone.replace(/\s/g, "").length < 9) {
      return res.status(400).json({ message: "Numéro de téléphone invalide." });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Utilisateur non trouvé." });

    if (user.solde < montant) {
      return res.status(400).json({ message: "Solde insuffisant pour effectuer ce retrait." });
    }

    // Déduire le montant du solde
    user.solde -= montant;
    await user.save();

    res.status(200).json({
      message: `Retrait de ${Number(montant).toLocaleString()} FCFA via ${modePaiement} effectué avec succès.`,
      solde: user.solde
    });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ GET : compter les investisseurs actifs (accessible à tous)
router.get("/stats/count", auth, async (req, res) => {
  try {
    const count = await User.countDocuments({ role: "Investisseur" });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ GET : liste de tous les PME (Admin uniquement)
router.get("/pme", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const pmes = await User.find({ role: "PME" }).select("-password");
    res.json(pmes);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ GET : récupérer un PME par son ID (Admin uniquement)
router.get("/pme/:id", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const pme = await User.findById(req.params.id).select("-password");
    if (!pme || pme.role !== "PME") {
      return res.status(404).json({ message: "PME introuvable" });
    }
    res.json(pme);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ GET : récupérer infos d'un utilisateur par ID
router.get("/:id", auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ message: "Utilisateur non trouvé" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ PUT : mise à jour infos utilisateur par ID
router.put("/:id", auth, async (req, res) => {
  try {
    const { nom, prenom, email, telephone, motDePasse, secteurActivite, adresse } = req.body;
    const updates = { nom, prenom, email, telephone, secteurActivite, adresse };
    if (motDePasse) {
      const salt = await bcrypt.genSalt(10);
      updates.password = await bcrypt.hash(motDePasse, salt);
    }
    const user = await User.findByIdAndUpdate(
      req.params.id, updates, { new: true }
    ).select("-password");
    if (!user) return res.status(404).json({ message: "Utilisateur non trouvé" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ GET : liste de tous les utilisateurs (Admin uniquement)
router.get("/", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const users = await User.find().select("-password");
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ DELETE : supprimer un utilisateur (Admin uniquement)
router.delete("/:id", auth, roleCheck("Admin"), async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: `Utilisateur ${req.params.id} supprimé` });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

module.exports = router;