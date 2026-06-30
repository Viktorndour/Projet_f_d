const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  nom: {
    type: String,
    required: true,
    trim: true
  },
  prenom: {
    type: String,
    trim: true,
    default: ""
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ["Admin", "Investisseur", "PME"],
    default: "PME"
  },
  telephone: {
    type: String,
    trim: true,
    default: ""
  },
  secteurActivite: {
    type: String,
    trim: true,
    default: ""
  },
  adresse: {
    type: String,
    trim: true,
    default: ""
  },
  // ✅ Solde du portefeuille investisseur
  solde: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

module.exports = mongoose.model("User", userSchema, "users");