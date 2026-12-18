import { describe, expect, it } from 'vitest';
import { getLoopbackLocalhostRedirectUrl } from '@/src/utils/localOrigin';

describe('getLoopbackLocalhostRedirectUrl', () => {
  it('converte 127.0.0.1 para localhost preservando porta, caminho, query e hash', () => {
    const result = getLoopbackLocalhostRedirectUrl({
      protocol: 'http:',
      hostname: '127.0.0.1',
      port: '3000',
      pathname: '/vendas',
      search: '?invite=abc123',
      hash: '#topo',
    });

    expect(result).toBe('http://localhost:3000/vendas?invite=abc123#topo');
  });

  it('converte loopback IPv6 (::1 e [::1]) para localhost', () => {
    expect(
      getLoopbackLocalhostRedirectUrl({
        protocol: 'http:',
        hostname: '[::1]',
        port: '3000',
        pathname: '/',
        search: '',
        hash: '',
      })
    ).toBe('http://localhost:3000/');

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

  it('retorna null quando já está em localhost, domínio de nuvem ou IP de rede', () => {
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

    expect(
      getLoopbackLocalhostRedirectUrl({
        protocol: 'https:',
        hostname: 'ais-dev-example.us-east1.run.app',
        port: '',
        pathname: '/',
        search: '',
        hash: '',
      })
    ).toBeNull();

    expect(
      getLoopbackLocalhostRedirectUrl({
        protocol: 'http:',
        hostname: '192.168.1.25',
        port: '3000',
        pathname: '/',
        search: '',
        hash: '',
      })
    ).toBeNull();
  });
});
