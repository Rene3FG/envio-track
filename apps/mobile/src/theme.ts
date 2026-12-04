import { MD3LightTheme, type MD3Theme } from 'react-native-paper';
import type { PackageStatus } from '@envio/shared';

export const theme: MD3Theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#0f172a',
    secondary: '#334155',
    error: '#b91c1c',
    background: '#f8fafc',
    surface: '#ffffff',
  },
};

export const statusColor: Record<PackageStatus, string> = {
  REGISTRADO: '#64748b',
  ASIGNADO: '#1d4ed8',
  EN_RUTA: '#b45309',
  ENTREGADO: '#15803d',
  FALLIDO: '#b91c1c',
};

export const success = '#15803d';
export const danger = '#b91c1c';
