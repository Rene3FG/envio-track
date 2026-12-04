import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { DispatcherDashboard } from '../pages/DispatcherDashboard';
import { apiClient } from '../api/client';

vi.mock('../api/client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          <DispatcherDashboard />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('DispatcherDashboard (flujos P3 con TanStack Query)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockRejectedValue(new Error('offline'));
    vi.mocked(apiClient.post).mockRejectedValue(new Error('offline'));
    vi.mocked(apiClient.patch).mockRejectedValue(new Error('offline'));
  });

  it('filtra paquetes por búsqueda, estado, chofer y requiere revisión', async () => {
    const user = userEvent.setup({ delay: null });
    renderDashboard();

    expect(screen.getByText('ET-9482')).toBeInTheDocument();
    expect(screen.getByText('ET-3840')).toBeInTheDocument();

    // Filtrar por Requiere Revisión (solo ET-3840)
    await user.click(screen.getByRole('button', { name: /Requiere Revisión/i }));
    expect(screen.getByText('ET-3840')).toBeInTheDocument();
    expect(screen.queryByText('ET-9482')).not.toBeInTheDocument();

    // Quitar filtro de revisión y filtrar por estado y chofer
    await user.click(screen.getByRole('button', { name: /Requiere Revisión/i }));
    const selects = screen.getAllByRole('combobox');
    await user.selectOptions(selects[0], 'ENTREGADO');
    expect(screen.getByText('ET-4219')).toBeInTheDocument();
    expect(screen.queryByText('ET-9482')).not.toBeInTheDocument();

    await user.selectOptions(selects[0], 'ALL');
    await user.selectOptions(selects[1], 'drv-guadalupe');
    expect(screen.getByText('ET-5012')).toBeInTheDocument();
    expect(screen.queryByText('ET-9482')).not.toBeInTheDocument();

    await user.selectOptions(selects[1], 'ALL');
    const searchInput = screen.getByPlaceholderText(/Buscar por guía/i);
    fireEvent.change(searchInput, { target: { value: 'ET-6320' } });

    expect(screen.getByText('ET-6320')).toBeInTheDocument();
    expect(screen.queryByText('ET-9482')).not.toBeInTheDocument();
  });

  it('permite crear, editar, inspeccionar detalle, reasignar y reprogramar paquetes', async () => {
    const user = userEvent.setup({ delay: null });
    renderDashboard();

    // 1. Alta de paquete
    await user.click(screen.getByRole('button', { name: /\+ Nuevo Paquete/i }));
    fireEvent.change(screen.getByPlaceholderText('Lic. Frida Cosijoeza Mendoza'), {
      target: { value: 'Elena Ramírez' },
    });
    fireEvent.change(screen.getByPlaceholderText('Av. Benito Juárez #302, Oaxaca Centro...'), {
      target: { value: 'Calle Independencia #120, Oaxaca Centro' },
    });
    await user.click(screen.getByRole('button', { name: /Crear Guía/i }));

    await waitFor(() => {
      expect(screen.getByText('Elena Ramírez')).toBeInTheDocument();
    });
    expect(screen.getByText(/Tabla de Paquetes \(8\)/i)).toBeInTheDocument();

    // 2. Ver detalle de un paquete y abrir edición desde el detalle
    const detailButtons = screen.getAllByTitle('Ver detalle del paquete');
    await user.click(detailButtons[1]);
    expect(screen.getByText(/Historial de Eventos/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Editar$/i }));
    const addressInput = screen.getByDisplayValue(/Av\. Benito Juárez #302/i);
    fireEvent.change(addressInput, {
      target: { value: 'Av. Benito Juárez #999, Oaxaca Centro' },
    });
    await user.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

    await waitFor(() => {
      expect(screen.getByText(/Av\. Benito Juárez #999, Oaxaca Centro/i)).toBeInTheDocument();
    });

    // 3. Reasignar paquete
    const reassignButtons = screen.getAllByRole('button', { name: /Reasignar|Asignar/i });
    await user.click(reassignButtons[0]);
    expect(screen.getByText(/Reasignar Chofer/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Confirmar/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Reasignar Chofer/i)).not.toBeInTheDocument();
    });

    // 4. Reprogramar paquete fallido
    await user.click(screen.getByRole('button', { name: /Reprogramar/i }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Reprogramar/i })).not.toBeInTheDocument();
    });
  }, 15000);

  it('gestiona choferes: alta, edición, filtros, bloqueo de Terminar turno e inspección de capacidad', async () => {
    const user = userEvent.setup({ delay: null });
    renderDashboard();

    await user.click(screen.getByRole('button', { name: /Gestión de Choferes/i }));

    expect(screen.getByText('Xóchitl Ruiz')).toBeInTheDocument();
    expect(screen.getByText('David Morales')).toBeInTheDocument();

    // Bloqueo al pulsar Terminar en chofer con paquetes activos (Xóchitl)
    const terminarButtons = screen.getAllByRole('button', { name: /Terminar/i });
    await user.click(terminarButtons[0]);
    expect(
      await screen.findByText(/No se puede terminar el turno de Xóchitl Ruiz/i)
    ).toBeInTheDocument();

    // Iniciar turno a David Morales (sin paquetes activos)
    await user.click(screen.getByRole('button', { name: /Iniciar/i }));
    expect(
      await screen.findByText(/David Morales inició turno y ya puede recibir paquetes/i)
    ).toBeInTheDocument();

    // Inspeccionar capacidad, cargar paquete de bodega (ET-6320) y descargarlo
    const inspectButtons = screen.getAllByRole('button', { name: /Inspeccionar Capacidad/i });
    await user.click(inspectButtons[0]);
    expect(screen.getByText(/Capacidad de Carga del Vehículo/i)).toBeInTheDocument();

    const bodegaSelect = screen.getByRole('combobox');
    await user.selectOptions(bodegaSelect, 'pkg-6320');
    await user.click(screen.getByRole('button', { name: /Cargar al Vehículo/i }));

    await waitFor(() => {
      expect(screen.getByText('ET-6320')).toBeInTheDocument();
    });

    const descargarButtons = screen.getAllByRole('button', { name: /Descargar/i });
    await user.click(descargarButtons[0]);
    await user.click(screen.getByRole('button', { name: /Cerrar Ficha/i }));

    // Registrar nuevo chofer
    await user.click(screen.getByRole('button', { name: /Nuevo Chofer/i }));
    fireEvent.change(screen.getByPlaceholderText('Ej. Luis Hernández López'), {
      target: { value: 'Pedro Martínez' },
    });
    fireEvent.change(screen.getByPlaceholderText('chofer@enviotrack.com'), {
      target: { value: 'pedro@enviotrack.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Mínimo 6 caracteres'), {
      target: { value: 'clave1234' },
    });
    await user.click(screen.getByRole('button', { name: /Registrar Chofer/i }));

    await waitFor(() => {
      expect(screen.getByText('Pedro Martínez')).toBeInTheDocument();
    });

    // Editar chofer recién creado
    const editDriverButtons = screen.getAllByRole('button', { name: /^Editar$/i });
    await user.click(editDriverButtons[0]);
    const nameInput = screen.getByDisplayValue('Pedro Martínez');
    fireEvent.change(nameInput, { target: { value: 'Pedro Martínez Oax' } });
    await user.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

    await waitFor(() => {
      expect(screen.getByText('Pedro Martínez Oax')).toBeInTheDocument();
    });

    // Filtrar choferes por texto e inactivos
    const driverSearch = screen.getByPlaceholderText(/Buscar por nombre, correo/i);
    fireEvent.change(driverSearch, { target: { value: 'Pedro' } });
    expect(screen.getByText('Pedro Martínez Oax')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Inactivos/i }));
    expect(screen.getByText(/No se encontraron choferes/i)).toBeInTheDocument();
  }, 15000);

  it('navega entre Dashboard stats, Mapa de Flota & Rutas y Rastreo Público', async () => {
    const user = userEvent.setup({ delay: null });
    renderDashboard();

    // Dashboard /stats
    await user.click(screen.getByRole('button', { name: /Dashboard \/stats/i }));
    expect(screen.getByText(/Cumplimiento SLA Hoy/i)).toBeInTheDocument();

    // Mapa de Flota & Rutas
    await user.click(screen.getByRole('button', { name: /B\. Mapa de Flota & Rutas/i }));
    expect(screen.getByText(/FLOTA EN RUTA/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Camionetas Flota/i }));
    await user.click(screen.getByRole('button', { name: /Paradas Envíos/i }));
    await user.click(screen.getByRole('button', { name: /^Centro$/i }));

    // Rastreo Público
    await user.click(screen.getByRole('button', { name: /C\. Rastreo Público/i }));
    expect(screen.getByText(/Rastrea tu paquete con tu Número de Guía/i)).toBeInTheDocument();

    const guideInput = screen.getByPlaceholderText('ET-9482');
    fireEvent.change(guideInput, { target: { value: 'ET-NO-EXISTE' } });
    await user.click(screen.getByRole('button', { name: /^Rastrear$/i }));
    expect(screen.getByText(/No se encontró la guía ingresada/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ET-4219' }));
    expect(screen.getByText(/Distribuidora d\*\*\*/i)).toBeInTheDocument();
    expect(screen.getByText(/Ver Evidencia Fotográfica y Coordenadas GPS/i)).toBeInTheDocument();
  }, 15000);
});
