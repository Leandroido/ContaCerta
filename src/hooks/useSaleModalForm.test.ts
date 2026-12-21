import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSaleModalForm } from '@/src/hooks/useSaleModalForm';

describe('useSaleModalForm', () => {
  it('compõe catálogo, seleção de cliente, totais e fechamento limpo', () => {
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useSaleModalForm({
        open: true,
        onClose,
        balances: [],
        products: [],
        onCreateSale: vi.fn(async () => 's1'),
      })
    );

    expect(result.current.isEditing).toBe(false);
    expect(result.current.isCashSale).toBe(false);
    expect(result.current.totalCents).toBe(0);

    act(() => result.current.setSaleType('cash'));
    expect(result.current.isCashSale).toBe(true);

    act(() => result.current.handleClose());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('integra cadastro inline de cliente/produto, seleção de cliente e reset consecutivo', async () => {
    const onCreateCustomer = vi.fn(async () => 'cust_new');
    const onCreateProduct = vi.fn(async () => 'prod_new');
    const onCreateSale = vi.fn(async () => 'sale_1');

    const { result } = renderHook(() =>
      useSaleModalForm({
        open: true,
        onClose: vi.fn(),
        balances: [],
        products: [],
        onCreateSale,
        onCreateCustomer,
        onCreateProduct,
      })
    );

    // Submeter sem cliente selecionado deve apontar erro e manter modal aberto
    await act(async () => {
      await result.current.submitSale(false);
    });
    expect(result.current.error).toContain('selecione um cliente');

    // Cadastro inline de cliente seleciona automaticamente e fecha formulário inline
    act(() => {
      result.current.openNewCustomerForm('Ana');
    });
    expect(result.current.showNewCustomerForm).toBe(true);

    await act(async () => {
      await result.current.handleSaveNewCustomer();
    });
    expect(onCreateCustomer).toHaveBeenCalledTimes(1);
    expect(result.current.customerId).toBe('cust_new');
    expect(result.current.showNewCustomerForm).toBe(false);

    // Cadastro inline de produto adiciona linha e seleciona o produto
    act(() => {
      result.current.openNewProductForm();
      result.current.setNewProductName('Bolo');
      result.current.setNewProductPriceText('45,00');
    });
    await act(async () => {
      await result.current.handleSaveNewProduct();
    });
    expect(onCreateProduct).toHaveBeenCalledTimes(1);
    expect(result.current.totalCents).toBe(4500);

    // Lançamento consecutivo mantém cliente selecionado e limpa linhas
    await act(async () => {
      await result.current.submitSale(true);
    });
    expect(onCreateSale).toHaveBeenCalledTimes(1);
    expect(result.current.consecutiveSuccess).toContain('Ana');
    expect(result.current.customerId).toBe('cust_new');

    // selectCustomer fecha o formulário inline se estiver aberto
    act(() => {
      result.current.openNewCustomerForm('Outro');
      result.current.selectCustomer(result.current.selectedSummary!);
    });
    expect(result.current.showNewCustomerForm).toBe(false);
  });
});
