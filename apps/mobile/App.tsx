import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { LoginScreen } from './src/screens/LoginScreen';
import { RouteScreen } from './src/screens/RouteScreen';
import { PackageDetailScreen } from './src/screens/PackageDetailScreen';
import { ProofScreen } from './src/screens/ProofScreen';
import type { RootStackParamList } from './src/navigation/types';
import { theme } from './src/theme';
import { OfflineSyncProvider } from './src/offline/OfflineSyncContext';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <PaperProvider theme={theme}>
      <OfflineSyncProvider>
        <NavigationContainer>
          <StatusBar style="auto" />
          <Stack.Navigator>
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Route" component={RouteScreen} options={{ headerShown: false }} />
          <Stack.Screen name="PackageDetail" component={PackageDetailScreen} options={{ title: 'Paquete' }} />
          <Stack.Screen name="Proof" component={ProofScreen} options={{ title: 'Evidencia' }} />
          </Stack.Navigator>
        </NavigationContainer>
      </OfflineSyncProvider>
    </PaperProvider>
  );
}
