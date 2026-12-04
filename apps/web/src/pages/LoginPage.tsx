import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, setSession, type ApiUser } from '../lib/api';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@envio.test');
  const [password, setPassword] = useState('cambiar123');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const data = await apiFetch<{
        accessToken: string;
        refreshToken: string;
        user: ApiUser;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }, false);
      setSession(data.accessToken, data.refreshToken, data.user);
      navigate(data.user.rol === 'ADMIN' ? '/despacho/paquetes' : '/tracking');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de login');
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-md mx-auto space-y-3 bg-white p-6 rounded-lg border">
      <h1 className="text-xl font-semibold">Iniciar sesión</h1>
      {error ? <p className="text-red-600 text-sm">{error}</p> : null}
      <input
        className="w-full border rounded px-3 py-2"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
      />
      <input
        className="w-full border rounded px-3 py-2"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Contraseña"
      />
      <button type="submit" className="w-full bg-slate-900 text-white rounded py-2">
        Entrar
      </button>
    </form>
  );
}