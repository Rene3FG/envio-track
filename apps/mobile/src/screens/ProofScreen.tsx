import { useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { ZodError } from 'zod';
import { useAppOfflineSync } from '../offline/OfflineSyncContext';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Proof'>;

export function ProofScreen({ route, navigation }: Props) {
  const { packageId, tipo } = route.params;
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [motivo, setMotivo] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { enqueue } = useAppOfflineSync();
  const title = tipo === 'ENTREGADO' ? 'Confirmar entrega' : 'Intento fallido';

  async function capture() {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({ quality: 0.6 });
    if (photo?.uri) setPhotoUri(photo.uri);
  }

  async function confirm() {
    if (tipo === 'INTENTO_FALLIDO' && motivo.trim().length === 0) {
      setMsg('El motivo es obligatorio');
      return;
    }
    if (tipo === 'ENTREGADO' && !photoUri) {
      setMsg('La foto es obligatoria para marcar entregado');
      return;
    }

    setSaving(true);
    setMsg(null);
    try {
      let lat: number | undefined;
      let lng: number | undefined;
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({});
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else if (tipo === 'ENTREGADO') {
        setMsg('Se necesita GPS para confirmar la entrega');
        return;
      }

      await enqueue({
        packageId,
        tipo,
        lat,
        lng,
        motivo: tipo === 'INTENTO_FALLIDO' ? motivo.trim() : undefined,
        localPhotoUri: photoUri ?? undefined,
      });

      navigation.navigate('Route');
    } catch (err) {
      if (err instanceof ZodError) {
        setMsg(err.issues[0]?.message ?? 'Datos de entrega incompletos');
      } else {
        setMsg(err instanceof Error ? err.message : 'No se pudo guardar');
      }
    } finally {
      setSaving(false);
    }
  }

  if (!permission?.granted) {
    return (
      <View style={styles.center}>
        <Text variant="titleMedium">{title}</Text>
        <Text>Se necesita permiso de cámara para la evidencia</Text>
        <Button mode="contained" onPress={() => void requestPermission()}>
          Permitir
        </Button>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text variant="titleMedium">{title}</Text>
      <CameraView ref={cameraRef} style={styles.camera} />
      {photoUri ? <Image source={{ uri: photoUri }} style={styles.preview} /> : null}
      {tipo === 'INTENTO_FALLIDO' ? (
        <TextInput
          mode="outlined"
          label="Motivo del fallo"
          value={motivo}
          onChangeText={setMotivo}
        />
      ) : null}
      <HelperText type="error" visible={msg !== null}>
        {msg ?? ''}
      </HelperText>
      <Button mode="outlined" onPress={() => void capture()}>
        Tomar foto
      </Button>
      <Button mode="contained" loading={saving} disabled={saving} onPress={() => void confirm()}>
        Confirmar
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 12, gap: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 16 },
  camera: { flex: 1, borderRadius: 8, overflow: 'hidden' },
  preview: { height: 96, width: 96, borderRadius: 8 },
});