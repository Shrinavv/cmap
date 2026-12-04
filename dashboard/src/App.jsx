import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Consent from './pages/Consent.jsx';
import Reports from './pages/Reports.jsx';                      // NEW
import AdminGrievances from './pages/AdminGrievances.jsx';
import Account from './pages/Account.jsx';                      // NEW
import ServerStatus from './components/ServerStatus.jsx';       // NEW
import ProtectedRoute from './components/ProtectedRoute.jsx';

function Layout() {
  const location = useLocation();
  const hideNavbar =
    location.pathname === '/login' ||
    location.pathname === '/register';

  return (
    <>
      <ServerStatus />
      {!hideNavbar && <Navbar />}
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />   {/* NEW */}
        <Route path="/consent" element={<ProtectedRoute><Consent /></ProtectedRoute>} />
        <Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />   {/* NEW */}
        <Route
          path="/admin/grievances"
          element={
            <ProtectedRoute>
              <AdminGrievances />
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}

function App() {
  return (
    <Router>
      <Layout />
    </Router>
  );
}

export default App;

