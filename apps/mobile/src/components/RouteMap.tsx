import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import type { PackageDto } from '@envio/shared';

interface RouteMapProps {
  stops: PackageDto[];
  onSelect: (id: string) => void;
}

export function RouteMap({ stops, onSelect }: RouteMapProps) {
  const html = useMemo(() => {
    const markers = stops
      .map(
        (s) => `L.marker([${s.lat}, ${s.lng}]).addTo(map).bindPopup("${s.guia}").on('click', () => {
          window.ReactNativeWebView.postMessage('${s.id}');
        });`,
      )
      .join('\n');
    const center = stops[0] ? `[${stops[0].lat}, ${stops[0].lng}]` : '[17.06, -96.72]';
    return `<!DOCTYPE html><html><head>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <style>html,body,#map{margin:0;height:100%;}</style>
      </head><body>
      <div id="map"></div>
      <script>
        const map = L.map('map').setView(${center}, 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
        ${markers}
      </script></body></html>`;
  }, [stops]);

  return (
    <WebView
      style={styles.map}
      originWhitelist={['*']}
      source={{ html }}
      onMessage={(event) => onSelect(event.nativeEvent.data)}
    />
  );
}

const styles = StyleSheet.create({
  map: { height: 220, borderRadius: 8, overflow: 'hidden' },
});