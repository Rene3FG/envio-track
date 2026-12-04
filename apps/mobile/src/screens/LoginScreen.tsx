import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { apiFetch, setRefreshToken, setToken } from '../services/apiClient';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: { rol: 'ADMIN' | 'REPARTIDOR' };
}

export function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState('repartidor1@envio.test');
  const [password, setPassword] = useState('cambiar123');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function login() {
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { email, password },
        auth: false,
      });
      if (data.user.rol !== 'REPARTIDOR') {
        setError('Solo repartidores pueden usar esta app');
        return;
      }
      await setToken(data.accessToken);
      await setRefreshToken(data.refreshToken);
      navigation.replace('Route');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de login');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text variant="headlineMedium">EnvíoTrack</Text>
      <Text variant="bodyMedium" style={styles.sub}>
        Ruta del día
      </Text>
      <TextInput
        mode="outlined"
        label="Correo"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        mode="outlined"
        label="Contraseña"
        autoComplete="password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <HelperText type="error" visible={error !== null}>
        {error ?? ''}
      </HelperText>
      <Button mode="contained" loading={loading} disabled={loading} onPress={() => void login()}>
        Entrar
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 8 },
  sub: { marginBottom: 12, opacity: 0.7 },
});
