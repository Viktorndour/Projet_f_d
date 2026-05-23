import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import './PanelAdmin.css';

function PanelAdmin() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState({ pending: 0, validated: 0, rejected: 0, totalVolume: 0 });
  const [adminInfo, setAdminInfo] = useState({ nom: "", prenom: "", email: "", telephone: "", role: "" });
  const [activeSection, setActiveSection] = useState("dashboard");

  const [kycDocs, setKycDocs] = useState([]);
  const [kycMessage, setKycMessage] = useState("");
  const [kycError, setKycError] = useState("");

  const [transactions, setTransactions] = useState([]);
  const [investisseurs, setInvestisseurs] = useState([]);

  const [profil, setProfil] = useState({
    nom: "", prenom: "", email: "", telephone: "",
    motDePasse: "", confirmMotDePasse: ""
  });
  const [profilMessage, setProfilMessage] = useState("");
  const [profilError, setProfilError] = useState("");

  const token = localStorage.getItem("token");

  const fetchAdminInfo = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/users/me", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAdminInfo(res.data);
      setProfil(prev => ({
        ...prev,
        nom: res.data.nom || "",
        prenom: res.data.prenom || "",
        email: res.data.email || "",
        telephone: res.data.telephone || ""
      }));
    } catch (err) {
      console.error("Erreur chargement infos Admin :", err);
    }
  }, [token]);

  const fetchData = useCallback(async () => {
    try {
      const resProjects = await axios.get('http://localhost:5000/actifs/projects', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProjects(resProjects.data);
      const resStats = await axios.get('http://localhost:5000/actifs/stats', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(resStats.data);
    } catch (err) {
      console.error("Erreur chargement données :", err);
    }
  }, [token]);

  const fetchKyc = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/kyc/all", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setKycDocs(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Erreur chargement KYC :", err);
    }
  }, [token]);

  const fetchTransactions = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/transactions/all", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTransactions(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Erreur chargement transactions :", err);
    }
  }, [token]);

  const fetchInvestisseurs = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/users", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = Array.isArray(res.data) ? res.data : [];
      setInvestisseurs(data.filter(u => u.role === "Investisseur"));
    } catch (err) {
      console.error("Erreur chargement investisseurs :", err);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
    fetchAdminInfo();
    fetchKyc();
    fetchTransactions();
    fetchInvestisseurs();
    const interval = setInterval(() => {
      fetchData();
      fetchTransactions();
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchData, fetchAdminInfo, fetchKyc, fetchTransactions, fetchInvestisseurs]);

  const updateStatus = async (id, status) => {
    try {
      await axios.put(`http://localhost:5000/actifs/pme/${id}/status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchData();
    } catch (err) {
      console.error("Erreur mise à jour statut :", err);
    }
  };

  const deleteProject = async (id) => {
    try {
      await axios.delete(`http://localhost:5000/actifs/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProjects(prev => prev.filter(p => p._id !== id));
    } catch (err) {
      console.error("Erreur suppression projet :", err);
    }
  };

  const updateKycStatus = async (id, status) => {
    setKycMessage("");
    setKycError("");
    try {
      if (status === "Rejeté") {
        await axios.delete(`http://localhost:5000/kyc/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setKycDocs(prev => prev.filter(doc => doc._id !== id));
        setKycMessage("Document rejeté et supprimé avec succès !");
      } else {
        await axios.put(`http://localhost:5000/kyc/${id}`,
          { status },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setKycMessage("Document validé avec succès !");
        fetchKyc();
      }
    } catch (err) {
      console.error("Erreur mise à jour KYC :", err);
      setKycError("Erreur lors de l'opération.");
    }
  };

  const supprimerKyc = async (id) => {
    setKycMessage("");
    setKycError("");
    try {
      await axios.delete(`http://localhost:5000/kyc/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setKycDocs(prev => prev.filter(doc => doc._id !== id));
      setKycMessage("Document supprimé avec succès !");
    } catch (err) {
      console.error("Erreur suppression KYC :", err);
      setKycError("Erreur lors de la suppression.");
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
      nom: profil.nom, prenom: profil.prenom,
      email: profil.email, telephone: profil.telephone
    };
    if (profil.motDePasse) body.motDePasse = profil.motDePasse;
    try {
      const res = await axios.put("http://localhost:5000/users/me", body, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 200) {
        setAdminInfo(res.data);
        setProfilMessage("Profil mis à jour avec succès !");
        setProfil(prev => ({ ...prev, motDePasse: "", confirmMotDePasse: "" }));
      } else {
        setProfilError("Erreur lors de la mise à jour du profil.");
      }
    } catch (err) {
      setProfilError("Erreur serveur. Veuillez réessayer.");
    }
  };

  const getPortefeuille = (investisseurId) => {
    return transactions
      .filter(tx => tx.investisseur?._id === investisseurId && tx.type === "Achat" && tx.status === "Confirmé")
      .reduce((acc, tx) => acc + (Number(tx.montant) || 0), 0);
  };

  const getDernieresTransactions = (investisseurId) => {
    return transactions
      .filter(tx => tx.investisseur?._id === investisseurId)
      .slice(0, 3);
  };

  const getKycInvestisseur = (investisseurId) => {
    return kycDocs.filter(doc => doc.user?._id === investisseurId || doc.user === investisseurId);
  };

  return (
    <div className="admin-panel">
      <aside className="sidebar">
        <div className="sidebar-logo">TOKEN<span>PME</span></div>
        <ul className="sidebar-menu">
          <li className={activeSection === "dashboard" ? "active" : ""} onClick={() => setActiveSection("dashboard")}>📊 Panel Admin</li>
          <li className={activeSection === "investisseurs" ? "active" : ""} onClick={() => setActiveSection("investisseurs")}>💼 Investisseurs</li>
          <li className={activeSection === "kyc" ? "active" : ""} onClick={() => setActiveSection("kyc")}>📄 Documents KYC</li>
          <li className={activeSection === "transactions" ? "active" : ""} onClick={() => setActiveSection("transactions")}>💸 Transactions</li>
          <li className={activeSection === "profil" ? "active" : ""} onClick={() => setActiveSection("profil")}>👤 Mon Profil</li>
          <li onClick={() => navigate('/marketplace')}>🛒 Marketplace</li>
          <li onClick={() => navigate('/dashboard-admin-pme')}>🏢 Dashboard Admin PME</li>
          <li onClick={() => {
            localStorage.removeItem("token");
            navigate('/');
          }}>🚪 Déconnexion</li>
        </ul>
        <div className="sidebar-user">
          <div className="user-avatar">ADM</div>
          <div>
            <div className="user-name">{adminInfo.nom || "Administrateur"}</div>
            <div className="user-role">{adminInfo.role || "Admin"}</div>
          </div>
        </div>
      </aside>

      <main className="main">

        {/* ========== DASHBOARD ========== */}
        {activeSection === "dashboard" && (
          <>
            <div className="main-header">
              {/* ✅ Bouton retour page précédente */}
              <button className="btn-retour" onClick={() => navigate(-1)}>← Retour</button>
              <h1>Panel Admin</h1>
              <p>Gérez les projets PME et suivez les financements</p>
            </div>

            <div className="admin-stats">
              <div className="stat-item">
                <div className="stat-label">Projets en attente</div>
                <div className="stat-value">{stats.pending || 0}</div>
              </div>
              <div className="stat-item">
                <div className="stat-label">Projets validés</div>
                <div className="stat-value">{stats.validated || 0}</div>
              </div>
              <div className="stat-item">
                <div className="stat-label">Projets rejetés</div>
                <div className="stat-value">{stats.rejected || 0}</div>
              </div>
              <div className="stat-item">
                <div className="stat-label">Volume total financé</div>
                <div className="stat-value">
                  {stats.totalVolume ? Number(stats.totalVolume).toLocaleString() : 0} FCFA
                </div>
              </div>
              <div className="stat-item">
                <div className="stat-label">Total transactions</div>
                <div className="stat-value">{transactions.length}</div>
              </div>
              <div className="stat-item">
                <div className="stat-label">Investisseurs actifs</div>
                <div className="stat-value">{investisseurs.length}</div>
              </div>
            </div>

            <div className="projects-list">
              {projects.map(project => (
                <div key={project._id} className="project-card">
                  <div className="project-header">
                    <div className="project-sector">{project.secteur}</div>
                    <div className={`project-badge ${project.status === "Validé" ? "green" : project.status === "Rejeté" ? "red" : "orange"}`}>
                      {project.status}
                    </div>
                  </div>
                  <h3>{project.nom}</h3>
                  <p>Valeur totale : {project.valeur ? Number(project.valeur).toLocaleString() : 0} FCFA</p>
                  <p className="project-owner">
                    <strong>PME :</strong> {project.owner?.nom || "Inconnu"} <br />
                    <strong>Email :</strong> {project.owner?.email || "Non renseigné"}
                  </p>
                  <div className="progress-bar">
                    <div className="progress" style={{width: (project.progress || 0) + '%'}}></div>
                  </div>
                  <div className="progress-label">{project.progress || 0}% financé</div>
                  <div className="project-documents">
                    {project.documents && project.documents.length > 0 ? (
                      project.documents.map((doc, i) => (
                        <button key={i} onClick={() => window.open(`http://localhost:5000/${doc}`, "_blank")} className="btn-doc">
                          📎 Voir document
                        </button>
                      ))
                    ) : (
                      <span className="no-doc">Aucun document</span>
                    )}
                  </div>
                  <div className="project-actions">
                    <button className="btn-validate" onClick={() => updateStatus(project._id, "Validé")}>✅ Valider</button>
                    <button className="btn-reject" onClick={() => updateStatus(project._id, "Rejeté")}>❌ Rejeter</button>
                    <button className="btn-delete" onClick={() => deleteProject(project._id)}>🗑️ Supprimer</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ========== INVESTISSEURS ========== */}
        {activeSection === "investisseurs" && (
          <>
            <div className="main-header">
              {/* ✅ Bouton retour dashboard */}
              <button className="btn-retour" onClick={() => setActiveSection("dashboard")}>← Retour</button>
              <h1>Investisseurs</h1>
              <p>Suivez les portefeuilles et transactions en temps réel</p>
            </div>

            {investisseurs.length === 0 ? (
              <div className="no-assets">Aucun investisseur enregistré.</div>
            ) : (
              investisseurs.map((inv, idx) => (
                <div key={idx} className="investor-card">
                  <div className="investor-header">
                    <div className="investor-avatar">INV</div>
                    <div>
                      <div className="investor-name">{inv.nom} {inv.prenom}</div>
                      <div className="investor-email">{inv.email}</div>
                    </div>
                    <div className="investor-portefeuille">
                      <div className="stat-label">Portefeuille</div>
                      <div className="stat-value">{Number(getPortefeuille(inv._id)).toLocaleString()} FCFA</div>
                    </div>
                  </div>

                  <div className="investor-section-title">Dernières transactions</div>
                  {getDernieresTransactions(inv._id).length === 0 ? (
                    <div className="no-assets">Aucune transaction</div>
                  ) : (
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Type</th>
                          <th>Actif</th>
                          <th>Montant</th>
                          <th>Statut</th>
                        </tr>
                      </thead>
                      <tbody>
                        {getDernieresTransactions(inv._id).map((tx, i) => (
                          <tr key={i}>
                            <td>{tx.createdAt ? new Date(tx.createdAt).toLocaleDateString("fr-FR") : "N/A"}</td>
                            <td>{tx.type}</td>
                            <td>{tx.actif?.nom || "N/A"}</td>
                            <td>{Number(tx.montant || 0).toLocaleString()} FCFA</td>
                            <td>
                              <span className={`badge ${tx.status === "Confirmé" ? "green" : tx.status === "Annulé" ? "red" : "orange"}`}>
                                {tx.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  <div className="investor-section-title">Documents KYC</div>
                  {getKycInvestisseur(inv._id).length === 0 ? (
                    <div className="no-assets">Aucun document KYC soumis</div>
                  ) : (
                    getKycInvestisseur(inv._id).map((doc, i) => (
                      <div key={i} className="kyc-item">
                        <span>{doc.nom}</span>
                        <span className={`badge ${doc.status === "Validé" ? "green" : doc.status === "Rejeté" ? "red" : "orange"}`}>
                          {doc.status}
                        </span>
                        {doc.fichier && (
                          <button className="btn-doc" onClick={() => window.open("http://localhost:5000/" + doc.fichier, "_blank")}>
                            📎 Voir
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              ))
            )}
          </>
        )}

        {/* ========== DOCUMENTS KYC ========== */}
        {activeSection === "kyc" && (
          <>
            <div className="main-header">
              {/* ✅ Bouton retour dashboard */}
              <button className="btn-retour" onClick={() => setActiveSection("dashboard")}>← Retour</button>
              <h1>Documents KYC</h1>
              <p>Validez ou rejetez les documents soumis par les investisseurs</p>
            </div>

            {kycMessage && <div className="profil-success">{kycMessage}</div>}
            {kycError && <div className="profil-error">{kycError}</div>}

            {kycDocs.length === 0 ? (
              <div className="no-assets">Aucun document KYC soumis.</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Investisseur</th>
                    <th>Email</th>
                    <th>Document</th>
                    <th>Date</th>
                    <th>Statut</th>
                    <th>Fichier</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {kycDocs.map((doc, idx) => (
                    <tr key={idx}>
                      <td>{doc.user?.nom || "N/A"}</td>
                      <td>{doc.user?.email || "N/A"}</td>
                      <td>{doc.nom}</td>
                      <td>{doc.createdAt ? new Date(doc.createdAt).toLocaleDateString("fr-FR") : "N/A"}</td>
                      <td>
                        <span className={`badge ${doc.status === "Validé" ? "green" : doc.status === "Rejeté" ? "red" : "orange"}`}>
                          {doc.status}
                        </span>
                      </td>
                      <td>
                        {doc.fichier ? (
                          <button className="btn-doc" onClick={() => window.open("http://localhost:5000/" + doc.fichier, "_blank")}>
                            📎 Voir
                          </button>
                        ) : (
                          <span className="no-doc">Aucun</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          <button className="btn-validate" onClick={() => updateKycStatus(doc._id, "Validé")}>✅ Valider</button>
                          <button className="btn-reject" onClick={() => updateKycStatus(doc._id, "Rejeté")}>❌ Rejeter</button>
                          <button className="btn-delete" onClick={() => supprimerKyc(doc._id)}>🗑️ Supprimer</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {/* ========== TRANSACTIONS ========== */}
        {activeSection === "transactions" && (
          <>
            <div className="main-header">
              {/* ✅ Bouton retour dashboard */}
              <button className="btn-retour" onClick={() => setActiveSection("dashboard")}>← Retour</button>
              <h1>Toutes les Transactions</h1>
              <p>Suivez toutes les transactions en temps réel</p>
            </div>

            {transactions.length === 0 ? (
              <div className="no-assets">Aucune transaction enregistrée.</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Investisseur</th>
                    <th>Type</th>
                    <th>Actif</th>
                    <th>Montant</th>
                    <th>Pénalité</th>
                    <th>Remboursé</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx, idx) => (
                    <tr key={idx}>
                      <td>{tx.createdAt ? new Date(tx.createdAt).toLocaleDateString("fr-FR") : "N/A"}</td>
                      <td>{tx.investisseur?.nom || "N/A"}</td>
                      <td>{tx.type}</td>
                      <td>{tx.actif?.nom || "N/A"}</td>
                      <td>{Number(tx.montant || 0).toLocaleString()} FCFA</td>
                      <td>{tx.penalite ? Number(tx.penalite).toLocaleString() + " FCFA" : "—"}</td>
                      <td>{tx.montantRembourse ? Number(tx.montantRembourse).toLocaleString() + " FCFA" : "—"}</td>
                      <td>
                        <span className={`badge ${tx.status === "Confirmé" ? "green" : tx.status === "Annulé" ? "red" : "orange"}`}>
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {/* ========== PROFIL ADMIN ========== */}
        {activeSection === "profil" && (
          <div className="profil-section">
            <div className="main-header">
              {/* ✅ Bouton retour dashboard */}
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
                  <input type="text" value="Admin" disabled className="input-disabled" />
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

export default PanelAdmin;