const mongoose = require("mongoose");
const dotenv = require("dotenv");
const Actif = require("./models/Actif");
const User = require("./models/User");

// 🔹 Charger les variables d'environnement (.env)
dotenv.config();

async function run() {
  try {
    // Connexion à MongoDB Atlas
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Connecté à MongoDB Atlas");

    // 1. Récupérer le User PME "mariePME"
    const pme = await User.findOne({ nom: "mariePME", email: "marie@gmail.com" });
    if (!pme) {
      console.error("❌ Utilisateur PME introuvable");
      return;
    }

    console.log("✅ PME trouvé :", pme._id);

    // 2. Mettre à jour tous les actifs dont l’owner est incorrect
    const result = await Actif.updateMany(
      { owner: { $type: "string" } }, // actifs avec owner en string
      { $set: { owner: pme._id } }    // corrige avec l’ObjectId du PME
    );

    console.log(`✅ ${result.modifiedCount} actifs corrigés`);
  } catch (err) {
    console.error("❌ Erreur :", err);
  } finally {
    await mongoose.connection.close();
  }
}

run();
