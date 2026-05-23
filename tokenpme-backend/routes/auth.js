const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const router = express.Router();
const User = require("../models/User");

// ✅ Route LOGIN
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    // Vérifier si l'utilisateur existe
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Email ou mot de passe incorrect" });
    }

    // Vérifier le mot de passe (comparaison avec le hash en base)
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Email ou mot de passe incorrect" });
    }

    // Générer le token JWT
    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET || "secretKey",
      { expiresIn: "1h" }
    );

    return res.json({
      token,
      role: user.role,
      user: { name: user.name, email: user.email }
    });

  } catch (err) {
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

// ✅ Route REGISTER
router.post("/register", async (req, res) => {
  const { name, email, password, role } = req.body;

  try {
    // Vérifier si l'email existe déjà
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: "Email déjà utilisé" });
    }

    // Hasher le mot de passe
    const hashedPassword = await bcrypt.hash(password, 10);

    // Créer l'utilisateur
    const user = new User({ name, email, password: hashedPassword, role });
    await user.save();

    // Générer le token JWT
    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET || "secretKey",
      { expiresIn: "1h" }
    );

    return res.json({
      token,
      role: user.role,
      message: "Utilisateur enregistré avec succès"
    });

  } catch (err) {
    return res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
});

module.exports = router;
