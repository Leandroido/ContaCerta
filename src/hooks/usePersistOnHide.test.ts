import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';

describe('usePersistOnHide', () => {
  it('restaura estado salvo em sessionStorage na montagem e limpa a chave', () => {
    window.sessionStorage.setItem('persist-key', JSON.stringify({ draft: 'oi' }));
    const setState = vi.fn();

    renderHook(() => usePersistOnHide('persist-key', { draft: '' }, setState));

    expect(setState).toHaveBeenCalledWith({ draft: 'oi' });
    expect(window.sessionStorage.getItem('persist-key')).toBeNull();
  });

  it('salva estado ao disparar visibilitychange hidden e permite limpar manualmente', () => {
    const { result } = renderHook(() => usePersistOnHide('persist-hide', { step: 2 }, vi.fn()));

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(window.sessionStorage.getItem('persist-hide')).toBe(JSON.stringify({ step: 2 }));

    act(() => result.current.clearPersisted());
    expect(window.sessionStorage.getItem('persist-hide')).toBeNull();
  });

  it('descarta JSON inválido sem lançar erro', () => {
    window.sessionStorage.setItem('persist-bad', '{invalido');
    const setState = vi.fn();

    expect(() => renderHook(() => usePersistOnHide('persist-bad', {}, setState))).not.toThrow();
    expect(setState).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('persist-bad')).toBeNull();
  });
});
