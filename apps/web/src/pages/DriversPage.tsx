import { useQuery } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { apiFetch } from '../lib/api';

interface Driver {
  id: string;
  nombre: string;
  email: string;
  activo: boolean;
}

export function DriversPage() {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const { data, refetch } = useQuery({
    queryKey: ['drivers-all'],
    queryFn: () => apiFetch<{ data: Driver[] }>('/users?rol=REPARTIDOR&pageSize=100'),
  });

  async function createDriver(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify({ nombre, email, password, rol: 'REPARTIDOR' }),
      });
      setNombre('');
      setEmail('');
      setPassword('');
      await refetch();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error');
    }
  }

  async function toggleActive(driver: Driver) {
    setMsg(null);
    try {
      await apiFetch(`/users/${driver.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !driver.activo }),
      });
      await refetch();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'No se pudo desactivar');
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Choferes</h1>
      {msg ? <p className="text-sm text-amber-800">{msg}</p> : null}

      <form onSubmit={createDriver} className="grid md:grid-cols-4 gap-2 bg-white border rounded p-3">
        <input className="border rounded px-2 py-1" placeholder="Nombre" value={nombre} required onChange={(e) => setNombre(e.target.value)} />
        <input className="border rounded px-2 py-1" placeholder="Email" type="email" value={email} required onChange={(e) => setEmail(e.target.value)} />
        <input className="border rounded px-2 py-1" placeholder="Contraseña" type="password" value={password} required onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" className="bg-slate-900 text-white rounded px-3 py-1">
          Alta
        </button>
      </form>

      <ul className="bg-white border rounded divide-y">
        {data?.data.map((d) => (
          <li key={d.id} className="p-3 flex justify-between items-center text-sm">
            <span>
              {d.nombre} ({d.email}) {d.activo ? '' : '· inactivo'}
            </span>
            <button
              type="button"
              className="text-blue-700 underline"
              onClick={() => toggleActive(d)}
            >
              {d.activo ? 'Desactivar' : 'Activar'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}