import { useEffect, useState, type ComponentProps } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Button, Card, Chip, HelperText, Text } from 'react-native-paper';
import { apiFetch } from '../services/apiClient';
import type { RootStackParamList } from '../navigation/types';
import { danger, statusColor, success } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PackageDetail'>;

interface PackageEvent {
  tipo: string;
  ocurridoEn: string;
  motivo: string | null;
}

interface Detail {
  eventos: PackageEvent[];
}

function icon(name: ComponentProps<typeof MaterialCommunityIcons>['name']) {
  return ({ size, color }: { size: number; color: string }) => (
    <MaterialCommunityIcons name={name} size={size} color={color} />
  );
}

export function PackageDetailScreen({ route, navigation }: Props) {
  const { pkg } = route.params;
  const [eventos, setEventos] = useState<PackageEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const detail = await apiFetch<Detail>(`/packages/${pkg.id}`);
        setEventos(detail.eventos);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo cargar el historial');
      }
    })();
  }, [pkg.id]);

  function openMaps() {
    const q = encodeURIComponent(pkg.direccion);
    const url =
      Platform.OS === 'ios'
        ? `maps:0,0?q=${q}@${pkg.lat},${pkg.lng}`
        : `geo:${pkg.lat},${pkg.lng}?q=${pkg.lat},${pkg.lng}(${q})`;
    void Linking.openURL(url);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Card.Content style={styles.gap}>
          <View style={styles.row}>
            <Text variant="headlineSmall">{pkg.guia}</Text>
            <Chip compact textStyle={{ color: '#fff' }} style={{ backgroundColor: statusColor[pkg.estado] }}>
              {pkg.estado}
            </Chip>
          </View>
          <Text variant="titleMedium">{pkg.destinatario}</Text>
          <Text>{pkg.direccion}</Text>
          {pkg.referencias ? <Text variant="bodySmall">Ref: {pkg.referencias}</Text> : null}
        </Card.Content>
        <Card.Actions>
          {pkg.telefonoDestinatario ? (
            <Button
              icon={icon('phone')}
              onPress={() => void Linking.openURL(`tel:${pkg.telefonoDestinatario}`)}
            >
              Llamar
            </Button>
          ) : null}
          <Button icon={icon('map-marker')} onPress={openMaps}>
            Mapa
          </Button>
        </Card.Actions>
      </Card>

      <View style={styles.actions}>
        <Button
          mode="contained"
          buttonColor={success}
          onPress={() => navigation.navigate('Proof', { packageId: pkg.id, tipo: 'ENTREGADO' })}
        >
          Entregado
        </Button>
        <Button
          mode="contained"
          buttonColor={danger}
          onPress={() => navigation.navigate('Proof', { packageId: pkg.id, tipo: 'INTENTO_FALLIDO' })}
        >
          No entregado
        </Button>
      </View>

      <HelperText type="error" visible={error !== null}>
        {error ?? ''}
      </HelperText>

      <Card>
        <Card.Title title="Historial" />
        <Card.Content style={styles.gap}>
          {eventos.map((ev, i) => (
            <Text key={`${ev.tipo}-${i}`}>
              {ev.tipo} · {new Date(ev.ocurridoEn).toLocaleString()}
              {ev.motivo ? ` · ${ev.motivo}` : ''}
            </Text>
          ))}
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  gap: { gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  actions: { gap: 8 },
});
