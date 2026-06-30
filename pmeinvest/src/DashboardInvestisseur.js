import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import './DashboardInvestisseur.css';

function DashboardInvestisseur() {
  const navigate = useNavigate();
  const [investorInfo, setInvestorInfo] = useState({ nom: "", prenom: "", email: "", telephone: "", role: "", solde: 0 });
  const [activeSection, setActiveSection] = useState("dashboard");
  const [transactions, setTransactions] = useState([]);
  const [kycStatus, setKycStatus] = useState("En attente");
  const [portefeuilleValeur, setPortefeuilleValeur] = useState(0);
  const [rendementMoyen, setRendementMoyen] = useState(0);
  const [loading, setLoading] = useState(true);

  const [profil, setProfil] = useState({
    nom: "", prenom: "", email: "", telephone: "",
    motDePasse: "", confirmMotDePasse: ""
  });
  const [profilMessage, setProfilMessage] = useState("");
  const [profilError, setProfilError] = useState("");

  // ── États modal retrait ──
  const [showRetrait, setShowRetrait] = useState(false);
  const [retraitStep, setRetraitStep] = useState("choix"); // choix | form | loading | success | error
  const [retraitMode, setRetraitMode] = useState("");
  const [retraitTelephone, setRetraitTelephone] = useState("");
  const [retraitMontant, setRetraitMontant] = useState("");
  const [retraitMessage, setRetraitMessage] = useState("");
  const [retraitError, setRetraitError] = useState("");

  const token = localStorage.getItem("token");

  useEffect(() => {
    if (!token) navigate('/');
  }, [token, navigate]);

  const fetchInvestorInfo = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/users/me", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setInvestorInfo(res.data);
      setProfil(prev => ({
        ...prev,
        nom: res.data.nom || "",
        prenom: res.data.prenom || "",
        email: res.data.email || "",
        telephone: res.data.telephone || ""
      }));
    } catch (err) {
      console.error("Erreur chargement infos Investisseur :", err);
    }
  }, [token]);

  const fetchTransactions = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/transactions", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = Array.isArray(res.data) ? res.data : [];
      setTransactions(data);

      const totalAchats = data
        .filter(tx => tx.type === "Achat" && tx.status === "Confirmé")
        .reduce((acc, tx) => acc + (Number(tx.montant) || 0), 0);
      const totalVentes = data
        .filter(tx => tx.type === "Vente" && tx.status === "Confirmé")
        .reduce((acc, tx) => acc + (Number(tx.montant) || 0), 0);

      setPortefeuilleValeur(totalAchats - totalVentes);

      const achats = data.filter(tx => tx.type === "Achat" && tx.status === "Confirmé");
      if (achats.length > 0) {
        const rendements = achats.map(tx => tx.actif?.rendement || 0).filter(r => r > 0);
        const moyenne = rendements.length > 0
          ? Number((rendements.reduce((a, b) => a + b, 0) / rendements.length).toFixed(1))
          : 0;
        setRendementMoyen(moyenne);
      }
    } catch (err) {
      console.error("Erreur chargement transactions :", err);
    }
  }, [token]);

  const fetchKyc = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/kyc", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const docs = Array.isArray(res.data) ? res.data : [];
      if (docs.length > 0) {
        const dernierDoc = docs[docs.length - 1];
        setKycStatus(dernierDoc.status || "En attente");
      }
    } catch (err) {
      console.error("Erreur chargement KYC :", err);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const loadData = async () => {
      setLoading(true);
      try {
        await Promise.all([fetchInvestorInfo(), fetchTransactions(), fetchKyc()]);
      } catch (error) {
        console.error("Erreur globale :", error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [token, fetchInvestorInfo, fetchTransactions, fetchKyc]);

  const handleModifierProfil = async (e) => {
    e.preventDefault();
    setProfilMessage("");
    setProfilError("");
    if (profil.motDePasse && profil.motDePasse !== profil.confirmMotDePasse) {
      setProfilError("Les mots de passe ne correspondent pas.");
      return;
    }
    const body = { nom: profil.nom, prenom: profil.prenom, email: profil.email, telephone: profil.telephone };
    if (profil.motDePasse) body.motDePasse = profil.motDePasse;
    try {
      const res = await axios.put("http://localhost:5000/users/me", body, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 200) {
        setInvestorInfo(res.data);
        setProfilMessage("Profil mis à jour avec succès !");
        setProfil(prev => ({ ...prev, motDePasse: "", confirmMotDePasse: "" }));
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || "Erreur serveur. Veuillez réessayer.";
      setProfilError(errorMsg);
    }
  };

  // ── Ouvrir modal retrait ──
  const handleOuvrirRetrait = () => {
    setRetraitStep("choix");
    setRetraitMode("");
    setRetraitTelephone("");
    setRetraitMontant("");
    setRetraitMessage("");
    setRetraitError("");
    setShowRetrait(true);
  };

  const handleFermerRetrait = () => {
    setShowRetrait(false);
    setRetraitStep("choix");
  };

  // ── Confirmer le retrait ──
  const handleConfirmerRetrait = async () => {
    if (!retraitMontant || Number(retraitMontant) <= 0) {
      alert("Veuillez entrer un montant valide.");
      return;
    }
    if (!retraitTelephone || retraitTelephone.replace(/\s/g, "").length < 9) {
      alert("Veuillez entrer un numéro de téléphone valide.");
      return;
    }

    setRetraitStep("loading");

    // Simulation délai réseau (2.5 secondes)
    await new Promise(resolve => setTimeout(resolve, 2500));

    try {
      const res = await axios.post(
        "http://localhost:5000/users/retrait",
        { montant: Number(retraitMontant), modePaiement: retraitMode, telephone: retraitTelephone },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.status === 200) {
        setRetraitStep("success");
        setRetraitMessage(res.data.message);
        // Mettre à jour le solde affiché
        setInvestorInfo(prev => ({ ...prev, solde: res.data.solde }));
      }
    } catch (err) {
      setRetraitStep("error");
      setRetraitError(err.response?.data?.message || "Erreur lors du retrait.");
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">TOKEN<span>PME</span></div>
        <ul className="sidebar-menu">
          <li className={activeSection === "dashboard" ? "active" : ""} onClick={() => setActiveSection("dashboard")}>🏠 Dashboard</li>
          <li className={activeSection === "profil" ? "active" : ""} onClick={() => setActiveSection("profil")}>👤 Mon Profil</li>
          <li onClick={() => navigate('/marketplace')}>🛒 Marketplace</li>
          <li onClick={() => navigate('/espace-investisseur')}>💼 Mon Espace</li>
          <li onClick={handleLogout}>🚪 Déconnexion</li>
        </ul>
        <div className="sidebar-user">
          <div className="user-avatar">INV</div>
          <div>
            <div className="user-name">{investorInfo.nom || "Investisseur"}</div>
            <div className="user-role">{investorInfo.role || "Investisseur"}</div>
          </div>
        </div>
      </aside>

      <main className="main">

        {/* ========== DASHBOARD ========== */}
        {activeSection === "dashboard" && (
          <>
            <div className="main-header">
              <button className="btn-retour" onClick={() => navigate(-1)}>← Retour</button>
              <div>
                <h1>Dashboard Investisseur</h1>
                <p>Bienvenue, {investorInfo.prenom} {investorInfo.nom}</p>
              </div>
            </div>

            {loading ? (
              <div className="loading">Chargement des données...</div>
            ) : (
              <>
                <div className="cards">
                  {/* Carte Solde + bouton retrait */}
                  <div className="card">
                    <div className="card-label">Solde disponible</div>
                    <div className="card-value">
                      {Number(investorInfo.solde || 0).toLocaleString()} FCFA
                    </div>
                    <div className="card-sub" style={{ marginTop: "0.8rem" }}>
                      <button className="btn-retrait" onClick={handleOuvrirRetrait}>
                        💸 Retirer mes fonds
                      </button>
                    </div>
                  </div>

                  <div className="card">
                    <div className="card-label">Valeur du portefeuille</div>
                    <div className="card-value">
                      {Number(portefeuilleValeur).toLocaleString()} FCFA
                    </div>
                    <div className="card-sub">Rendement moyen : {rendementMoyen}%</div>
                  </div>

                  <div className="card">
                    <div className="card-label">Dernières transactions</div>
                    {transactions.length === 0 ? (
                      <div className="card-sub">Aucune transaction</div>
                    ) : (
                      <ul>
                        {transactions.slice(0, 3).map((tx, idx) => (
                          <li key={idx} style={{ fontSize: "12px", marginBottom: "4px", fontFamily: "sans-serif", color: "rgba(232,228,217,0.7)" }}>
                            {tx.type} — {tx.actif?.nom || "Actif"} — {Number(tx.montant).toLocaleString()} FCFA
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="card">
                    <div className="card-label">Statut KYC</div>
                    <div className={`card-value ${kycStatus === "Validé" ? "green" : kycStatus === "Rejeté" ? "red" : "orange"}`}>
                      {kycStatus}
                    </div>
                    <div className="card-sub">
                      {kycStatus === "Validé" ? "Votre identité est vérifiée" :
                       kycStatus === "Rejeté" ? "Document rejeté, soumettez à nouveau" :
                       "En cours de vérification"}
                    </div>
                  </div>

                  <div className="card">
                    <div className="card-label">Total transactions</div>
                    <div className="card-value">{transactions.length}</div>
                    <div className="card-sub">
                      {transactions.filter(tx => tx.type === "Achat").length} achats —{" "}
                      {transactions.filter(tx => tx.type === "Vente").length} ventes
                    </div>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* ========== PROFIL INVESTISSEUR ========== */}
        {activeSection === "profil" && (
          <div className="profil-section">
            <div className="main-header">
              <button className="btn-retour" onClick={() => setActiveSection("dashboard")}>← Retour</button>
              <h1>Mon Profil</h1>
              <p>Consultez et modifiez vos informations personnelles</p>
            </div>

            <form className="form-profil" onSubmit={handleModifierProfil}>
              <div className="profil-group">
                <div className="profil-group-title">Informations générales</div>
                <div className="profil-field">
                  <label>Nom</label>
                  <input type="text" value={profil.nom} onChange={(e) => setProfil({ ...profil, nom: e.target.value })} placeholder="Votre nom" required />
                </div>
                <div className="profil-field">
                  <label>Prénom</label>
                  <input type="text" value={profil.prenom} onChange={(e) => setProfil({ ...profil, prenom: e.target.value })} placeholder="Votre prénom" required />
                </div>
                <div className="profil-field">
                  <label>Email</label>
                  <input type="email" value={profil.email} onChange={(e) => setProfil({ ...profil, email: e.target.value })} placeholder="Votre email" required />
                </div>
                <div className="profil-field">
                  <label>Numéro de téléphone</label>
                  <input type="tel" value={profil.telephone} onChange={(e) => setProfil({ ...profil, telephone: e.target.value })} placeholder="+221 XX XXX XX XX" />
                </div>
                <div className="profil-field">
                  <label>Rôle</label>
                  <input type="text" value="Investisseur" disabled className="input-disabled" />
                </div>
              </div>

              <div className="profil-group">
                <div className="profil-group-title">Sécurité</div>
                <div className="profil-field">
                  <label>Nouveau mot de passe</label>
                  <input type="password" value={profil.motDePasse} onChange={(e) => setProfil({ ...profil, motDePasse: e.target.value })} placeholder="Laisser vide pour ne pas changer" />
                </div>
                <div className="profil-field">
                  <label>Confirmer le mot de passe</label>
                  <input type="password" value={profil.confirmMotDePasse} onChange={(e) => setProfil({ ...profil, confirmMotDePasse: e.target.value })} placeholder="Confirmer le nouveau mot de passe" />
                </div>
              </div>

              {profilMessage && <div className="profil-success">{profilMessage}</div>}
              {profilError && <div className="profil-error">{profilError}</div>}

              <button type="submit" className="btn-soumettre">💾 Sauvegarder les modifications</button>
            </form>
          </div>
        )}
      </main>

      {/* ══════════════════════════════
          MODAL RETRAIT
      ══════════════════════════════ */}
      {showRetrait && (
        <div className="modal-overlay" onClick={handleFermerRetrait}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={handleFermerRetrait}>✕</button>

            {/* ÉTAPE 1 — Choix opérateur */}
            {retraitStep === "choix" && (
              <>
                <div className="modal-header">
                  <div className="modal-icon">💸</div>
                  <h2>Retirer mes fonds</h2>
                  <p className="modal-actif-name">
                    Solde disponible : <strong style={{ color: "#c9a96e" }}>{Number(investorInfo.solde || 0).toLocaleString()} FCFA</strong>
                  </p>
                </div>
                <p className="modal-label">Choisissez votre opérateur</p>
                <div className="modal-modes">
                  <button className="mode-btn orange" onClick={() => { setRetraitMode("Orange Money"); setRetraitStep("form"); }}>
                    <span className="mode-logo">🟠</span>
                    <span className="mode-name">Orange Money</span>
                    <span className="mode-desc">Retrait mobile Orange</span>
                  </button>
                  <button className="mode-btn wave" onClick={() => { setRetraitMode("Wave"); setRetraitStep("form"); }}>
                    <span className="mode-logo">🔵</span>
                    <span className="mode-name">Wave</span>
                    <span className="mode-desc">Retrait mobile Wave</span>
                  </button>
                </div>
              </>
            )}

            {/* ÉTAPE 2 — Formulaire montant + téléphone */}
            {retraitStep === "form" && (
              <>
                <div className="modal-header">
                  <div className="mode-badge">
                    {retraitMode === "Orange Money" ? "🟠" : "🔵"} {retraitMode}
                  </div>
                  <h2>Détails du retrait</h2>
                  <p className="modal-actif-name">
                    Solde disponible : <strong style={{ color: "#c9a96e" }}>{Number(investorInfo.solde || 0).toLocaleString()} FCFA</strong>
                  </p>
                </div>
                <div className="modal-form">
                  <label className="modal-label">Montant à retirer (FCFA)</label>
                  <input
                    type="number"
                    placeholder="Ex: 50000"
                    value={retraitMontant}
                    onChange={(e) => setRetraitMontant(e.target.value)}
                    className="modal-input"
                    min="1"
                    max={investorInfo.solde || 0}
                  />
                  <label className="modal-label" style={{ marginTop: "12px" }}>Numéro {retraitMode}</label>
                  <input
                    type="tel"
                    placeholder={retraitMode === "Orange Money" ? "Ex: 77 123 45 67" : "Ex: 70 123 45 67"}
                    value={retraitTelephone}
                    onChange={(e) => setRetraitTelephone(e.target.value)}
                    className="modal-input"
                    maxLength={14}
                  />
                  <p className="modal-hint">Les fonds seront envoyés sur ce numéro (simulation)</p>
                </div>
                <div className="modal-actions">
                  <button className="btn-retour-modal" onClick={() => setRetraitStep("choix")}>← Retour</button>
                  <button className="btn-confirmer" onClick={handleConfirmerRetrait}>Confirmer le retrait</button>
                </div>
              </>
            )}

            {/* ÉTAPE 3 — Chargement */}
            {retraitStep === "loading" && (
              <div className="modal-loading">
                <div className="spinner"></div>
                <h3>Traitement en cours...</h3>
                <p>Connexion à {retraitMode}</p>
                <p className="modal-hint">Veuillez patienter</p>
              </div>
            )}

            {/* ÉTAPE 4 — Succès */}
            {retraitStep === "success" && (
              <div className="modal-result success">
                <div className="result-icon">✅</div>
                <h3>Retrait réussi !</h3>
                <p>{retraitMessage}</p>
                <p className="modal-hint">via {retraitMode} — {retraitTelephone}</p>
                <p style={{ marginTop: "8px", color: "#c9a96e", fontFamily: "sans-serif", fontSize: "14px" }}>
                  Nouveau solde : {Number(investorInfo.solde || 0).toLocaleString()} FCFA
                </p>
                <button className="btn-confirmer" onClick={handleFermerRetrait}>Fermer</button>
              </div>
            )}

            {/* ÉTAPE 4 — Erreur */}
            {retraitStep === "error" && (
              <div className="modal-result error">
                <div className="result-icon">❌</div>
                <h3>Retrait échoué</h3>
                <p>{retraitError}</p>
                <div className="modal-actions">
                  <button className="btn-retour-modal" onClick={handleFermerRetrait}>Annuler</button>
                  <button className="btn-confirmer" onClick={() => setRetraitStep("form")}>Réessayer</button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
}

export default DashboardInvestisseur;