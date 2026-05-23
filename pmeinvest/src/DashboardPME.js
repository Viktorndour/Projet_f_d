import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import './DashboardPME.css';

function DashboardPME() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [userInfo, setUserInfo] = useState(null);
  const [actifs, setActifs] = useState([]);
  const [activeSection, setActiveSection] = useState("dashboard");
  const [transactions, setTransactions] = useState([]);

  const [nom, setNom] = useState("");
  const [secteur, setSecteur] = useState("");
  const [valeur, setValeur] = useState("");
  const [tokens, setTokens] = useState("");

  const [profil, setProfil] = useState({
    name: "", email: "", telephone: "",
    secteurActivite: "", adresse: "",
    motDePasse: "", confirmMotDePasse: ""
  });
  const [profilMessage, setProfilMessage] = useState("");
  const [profilError, setProfilError] = useState("");

  const [filtreType, setFiltreType] = useState("Tous");
  const [filtreStatut, setFiltreStatut] = useState("Tous");

  const [txMessage, setTxMessage] = useState("");
  const [txError, setTxError] = useState("");

  const documentsRequis = [
    { name: "registre", label: "Registre de commerce" },
    { name: "financiers", label: "États financiers récents" },
    { name: "adresse", label: "Justificatif d'adresse de l'entreprise" }
  ];

  const [fichiers, setFichiers] = useState({});
  const handleFileChange = (e, name) => {
    setFichiers(prev => ({ ...prev, [name]: e.target.files[0] }));
  };

  const token = localStorage.getItem("token");

  useEffect(() => {
    if (!id || !token) return;
    fetch(`http://localhost:5000/users/pme/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        setUserInfo(data);
        setProfil(prev => ({
          ...prev,
          name: data.name || "",
          email: data.email || "",
          telephone: data.telephone || "",
          secteurActivite: data.secteurActivite || "",
          adresse: data.adresse || ""
        }));
      })
      .catch(err => console.error("Erreur chargement PME:", err));
  }, [id, token]);

  const chargerActifs = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch("http://localhost:5000/actifs", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setActifs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erreur chargement actifs:", err);
    }
  }, [token]);

  const chargerTransactions = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch("http://localhost:5000/transactions/pme", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setTransactions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erreur chargement transactions:", err);
    }
  }, [token]);

  useEffect(() => {
    chargerActifs();
    chargerTransactions();
    const interval = setInterval(() => {
      chargerTransactions();
    }, 5000);
    return () => clearInterval(interval);
  }, [chargerActifs, chargerTransactions]);

  const totalEntrees = transactions
    .filter(tx => tx.type === "Achat" && tx.status === "Confirmé")
    .reduce((acc, tx) => acc + (Number(tx.montant) || 0), 0);

  const totalSorties = transactions
    .filter(tx => (tx.type === "Vente" || tx.type === "Annulé") && tx.status === "Confirmé")
    .reduce((acc, tx) => acc + (Number(tx.montant) || 0), 0);

  const totalAnnulations = transactions
    .filter(tx => tx.status === "Annulé")
    .reduce((acc, tx) => acc + (Number(tx.montantRembourse) || 0), 0);

  const soldeNet = totalEntrees - totalSorties;

  const transactionsFiltrees = transactions.filter(tx => {
    const typeOk = filtreType === "Tous" || tx.type === filtreType;
    const statutOk = filtreStatut === "Tous" || tx.status === filtreStatut;
    return typeOk && statutOk;
  });

  const handleSoumettre = async (e) => {
    e.preventDefault();
    const nouvelActif = { nom, secteur, valeur, tokens };
    try {
      const res = await fetch("http://localhost:5000/actifs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(nouvelActif)
      });
      const actifCree = await res.json();
      const formData = new FormData();
      documentsRequis.forEach(doc => {
        if (fichiers[doc.name]) formData.append(doc.name, fichiers[doc.name]);
      });
      if (formData.has("registre") && formData.has("financiers") && formData.has("adresse")) {
        await fetch(`http://localhost:5000/actifs/${actifCree._id}/upload`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData
        });
      }
      await chargerActifs();
      setNom(""); setSecteur(""); setValeur(""); setTokens(""); setFichiers({});
    } catch (err) {
      console.error("Erreur soumission actif:", err);
    }
  };

  const handleSupprimer = async (idActif) => {
    try {
      await fetch(`http://localhost:5000/actifs/${idActif}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      chargerActifs();
    } catch (err) {
      console.error("Erreur suppression actif:", err);
    }
  };

  const supprimerTransaction = async (idTransaction) => {
    setTxMessage("");
    setTxError("");
    try {
      const res = await fetch(`http://localhost:5000/transactions/${idTransaction}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setTxMessage("Transaction supprimée avec succès !");
        chargerTransactions();
      } else {
        const data = await res.json();
        setTxError(data.message || "Erreur lors de la suppression.");
      }
    } catch (err) {
      console.error("Erreur suppression transaction:", err);
      setTxError("Erreur serveur. Veuillez réessayer.");
    }
  };

  const handleModifierProfil = async (e) => {
    e.preventDefault();
    setProfilMessage("");
    setProfilError("");

    if (profil.motDePasse && profil.motDePasse !== profil.confirmMotDePasse) {
      setProfilError("Les mots de passe ne correspondent pas.");
      return;
    }

    const body = {
      name: profil.name, email: profil.email,
      telephone: profil.telephone,
      secteurActivite: profil.secteurActivite,
      adresse: profil.adresse
    };

    if (profil.motDePasse) body.motDePasse = profil.motDePasse;

    try {
      const res = await fetch(`http://localhost:5000/users/pme/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        const updated = await res.json();
        setUserInfo(updated);
        setProfilMessage("Profil mis à jour avec succès !");
        setProfil(prev => ({ ...prev, motDePasse: "", confirmMotDePasse: "" }));
      } else {
        setProfilError("Erreur lors de la mise à jour du profil.");
      }
    } catch (err) {
      console.error("Erreur modification profil:", err);
      setProfilError("Erreur serveur. Veuillez réessayer.");
    }
  };

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="sidebar-logo">TOKEN<span>PME</span></div>
        <ul className="sidebar-menu">
          <li className={activeSection === "dashboard" ? "active" : ""} onClick={() => setActiveSection("dashboard")}>🏠 Dashboard</li>
          <li className={activeSection === "profil" ? "active" : ""} onClick={() => setActiveSection("profil")}>👤 Mon Profil</li>
          <li className={activeSection === "transactions" ? "active" : ""} onClick={() => setActiveSection("transactions")}>💸 Transactions</li>
          <li onClick={() => navigate('/marketplace')}>🛒 Marketplace</li>
          <li onClick={() => {
            localStorage.removeItem("token");
            localStorage.removeItem("userId");
            localStorage.removeItem("role");
            navigate('/');
          }}>🚪 Déconnexion</li>
        </ul>
        <div className="sidebar-user">
          <div className="user-avatar">PME</div>
          <div>
            <div className="user-name">{userInfo?.name || "Entreprise"}</div>
            <div className="user-role">PME</div>
          </div>
        </div>
      </aside>

      <main className="main">

        {/* ========== DASHBOARD ========== */}
        {activeSection === "dashboard" && (
          <>
            <div className="main-header">
              {/* ✅ Bouton retour */}
              <button className="btn-retour" onClick={() => navigate(-1)}>← Retour</button>
              <h1>Tableau de bord PME</h1>
              <p>Bienvenue, {userInfo?.name || "Entreprise"}</p>
            </div>

            <form className="form-actif" onSubmit={handleSoumettre}>
              <label>Nom de l'actif</label>
              <input type="text" value={nom} onChange={(e) => setNom(e.target.value)} required />
              <label>Secteur d'activité</label>
              <input type="text" value={secteur} onChange={(e) => setSecteur(e.target.value)} required />
              <label>Valeur estimée</label>
              <input type="text" value={valeur} onChange={(e) => setValeur(e.target.value)} required />
              <label>Nombre de tokens</label>
              <input type="number" value={tokens} onChange={(e) => setTokens(e.target.value)} required />
              {documentsRequis.map((doc, idx) => (
                <div key={idx}>
                  <label>{doc.label}</label>
                  <input type="file" onChange={(e) => handleFileChange(e, doc.name)} required />
                </div>
              ))}
              <button type="submit" className="btn-soumettre">+ Soumettre un actif</button>
            </form>

            <div className="section-title">Mes actifs récents</div>
            <table className="table">
              <thead>
                <tr>
                  <th>Actif</th>
                  <th>Secteur</th>
                  <th>Valeur</th>
                  <th>Tokens</th>
                  <th>Statut</th>
                  <th>Documents</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {Array.isArray(actifs) && actifs.map((actif, idx) => (
                  <tr key={idx}>
                    <td>{actif.nom}</td>
                    <td>{actif.secteur}</td>
                    <td>{Number(actif.valeur).toLocaleString()} FCFA</td>
                    <td>{actif.tokens}</td>
                    <td>
                      <span className={`badge ${actif.status === "Validé" ? "green" : actif.status === "Rejeté" ? "red" : "orange"}`}>
                        {actif.status}
                      </span>
                    </td>
                    <td>
                      {actif.documents && actif.documents.length > 0 ? (
                        actif.documents.map((doc, i) => (
                          <a key={i} href={`http://localhost:5000/${doc}`} target="_blank" rel="noopener noreferrer">
                            📎 Voir
                          </a>
                        ))
                      ) : (
                        <span className="no-doc">Aucun</span>
                      )}
                    </td>
                    <td>
                      <button className="btn-delete" onClick={() => handleSupprimer(actif._id)}>
                        ❌ Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {/* ========== TRANSACTIONS ========== */}
        {activeSection === "transactions" && (
          <>
            <div className="main-header">
              {/* ✅ Bouton retour vers dashboard */}
              <button className="btn-retour" onClick={() => setActiveSection("dashboard")}>← Retour</button>
              <h1>💸 Mes Transactions</h1>
              <p>Suivi complet des entrées, sorties et annulations liées à vos actifs</p>
            </div>

            <div className="tx-cards">
              <div className="tx-card green">
                <div className="tx-card-icon">📈</div>
                <div className="tx-card-info">
                  <div className="tx-card-label">Total Entrées</div>
                  <div className="tx-card-value">{Number(totalEntrees).toLocaleString()} FCFA</div>
                  <div className="tx-card-sub">Achats confirmés par les investisseurs</div>
                </div>
              </div>
              <div className="tx-card red">
                <div className="tx-card-icon">📉</div>
                <div className="tx-card-info">
                  <div className="tx-card-label">Total Sorties</div>
                  <div className="tx-card-value">{Number(totalSorties).toLocaleString()} FCFA</div>
                  <div className="tx-card-sub">Retraits et ventes confirmés</div>
                </div>
              </div>
              <div className="tx-card orange">
                <div className="tx-card-icon">🔄</div>
                <div className="tx-card-info">
                  <div className="tx-card-label">Total Annulations</div>
                  <div className="tx-card-value">{Number(totalAnnulations).toLocaleString()} FCFA</div>
                  <div className="tx-card-sub">Montants remboursés aux investisseurs</div>
                </div>
              </div>
              <div className="tx-card blue">
                <div className="tx-card-icon">💰</div>
                <div className="tx-card-info">
                  <div className="tx-card-label">Solde Net</div>
                  <div className="tx-card-value">{Number(soldeNet).toLocaleString()} FCFA</div>
                  <div className="tx-card-sub">Entrées moins sorties</div>
                </div>
              </div>
            </div>

            <div className="tx-filtres">
              <div className="tx-filtre-group">
                <label>Type</label>
                <select value={filtreType} onChange={(e) => setFiltreType(e.target.value)}>
                  <option value="Tous">Tous les types</option>
                  <option value="Achat">Achat</option>
                  <option value="Vente">Vente</option>
                </select>
              </div>
              <div className="tx-filtre-group">
                <label>Statut</label>
                <select value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value)}>
                  <option value="Tous">Tous les statuts</option>
                  <option value="Confirmé">Confirmé</option>
                  <option value="En attente">En attente</option>
                  <option value="Annulé">Annulé</option>
                  <option value="Rejeté">Rejeté</option>
                </select>
              </div>
              <div className="tx-filtre-group">
                <label>Total filtré</label>
                <div className="tx-total-filtre">
                  {transactionsFiltrees.length} transaction(s)
                </div>
              </div>
            </div>

            {txMessage && <div className="profil-success">{txMessage}</div>}
            {txError && <div className="profil-error">{txError}</div>}

            {transactionsFiltrees.length === 0 ? (
              <div className="no-assets">Aucune transaction pour les filtres sélectionnés.</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Actif</th>
                    <th>Investisseur</th>
                    <th>Montant</th>
                    <th>Pénalité</th>
                    <th>Remboursé</th>
                    <th>Tokens</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {transactionsFiltrees.map((tx, idx) => (
                    <tr key={idx} className={
                      tx.type === "Achat" && tx.status === "Confirmé" ? "tx-row-green" :
                      tx.status === "Annulé" ? "tx-row-orange" :
                      tx.status === "Rejeté" ? "tx-row-red" : ""
                    }>
                      <td>{tx.createdAt ? new Date(tx.createdAt).toLocaleDateString("fr-FR") : "N/A"}</td>
                      <td>
                        <span className={`tx-type ${tx.type === "Achat" ? "green" : "blue"}`}>
                          {tx.type === "Achat" ? "📈 Achat" : "📉 Vente"}
                        </span>
                      </td>
                      <td>{tx.actif?.nom || "N/A"}</td>
                      <td>{tx.investisseur?.nom || "N/A"}</td>
                      <td>
                        <strong className={tx.type === "Achat" ? "text-green" : "text-red"}>
                          {tx.type === "Achat" ? "+" : "-"}
                          {Number(tx.montant || 0).toLocaleString()} FCFA
                        </strong>
                      </td>
                      <td>{tx.penalite ? Number(tx.penalite).toLocaleString() + " FCFA" : "—"}</td>
                      <td>{tx.montantRembourse ? Number(tx.montantRembourse).toLocaleString() + " FCFA" : "—"}</td>
                      <td>{tx.quantite || 1}</td>
                      <td>
                        <span className={`badge ${
                          tx.status === "Confirmé" ? "green" :
                          tx.status === "Annulé" ? "orange" :
                          tx.status === "Rejeté" ? "red" : "orange"
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                      <td>
                        {tx.status === "Annulé" ? (
                          <button className="btn-delete" onClick={() => supprimerTransaction(tx._id)}>
                            🗑️ Supprimer
                          </button>
                        ) : (
                          <span style={{ fontSize: "12px", color: "rgba(232,228,217,0.4)" }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {/* ========== PROFIL ========== */}
        {activeSection === "profil" && (
          <div className="profil-section">
            <div className="main-header">
              {/* ✅ Bouton retour vers dashboard */}
              <button className="btn-retour" onClick={() => setActiveSection("dashboard")}>← Retour</button>
              <h1>Mon Profil</h1>
              <p>Consultez et modifiez vos informations personnelles</p>
            </div>

            <form className="form-profil" onSubmit={handleModifierProfil}>
              <div className="profil-group">
                <div className="profil-group-title">Informations générales</div>
                <div className="profil-field">
                  <label>Nom / Raison sociale</label>
                  <input type="text" value={profil.name} onChange={(e) => setProfil({ ...profil, name: e.target.value })} required />
                </div>
                <div className="profil-field">
                  <label>Email</label>
                  <input type="email" value={profil.email} onChange={(e) => setProfil({ ...profil, email: e.target.value })} required />
                </div>
                <div className="profil-field">
                  <label>Téléphone</label>
                  <input type="tel" value={profil.telephone} onChange={(e) => setProfil({ ...profil, telephone: e.target.value })} placeholder="+221 XX XXX XX XX" />
                </div>
                <div className="profil-field">
                  <label>Rôle</label>
                  <input type="text" value="PME" disabled className="input-disabled" />
                </div>
              </div>

              <div className="profil-group">
                <div className="profil-group-title">Informations entreprise</div>
                <div className="profil-field">
                  <label>Secteur d'activité</label>
                  <input type="text" value={profil.secteurActivite} onChange={(e) => setProfil({ ...profil, secteurActivite: e.target.value })} placeholder="Ex: Agriculture, Immobilier..." />
                </div>
                <div className="profil-field">
                  <label>Adresse de l'entreprise</label>
                  <input type="text" value={profil.adresse} onChange={(e) => setProfil({ ...profil, adresse: e.target.value })} placeholder="Ex: Dakar, Sénégal" />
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
    </div>
  );
}

export default DashboardPME;