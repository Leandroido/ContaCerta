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
});
