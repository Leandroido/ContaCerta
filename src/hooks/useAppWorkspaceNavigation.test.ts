import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppWorkspaceNavigation } from '@/src/hooks/useAppWorkspaceNavigation';

describe('useAppWorkspaceNavigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it('redireciona Master sem empresas e alterna seções preservando cliente do extrato', () => {
    const { result, rerender } = renderHook(
      (props: { membershipsCount: number; pendingInvitesCount: number }) =>
        useAppWorkspaceNavigation({
          hasUser: true,
          workspaceReady: true,
          activeWorkspaceId: null,
          isMaster: true,
          membershipsCount: props.membershipsCount,
          pendingInvitesCount: props.pendingInvitesCount,
        }),
      { initialProps: { membershipsCount: 0, pendingInvitesCount: 0 } }
    );

    expect(result.current.activeSection).toBe('settings');
    expect(result.current.productionCatalogsEnabled).toBe(true);

    rerender({ membershipsCount: 1, pendingInvitesCount: 1 });

    act(() => {
      result.current.openReportForCustomer('c_1');
    });
    expect(result.current.reportCustomerId).toBe('c_1');
    expect(result.current.activeSection).toBe('report');
    expect(result.current.productionCatalogsEnabled).toBe(false);
    expect(window.scrollTo).toHaveBeenCalled();
  });
});
