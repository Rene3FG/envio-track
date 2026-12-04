import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, Appbar, Banner, Button, Card, Chip, Text } from 'react-native-paper';
import type { PackageDto } from '@envio/shared';
import { optimizeRoute } from '@envio/shared';
import { apiFetch, clearTokens, getToken } from '../services/apiClient';
import { useAppOfflineSync } from '../offline/OfflineSyncContext';
import { RouteMap } from '../components/RouteMap';
import type { RootStackParamList } from '../navigation/types';
import { statusColor } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Route'>;

function orderStops(origin: { lat: number; lng: number }, data: PackageDto[]): PackageDto[] {
  const urgent = data.filter((p) => p.urgente);
  const normal = data.filter((p) => !p.urgente);
  const urgentOrdered = optimizeRoute(
    origin,
    urgent.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng })),
  );
  const lastUrgent = urgentOrdered[urgentOrdered.length - 1];
  const nextOrigin = lastUrgent ?? origin;
  const normalOrdered = optimizeRoute(
    nextOrigin,
    normal.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng })),
  );
  const ids = [...urgentOrdered, ...normalOrdered].map((s) => s.id);
  return ids.map((id) => data.find((p) => p.id === id)!).filter(Boolean);
}

export function RouteScreen({ navigation }: Props) {
  const [stops, setStops] = useState<PackageDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { pendingCount, isSyncing, syncNow, enqueue } = useAppOfflineSync();

  const loadRoute = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      navigation.replace('Login');
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<PackageDto[]>('/packages/mine/route');
      const { status } = await Location.requestForegroundPermissionsAsync();
      let ordered = data;
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({});
        ordered = orderStops({ lat: pos.coords.latitude, lng: pos.coords.longitude }, data);
      }
      setStops(ordered);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la ruta');
    } finally {
      setLoading(false);
    }
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      void loadRoute();
    }, [loadRoute]),
  );

  async function markAllEnRuta() {
    for (const stop of stops) {
      if (stop.estado === 'ENTREGADO' || stop.estado === 'FALLIDO') continue;
      await enqueue({ packageId: stop.id, tipo: 'EN_RUTA' });
    }
    await loadRoute();
  }

  async function logout() {
    await clearTokens();
    navigation.replace('Login');
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.Content title={`${stops.length} paradas`} />
        <Appbar.Action
          icon={({ size, color }) => (
            <MaterialCommunityIcons name="logout" size={size} color={color} />
          )}
          onPress={() => void logout()}
        />
      </Appbar.Header>
      {pendingCount > 0 ? (
        <Banner
          visible
          style={styles.banner}
          actions={[{ label: 'Reintentar', onPress: () => void syncNow() }]}
          icon={({ size }) => (
            <MaterialCommunityIcons name="cloud-upload-outline" size={size} color="#b45309" />
          )}
        >
          {isSyncing ? 'Sincronizando…' : `${pendingCount} sin enviar`}
        </Banner>
      ) : null}
      <Button mode="outlined" style={styles.batch} onPress={() => void markAllEnRuta()}>
        Marcar lote en ruta
      </Button>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {loading ? <ActivityIndicator style={styles.loader} /> : null}
      {!loading && stops.length === 0 ? <Text style={styles.empty}>No tienes paradas activas</Text> : null}
      {stops.length > 0 ? (
        <RouteMap
          stops={stops}
          onSelect={(id) => {
            const pkg = stops.find((s) => s.id === id);
            if (pkg) navigation.navigate('PackageDetail', { pkg });
          }}
        />
      ) : null}
      <FlatList
        data={stops}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => (
          <Card
            style={styles.card}
            onPress={() => navigation.navigate('PackageDetail', { pkg: item })}
          >
            <Card.Content>
              <View style={styles.row}>
                <Text variant="titleMedium">
                  {index + 1}. {item.guia}
                </Text>
                <Chip compact textStyle={{ color: '#fff' }} style={{ backgroundColor: statusColor[item.estado] }}>
                  {item.estado}
                </Chip>
              </View>
              <Text>{item.destinatario}</Text>
              <Text variant="bodySmall">{item.direccion}</Text>
              {item.urgente ? <Chip compact style={styles.urgent}>Urgente</Chip> : null}
            </Card.Content>
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  banner: { backgroundColor: '#fef3c7' },
  batch: { marginHorizontal: 12, marginTop: 8 },
  error: { color: '#b91c1c', marginHorizontal: 12, marginTop: 8 },
  loader: { marginTop: 24 },
  empty: { textAlign: 'center', marginTop: 24, opacity: 0.7 },
  list: { padding: 12, gap: 8 },
  card: { marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  urgent: { alignSelf: 'flex-start', marginTop: 6, backgroundColor: '#fee2e2' },
});