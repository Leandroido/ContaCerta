import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSaleInlineProduct } from '@/src/hooks/saleModal/useSaleInlineProduct';

describe('useSaleInlineProduct', () => {
  it('abre formulário limpo e valida preço inválido antes de chamar onCreateProduct', async () => {
    const onCreateProduct = vi.fn().mockResolvedValue('p-new');
    const onProductCreated = vi.fn();
    const onSuccessMessage = vi.fn();

    const { result } = renderHook(() =>
      useSaleInlineProduct({ onCreateProduct, onProductCreated, onSuccessMessage })
    );

    act(() => {
      result.current.openNewProductForm();
    });
    expect(result.current.showNewProductForm).toBe(true);

    act(() => {
      result.current.setNewProductName('Cupcake');
      result.current.setNewProductPriceText('invalido');
    });

    await act(async () => {
      await result.current.handleSaveNewProduct();
    });

    expect(result.current.newProductError).toBe('Informe um preço válido (ex.: 29,90 ou 0,00).');
    expect(onCreateProduct).not.toHaveBeenCalled();
  });

  it('cadastra produto inline com sucesso, notifica callback e fecha formulário', async () => {
    const onCreateProduct = vi.fn().mockResolvedValue('p-new-1');
    const onProductCreated = vi.fn();
    const onSuccessMessage = vi.fn();

    const { result } = renderHook(() =>
      useSaleInlineProduct({ onCreateProduct, onProductCreated, onSuccessMessage })
    );

    act(() => {
      result.current.openNewProductForm();
      result.current.setNewProductName('  Cupcake  ');
      result.current.setNewProductPriceText('12,50');
    });

    await act(async () => {
      await result.current.handleSaveNewProduct();
    });

    expect(onCreateProduct).toHaveBeenCalledWith({
      name: 'Cupcake',
      sku: '',
      category: 'Geral',
      unit: 'un',
      unitPriceCents: 1250,
      active: true,
      showInSales: true,
    });
    expect(onProductCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 'p-new-1', name: 'Cupcake' }));
    expect(onSuccessMessage).toHaveBeenCalledWith(
      'Produto "Cupcake" cadastrado e adicionado aos itens da venda.'
    );
    expect(result.current.showNewProductForm).toBe(false);
    expect(result.current.savingNewProduct).toBe(false);
  });

  it('trata erro de Error e erro genérico ao cadastrar produto inline', async () => {
    const onCreateProduct = vi.fn().mockRejectedValueOnce(new Error('Falha ao salvar'));
    const { result } = renderHook(() =>
      useSaleInlineProduct({
        onCreateProduct,
        onProductCreated: vi.fn(),
        onSuccessMessage: vi.fn(),
      })
    );

    act(() => {
      result.current.openNewProductForm();
      result.current.setNewProductName('Pudim');
      result.current.setNewProductPriceText('10,00');
    });

    await act(async () => {
      await result.current.handleSaveNewProduct();
    });
    expect(result.current.newProductError).toBe('Falha ao salvar');

    onCreateProduct.mockRejectedValueOnce('erro-bruto');
    await act(async () => {
      await result.current.handleSaveNewProduct();
    });
    expect(result.current.newProductError).toBe('Erro ao cadastrar produto.');
  });
});
