import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiJson, tokenStore } from './client';

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('tokenStore', () => {
  beforeEach(() => tokenStore.clear());

  it('salva e legge access/refresh da localStorage', () => {
    tokenStore.set('a1', 'r1');
    expect(tokenStore.access).toBe('a1');
    expect(tokenStore.refresh).toBe('r1');
    tokenStore.clear();
    expect(tokenStore.access).toBeNull();
  });
});

describe('apiJson', () => {
  beforeEach(() => {
    tokenStore.clear();
    vi.restoreAllMocks();
  });

  it('allega il Bearer token alla richiesta', async () => {
    tokenStore.set('access-1', 'refresh-1');
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await apiJson('/api/auth/me');

    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer access-1');
  });

  it('su 401 fa refresh e riprova con il nuovo token', async () => {
    tokenStore.set('old-access', 'refresh-1');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, {})) // chiamata originale
      .mockResolvedValueOnce(jsonResponse(200, { access: 'new-access' })) // refresh
      .mockResolvedValueOnce(jsonResponse(200, { id: 'u1' })); // retry
    vi.stubGlobal('fetch', fetchMock);

    const data = await apiJson<{ id: string }>('/api/auth/me');

    expect(data.id).toBe('u1');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toEqual({
      refresh: 'refresh-1',
    });
    const retryHeaders = fetchMock.mock.calls[2][1].headers as Headers;
    expect(retryHeaders.get('Authorization')).toBe('Bearer new-access');
    expect(tokenStore.access).toBe('new-access');
  });

  it('se il refresh fallisce butta i token e lancia ApiError', async () => {
    tokenStore.set('old-access', 'bad-refresh');
    const assignMock = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, assign: assignMock },
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, {}))
      .mockResolvedValueOnce(jsonResponse(401, {}));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiJson('/api/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(tokenStore.access).toBeNull();
    expect(assignMock).toHaveBeenCalledWith('/login');
  });
});
