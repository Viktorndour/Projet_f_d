import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import './App.css';

// Pages
import DashboardPME from './DashboardPME';
import DashboardAdminPME from './DashboardAdminPME';
import Marketplace from './Marketplace';
import EspaceInvestisseur from './EspaceInvestisseur';
import PanelAdmin from './PanelAdmin';
import DashboardInvestisseur from './DashboardInvestisseur';
import AuthPage from './AuthPage';

// ✅ Récupérer le rôle depuis le token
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

// ✅ Route protégée avec vérification de rôle
const PrivateRoute = ({ children, roles }) => {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/" />;
  
  const role = getRole();
  if (role === "Admin") return children;
  if (roles && !roles.includes(role)) return <Navigate to="/" />;
  
  return children;
};

function App() {
  return (
    <Router>
      <div className="app">
        <Routes>
          {/* Page d'authentification */}
          <Route path="/" element={<AuthPage />} />

          {/* PME */}
          <Route 
            path="/dashboard-pme" 
            element={<PrivateRoute roles={["PME"]}><DashboardPME /></PrivateRoute>} 
          />
          <Route 
            path="/dashboard-pme/:id" 
            element={<PrivateRoute roles={["PME"]}><DashboardPME /></PrivateRoute>} 
          />

          {/* Admin PME */}
          <Route 
            path="/dashboard-admin-pme" 
            element={<PrivateRoute roles={["Admin"]}><DashboardAdminPME /></PrivateRoute>} 
          />

          {/* Investisseur */}
          <Route 
            path="/dashboard-investisseur" 
            element={<PrivateRoute roles={["Investisseur"]}><DashboardInvestisseur /></PrivateRoute>} 
          />

          {/* ✅ Espace Investisseur — deux routes pour éviter les conflits */}
          <Route 
            path="/espace-investisseur" 
            element={<PrivateRoute roles={["Investisseur"]}><EspaceInvestisseur /></PrivateRoute>} 
          />
          <Route 
            path="/transactions" 
            element={<PrivateRoute roles={["Investisseur"]}><EspaceInvestisseur /></PrivateRoute>} 
          />

          {/* Marketplace (PME + Investisseur) */}
          <Route 
            path="/marketplace" 
            element={<PrivateRoute roles={["PME", "Investisseur"]}><Marketplace /></PrivateRoute>} 
          />

          {/* Panel Admin global */}
          <Route 
            path="/admin" 
            element={<PrivateRoute roles={["Admin"]}><PanelAdmin /></PrivateRoute>} 
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;