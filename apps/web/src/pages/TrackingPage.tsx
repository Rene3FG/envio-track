import { useQuery } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { OsMap } from '../components/OsMap';

interface TrackEvent {
  tipo: string;
  ocurridoEn: string;
  lat: number | null;
  lng: number | null;
  fotoUrl: string | null;
  motivo: string | null;
}

interface TrackDto {
  guia: string;
  estado: string;
  destinatario: string;
  eventos: TrackEvent[];
}

export function TrackingPage() {
  const { guia: routeGuia } = useParams();
  const navigate = useNavigate();
  const [guia, setGuia] = useState(routeGuia ?? '');
  const [selected, setSelected] = useState<TrackEvent | null>(null);

  const { data, error, isFetching } = useQuery({
    queryKey: ['track', routeGuia],
    queryFn: () => apiFetch<TrackDto>(`/track/${routeGuia}`, {}, false),
    enabled: Boolean(routeGuia),
  });

  function onSearch(e: FormEvent) {
    e.preventDefault();
    if (guia.trim()) navigate(`/tracking/${guia.trim()}`);
  }

  const points =
    data?.eventos
      .filter((ev) => ev.lat != null && ev.lng != null)
      .map((ev, i) => ({
        id: `${ev.tipo}-${i}`,
        lat: ev.lat!,
        lng: ev.lng!,
        label: ev.tipo,
      })) ?? [];

  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-2xl font-semibold">Rastreo público</h1>
      <form onSubmit={onSearch} className="flex gap-2">
        <input
          className="border rounded px-3 py-2 flex-1"
          placeholder="Guía (ET-0001)"
          value={guia}
          onChange={(e) => setGuia(e.target.value)}
        />
        <button type="submit" className="bg-slate-900 text-white px-4 rounded">
          Buscar
        </button>
      </form>

      {isFetching ? <p>Buscando...</p> : null}
      {error ? <p className="text-red-600">{(error as Error).message}</p> : null}

      {data ? (
        <>
          <div className="bg-white border rounded p-4">
            <p>
              <strong>{data.guia}</strong> — {data.estado}
            </p>
            <p>Destinatario: {data.destinatario}</p>
          </div>
          {points.length > 0 ? <OsMap center={[points[0].lat, points[0].lng]} points={points} /> : null}
          <ul className="bg-white border rounded divide-y text-sm">
            {data.eventos.map((ev, idx) => (
              <li key={`${ev.tipo}-${idx}`} className="p-3">
                <button type="button" className="text-left w-full" onClick={() => setSelected(ev)}>
                  <strong>{ev.tipo}</strong> · {new Date(ev.ocurridoEn).toLocaleString()}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {selected ? <EvidenceModal onClose={() => setSelected(null)} event={selected} /> : null}
    </div>
  );
}

function EvidenceModal({
  event,
  onClose,
}: {
  event: TrackEvent;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-4 space-y-2">
        <h2 className="font-semibold">Evidencia — {event.tipo}</h2>
        <p>{new Date(event.ocurridoEn).toLocaleString()}</p>
        {event.lat != null && event.lng != null ? (
          <p>
            GPS: {event.lat}, {event.lng}
          </p>
        ) : null}
        {event.fotoUrl ? (
          <img src={event.fotoUrl} alt="Evidencia" className="rounded border max-h-64 object-contain" />
        ) : (
          <p className="text-sm text-slate-600">Sin foto</p>
        )}
        <button type="button" className="bg-slate-900 text-white px-3 py-1 rounded" onClick={onClose}>
          Cerrar
        </button>
      </div>
    </div>
  );
}