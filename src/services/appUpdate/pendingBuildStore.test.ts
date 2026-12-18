import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyPendingBuildUpdate,
  dismissPendingBuildUpdate,
  getPendingBuildUpdate,
  setApplyUpdateHandler,
  setPendingBuildUpdate,
  subscribePendingBuildUpdate,
} from './pendingBuildStore';

describe('pendingBuildStore', () => {
  beforeEach(() => {
    dismissPendingBuildUpdate();
    setApplyUpdateHandler(null);
  });

  it('notifica inscritos ao definir e dispensar nova build', () => {
    const listener = vi.fn();
    const unsubscribe = subscribePendingBuildUpdate(listener);

    setPendingBuildUpdate('build-42');
    expect(getPendingBuildUpdate()).toBe('build-42');
    expect(listener).toHaveBeenCalledWith('build-42');

    dismissPendingBuildUpdate();
    expect(getPendingBuildUpdate()).toBeNull();
    expect(listener).toHaveBeenLastCalledWith(null);

    unsubscribe();
    setPendingBuildUpdate('build-43');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('executa o manipulador registrado em applyPendingBuildUpdate', async () => {
    const handler = vi.fn().mockResolvedValue(undefined);
    setApplyUpdateHandler(handler);

    await applyPendingBuildUpdate();
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
