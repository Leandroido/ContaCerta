import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsCatalogsHeader } from '@/src/components/settings/SettingsCatalogsHeader';

describe('SettingsCatalogsHeader', () => {
  it('troca abas limpando feedback e dispara importação de padrões', async () => {
    const user = userEvent.setup();
    const setCatalogTab = vi.fn();
    const setCatalogFeedback = vi.fn();
    const onImportDefaultCatalogs = vi.fn(async () => undefined);

    render(
      <SettingsCatalogsHeader
        canEditCatalogs={true}
        canInitializeDefaults={true}
        initializingCatalogs={false}
        onImportDefaultCatalogs={onImportDefaultCatalogs}
        catalogTab="categories"
        setCatalogTab={setCatalogTab}
        catalogFeedback={{ type: 'success', text: 'Salvo com sucesso.' }}
        setCatalogFeedback={setCatalogFeedback}
        categoriesCount={2}
        unitsCount={3}
        paymentMethodsCount={4}
      />
    );

    expect(screen.getByText('Salvo com sucesso.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unidades (3)' }));
    expect(setCatalogFeedback).toHaveBeenCalledWith(null);
    expect(setCatalogTab).toHaveBeenCalledWith('units');

    await user.click(screen.getByRole('button', { name: 'Importar padrões para o banco' }));
    expect(onImportDefaultCatalogs).toHaveBeenCalledTimes(1);
  });
});
