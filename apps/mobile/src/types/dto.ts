/**
 * Contratos de datos del cliente móvil de EnvíoTrack.
 *
 * Los DTOs se definen localmente porque `packages/shared/` aún no exporta tipos.
 * Cada interfaz indica el archivo del backend Nest del que se deriva.
 *
 * Nota general: Prisma serializa los campos `Date` como cadenas ISO-8601 en las
 * respuestas JSON, por eso aquí se tipan como `string`.
 */

// ---------------------------------------------------------------------------
// Autenticación
// ---------------------------------------------------------------------------

/**
 * Origen: `apps/api/prisma/schema.prisma` (enum `Role`).
 */
export type DriverRole = "ADMIN" | "REPARTIDOR";

/**
 * Origen: `apps/api/src/modules/auth/auth.dto.ts` (interfaz `UserDto`).
 * `creadoEn` viaja como fecha ISO-8601 serializada.
 */
export interface DriverUser {
  id: string;
  nombre: string;
  email: string;
  rol: DriverRole;
  activo: boolean;
  creadoEn: string;
}

/**
 * Origen: `apps/api/src/modules/auth/auth.dto.ts` (interfaz `AuthResponseDto`).
 *
 * El backend NO devuelve `expiresIn`; la vida del access token se controla en
 * el servidor con `env.JWT_EXPIRES_IN`. Tampoco devuelve `tokenType`.
 */
export interface DriverAuthResponse {
  accessToken: string;
  refreshToken: string;
  user: DriverUser;
}

/**
 * Origen: `apps/api/src/modules/auth/auth.dto.ts` (interfaz `RefreshResponseDto`).
 * Se usa al renovar la sesión sin volver a pedir credenciales.
 */
export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}

// ---------------------------------------------------------------------------
// Paquetes / paradas de reparto
// ---------------------------------------------------------------------------

/**
 * Origen: `apps/api/prisma/schema.prisma` (enum `PackageStatus`).
 *
 * Valores exactos del backend. Equivalencias con la nomenclatura genérica:
 * - `REGISTRADO` / `ASIGNADO`  -> pendiente de recoger / asignado
 * - `EN_RUTA`                  -> en tránsito
 * - `ENTREGADO`                -> entregado
 * - `FALLIDO`                  -> no entregado
 *
 * El backend no tiene un estado `CANCELADO` (decisión del equipo 2026-10-30).
 */
export type PackageStatus =
  | "REGISTRADO"
  | "ASIGNADO"
  | "EN_RUTA"
  | "ENTREGADO"
  | "FALLIDO";

/**
 * Estado local de una parada en la app. El backend no expone un estado de
 * parada propio: `DeliveryStop.estado` es el `PackageStatus` del paquete.
 * Este alias existe para que la UI/cola offline pueda hablar de "parada" sin
 * inventar campos en el contrato remoto.
 */
export type StopStatus = PackageStatus;

/**
 * Origen: `apps/api/src/modules/packages/packages.dto.ts`
 * (interfaz `PackageRepartidorDto`, anidada en `PackageDto`).
 */
export interface PackageRepartidor {
  id: string;
  nombre: string;
}

/**
 * Origen: `apps/api/src/modules/packages/packages.dto.ts` (interfaz `PackageDto`).
 * Endpoint: `GET /api/packages/mine/route` (REPARTIDOR) devuelve `PackageDto[]`
 * con los paquetes activos del día, SIN ordenar (el orden lo calcula la app).
 *
 * El backend NO incluye un campo `secuencia` ni un estado de parada; el orden
 * de visita es responsabilidad del cliente (Haversine / 2-opt).
 *
 * `repartidor` existe en el JSON del backend y se incluye aquí como opcional
 * para no romper a los consumidores que no lo necesiten.
 */
export interface DeliveryStop {
  id: string;
  guia: string;
  destinatario: string;
  telefonoDestinatario: string | null;
  direccion: string;
  referencias: string | null;
  lat: number;
  lng: number;
  urgente: boolean;
  estado: PackageStatus;
  repartidor?: PackageRepartidor | null;
  creadoEn: string;
  actualizadoEn: string;
}

/**
 * Origen: `apps/api/prisma/schema.prisma` (enum `EventType`).
 * Los valores coinciden con `PackageEventDto.tipo` y con lo aceptado por
 * `POST /api/sync` (`docs/contrato-api.md`).
 */
export type EventType =
  | "CREADO"
  | "ASIGNADO"
  | "EN_RUTA"
  | "ENTREGADO"
  | "INTENTO_FALLIDO";

/**
 * Origen: `apps/api/src/modules/packages/packages.dto.ts`
 * (interfaz `PackageEventDto`) y `docs/contrato-api.md` líneas 88-96
 * (payload de `POST /api/sync`).
 *
 * Es el contrato que el cliente envía, no la respuesta completa: el backend
 * añade `id`, `userId`, `repartidorId`, `requiereRevision`, `recibidoEn`.
 *
 * El backend NO admite firma digital ni notas libres. `motivo` solo es
 * obligatorio para `INTENTO_FALLIDO`. `fotoUrl` es la ruta devuelta por
 * `POST /api/upload` (p. ej. `/uploads/abc.jpg`), no una URL absoluta.
 */
export interface ProofOfDeliveryPayload {
  clientEventId: string;
  packageId: string;
  tipo: EventType;
  ocurridoEn: string;
  lat: number | null;
  lng: number | null;
  motivo: string | null;
  fotoUrl: string | null;
}

// ---------------------------------------------------------------------------
// Cola offline (solo cliente; no existe en el backend)
// ---------------------------------------------------------------------------

export type SyncEntity = "package" | "delivery_event";
export type SyncAction = "CREATE" | "UPDATE_STATUS";
export type SyncItemStatus = "PENDING" | "IN_FLIGHT" | "SYNCED" | "FAILED";

/**
 * Payload genérico para operaciones que no son eventos de entrega
 * (p. ej. marcar `EN_RUTA` o actualizar datos del paquete).
 */
export type SyncGenericPayload = Record<
  string,
  string | number | boolean | null
>;

/**
 * Definido íntegramente en el cliente: elemento de la cola persistida en
 * AsyncStorage (`@droptrack_pending_sync`). No existe en `apps/api`.
 *
 * `clientEventId` es la clave de idempotencia que el backend usa en `/sync`;
 * se mantiene también a nivel de ítem para poder deduplicar la cola local.
 */
export interface SyncQueueItem {
  id: string;
  entity: SyncEntity;
  action: SyncAction;
  payload: ProofOfDeliveryPayload | SyncGenericPayload;
  clientEventId: string;
  attempts: number;
  status: SyncItemStatus;
  createdAt: string;
  lastError?: string;
}
