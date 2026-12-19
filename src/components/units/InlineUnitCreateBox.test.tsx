import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InlineUnitCreateBox } from './InlineUnitCreateBox';

describe('InlineUnitCreateBox', () => {
  it('renderiza campos de sigla, conversão e dispara callbacks ao clicar em Criar unidade', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => {});
    const onCancel = vi.fn();

    render(
      <InlineUnitCreateBox
        options={[
          { value: 'un', label: 'Unidade (un)' },
          { value: 'dz', label: 'Dúzia (dz)' },
        ]}
        enableConversion={true}
        code="dz"
        onCodeChange={vi.fn()}
        label="Dúzia"
        onLabelChange={vi.fn()}
        conversionQtyText="12"
        onConversionQtyTextChange={vi.fn()}
        conversionBaseUnit="un"
        onConversionBaseUnitChange={vi.fn()}
        normalizedDraftCode="dz"
        saving={false}
        error={null}
        onCancel={onCancel}
        onSave={onSave}
      />
    );

    expect(screen.getByText('1 dz =')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Criar unidade' }));
    expect(onSave).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
