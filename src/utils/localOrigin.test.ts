import { describe, expect, it } from 'vitest';
import { getLoopbackLocalhostRedirectUrl } from '@/src/utils/localOrigin';

describe('localOrigin', () => {
  it('redireciona IPs de loopback para localhost preservando porta, path, query e hash', () => {
    expect(
      getLoopbackLocalhostRedirectUrl({
        protocol: 'http:',
        hostname: '127.0.0.1',
        port: '3000',
        pathname: '/vendas',
        search: '?tab=lista',
        hash: '#topo',
      })
    ).toBe('http://localhost:3000/vendas?tab=lista#topo');

    expect(
      getLoopbackLocalhostRedirectUrl({
        protocol: 'http:',
        hostname: '::1',
        port: '',
        pathname: '/',
        search: '',
        hash: '',
      })
    ).toBe('http://localhost/');
  });

  it('retorna null para localhost ou domínios públicos', () => {
    expect(
      getLoopbackLocalhostRedirectUrl({
        protocol: 'https:',
        hostname: 'app.contacerta.com',
        port: '',
        pathname: '/',
        search: '',
        hash: '',
      })
    ).toBeNull();
    expect(
      getLoopbackLocalhostRedirectUrl({
        protocol: 'http:',
        hostname: 'localhost',
        port: '3000',
        pathname: '/',
        search: '',
        hash: '',
      })
    ).toBeNull();
  });
});
