import { useState } from "react";
import { useNavigate } from "react-router-dom"; 
import "./AuthPage.css";

const apiFetch = async (url, options = {}) => {
  const token = localStorage.getItem("token");
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const res = await fetch(url, { ...options, headers });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Requête échouée");
  }
  return data;
};

function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    const url = isLogin
      ? "http://localhost:5000/auth/login"
      : "http://localhost:5000/auth/register";

    const body = isLogin
      ? { email: e.target.email.value, password: e.target.password.value }
      : {
          name: e.target.name.value,
          email: e.target.email.value,
          password: e.target.password.value,
          role: e.target.role.value,
        };

    try {
      const data = await apiFetch(url, {
        method: "POST",
        body: JSON.stringify(body),
      });

      // ✅ Stocker token, id et role
      if (data.token) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("userId", data.id);
        localStorage.setItem("role", data.role);
      }

      // 🚀 Redirection selon rôle
      switch (data.role) {
        case "Investisseur":
          navigate("/dashboard-investisseur");
          break;
        case "PME":
          navigate("/dashboard-pme");
          break;
        case "Admin":
          navigate("/admin");
          break;
        default:
          navigate("/");
      }
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h2 className="auth-title">{isLogin ? "Connexion" : "Inscription"}</h2>
        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && <input name="name" placeholder="Nom" className="auth-input" required />}
          <input name="email" placeholder="Email" className="auth-input" required />
          <input name="password" type="password" placeholder="Mot de passe" className="auth-input" required />
          {!isLogin && (
            <select name="role" className="auth-input">
              <option value="Investisseur">Investisseur</option>
              <option value="PME">PME</option>
            </select>
          )}
          <button type="submit" className="auth-button">
            {isLogin ? "Se connecter" : "S’inscrire"}
          </button>
        </form>
        <button onClick={() => setIsLogin(!isLogin)} className="auth-switch">
          {isLogin ? "Créer un compte" : "Déjà inscrit ? Se connecter"}
        </button>
      </div>
    </div>
  );
}

export default AuthPage;
