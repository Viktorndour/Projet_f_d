import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode'; // ✅ correction ici
import './DashboardPME.css';

const getRole = () => {
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const decoded = jwtDecode(token);
    return decoded.role;
  } catch {
    return null;
  }
};

function DashboardAdminPME() {
  const navigate = useNavigate();
  const [pmes, setPmes] = useState([]);
  const token = localStorage.getItem("token");
  const role = getRole();

  useEffect(() => {
    if (!token) return;
    fetch("http://localhost:5000/users/pme", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => setPmes(Array.isArray(data) ? data : []))
      .catch(err => console.error("Erreur chargement PME:", err));
  }, [token]);

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="sidebar-logo">TOKEN<span>PME</span></div>
        <ul className="sidebar-menu">
          {role === "Admin" && (
            <li className="active" onClick={() => navigate('/dashboard-admin-pme')}>
              🏢 Dashboard Admin PME
            </li>
          )}
          {role === "PME" && (
            <li onClick={() => navigate('/dashboard-pme')}>🏠 Dashboard PME</li>
          )}
          {role === "Investisseur" && (
            <li onClick={() => navigate('/dashboard-investisseur')}>📈 Dashboard Investisseur</li>
          )}
          <li onClick={() => navigate('/marketplace')}>🛒 Marketplace</li>
          <li onClick={() => {
            localStorage.clear();
            navigate('/');
          }}>🚪 Déconnexion</li>
        </ul>
        <div className="sidebar-user">
          <div className="user-avatar">{role}</div>
          <div>
            <div className="user-name">{role === "Admin" ? "Administrateur" : "Utilisateur"}</div>
            <div className="user-role">{role}</div>
          </div>
        </div>
      </aside>

      <main className="main">
        <div className="main-header">
          <h1>Tableau de bord Admin</h1>
          <p>Liste des PME enregistrés :</p>
        </div>

        <table className="table">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Email</th>
              <th>Rôle</th>
            </tr>
          </thead>
          <tbody>
            {pmes.map((pme) => (
              <tr key={pme._id}>
                <td>{pme.nom || pme.name}</td> {/* ✅ selon ton schéma Mongo */}
                <td>{pme.email}</td>
                <td>{pme.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    </div>
  );
}

export default DashboardAdminPME;
