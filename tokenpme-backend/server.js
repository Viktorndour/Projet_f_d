const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config();

const app = express();
app.use(express.json());
app.use(cors());

const JWT_SECRET = process.env.JWT_SECRET || "ton_secret_jwt";

// ✅ Connexion MongoDB Atlas
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log("✅ MongoDB Atlas connecté."))
  .catch(err => console.error("❌ Erreur connexion MongoDB :", err));

// ✅ Import modèles
const User = require("./models/User");

// ✅ Middleware vérification token
const verifyToken = (req, res, next) => {
  const bearerHeader = req.headers["authorization"];
  if (!bearerHeader) return res.status(403).json({ message: "Token manquant" });

  const token = bearerHeader.split(" ")[1];
  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ message: "Token invalide ou expiré" });
    req.user = decoded;
    next();
  });
};

// ✅ Vérification rôle Admin
const isAdmin = (req, res, next) => {
  if (req.user.role !== "Admin") {
    return res.status(403).json({ message: "Accès interdit" });
  }
  next();
};

// ✅ Import routes
const userRoutes = require("./routes/users");
const actifRoutes = require("./routes/actifs");
const kycRoutes = require("./routes/kyc");
const transactionRoutes = require("./routes/Transaction"); // ✅ sans s

// ✅ Brancher routes principales
app.use("/users", userRoutes);
app.use("/actifs", actifRoutes);
app.use("/kyc", kycRoutes);
app.use("/transactions", transactionRoutes);

// ✅ Servir les fichiers uploadés
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ✅ Route inscription (Investisseur / PME uniquement)
app.post("/auth/register", async (req, res) => {
  const { nom, email, password, role } = req.body;

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: "Email déjà utilisé" });

    if (role === "Admin") {
      return res.status(403).json({ message: "Création d'Admin interdite via inscription publique" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ nom, email, password: hashedPassword, role });
    await user.save();

    res.json({ message: "Utilisateur créé avec succès" });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err });
  }
});

// ✅ Route login
app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Utilisateur non trouvé" });

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) return res.status(401).json({ message: "Mot de passe incorrect" });

    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.json({ token, role: user.role, id: user._id });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err });
  }
});

// ✅ Route protégée test token
app.get("/protected", verifyToken, (req, res) => {
  res.json({ message: "Accès autorisé", user: req.user });
});

// ✅ Voir tous les utilisateurs (Admin uniquement)
app.get("/auth/users", verifyToken, isAdmin, async (req, res) => {
  const users = await User.find().select("-password");
  res.json(users);
});

// ✅ Création Admin protégée
app.post("/auth/create-admin", verifyToken, isAdmin, async (req, res) => {
  const { nom, email, password } = req.body;

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: "Email déjà utilisé" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ nom, email, password: hashedPassword, role: "Admin" });
    await user.save();

    res.json({ message: "Admin créé avec succès" });
  } catch (err) {
    res.status(500).json({ message: "Erreur serveur", error: err });
  }
});

// ✅ Lancer serveur
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`));