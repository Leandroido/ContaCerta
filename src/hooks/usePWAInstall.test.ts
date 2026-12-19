import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

describe('usePWAInstall', () => {
  it('captura beforeinstallprompt, executa instalação e responde a appinstalled', async () => {
    const { result } = renderHook(() => usePWAInstall());
    expect(result.current.isInstallable).toBe(false);

    const promptMock = vi.fn(async () => {});
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: promptMock,
      userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
    });

    act(() => {
      window.dispatchEvent(event);
    });
    expect(result.current.isInstallable).toBe(true);

    let accepted = false;
    await act(async () => {
      accepted = await result.current.install();
    });
    expect(accepted).toBe(true);
    expect(promptMock).toHaveBeenCalledTimes(1);
    expect(result.current.isInstalled).toBe(true);
    expect(result.current.isInstallable).toBe(false);
  });

  it('retorna false quando não há prompt disponível', async () => {
    const { result } = renderHook(() => usePWAInstall());
    let ok = true;
    await act(async () => {
      ok = await result.current.install();
    });
    expect(ok).toBe(false);
  });
});
