const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const { auth, roleCheck } = require("../middleware/auth");
const Kyc = require("../models/Kyc");

// ✅ Configuration Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/kyc/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = [".pdf", ".jpg", ".jpeg", ".png"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Format non autorisé. Utilisez PDF, JPG ou PNG."));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 }
});

// ✅ Routes fixes EN PREMIER (avant les routes avec paramètres)

// POST : uploader un document KYC
router.post("/upload", auth, upload.single("document"), async (req, res) => {
  try {
    const { nom } = req.body;
    if (!nom) {
      return res.status(400).json({ message: "Le nom du document est requis." });
    }
    const kyc = new Kyc({
      user: req.user.id,
      nom: nom,
      fichier: req.file ? req.file.path : "",
      status: "En attente"
    });
    await kyc.save();
    res.status(201).json(kyc);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// GET : récupérer tous les documents KYC (Admin) ⚠️ AVANT /:userId
router.get("/all", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const docs = await Kyc.find()
      .populate("user", "nom email")
      .sort({ createdAt: -1 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// GET : récupérer les documents KYC de l'utilisateur connecté
router.get("/", auth, async (req, res) => {
  try {
    const docs = await Kyc.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ Routes avec paramètres EN DERNIER

// GET : récupérer les documents KYC d'un utilisateur par ID (Admin)
router.get("/:userId", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const docs = await Kyc.find({ user: req.params.userId })
      .populate("user", "nom email")
      .sort({ createdAt: -1 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// PUT : valider ou rejeter un document KYC (Admin)
router.put("/:id", auth, roleCheck("Admin"), async (req, res) => {
  try {
    const { status } = req.body;
    if (!["En attente", "Validé", "Rejeté"].includes(status)) {
      return res.status(400).json({ message: "Statut invalide." });
    }
    const doc = await Kyc.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!doc) return res.status(404).json({ message: "Document introuvable." });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// DELETE : supprimer un document KYC
router.delete("/:id", auth, async (req, res) => {
  try {
    const doc = await Kyc.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: "Document introuvable." });

    if (doc.user.toString() !== req.user.id && req.user.role !== "Admin") {
      return res.status(403).json({ message: "Accès refusé." });
    }

    await Kyc.findByIdAndDelete(req.params.id);
    res.json({ message: "Document supprimé avec succès." });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

module.exports = router;