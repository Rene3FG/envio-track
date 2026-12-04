import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  DISPATCH_QUERY_KEYS,
  usePackagesQuery,
  useDriversQuery,
  useCreatePackageMutation,
  useUpdatePackageMutation,
  useAssignPackageMutation,
  useUnassignPackageMutation,
  useReprogramPackageMutation,
  useCreateDriverMutation,
  useUpdateDriverMutation,
  useToggleDriverActiveMutation,
} from '../hooks/useDispatchData';
import { INITIAL_DRIVERS, INITIAL_PACKAGES } from '../data/initialDispatchData';
import { apiClient } from '../api/client';
import { DriverItem, PackageRecord } from '../types/dispatch';

vi.mock('../api/client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0 },
      mutations: { retry: false },
    },
  });

  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  return { queryClient, wrapper };
}

describe('useDispatchData hooks (TanStack Query)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mapea paquetes reales cuando GET /packages responde correctamente y cae a respaldo si está vacío', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'srv-pkg-1',
            guia: 'ET-888888',
            destinatario: 'Cliente API Real',
            telefonoDestinatario: null,
            direccion: 'Calle Alcalá 100',
            referencias: 'Puerta verde',
            lat: 17.061,
            lng: -96.725,
            urgente: true,
            estado: 'EN_RUTA',
            repartidor: { id: 'drv-1', nombre: 'Xóchitl Ruiz' },
            requiereRevision: false,
            creadoEn: '2026-11-20T10:00:00Z',
            actualizadoEn: '2026-11-20T11:00:00Z',
          },
        ],
        page: 1,
        pageSize: 100,
        total: 1,
      },
    });

    const { queryClient, wrapper } = createWrapper();
    const { result } = renderHook(() => usePackagesQuery(), { wrapper });

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: DISPATCH_QUERY_KEYS.packages });
    });

    await waitFor(() => {
      expect(result.current.data[0].guia).toBe('ET-888888');
    });
    expect(result.current.data[0].telefonoDestinatario).toBe('Sin teléfono');
    expect(result.current.data[0].referencias).toBe('Puerta verde');

    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { data: [], page: 1, pageSize: 100, total: 0 },
    });

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: DISPATCH_QUERY_KEYS.packages });
    });

    await waitFor(() => {
      expect(result.current.data).toEqual(INITIAL_PACKAGES);
    });
  });

  it('mapea repartidores reales cuando GET /users responde correctamente y usa respaldo offline', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'srv-drv-1',
            nombre: 'Nuevo Repartidor API',
            email: 'nuevo@enviotrack.com',
            rol: 'REPARTIDOR',
            activo: true,
            creadoEn: '2026-11-20T10:00:00Z',
          },
        ],
        page: 1,
        pageSize: 100,
        total: 1,
      },
    });

    const { queryClient, wrapper } = createWrapper();
    const { result } = renderHook(() => useDriversQuery(), { wrapper });

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: DISPATCH_QUERY_KEYS.drivers });
    });

    await waitFor(() => {
      expect(result.current.data[0].nombre).toBe('Nuevo Repartidor API');
    });
    expect(result.current.data[0].unidad).toBe('Unidad #01');

    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('offline'));

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: DISPATCH_QUERY_KEYS.drivers });
    });

    await waitFor(() => {
      expect(result.current.data).toEqual(INITIAL_DRIVERS);
    });
  });

  it('crea paquete con asignación encadenada a la API y actualiza caché', async () => {
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: { id: 'api-id-99', guia: 'ET-777777' } })
      .mockResolvedValueOnce({ data: { ok: true } });

    const { queryClient, wrapper } = createWrapper();
    const { result } = renderHook(() => useCreatePackageMutation(), { wrapper });

    const created = await act(async () =>
      result.current.mutateAsync({
        values: {
          destinatario: 'Cliente Nuevo',
          telefonoDestinatario: '+52 951 111 0000',
          direccion: 'Av. Juárez 400',
          zona: 'Oaxaca Centro',
          referencias: 'Tocar timbre',
          lat: 17.065,
          lng: -96.722,
          urgente: true,
          driverId: INITIAL_DRIVERS[0].id,
        },
        driver: INITIAL_DRIVERS[0],
      })
    );

    expect(created.id).toBe('api-id-99');
    expect(created.guia).toBe('ET-777777');
    expect(created.estado).toBe('ASIGNADO');
    expect(apiClient.post).toHaveBeenCalledWith('/packages/api-id-99/assignment', {
      repartidorId: INITIAL_DRIVERS[0].id,
    });

    const cached = queryClient.getQueryData<PackageRecord[]>(DISPATCH_QUERY_KEYS.packages);
    expect(cached?.[0].guia).toBe('ET-777777');
  });

  it('edita, asigna, descarga y reprograma paquetes en caché', async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ data: {} });
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} });

    const { queryClient, wrapper } = createWrapper();
    queryClient.setQueryData(DISPATCH_QUERY_KEYS.packages, INITIAL_PACKAGES);

    const { result: updateHook } = renderHook(() => useUpdatePackageMutation(), { wrapper });
    const { result: assignHook } = renderHook(() => useAssignPackageMutation(), { wrapper });
    const { result: unassignHook } = renderHook(() => useUnassignPackageMutation(), { wrapper });
    const { result: reprogramHook } = renderHook(() => useReprogramPackageMutation(), { wrapper });

    const target = INITIAL_PACKAGES[0];
    await act(async () => {
      await updateHook.current.mutateAsync({
        existing: target,
        values: {
          destinatario: 'BioPharma Actualizado',
          telefonoDestinatario: target.telefonoDestinatario,
          direccion: 'Nueva Dirección #99',
          zona: 'Colonia Reforma',
          referencias: 'Puerta lateral',
          lat: 17.078,
          lng: -96.713,
          urgente: false,
          driverId: '',
        },
      });
    });

    let cached = queryClient.getQueryData<PackageRecord[]>(DISPATCH_QUERY_KEYS.packages)!;
    expect(cached.find((p) => p.id === target.id)?.destinatario).toBe('BioPharma Actualizado');

    await act(async () => {
      await assignHook.current.mutateAsync({
        packageId: 'pkg-6320',
        driver: INITIAL_DRIVERS[1],
        detailPrefix: 'Cargado a',
      });
    });

    cached = queryClient.getQueryData<PackageRecord[]>(DISPATCH_QUERY_KEYS.packages)!;
    expect(cached.find((p) => p.id === 'pkg-6320')?.repartidor?.id).toBe(INITIAL_DRIVERS[1].id);

    await act(async () => {
      await unassignHook.current.mutateAsync('pkg-6320');
    });

    cached = queryClient.getQueryData<PackageRecord[]>(DISPATCH_QUERY_KEYS.packages)!;
    expect(cached.find((p) => p.id === 'pkg-6320')?.estado).toBe('REGISTRADO');
    expect(cached.find((p) => p.id === 'pkg-6320')?.repartidor).toBeNull();

    await act(async () => {
      await reprogramHook.current.mutateAsync('pkg-3840');
    });

    cached = queryClient.getQueryData<PackageRecord[]>(DISPATCH_QUERY_KEYS.packages)!;
    expect(cached.find((p) => p.id === 'pkg-3840')?.estado).toBe('ASIGNADO');
    expect(cached.find((p) => p.id === 'pkg-3840')?.requiereRevision).toBe(false);
  });

  it('crea, edita y cambia estado activo de choferes sincronizando paquetes', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'srv-drv-99' } });
    vi.mocked(apiClient.patch).mockResolvedValue({ data: {} });

    const { queryClient, wrapper } = createWrapper();
    queryClient.setQueryData(DISPATCH_QUERY_KEYS.drivers, INITIAL_DRIVERS);
    queryClient.setQueryData(DISPATCH_QUERY_KEYS.packages, INITIAL_PACKAGES);

    const { result: createDrv } = renderHook(() => useCreateDriverMutation(), { wrapper });
    const { result: updateDrv } = renderHook(() => useUpdateDriverMutation(), { wrapper });
    const { result: toggleDrv } = renderHook(() => useToggleDriverActiveMutation(), { wrapper });

    await act(async () => {
      await createDrv.current.mutateAsync({
        nombre: 'Carlos Oaxaca',
        email: 'carlos.oax@enviotrack.com',
        password: 'password123',
        telefono: '+52 951 222 3333',
        unidad: 'Van #09',
        tipo: 'VAN',
        capacidadMaxima: 20,
        zona: 'Oaxaca Centro',
      });
    });

    let cachedDrivers = queryClient.getQueryData<DriverItem[]>(DISPATCH_QUERY_KEYS.drivers)!;
    expect(cachedDrivers[0].id).toBe('srv-drv-99');

    await act(async () => {
      await updateDrv.current.mutateAsync({
        driverId: 'drv-xochitl',
        values: {
          nombre: 'Xóchitl Ruiz Editada',
          email: 'xochitl@enviotrack.com',
          password: '',
          telefono: '+52 951 120 4411',
          unidad: 'Van EV #99',
          tipo: 'EV',
          capacidadMaxima: 18,
          zona: 'Oaxaca Centro',
        },
      });
    });

    const cachedPackages = queryClient.getQueryData<PackageRecord[]>(DISPATCH_QUERY_KEYS.packages)!;
    expect(cachedPackages.find((p) => p.id === 'pkg-9482')?.repartidor?.nombre).toBe(
      'Xóchitl Ruiz Editada'
    );

    await act(async () => {
      await toggleDrv.current.mutateAsync({ driverId: 'drv-david', nextActive: true });
    });

    cachedDrivers = queryClient.getQueryData<DriverItem[]>(DISPATCH_QUERY_KEYS.drivers)!;
    expect(cachedDrivers.find((d) => d.id === 'drv-david')?.activo).toBe(true);
  });
});
