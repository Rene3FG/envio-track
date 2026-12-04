import { useQuery } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { PackageDto } from '@envio/shared';
import { apiFetch } from '../lib/api';
import { OsMap } from '../components/OsMap';

interface PackageEvent {
  id: string;
  tipo: string;
  ocurridoEn: string;
  motivo: string | null;
  fotoUrl: string | null;
  lat: number | null;
  lng: number | null;
  requiereRevision: boolean;
}

interface Detail extends PackageDto {
  eventos: PackageEvent[];
}

interface Driver {
  id: string;
  nombre: string;
}

export function PackageDetailPage() {
  const { id } = useParams();
  const [repartidorId, setRepartidorId] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const { data, refetch, isLoading, error } = useQuery({
    queryKey: ['package', id],
    queryFn: () => apiFetch<Detail>(`/packages/${id}`),
    enabled: Boolean(id),
  });

  const { data: drivers } = useQuery({
    queryKey: ['drivers'],
    queryFn: async () => {
      const res = await apiFetch<{ data: Driver[] }>('/users?rol=REPARTIDOR&activo=true');
      return res.data;
    },
  });

  async function assign(e: FormEvent) {
    e.preventDefault();
    if (!id || !repartidorId) return;
    setMsg(null);
    try {
      await apiFetch(`/packages/${id}/assignment`, {
        method: 'POST',
        body: JSON.stringify({ repartidorId }),
      });
      setMsg('Asignado correctamente');
      await refetch();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error al asignar');
    }
  }

  if (isLoading) return <p>Cargando...</p>;
  if (error) return <p className="text-red-600">{(error as Error).message}</p>;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">
        {data.guia} — {data.estado}
      </h1>
      <p>
        {data.destinatario} · {data.direccion}
      </p>
      <OsMap
        center={[data.lat, data.lng]}
        points={[{ id: data.id, lat: data.lat, lng: data.lng, label: data.guia }]}
      />

      <form onSubmit={assign} className="flex flex-wrap gap-2 items-end bg-white border rounded p-3">
        <div>
          <label className="text-sm block mb-1">Asignar repartidor</label>
          <select
            className="border rounded px-2 py-1"
            value={repartidorId}
            onChange={(e) => setRepartidorId(e.target.value)}
          >
            <option value="">Elegir...</option>
            {drivers?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="bg-slate-900 text-white px-3 py-2 rounded text-sm">
          Asignar
        </button>
        {msg ? <p className="text-sm w-full">{msg}</p> : null}
      </form>

      <section className="bg-white border rounded">
        <h2 className="font-medium p-3 border-b">Historial</h2>
        <ul className="divide-y text-sm">
          {data.eventos.map((ev) => (
            <li key={ev.id} className="p-3">
              <strong>{ev.tipo}</strong> · {new Date(ev.ocurridoEn).toLocaleString()}
              {ev.requiereRevision ? ' · revisión' : ''}
              {ev.motivo ? ` · ${ev.motivo}` : ''}
              {ev.fotoUrl ? (
                <div>
                  <a className="text-blue-700 underline" href={ev.fotoUrl} target="_blank" rel="noreferrer">
                    Ver foto
                  </a>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}