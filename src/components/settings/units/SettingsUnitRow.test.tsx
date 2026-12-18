import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsUnitRow } from '@/src/components/settings/units/SettingsUnitRow';
import type { CustomUnit } from '@/src/types/ledger';

describe('SettingsUnitRow', () => {
  it('exibe resumo de equivalência e inicia edição com dados preenchidos', async () => {
    const user = userEvent.setup();
    const setEditingUnitId = vi.fn();
    const setEditUnitCode = vi.fn();
    const unit: CustomUnit = {
      id: 'u1', ownerId: 'o1', code: 'cx', label: 'Caixa',
      conversionQuantity: 12, conversionBaseUnit: 'un', createdAtMs: 1, updatedAtMs: 1,
    };

    render(
      <SettingsUnitRow
        unit={unit} usageCount={3} canEditCatalogs={true}
        isEditingThis={false} isDeletingThis={false} savingUnit={false}
        editUnitCode="" setEditUnitCode={setEditUnitCode} editUnitLabel="" setEditUnitLabel={vi.fn()}
        editUnitConvQty="" setEditUnitConvQty={vi.fn()} editUnitConvBase="" setEditUnitConvBase={vi.fn()}
        editConversionOptions={[]} setEditingUnitId={setEditingUnitId}
        setConfirmDeleteUnitId={vi.fn()} onSaveUnitEdit={vi.fn(async () => undefined)}
        onDeleteUnitConfirm={vi.fn(async () => undefined)} setCatalogFeedback={vi.fn()}
      />
    );

    expect(screen.getByText('1 cx = 12 un')).toBeInTheDocument();
    expect(screen.getByText('3 registros vinculados')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Editar unidade cx' }));
    expect(setEditingUnitId).toHaveBeenCalledWith('u1');
    expect(setEditUnitCode).toHaveBeenCalledWith('cx');
  });
});
