import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import CrisisChip from './components/CrisisChip';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import CarePlan from './pages/CarePlan';
import Resources from './pages/Resources';
import Payments from './pages/Payments';
import Meals from './pages/Meals';
import Local from './pages/Local';
import Support from './pages/Support';
import Legal from './pages/Legal';
import Settings from './pages/Settings';
import Admin from './pages/Admin';
import AfterBeyond from './pages/AfterBeyond';
import Diagnostic from './pages/Diagnostic';

function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#FAF5F7' }}>
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" style={{ borderColor: '#5C3D5E', borderTopColor: 'transparent' }} />
        <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Loading your care dashboard…</p>
      </div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

function AdminGuard() {
  const { user } = useAuth();
  if (user?.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/diagnostic" element={<Diagnostic />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/care-plan" element={<CarePlan />} />
            <Route path="/resources" element={<Resources />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/meals" element={<Meals />} />
            <Route path="/local" element={<Local />} />
            <Route path="/support" element={<Support />} />
            <Route path="/legal" element={<Legal />} />
            <Route path="/after-beyond" element={<AfterBeyond />} />
            <Route path="/settings" element={<Settings />} />
            <Route element={<AdminGuard />}>
              <Route path="/admin" element={<Admin />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <CrisisChip />
    </AuthProvider>
  );
}
