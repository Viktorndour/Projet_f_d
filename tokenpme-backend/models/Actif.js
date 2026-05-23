const mongoose = require("mongoose");

const ActifSchema = new mongoose.Schema({
  nom: { type: String, required: true },
  secteur: { type: String, required: true },
  valeur: { type: Number, required: true },
  tokens: { type: Number, required: true },
  tokensInitiaux: { type: Number, default: 0 }, // ✅ ajouté
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  documents: [{ type: String }],
  status: {
    type: String,
    enum: ["En attente", "Validé", "Rejeté"],
    default: "En attente"
  },
  progress: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  rendement: { type: Number, default: 0 }, // ✅ ajouté
  description: { type: String, default: "" } // ✅ ajouté
}, { timestamps: true });

module.exports = mongoose.model("Actif", ActifSchema);