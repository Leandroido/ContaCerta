import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { IngredientFormState } from '@/src/hooks/useProductsCatalog';
import { IngredientPriceFields } from './IngredientPriceFields';

vi.mock('@/src/components/UnitSelectWithCreate', () => ({
  UnitSelectWithCreate: ({ value }: { value: string }) => <span>unit:{value}</span>,
}));

const ingForm: IngredientFormState = {
  name: 'Chocolate',
  unit: 'kg',
  packageQuantityText: '1',
  packagePriceText: '40,00',
  recordedDate: '2026-03-01',
  notes: '',
};

describe('IngredientPriceFields', () => {
  it('exibe pré-visualização de custo equivalente quando quantidade e preço são válidos', () => {
    render(
      <IngredientPriceFields
        ingForm={ingForm}
        setIngForm={vi.fn()}
        measureUnitOptions={[{ value: 'kg', label: 'Quilo (kg)' }]}
        ingPreviewQty={1}
        ingPreviewPrice={4000}
      />
    );

    expect(screen.getByText('unit:kg')).toBeInTheDocument();
    expect(screen.getByText(/Custo equivalente:/)).toBeInTheDocument();
  });
});
