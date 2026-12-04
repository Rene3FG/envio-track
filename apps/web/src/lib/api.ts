const ACCESS = 'envio_access';
const REFRESH = 'envio_refresh';
const USER = 'envio_user';

export interface ApiUser {
  id: string;
  nombre: string;
  email: string;
  rol: 'ADMIN' | 'REPARTIDOR';
  activo: boolean;
}

export function getStoredUser(): ApiUser | null {
  const raw = localStorage.getItem(USER);
  if (!raw) return null;
  return JSON.parse(raw) as ApiUser;
}

export function setSession(access: string, refresh: string, user: ApiUser): void {
  localStorage.setItem(ACCESS, access);
  localStorage.setItem(REFRESH, refresh);
  localStorage.setItem(USER, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
  localStorage.removeItem(USER);
}

function getAccess(): string | null {
  return localStorage.getItem(ACCESS);
}

function getRefresh(): string | null {
  return localStorage.getItem(REFRESH);
}

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    return body.error?.message ?? res.statusText;
  } catch {
    return res.statusText;
  }
}

async function refreshTokens(): Promise<boolean> {
  const rt = getRefresh();
  if (!rt) return false;
  const res = await fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: rt }),
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { accessToken: string; refreshToken: string };
  localStorage.setItem(ACCESS, data.accessToken);
  localStorage.setItem(REFRESH, data.refreshToken);
  return true;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.headers as Record<string, string>),
  };

  if (auth) {
    const token = getAccess();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  if (init.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let res = await fetch(path.startsWith('/api') ? path : `/api${path}`, { ...init, headers });

  if (res.status === 401 && auth) {
    const ok = await refreshTokens();
    if (ok) {
      const token = getAccess();
      if (token) headers.Authorization = `Bearer ${token}`;
      res = await fetch(path.startsWith('/api') ? path : `/api${path}`, { ...init, headers });
    }
  }

  if (!res.ok) throw new Error(await parseError(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}