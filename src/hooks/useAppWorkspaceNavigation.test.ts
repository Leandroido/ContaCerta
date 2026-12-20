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

  it('redireciona Master com convites pendentes para equipe e ativa catálogos por workspace', () => {
    sessionStorage.clear();
    const { result, rerender } = renderHook(
      (props: { workspaceReady: boolean; activeWorkspaceId: string | null; membershipsCount: number; pendingInvitesCount: number }) =>
        useAppWorkspaceNavigation({
          hasUser: true,
          workspaceReady: props.workspaceReady,
          activeWorkspaceId: props.activeWorkspaceId,
          isMaster: true,
          membershipsCount: props.membershipsCount,
          pendingInvitesCount: props.pendingInvitesCount,
        }),
      {
        initialProps: {
          workspaceReady: false,
          activeWorkspaceId: null as string | null,
          membershipsCount: 0,
          pendingInvitesCount: 2,
        },
      }
    );

    expect(result.current.activeSection).toBe('overview');

    rerender({ workspaceReady: true, activeWorkspaceId: 'ws_1', membershipsCount: 0, pendingInvitesCount: 2 });
    expect(result.current.activeSection).toBe('team');
    expect(result.current.productionCatalogsEnabled).toBe(false);

    act(() => {
      result.current.enableProductionCatalogs();
      result.current.enableProductionCatalogs();
    });
    expect(result.current.productionCatalogsEnabled).toBe(true);
  });

  it('restaura navegação salva ao montar quando o snapshot é válido', () => {
    sessionStorage.setItem(
      'contacerta:nav:workspace',
      JSON.stringify({
        activeSection: 'customers',
        reportCustomerId: 'c_7',
        lastSaleCustomerId: 'c_8',
        saleModalState: { open: true, customerId: 'c_8' },
        paymentModalState: { open: true, customerId: 'c_7' },
      })
    );

    const { result } = renderHook(() =>
      useAppWorkspaceNavigation({
        hasUser: true,
        workspaceReady: true,
        activeWorkspaceId: 'ws_1',
        isMaster: false,
        membershipsCount: 1,
        pendingInvitesCount: 0,
      })
    );

    expect(result.current.activeSection).toBe('customers');
    expect(result.current.reportCustomerId).toBe('c_7');
    expect(result.current.lastSaleCustomerId).toBe('c_8');
    expect(result.current.saleModalState).toEqual({ open: true, customerId: 'c_8' });
    expect(result.current.paymentModalState).toEqual({ open: true, customerId: 'c_7' });
    sessionStorage.clear();
  });
});
