const mongoose = require("mongoose");

const kycSchema = new mongoose.Schema({
  user: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "User",
    required: true
  },
  nom: { 
    type: String, 
    required: true 
  },
  fichier: { 
    type: String, 
    default: "" 
  },
  status: { 
    type: String, 
    enum: ["En attente", "Validé", "Rejeté"], 
    default: "En attente" 
  },
  dateSoumission: { 
    type: Date, 
    default: Date.now 
  }
}, {
  timestamps: true
});

module.exports = mongoose.model("Kyc", kycSchema, "kycs");