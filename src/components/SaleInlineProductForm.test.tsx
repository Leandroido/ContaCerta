import React, { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SaleInlineProductForm } from './SaleInlineProductForm';

vi.mock('@/src/components/UnitSelectWithCreate', () => ({
  UnitSelectWithCreate: ({ value }: { value: string }) => <span>unit:{value}</span>,
}));

vi.mock('@/src/components/CategorySelectWithCreate', () => ({
  CategorySelectWithCreate: ({ value }: { value: string }) => <span>cat:{value}</span>,
}));

describe('SaleInlineProductForm', () => {
  it('renderiza campos e dispara onSave/onCancel corretamente', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => {});
    const onCancel = vi.fn();

    render(
      <SaleInlineProductForm
        nameInputRef={createRef()}
        name="Bolo"
        onNameChange={vi.fn()}
        unit="un"
        onUnitChange={vi.fn()}
        priceText="25,00"
        onPriceTextChange={vi.fn()}
        category="Doces"
        onCategoryChange={vi.fn()}
        sku=""
        onSkuChange={vi.fn()}
        productUnitOptions={[{ value: 'un', label: 'Unidade' }]}
        categoryOptions={['Doces']}
        error={null}
        saving={false}
        onCancel={onCancel}
        onSave={onSave}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Salvar Produto' }));
    expect(onSave).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('envia ao pressionar Enter e propaga alterações de nome, preço e SKU', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => {});
    const onNameChange = vi.fn();
    const onPriceTextChange = vi.fn();
    const onSkuChange = vi.fn();

    render(
      <SaleInlineProductForm
        nameInputRef={createRef()}
        name="Bolo"
        onNameChange={onNameChange}
        unit="un"
        onUnitChange={vi.fn()}
        priceText="25,00"
        onPriceTextChange={onPriceTextChange}
        category="Doces"
        onCategoryChange={vi.fn()}
        sku=""
        onSkuChange={onSkuChange}
        productUnitOptions={[{ value: 'un', label: 'Unidade' }]}
        categoryOptions={['Doces']}
        error={null}
        saving={false}
        onCancel={vi.fn()}
        onSave={onSave}
      />
    );

    await user.type(screen.getByPlaceholderText('Ex.: Café Torrado 500g'), 'x{Enter}');
    expect(onNameChange).toHaveBeenCalled();
    expect(onSave).toHaveBeenCalledTimes(1);

    await user.type(screen.getByPlaceholderText('Ex.: 19,90 ou 0,00'), '1');
    expect(onPriceTextChange).toHaveBeenCalled();

    await user.type(screen.getByPlaceholderText('Opcional'), 'S');
    expect(onSkuChange).toHaveBeenCalled();
  });

  it('exibe erro e desabilita botão durante salvamento', () => {
    render(
      <SaleInlineProductForm
        nameInputRef={createRef()}
        name=""
        onNameChange={vi.fn()}
        unit="un"
        onUnitChange={vi.fn()}
        priceText=""
        onPriceTextChange={vi.fn()}
        category=""
        onCategoryChange={vi.fn()}
        sku=""
        onSkuChange={vi.fn()}
        productUnitOptions={[{ value: 'un', label: 'Unidade' }]}
        categoryOptions={[]}
        error="Preço inválido."
        saving={true}
        onCancel={vi.fn()}
        onSave={vi.fn(async () => {})}
      />
    );

    expect(screen.getByText('Preço inválido.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvando...' })).toBeDisabled();
  });
});
