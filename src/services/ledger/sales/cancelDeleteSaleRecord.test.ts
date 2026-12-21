import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Sale, SaleItem } from '@/src/types/ledger';

const cdMocks = vi.hoisted(() => ({
  updateDoc: vi.fn().mockResolvedValue(undefined),
  commit: vi.fn().mockResolvedValue(undefined),
  del: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') })),
  serverTimestamp: vi.fn(() => '__TS__'),
  updateDoc: cdMocks.updateDoc,
  writeBatch: vi.fn(() => ({
    delete: cdMocks.del,
    commit: cdMocks.commit,
  })),
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { UPDATE: 'update', DELETE: 'delete' },
  handleFirestoreError: vi.fn((err: unknown) => {
    throw err;
  }),
}));

vi.mock('@/src/services/firestoreMappers', () => ({
  commitChunkedOps: vi.fn(async (ops: Array<{ kind: string; ref: unknown }>) => {
    for (const op of ops) {
      if (op.kind === 'delete') cdMocks.del(op.ref);
    }
    await cdMocks.commit();
  }),
}));

import { cancelSaleRecord, deleteSaleWithItemsRecord } from './cancelDeleteSaleRecord';

describe('cancelDeleteSaleRecord', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cdMocks.updateDoc.mockResolvedValue(undefined);
    cdMocks.commit.mockResolvedValue(undefined);
  });

  it('marca status como cancelled em cancelSaleRecord', async () => {
    await cancelSaleRecord('ws-1', 's-1');
    expect(cdMocks.updateDoc).toHaveBeenCalledWith(
      { path: 'workspaces/ws-1/sales/s-1' },
      expect.objectContaining({ status: 'cancelled' })
    );
  });

  it('remove venda e itens vinculados do Firestore e memória local', async () => {
    const sale = { id: 's-1' } as Sale;
    const item1 = { id: 'si-1', saleId: 's-1' } as SaleItem;
    const itemOther = { id: 'si-2', saleId: 's-other' } as SaleItem;

    const sales = new Map([['s-1', sale]]);
    const saleItems = new Map([
      ['si-1', item1],
      ['si-2', itemOther],
    ]);
    const emitSales = vi.fn();
    const emitSaleItems = vi.fn();

    const ctx = {
      workspaceId: 'ws-1',
      maps: { sales, saleItems },
      emitters: { sales: emitSales, saleItems: emitSaleItems },
    } as unknown as LedgerSessionCtx;

    await deleteSaleWithItemsRecord(ctx, 's-1');

    expect(cdMocks.del).toHaveBeenCalledTimes(2);
    expect(sales.has('s-1')).toBe(false);
    expect(saleItems.has('si-1')).toBe(false);
    expect(saleItems.has('si-2')).toBe(true);
    expect(emitSales).toHaveBeenCalledTimes(1);
    expect(emitSaleItems).toHaveBeenCalledTimes(1);
  });

  it('propaga erro quando updateDoc ou batch.commit falham', async () => {
    cdMocks.updateDoc.mockRejectedValueOnce(new Error('Erro ao cancelar'));
    await expect(cancelSaleRecord('ws-1', 's-1')).rejects.toThrow('Erro ao cancelar');

    cdMocks.commit.mockRejectedValueOnce(new Error('Erro ao excluir'));
    const ctx = {
      workspaceId: 'ws-1',
      maps: { sales: new Map(), saleItems: new Map() },
      emitters: { sales: vi.fn(), saleItems: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(deleteSaleWithItemsRecord(ctx, 's-1')).rejects.toThrow('Erro ao excluir');
  });
});
