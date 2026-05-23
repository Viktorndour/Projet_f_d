// hash.js
const bcrypt = require("bcrypt");


(async () => {
  const action = process.argv[2]; // "hash" ou "compare"
  const input = process.argv[3];  // mot de passe en clair
  const hashToCompare = process.argv[4]; // hash existant (si compare)

  if (!action || !input) {
    console.log("⚠️ Usage : node hash.js <hash|compare> <motDePasse> [hash]");
    process.exit(1);
  }

  if (action === "hash") {
    const hash = await bcrypt.hash(input, 10);
    console.log("Hash généré :", hash);
  } else if (action === "compare") {
    if (!hashToCompare) {
      console.log("⚠️ Veuillez fournir un hash à comparer !");
      process.exit(1);
    }
    const isMatch = await bcrypt.compare(input, hashToCompare);
    console.log(isMatch ? "✅ Mot de passe valide" : "❌ Mot de passe invalide");
  } else {
    console.log("⚠️ Action inconnue. Utilisez 'hash' ou 'compare'.");
  }
})();
