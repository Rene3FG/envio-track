import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
// ponytail: CDN icons avoid Vite asset path quirks for marker PNGs
const DefaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  label?: string;
}

interface OsMapProps {
  center: [number, number];
  points?: MapPoint[];
  heightClass?: string;
  onPick?: (lat: number, lng: number) => void;
}

function Picker({ onPick }: { onPick?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick?.(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export function OsMap({
  center,
  points = [],
  heightClass = 'h-72',
  onPick,
}: OsMapProps) {
  return (
    <div className={`w-full rounded-lg overflow-hidden border border-slate-200 ${heightClass}`}>
      <MapContainer center={center} zoom={14} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {onPick ? <Picker onPick={onPick} /> : null}
        {points.map((p) => (
          <Marker key={p.id} position={[p.lat, p.lng]} title={p.label} />
        ))}
      </MapContainer>
    </div>
  );
}