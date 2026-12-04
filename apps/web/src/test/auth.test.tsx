import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { LoginPage } from '../pages/LoginPage';
import App from '../App';
import { apiClient } from '../api/client';

vi.mock('../api/client', () => ({
  apiClient: {
    post: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

describe('Auth, App y rutas protegidas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('redirige a /login cuando el usuario no está autenticado', () => {
    render(
      <MemoryRouter initialEntries={['/despacho']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Pantalla Login</div>} />
            <Route
              path="/despacho"
              element={
                <ProtectedRoute requireAdmin>
                  <div>Panel Privado</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Pantalla Login')).toBeInTheDocument();
    expect(screen.queryByText('Panel Privado')).not.toBeInTheDocument();
  });

  it('redirige a /login cuando un REPARTIDOR intenta entrar a una ruta requireAdmin', () => {
    localStorage.setItem(
      'et_user',
      JSON.stringify({
        id: 'drv-1',
        nombre: 'Xóchitl Ruiz',
        email: 'xochitl@enviotrack.com',
        rol: 'REPARTIDOR',
        activo: true,
        creadoEn: '2026-11-09T00:00:00Z',
      })
    );

    render(
      <MemoryRouter initialEntries={['/despacho']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Pantalla Login</div>} />
            <Route
              path="/despacho"
              element={
                <ProtectedRoute requireAdmin>
                  <div>Panel Privado</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Pantalla Login')).toBeInTheDocument();
    expect(screen.queryByText('Panel Privado')).not.toBeInTheDocument();
  });

  it('permite entrar a /despacho al autenticarse desde LoginPage', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        accessToken: 'jwt-access-test',
        refreshToken: 'jwt-refresh-test',
        user: {
          id: 'admin-1',
          nombre: 'Administrador',
          email: 'admin@enviotrack.com',
          rol: 'ADMIN',
          activo: true,
          creadoEn: '2026-11-09T00:00:00Z',
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/despacho"
              element={
                <ProtectedRoute requireAdmin>
                  <div>Panel Despacho Activo</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByPlaceholderText('admin@enviotrack.com'), 'admin@enviotrack.com');
    await user.type(screen.getByPlaceholderText('••••••••'), 'cambiar123');
    await user.click(screen.getByRole('button', { name: /AUTENTICAR EN CONSOLA/i }));

    await waitFor(() => {
      expect(screen.getByText('Panel Despacho Activo')).toBeInTheDocument();
    });
    expect(localStorage.getItem('et_access_token')).toBe('jwt-access-test');
  });

  it('permite acceso directo demo desde App y LoginPage cuando la API no está disponible', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.mocked(apiClient.get).mockRejectedValue(new Error('offline'));

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <App />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Centro de Mando')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /ACCEDER DIRECTO AL CENTRO DE MANDO/i }));

    await waitFor(() => {
      expect(screen.getByText(/Tabla de Paquetes/i)).toBeInTheDocument();
    });
  });

  it('cierra sesión correctamente con logout y sincroniza evento storage', async () => {
    const user = userEvent.setup();

    const AuthTester = () => {
      const { user: currentUser, login, logout } = useAuth();
      return (
        <div>
          <span>{currentUser ? currentUser.nombre : 'Sin sesión'}</span>
          <button
            onClick={() =>
              login('tok', 'ref', {
                id: '1',
                nombre: 'Admin Oaxaca',
                email: 'admin@enviotrack.com',
                rol: 'ADMIN',
                activo: true,
                creadoEn: '2026-11-09T00:00:00Z',
              })
            }
          >
            Entrar
          </button>
          <button onClick={logout}>Cerrar</button>
        </div>
      );
    };

    render(
      <AuthProvider>
        <AuthTester />
      </AuthProvider>
    );

    expect(screen.getByText('Sin sesión')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('Admin Oaxaca')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.getByText('Sin sesión')).toBeInTheDocument();
    expect(localStorage.getItem('et_access_token')).toBeNull();

    localStorage.setItem(
      'et_user',
      JSON.stringify({
        id: '2',
        nombre: 'Sincronizado',
        email: 'sync@enviotrack.com',
        rol: 'ADMIN',
        activo: true,
        creadoEn: '2026-11-09T00:00:00Z',
      })
    );
    act(() => {
      window.dispatchEvent(new Event('storage'));
    });
    expect(screen.getByText('Sincronizado')).toBeInTheDocument();
  });

  it('lanza error si useAuth se usa fuera de AuthProvider', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = () => {
      useAuth();
      return null;
    };

    expect(() => render(<Broken />)).toThrow(/AuthProvider/);
    consoleErrorSpy.mockRestore();
  });

  it('permite consultar rastreo público sin iniciar sesión', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/tracking/:guia" element={<div>Vista Tracking Público</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    const trackInput = screen.getByPlaceholderText('ET-9482');
    await user.type(trackInput, 'et-9482');
    await user.click(screen.getByRole('button', { name: /Consultar/i }));

    expect(screen.getByText('Vista Tracking Público')).toBeInTheDocument();
  });
});
