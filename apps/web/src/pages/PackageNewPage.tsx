import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CreatePackageDto } from '@envio/shared';
import { apiFetch } from '../lib/api';
import { OsMap } from '../components/OsMap';

export function PackageNewPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<CreatePackageDto>({
    destinatario: '',
    direccion: '',
    lat: 17.06,
    lng: -96.72,
    urgente: false,
  });
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await apiFetch<{ id: string }>('/packages', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      navigate(`/despacho/paquetes/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear');
    }
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <h1 className="text-2xl font-semibold">Alta de paquete</h1>
      {error ? <p className="text-red-600">{error}</p> : null}
      <form onSubmit={onSubmit} className="space-y-3 bg-white border rounded p-4">
        <input
          className="w-full border rounded px-3 py-2"
          placeholder="Destinatario"
          value={form.destinatario}
          required
          onChange={(e) => setForm({ ...form, destinatario: e.target.value })}
        />
        <input
          className="w-full border rounded px-3 py-2"
          placeholder="Teléfono"
          onChange={(e) => setForm({ ...form, telefonoDestinatario: e.target.value })}
        />
        <input
          className="w-full border rounded px-3 py-2"
          placeholder="Dirección"
          value={form.direccion}
          required
          onChange={(e) => setForm({ ...form, direccion: e.target.value })}
        />
        <input
          className="w-full border rounded px-3 py-2"
          placeholder="Referencias"
          onChange={(e) => setForm({ ...form, referencias: e.target.value })}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.urgente}
            onChange={(e) => setForm({ ...form, urgente: e.target.checked })}
          />
          Urgente
        </label>
        <p className="text-sm text-slate-600">
          Lat {form.lat.toFixed(5)}, Lng {form.lng.toFixed(5)} — clic en el mapa
        </p>
        <OsMap
          center={[form.lat, form.lng]}
          points={[{ id: 'pick', lat: form.lat, lng: form.lng }]}
          onPick={(lat, lng) => setForm({ ...form, lat, lng })}
        />
        <button type="submit" className="bg-slate-900 text-white px-4 py-2 rounded">
          Guardar
        </button>
      </form>
    </div>
  );
}