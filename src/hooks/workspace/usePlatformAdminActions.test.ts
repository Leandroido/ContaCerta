import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const createPlatformAdminRecord = vi.fn();
const updatePlatformAdminRecord = vi.fn();
const deletePlatformAdminRecord = vi.fn();

vi.mock('@/src/services/workspaceService', () => ({
  createPlatformAdminRecord: (...args: unknown[]) => createPlatformAdminRecord(...args),
  updatePlatformAdminRecord: (...args: unknown[]) => updatePlatformAdminRecord(...args),
  deletePlatformAdminRecord: (...args: unknown[]) => deletePlatformAdminRecord(...args),
}));

import { usePlatformAdminActions } from '@/src/hooks/workspace/usePlatformAdminActions';

describe('usePlatformAdminActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('permite gerenciar admins Master apenas quando isBaseMaster é verdadeiro', async () => {
    const { result: blocked } = renderHook(() => usePlatformAdminActions('u_1', false, []));
    await expect(
      blocked.current.createPlatformAdmin({ email: 'a@b.com', label: 'A' })
    ).rejects.toThrow('Apenas o usuário Master principal pode cadastrar administradores Master no banco.');

    createPlatformAdminRecord.mockResolvedValueOnce(undefined);
    updatePlatformAdminRecord.mockResolvedValueOnce(undefined);
    deletePlatformAdminRecord.mockResolvedValueOnce(undefined);

    const { result: allowed } = renderHook(() => usePlatformAdminActions('u_master', true, []));
    await act(async () => {
      await allowed.current.createPlatformAdmin({ email: 'a@b.com', label: 'A' });
      await allowed.current.updatePlatformAdmin('pa_1', { email: 'a@b.com', label: 'B' });
      await allowed.current.deletePlatformAdmin('pa_1');
    });

    expect(createPlatformAdminRecord).toHaveBeenCalled();
    expect(updatePlatformAdminRecord).toHaveBeenCalled();
    expect(deletePlatformAdminRecord).toHaveBeenCalledWith('pa_1');
  });
});
