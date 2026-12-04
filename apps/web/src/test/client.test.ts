import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios, { AxiosHeaders, InternalAxiosRequestConfig } from 'axios';
import { apiClient } from '../api/client';

describe('apiClient interceptors', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('agrega el encabezado Authorization Bearer cuando existe et_access_token', () => {
    localStorage.setItem('et_access_token', 'token-abc-123');

    const handlers = (
      apiClient.interceptors.request as unknown as {
        handlers: Array<{
          fulfilled: (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig;
        }>;
      }
    ).handlers;

    const config: InternalAxiosRequestConfig = {
      headers: new AxiosHeaders(),
    };

    const result = handlers[0].fulfilled(config);
    expect(result.headers.Authorization).toBe('Bearer token-abc-123');
  });

  it('no agrega Authorization cuando no hay token guardado', () => {
    const handlers = (
      apiClient.interceptors.request as unknown as {
        handlers: Array<{
          fulfilled: (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig;
        }>;
      }
    ).handlers;

    const config: InternalAxiosRequestConfig = {
      headers: new AxiosHeaders(),
    };

    const result = handlers[0].fulfilled(config);
    expect(result.headers.Authorization).toBeUndefined();
  });

  it('rota el token ante un 401 usando /api/auth/refresh y reintenta la petición', async () => {
    localStorage.setItem('et_refresh_token', 'refresh-old');

    const postSpy = vi.spyOn(axios, 'post').mockResolvedValueOnce({
      data: {
        accessToken: 'access-new',
        refreshToken: 'refresh-new',
      },
    });

    const adapterSpy = vi.fn().mockResolvedValueOnce({
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: { headers: new AxiosHeaders() },
    });

    const handlers = (
      apiClient.interceptors.response as unknown as {
        handlers: Array<{
          rejected: (err: unknown) => Promise<unknown>;
        }>;
      }
    ).handlers;

    const originalRequest = {
      url: '/packages',
      headers: new AxiosHeaders(),
      adapter: adapterSpy,
    };

    const response = await handlers[0].rejected({
      response: { status: 401 },
      config: originalRequest,
    });

    expect(postSpy).toHaveBeenCalledWith('/api/auth/refresh', {
      refreshToken: 'refresh-old',
    });
    expect(localStorage.getItem('et_access_token')).toBe('access-new');
    expect(localStorage.getItem('et_refresh_token')).toBe('refresh-new');
    expect(response).toEqual(expect.objectContaining({ data: { ok: true }, status: 200 }));
  });

  it('limpia credenciales locales si falla el refresh ante un 401', async () => {
    localStorage.setItem('et_access_token', 'expired-token');
    localStorage.setItem('et_refresh_token', 'revoked-refresh');
    localStorage.setItem('et_user', JSON.stringify({ id: '1' }));

    vi.spyOn(axios, 'post').mockRejectedValueOnce(new Error('invalid refresh'));

    const handlers = (
      apiClient.interceptors.response as unknown as {
        handlers: Array<{
          rejected: (err: unknown) => Promise<unknown>;
        }>;
      }
    ).handlers;

    const errObj = {
      response: { status: 401 },
      config: { url: '/packages', headers: new AxiosHeaders() },
    };

    await expect(handlers[0].rejected(errObj)).rejects.toBe(errObj);
    expect(localStorage.getItem('et_access_token')).toBeNull();
    expect(localStorage.getItem('et_refresh_token')).toBeNull();
    expect(localStorage.getItem('et_user')).toBeNull();
  });
});
