const jwt = require("jsonwebtoken");

// ✅ Vérification du token JWT
function auth(req, res, next) {
  const token = req.headers["authorization"];
  if (!token) {
    return res.status(401).json({ message: "Accès refusé : token manquant" });
  }

  try {
    const decoded = jwt.verify(token.split(" ")[1], process.env.JWT_SECRET);

    // 🔹 On attache explicitement l’ID et le rôle
    req.user = {
      id: decoded.id,     // doit correspondre à user._id dans le token
      role: decoded.role, // rôle de l’utilisateur
    };

    next();
  } catch (err) {
    return res.status(401).json({ message: "Token invalide" });
  }
}

// ✅ Vérification du rôle
function roleCheck(requiredRole) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== requiredRole) {
      return res.status(403).json({ message: "Accès interdit : rôle insuffisant" });
    }
    next();
  };
}

module.exports = { auth, roleCheck };
