import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { getStoredUser } from './lib/api';
import { LoginPage } from './pages/LoginPage';
import { PackagesPage } from './pages/PackagesPage';
import { PackageNewPage } from './pages/PackageNewPage';
import { PackageDetailPage } from './pages/PackageDetailPage';
import { DriversPage } from './pages/DriversPage';
import { TrackingPage } from './pages/TrackingPage';
import { StatsPage } from './pages/StatsPage';

function Shell({ children }: { children: React.ReactNode }) {
  const user = getStoredUser();
  return (
    <div className="min-h-screen">
      <header className="border-b bg-white px-4 py-3 flex flex-wrap gap-4 items-center justify-between">
        <Link to="/" className="font-semibold text-lg">
          EnvíoTrack
        </Link>
        <nav className="flex flex-wrap gap-3 text-sm">
          <Link to="/tracking">Rastreo</Link>
          {user?.rol === 'ADMIN' ? (
            <>
              <Link to="/despacho/paquetes">Paquetes</Link>
              <Link to="/despacho/choferes">Choferes</Link>
              <Link to="/stats">Estadísticas</Link>
            </>
          ) : null}
          <Link to="/login">Sesión</Link>
        </nav>
      </header>
      <main className="max-w-6xl mx-auto p-4">{children}</main>
    </div>
  );
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const user = getStoredUser();
  if (!user) return <Navigate to="/login" replace />;
  if (user.rol !== 'ADMIN') {
    return (
      <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded p-4">
        Esta sección es para despacho (ADMIN). Los repartidores usan la app móvil.
      </p>
    );
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Navigate to="/despacho/paquetes" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/despacho/paquetes"
          element={
            <AdminRoute>
              <PackagesPage />
            </AdminRoute>
          }
        />
        <Route
          path="/despacho/paquetes/nuevo"
          element={
            <AdminRoute>
              <PackageNewPage />
            </AdminRoute>
          }
        />
        <Route
          path="/despacho/paquetes/:id"
          element={
            <AdminRoute>
              <PackageDetailPage />
            </AdminRoute>
          }
        />
        <Route
          path="/despacho/choferes"
          element={
            <AdminRoute>
              <DriversPage />
            </AdminRoute>
          }
        />
        <Route path="/tracking" element={<TrackingPage />} />
        <Route path="/tracking/:guia" element={<TrackingPage />} />
        <Route
          path="/stats"
          element={
            <AdminRoute>
              <StatsPage />
            </AdminRoute>
          }
        />
      </Routes>
    </Shell>
  );
}