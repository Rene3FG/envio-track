import AsyncStorage from '@react-native-async-storage/async-storage';

const ACCESS_TOKEN_KEY = '@droptrack_auth_token';
const REFRESH_TOKEN_KEY = '@droptrack_refresh_token';

const API_URL: string = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
export const API_BASE_URL: string = API_URL;

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  retryOn401?: boolean;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function setToken(token: string | null): Promise<void> {
  if (token === null) {
    await AsyncStorage.removeItem(ACCESS_TOKEN_KEY);
    return;
  }
  await AsyncStorage.setItem(ACCESS_TOKEN_KEY, token);
}

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(ACCESS_TOKEN_KEY);
}

export async function setRefreshToken(token: string | null): Promise<void> {
  if (token === null) {
    await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
    return;
  }
  await AsyncStorage.setItem(REFRESH_TOKEN_KEY, token);
}

export async function getRefreshToken(): Promise<string | null> {
  return AsyncStorage.getItem(REFRESH_TOKEN_KEY);
}

export async function clearTokens(): Promise<void> {
  await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (isRecord(payload) && isRecord(payload.error)) {
    const message = payload.error.message;
    if (typeof message === 'string' && message.trim().length > 0) return message;
  }
  if (isRecord(payload)) {
    const message = payload.message;
    if (typeof message === 'string' && message.trim().length > 0) return message;
  }
  if (typeof payload === 'string' && payload.trim().length > 0) return payload.trim();
  return fallback;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function hasHeader(headers: Record<string, string>, name: string): boolean {
  return Object.keys(headers).some((key) => key.toLowerCase() === name.toLowerCase());
}

export async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return false;

  const response = await fetch(`${API_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) return false;
  const data = (await response.json()) as { accessToken: string; refreshToken: string };
  await setToken(data.accessToken);
  await setRefreshToken(data.refreshToken);
  return true;
}

async function requestOnce<T>(
  path: string,
  options: ApiRequestOptions,
): Promise<{ response: Response; payload: unknown }> {
  const { method = 'GET', body, headers, auth = true } = options;
  const requestHeaders: Record<string, string> = { Accept: 'application/json', ...headers };

  if (auth) {
    const token = await getToken();
    if (token) requestHeaders.Authorization = `Bearer ${token}`;
  }

  const init: RequestInit = { method, headers: requestHeaders };
  if (body !== undefined) {
    if (!hasHeader(requestHeaders, 'Content-Type')) {
      requestHeaders['Content-Type'] = 'application/json';
    }
    init.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_URL}/api${path}`, init);
  const payload = await parseResponseBody(response);
  return { response, payload };
}

export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { auth = true, retryOn401 = true } = options;

  let result: { response: Response; payload: unknown };
  try {
    result = await requestOnce(path, options);
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : 'error de red';
    throw new ApiError(0, `No se pudo conectar: ${reason}`);
  }

  if (result.response.status === 401 && auth && retryOn401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      result = await requestOnce(path, { ...options, retryOn401: false });
    } else {
      await clearTokens();
    }
  }

  if (!result.response.ok) {
    const fallback = result.response.statusText || `HTTP ${result.response.status}`;
    throw new ApiError(result.response.status, extractErrorMessage(result.payload, fallback));
  }

  return result.payload as T;
}

export async function uploadPhoto(localUri: string): Promise<string> {
  const token = await getToken();
  const form = new FormData();
  form.append('foto', {
    uri: localUri,
    name: 'evidencia.jpg',
    type: 'image/jpeg',
  } as unknown as Blob);

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}/api/upload`, { method: 'POST', headers, body: form });
  const payload = await parseResponseBody(response);
  if (!response.ok) {
    throw new ApiError(response.status, extractErrorMessage(payload, 'Error al subir foto'));
  }
  const data = payload as { fotoUrl: string };
  return data.fotoUrl;
}