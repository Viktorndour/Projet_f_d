import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import './Marketplace.css';

function Marketplace() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("Tous");
  const [sort, setSort] = useState("");
  const [assets, setAssets] = useState([]);
  const [userInfo, setUserInfo] = useState({ nom: "", role: "" });
  const [stats, setStats] = useState({
    total: 0, volume: 0, investisseurs: 0, rendementMoyen: 0
  });
  const [loading, setLoading] = useState(true);
  const [achatMessage, setAchatMessage] = useState("");
  const [achatError, setAchatError] = useState("");

  const token = localStorage.getItem("token");

  const fetchUserInfo = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get("http://localhost:5000/users/me", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUserInfo(res.data);
    } catch (err) {
      console.error("Erreur chargement utilisateur :", err);
    }
  }, [token]);

  const fetchInvestisseursActifs = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get("http://localhost:5000/users/stats/count", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(prev => ({ ...prev, investisseurs: res.data.count || 0 }));
    } catch (err) {
      console.error("Erreur chargement investisseurs :", err);
    }
  }, [token]);

  const fetchActifs = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await axios.get("http://localhost:5000/actifs", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const validés = Array.isArray(res.data)
        ? res.data.filter(a => a.status === "Validé")
        : [];
      setAssets(validés);
      const volume = validés.reduce((acc, a) => acc + (Number(a.valeur) || 0), 0);
      const rendementMoyen = validés.length > 0
        ? (validés.reduce((acc, a) => acc + (Number(a.rendement) || 0), 0) / validés.length).toFixed(1)
        : 0;
      setStats(prev => ({ ...prev, total: validés.length, volume, rendementMoyen }));
    } catch (err) {
      console.error("Erreur chargement actifs :", err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchUserInfo();
    fetchActifs();
    fetchInvestisseursActifs();
    const interval = setInterval(() => {
      fetchActifs();
      fetchInvestisseursActifs();
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchUserInfo, fetchActifs, fetchInvestisseursActifs]);

  const handleAcheter = async (actif) => {
    setAchatMessage("");
    setAchatError("");
    try {
      const res = await axios.post(
        `http://localhost:5000/actifs/${actif._id}/acheter`,
        { quantite: 1 },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.status === 200 || res.status === 201) {
        setAchatMessage(`✅ Achat réussi pour "${actif.nom}" !`);
        await fetchActifs();
      }
    } catch (err) {
      console.error("Erreur achat :", err);
      setAchatError(err.response?.data?.message || `❌ Erreur lors de l'achat de "${actif.nom}".`);
    }
  };

  const filteredAssets = filter === "Tous" ? assets : assets.filter(asset => asset.secteur === filter);
  const sortedAssets = [...filteredAssets].sort((a, b) => {
    if (sort === "Rendement") return (b.rendement || 0) - (a.rendement || 0);
    if (sort === "Valeur") return (Number(b.valeur) || 0) - (Number(a.valeur) || 0);
    return 0;
  });
  const secteurs = ["Tous", ...new Set(assets.map(a => a.secteur).filter(Boolean))];

  return (
    <div className="marketplace">
      <aside className="sidebar">
        <div className="sidebar-logo">TOKEN<span>PME</span></div>
        <ul className="sidebar-menu">
          <li className="active">🛒 Marketplace</li>
          <li onClick={() => {
            if (userInfo.role === "Investisseur") navigate('/dashboard-investisseur');
            else if (userInfo.role === "PME") navigate('/dashboard-pme');
            else if (userInfo.role === "Admin") navigate('/admin');
          }}>🏠 Dashboard</li>
          <li onClick={() => {
            localStorage.removeItem("token");
            localStorage.removeItem("userId");
            localStorage.removeItem("role");
            navigate('/');
          }}>🚪 Déconnexion</li>
        </ul>
        <div className="sidebar-user">
          <div className="user-avatar">
            {userInfo.role === "Admin" ? "ADM" : userInfo.role === "PME" ? "PME" : "INV"}
          </div>
          <div>
            <div className="user-name">{userInfo.nom || "Utilisateur"}</div>
            <div className="user-role">{userInfo.role || "Investisseur"}</div>
          </div>
        </div>
      </aside>

      <main className="main">
        <div className="main-header">
          <div>
            {/* ✅ Bouton retour */}
            <button className="btn-retour" onClick={() => navigate(-1)}>← Retour</button>
            <h1>Marketplace</h1>
            <p>Explorez et investissez dans des actifs tokenisés</p>
          </div>
          <div className="filters">
            <select onChange={(e) => setFilter(e.target.value)}>
              {secteurs.map((s, i) => (
                <option key={i} value={s}>{s === "Tous" ? "Tous les secteurs" : s}</option>
              ))}
            </select>
            <select onChange={(e) => setSort(e.target.value)}>
              <option value="">Trier par</option>
              <option value="Rendement">Rendement</option>
              <option value="Valeur">Valeur</option>
            </select>
          </div>
        </div>

        <div className="stats-bar">
          <div className="stat-item">
            <div className="stat-label">Actifs disponibles</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-item">
            <div className="stat-label">Volume total</div>
            <div className="stat-value">{Number(stats.volume).toLocaleString()} FCFA</div>
          </div>
          <div className="stat-item">
            <div className="stat-label">Investisseurs actifs</div>
            <div className="stat-value">{stats.investisseurs}</div>
          </div>
          <div className="stat-item">
            <div className="stat-label">Rendement moyen</div>
            <div className="stat-value">{stats.rendementMoyen}%</div>
          </div>
        </div>

        {achatMessage && <div className="profil-success">{achatMessage}</div>}
        {achatError && <div className="profil-error">{achatError}</div>}

        {loading ? (
          <div className="loading">Chargement des actifs...</div>
        ) : sortedAssets.length === 0 ? (
          <div className="no-assets">Aucun actif disponible pour le moment.</div>
        ) : (
          <div className="assets-grid">
            {sortedAssets.map(asset => (
              <div key={asset._id} className="asset-card">
                <div className="asset-header">
                  <div className="asset-sector">{asset.secteur}</div>
                  <div className="asset-badge green">Disponible</div>
                </div>
                <h3>{asset.nom}</h3>
                <p>{asset.description || "Aucune description disponible."}</p>
                <div className="asset-info">
                  <div className="info-item">
                    <div className="info-label">Valeur totale</div>
                    <div className="info-value">{Number(asset.valeur).toLocaleString()} FCFA</div>
                  </div>
                  <div className="info-item">
                    <div className="info-label">Tokens restants</div>
                    <div className="info-value">{asset.tokens}</div>
                  </div>
                  <div className="info-item">
                    <div className="info-label">Rendement</div>
                    <div className="info-value green">{asset.rendement || "N/A"}%</div>
                  </div>
                  <div className="info-item">
                    <div className="info-label">Progression</div>
                    <div className="info-value">{asset.progress || 0}% financé</div>
                  </div>
                </div>
                <div className="progress-bar">
                  <div className="progress" style={{width: (asset.progress || 0) + '%'}}></div>
                </div>
                <div className="progress-label">{asset.progress || 0}% financé</div>
                <button
                  className="btn-invest"
                  onClick={() => handleAcheter(asset)}
                  disabled={asset.tokens === 0}
                  style={{ opacity: asset.tokens === 0 ? 0.5 : 1 }}
                >
                  {asset.tokens === 0 ? "✅ Entièrement financé" : "Investir maintenant"}
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default Marketplace;