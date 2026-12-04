import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';

interface StatsDto {
  total: number;
  porEstado: Record<string, number>;
  requierenRevision: number;
  porRepartidor: { repartidorId: string; nombre: string; entregados: number; fallidos: number }[];
  entregadosPorDia: { fecha: string; total: number }[];
}

export function StatsPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['stats'],
    queryFn: () => apiFetch<StatsDto>('/stats'),
  });

  if (isLoading) return <p>Cargando estadísticas...</p>;
  if (error) return <p className="text-red-600">{(error as Error).message}</p>;
  if (!data) return null;

  const maxDay = Math.max(...data.entregadosPorDia.map((d) => d.total), 1);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Estadísticas</h1>
      <p className="text-sm">
        Total paquetes: <strong>{data.total}</strong> ·{' '}
        <Link className="text-blue-700 underline" to="/despacho/paquetes?requiereRevision=true">
          Requieren revisión: {data.requierenRevision}
        </Link>
      </p>

      <section className="bg-white border rounded p-4">
        <h2 className="font-medium mb-3">Por estado</h2>
        <div className="space-y-2">
          {Object.entries(data.porEstado).map(([estado, total]) => (
            <div key={estado} className="flex items-center gap-2 text-sm">
              <span className="w-28">{estado}</span>
              <div className="flex-1 bg-slate-100 h-3 rounded">
                <div
                  className="bg-slate-700 h-3 rounded"
                  style={{ width: `${Math.min(100, (total / Math.max(data.total, 1)) * 100)}%` }}
                />
              </div>
              <span>{total}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border rounded p-4">
        <h2 className="font-medium mb-3">Entregas por día</h2>
        <ul className="space-y-2">
          {data.entregadosPorDia.map((d) => (
            <li key={d.fecha} className="flex items-center gap-2 text-sm">
              <span className="w-28">{d.fecha}</span>
              <div className="flex-1 bg-slate-100 h-3 rounded">
                <div
                  className="bg-emerald-600 h-3 rounded"
                  style={{ width: `${(d.total / maxDay) * 100}%` }}
                />
              </div>
              <span>{d.total}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-white border rounded p-4">
        <h2 className="font-medium mb-3">Por repartidor</h2>
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left border-b">
              <th className="py-1">Nombre</th>
              <th>Entregados</th>
              <th>Fallidos</th>
            </tr>
          </thead>
          <tbody>
            {data.porRepartidor.map((r) => (
              <tr key={r.repartidorId} className="border-b">
                <td className="py-1">{r.nombre}</td>
                <td>{r.entregados}</td>
                <td>{r.fallidos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}