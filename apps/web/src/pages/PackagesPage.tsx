import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import type { PackageDto } from '@envio/shared';
import { apiFetch } from '../lib/api';
import { OsMap } from '../components/OsMap';

interface Page {
  data: PackageDto[];
  page: number;
  pageSize: number;
  total: number;
}

export function PackagesPage() {
  const [params, setParams] = useSearchParams();
  const estado = params.get('estado') ?? '';
  const q = params.get('q') ?? '';
  const requiereRevision = params.get('requiereRevision') ?? '';
  const page = params.get('page') ?? '1';

  const queryKey = ['packages', estado, q, requiereRevision, page];
  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: () => {
      const sp = new URLSearchParams();
      if (estado) sp.set('estado', estado);
      if (q) sp.set('q', q);
      if (requiereRevision) sp.set('requiereRevision', requiereRevision);
      sp.set('page', page);
      return apiFetch<Page>(`/packages?${sp.toString()}`);
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <h1 className="text-2xl font-semibold">Paquetes</h1>
        <Link className="bg-slate-900 text-white px-3 py-2 rounded text-sm" to="/despacho/paquetes/nuevo">
          Nuevo paquete
        </Link>
      </div>

      <div className="grid md:grid-cols-4 gap-2">
        <input
          className="border rounded px-2 py-1 md:col-span-2"
          placeholder="Buscar..."
          value={q}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            next.set('q', e.target.value);
            next.set('page', '1');
            setParams(next);
          }}
        />
        <select
          className="border rounded px-2 py-1"
          value={estado}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            if (e.target.value) next.set('estado', e.target.value);
            else next.delete('estado');
            next.set('page', '1');
            setParams(next);
          }}
        >
          <option value="">Todos los estados</option>
          {['REGISTRADO', 'ASIGNADO', 'EN_RUTA', 'ENTREGADO', 'FALLIDO'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={requiereRevision === 'true'}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              if (e.target.checked) next.set('requiereRevision', 'true');
              else next.delete('requiereRevision');
              next.set('page', '1');
              setParams(next);
            }}
          />
          Requiere revisión
        </label>
      </div>

      {isLoading ? <p>Cargando...</p> : null}
      {error ? <p className="text-red-600">{(error as Error).message}</p> : null}

      {data ? (
        <>
          <OsMap
            center={[17.06, -96.72]}
            points={data.data.map((p) => ({
              id: p.id,
              lat: p.lat,
              lng: p.lng,
              label: p.guia,
            }))}
            heightClass="h-64"
          />
          <div className="overflow-x-auto bg-white border rounded">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-100 text-left">
                <tr>
                  <th className="p-2">Guía</th>
                  <th className="p-2">Destinatario</th>
                  <th className="p-2">Estado</th>
                  <th className="p-2">Repartidor</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="p-2">
                      <Link className="text-blue-700 underline" to={`/despacho/paquetes/${p.id}`}>
                        {p.guia}
                      </Link>
                    </td>
                    <td className="p-2">{p.destinatario}</td>
                    <td className="p-2">{p.estado}</td>
                    <td className="p-2">{p.repartidor?.nombre ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-slate-600">
            Página {data.page} · {data.total} paquetes
          </p>
        </>
      ) : null}
    </div>
  );
}