import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import './EspaceInvestisseur.css';

const DOCUMENTS_KYC = [
  { id: "carte_identite", label: "Carte d'identité nationale", description: "Recto et verso de votre CNI ou passeport" },
  { id: "telephone", label: "Numéro de téléphone vérifié", description: "Relevé téléphonique ou confirmation opérateur" },
  { id: "nationalite", label: "Justificatif de nationalité", description: "Acte de naissance ou certificat de nationalité" },
  { id: "garantie_biens", label: "Papier de garantie de biens", description: "Titre foncier, attestation de propriété ou relevé bancaire" }
];

function EspaceInvestisseur() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("portefeuille");
  const [userInfo, setUserInfo] = useState({ nom: "", role: "" });
  const [portfolio, setPortfolio] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [uploadMessages, setUploadMessages] = useState({});
  const [uploadErrors, setUploadErrors] = useState({});
  const [fichiers, setFichiers] = useState({});

  const [annulMessage, setAnnulMessage] = useState("");
  const [annulError, setAnnulError] = useState("");
  const [suppMessage, setSuppMessage] = useState("");
  const [suppError, setSuppError] = useState("");

  const [reventeMessage, setReventeMessage] = useState("");
  const [reventeError, setReventeError] = useState("");
  const [reventeActif, setReventeActif] = useState(null);
  const [quantiteRevente, setQuantiteRevente] = useState(1);

  const token = localStorage.getItem("token");

  const fetchUserInfo = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/users/me", {
        headers: { Authorization: "Bearer " + token }
      });
      setUserInfo(res.data);
    } catch (err) {
      console.error("Erreur chargement utilisateur :", err);
    }
  }, [token]);

  const fetchPortfolio = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get("http://localhost:5000/transactions/portefeuille", {
        headers: { Authorization: "Bearer " + token }
      });
      setPortfolio(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Erreur chargement portefeuille :", err);
      setPortfolio([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const fetchTransactions = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/transactions", {
        headers: { Authorization: "Bearer " + token }
      });
      setTransactions(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Erreur chargement transactions :", err);
      setTransactions([]);
    }
  }, [token]);

  const fetchDocs = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/kyc", {
        headers: { Authorization: "Bearer " + token }
      });
      setDocs(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Erreur chargement KYC :", err);
      setDocs([]);
    }
  }, [token]);

  useEffect(() => {
    if (!token) { navigate('/'); return; }
    fetchUserInfo();
    fetchPortfolio();
    fetchTransactions();
    fetchDocs();
    const interval = setInterval(() => {
      fetchDocs();
      fetchPortfolio();
      fetchTransactions();
    }, 5000);
    return () => clearInterval(interval);
  }, [token, fetchUserInfo, fetchPortfolio, fetchTransactions, fetchDocs, navigate]);

  const getStatutDoc = (docId) => {
    const doc = docs.find(d => d.nom === DOCUMENTS_KYC.find(k => k.id === docId)?.label);
    return doc ? doc.status : null;
  };

  const handleUploadDoc = async (e, docKyc) => {
    e.preventDefault();
    const fichier = fichiers[docKyc.id];
    setUploadMessages(prev => ({ ...prev, [docKyc.id]: "" }));
    setUploadErrors(prev => ({ ...prev, [docKyc.id]: "" }));
    if (!fichier) {
      setUploadErrors(prev => ({ ...prev, [docKyc.id]: "Veuillez choisir un fichier." }));
      return;
    }
    const formData = new FormData();
    formData.append("document", fichier);
    formData.append("nom", docKyc.label);
    try {
      const res = await axios.post("http://localhost:5000/kyc/upload", formData, {
        headers: { Authorization: "Bearer " + token, "Content-Type": "multipart/form-data" }
      });
      if (res.status === 200 || res.status === 201) {
        setUploadMessages(prev => ({ ...prev, [docKyc.id]: "Document soumis avec succès !" }));
        setFichiers(prev => ({ ...prev, [docKyc.id]: null }));
        await fetchDocs();
      }
    } catch (err) {
      setUploadErrors(prev => ({ ...prev, [docKyc.id]: "Erreur lors de l'upload." }));
    }
  };

  const handleAnnuler = async (idTransaction) => {
    setAnnulMessage(""); setAnnulError("");
    try {
      const res = await axios.put(
        "http://localhost:5000/transactions/" + idTransaction + "/annuler",
        {},
        { headers: { Authorization: "Bearer " + token } }
      );
      if (res.status === 200) {
        setAnnulMessage(
          "Transaction annulée ! Remboursé : " +
          Number(res.data.montantRembourse).toLocaleString() +
          " FCFA (pénalité 3% : " + Number(res.data.penalite).toLocaleString() + " FCFA)"
        );
        await fetchTransactions();
        await fetchPortfolio();
      }
    } catch (err) {
      setAnnulError(err.response?.data?.message || "Erreur lors de l'annulation.");
    }
  };

  const handleSupprimerTransaction = async (idTransaction) => {
    setSuppMessage(""); setSuppError("");
    try {
      const res = await axios.delete(
        "http://localhost:5000/transactions/" + idTransaction,
        { headers: { Authorization: "Bearer " + token } }
      );
      if (res.status === 200) {
        setSuppMessage("Transaction supprimée avec succès !");
        await fetchTransactions();
        await fetchPortfolio();
      }
    } catch (err) {
      setSuppError(err.response?.data?.message || "Erreur lors de la suppression.");
    }
  };

  const handleRevendre = async (e) => {
    e.preventDefault();
    setReventeMessage(""); setReventeError("");
    if (!reventeActif) return;
    try {
      const res = await axios.post(
        "http://localhost:5000/actifs/" + reventeActif.actif._id + "/revendre",
        { quantite: quantiteRevente },
        { headers: { Authorization: "Bearer " + token } }
      );
      if (res.status === 200 || res.status === 201) {
        setReventeMessage("Revente effectuée ! Montant : " + Number(res.data.montant).toLocaleString() + " FCFA");
        setReventeActif(null);
        setQuantiteRevente(1);
        await fetchPortfolio();
        await fetchTransactions();
      }
    } catch (err) {
      setReventeError(err.response?.data?.message || "Erreur lors de la revente.");
    }
  };

  return (
    <div className="investor-space">
      <aside className="sidebar">
        <div className="sidebar-logo">TOKEN<span>PME</span></div>
        <ul className="sidebar-menu">
          <li className="active">💼 Mon espace</li>
          <li onClick={() => navigate('/marketplace')}>🛒 Marketplace</li>
          <li onClick={() => navigate('/dashboard-investisseur')}>🏠 Dashboard</li>
          <li onClick={() => {
            localStorage.removeItem("token");
            localStorage.removeItem("userId");
            localStorage.removeItem("role");
            navigate('/');
          }}>🚪 Déconnexion</li>
        </ul>
        <div className="sidebar-user">
          <div className="user-avatar">INV</div>
          <div>
            <div className="user-name">{userInfo.nom || "Investisseur"}</div>
            <div className="user-role">{userInfo.role || "Investisseur"}</div>
          </div>
        </div>
      </aside>

      <main className="main">
        <div className="main-header">
          {/* ✅ Bouton retour */}
          <button className="btn-retour" onClick={() => navigate(-1)}>← Retour</button>
          <h1>Espace Investisseur</h1>
          <p>Bonjour {userInfo.nom || "Investisseur"}, gérez vos investissements</p>
        </div>

        <div className="tabs">
          <button onClick={() => setActiveTab("portefeuille")} className={activeTab === "portefeuille" ? "active" : ""}>Portefeuille</button>
          <button onClick={() => setActiveTab("transactions")} className={activeTab === "transactions" ? "active" : ""}>Transactions</button>
          <button onClick={() => setActiveTab("kyc")} className={activeTab === "kyc" ? "active" : ""}>Documents KYC</button>
        </div>

        {/* ========== PORTEFEUILLE ========== */}
        {activeTab === "portefeuille" && (
          <div>
            {reventeMessage && <div className="profil-success">{reventeMessage}</div>}
            {reventeError && <div className="profil-error">{reventeError}</div>}

            {reventeActif && (
              <div className="revente-modal">
                <div className="revente-modal-content">
                  <h3>Revendre — {reventeActif.actif.nom}</h3>
                  <p>Tokens disponibles : {reventeActif.quantite}</p>
                  <form onSubmit={handleRevendre}>
                    <div className="profil-field">
                      <label>Quantité à revendre</label>
                      <input
                        type="number" min="1" max={reventeActif.quantite}
                        value={quantiteRevente}
                        onChange={(e) => setQuantiteRevente(Number(e.target.value))}
                        required
                      />
                    </div>
                    <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
                      <button type="submit" className="btn-invest">✅ Confirmer la revente</button>
                      <button type="button" className="btn-annuler" onClick={() => setReventeActif(null)}>Annuler</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {loading ? (
              <div className="loading">Chargement du portefeuille...</div>
            ) : portfolio.length === 0 ? (
              <div className="no-assets">Aucun actif dans votre portefeuille.</div>
            ) : (
              <div className="portfolio-assets">
                {portfolio.map((asset, idx) => (
                  <div key={idx} className="asset-card">
                    <div className="asset-header">
                      <div className="asset-sector">{asset.actif ? asset.actif.secteur : "N/A"}</div>
                      <div className="asset-badge green">En portefeuille</div>
                    </div>
                    <h3>{asset.actif ? asset.actif.nom : "Actif"}</h3>
                    <div className="asset-info">
                      <div className="info-item">
                        <div className="info-label">Tokens détenus</div>
                        <div className="info-value">{asset.quantite || 1}</div>
                      </div>
                      <div className="info-item">
                        <div className="info-label">Valeur investie</div>
                        <div className="info-value">{Number(asset.montant || 0).toLocaleString()} FCFA</div>
                      </div>
                      <div className="info-item">
                        <div className="info-label">Rendement</div>
                        <div className="info-value green">{asset.actif ? asset.actif.rendement || "N/A" : "N/A"}%</div>
                      </div>
                      <div className="info-item">
                        <div className="info-label">Date d'achat</div>
                        <div className="info-value">{asset.createdAt ? new Date(asset.createdAt).toLocaleDateString("fr-FR") : "N/A"}</div>
                      </div>
                    </div>
                    <button
                      className="btn-revendre"
                      onClick={() => {
                        setReventeActif(asset);
                        setQuantiteRevente(1);
                        setReventeMessage("");
                        setReventeError("");
                      }}
                    >
                      💱 Revendre des tokens
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========== TRANSACTIONS ========== */}
        {activeTab === "transactions" && (
          <div>
            {annulMessage && <div className="profil-success">{annulMessage}</div>}
            {annulError && <div className="profil-error">{annulError}</div>}
            {suppMessage && <div className="profil-success">{suppMessage}</div>}
            {suppError && <div className="profil-error">{suppError}</div>}

            {transactions.length === 0 ? (
              <div className="no-assets">Aucune transaction pour le moment.</div>
            ) : (
              <table className="transactions-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Actif</th>
                    <th>Montant</th>
                    <th>Pénalité</th>
                    <th>Remboursé</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx, idx) => (
                    <tr key={idx}>
                      <td>{tx.createdAt ? new Date(tx.createdAt).toLocaleDateString("fr-FR") : "N/A"}</td>
                      <td>{tx.type}</td>
                      <td>{tx.actif ? tx.actif.nom : "N/A"}</td>
                      <td>{Number(tx.montant || 0).toLocaleString()} FCFA</td>
                      <td>{tx.penalite ? Number(tx.penalite).toLocaleString() + " FCFA" : "—"}</td>
                      <td>{tx.montantRembourse ? Number(tx.montantRembourse).toLocaleString() + " FCFA" : "—"}</td>
                      <td>
                        <span className={
                          tx.status === "Confirmé" ? "badge green" :
                          tx.status === "Annulé" ? "badge red" :
                          tx.status === "Rejeté" ? "badge red" : "badge orange"
                        }>
                          {tx.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          {tx.status === "Confirmé" && tx.type === "Achat" && (
                            <button className="btn-annuler" onClick={() => handleAnnuler(tx._id)}>
                              ❌ Annuler
                            </button>
                          )}
                          {(tx.status === "Annulé" || tx.type === "Vente") && (
                            <button className="btn-delete" onClick={() => handleSupprimerTransaction(tx._id)}>
                              🗑️ Supprimer
                            </button>
                          )}
                          {tx.status !== "Confirmé" && tx.status !== "Annulé" && tx.type !== "Vente" && (
                            <span style={{ fontSize: "12px", color: "rgba(232,228,217,0.4)" }}>—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* ========== DOCUMENTS KYC ========== */}
        {activeTab === "kyc" && (
          <div className="kyc-docs">
            <div className="kyc-info-banner">
              <p>Pour être vérifié, soumettez les 4 documents requis ci-dessous. Chaque document sera examiné par notre équipe.</p>
            </div>

            <div className="kyc-progress">
              <div className="kyc-progress-label">
                Progression : {docs.filter(d => d.status === "Validé").length} / {DOCUMENTS_KYC.length} documents validés
              </div>
              <div className="kyc-progress-bar">
                <div
                  className="kyc-progress-fill"
                  style={{ width: (docs.filter(d => d.status === "Validé").length / DOCUMENTS_KYC.length * 100) + "%" }}
                />
              </div>
            </div>

            <div className="kyc-documents-list">
              {DOCUMENTS_KYC.map((docKyc) => {
                const statut = getStatutDoc(docKyc.id);
                return (
                  <div key={docKyc.id} className="kyc-document-card">
                    <div className="kyc-doc-header">
                      <div>
                        <div className="kyc-doc-title">{docKyc.label}</div>
                        <div className="kyc-doc-desc">{docKyc.description}</div>
                      </div>
                      <div>
                        {statut === "Validé" && <span className="badge green">✅ Validé</span>}
                        {statut === "En attente" && <span className="badge orange">⏳ En attente de validation</span>}
                        {statut === "Rejeté" && <span className="badge red">❌ Rejeté — soumettez à nouveau</span>}
                        {!statut && <span className="badge orange">📤 Non soumis</span>}
                      </div>
                    </div>

                    {statut !== "Validé" && (
                      <form onSubmit={(e) => handleUploadDoc(e, docKyc)} className="kyc-upload-form">
                        <div className="profil-field">
                          <input
                            type="file"
                            onChange={(e) => setFichiers(prev => ({ ...prev, [docKyc.id]: e.target.files[0] }))}
                            accept=".pdf,.jpg,.jpeg,.png"
                          />
                        </div>
                        {uploadMessages[docKyc.id] && <div className="profil-success">{uploadMessages[docKyc.id]}</div>}
                        {uploadErrors[docKyc.id] && <div className="profil-error">{uploadErrors[docKyc.id]}</div>}
                        <button type="submit" className="btn-upload">
                          {statut === "Rejeté" ? "🔄 Soumettre à nouveau" : "📤 Soumettre"}
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </main>
    </div>
  );
}

export default EspaceInvestisseur;