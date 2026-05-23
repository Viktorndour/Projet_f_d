const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema({
  actif: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Actif",
    required: true
  },
  investisseur: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "User",
    required: true
  },
  quantite: { 
    type: Number, 
    required: true,
    default: 1
  },
  montant: { 
    type: Number, 
    required: true
  },
  type: { 
    type: String, 
    enum: ["Achat", "Vente"],
    default: "Achat"
  },
  status: { 
    type: String, 
    enum: ["Confirmé", "En attente", "Rejeté", "Annulé"],
    default: "Confirmé"
  },
  dateAnnulation: { 
    type: Date,
    default: null
  },
  penalite: { // ✅ ajouté
    type: Number,
    default: 0
  },
  montantRembourse: { // ✅ ajouté
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

module.exports = mongoose.model("Transaction", transactionSchema, "transactions");