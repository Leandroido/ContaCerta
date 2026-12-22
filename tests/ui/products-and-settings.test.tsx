import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ProductsPage } from '@/src/pages/ProductsPage';
import { SettingsPage } from '@/src/pages/SettingsPage';
import { buildWorkspaceCsvBackup } from '@/src/utils/databaseBackup';
import type { CustomUnit, Ingredient, Product, Workspace } from '@/src/types/ledger';

const workspace: Workspace = {
  id: 'ws_1',
  ownerId: 'u1',
  name: 'Confeitaria Aurora',
  pixKey: '11999990000',
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

const sampleIngredient: Ingredient = {
  id: 'ing_1',
  ownerId: 'u1',
  name: 'Chocolate Nobre',
  unit: 'kg',
  packageQuantity: 1,
  packagePriceCents: 4500,
  notes: 'Distribuidora Sul',
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

const sampleProduct: Product = {
  id: 'prod_1',
  ownerId: 'u1',
  name: 'Brigadeiro Gourmet',
  sku: 'BRI-01',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 600,
  costPriceCents: 200,
  active: true,
  showInSales: true,
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

const customUnits: CustomUnit[] = [
  { id: 'u_un', ownerId: 'u1', code: 'un', label: 'Unidade', createdAtMs: 1, updatedAtMs: 1 },
  { id: 'u_kg', ownerId: 'u1', code: 'kg', label: 'Quilograma', createdAtMs: 1, updatedAtMs: 1 },
];

describe('Fluxos principais de Produtos, Ingredientes e Configurações', () => {
  it('mantém checkbox de histórico marcado por padrão ao editar ingrediente e envia forceLogHistory=true', async () => {
    const user = userEvent.setup();
    const onUpdateIngredient = vi.fn().mockResolvedValue(undefined);

    render(
      <ProductsPage
        loading={false}
        canEdit={true}
        products={[sampleProduct]}
        customUnits={customUnits}
        ingredients={[sampleIngredient]}
        ingredientPriceHistory={[]}
        recipeItems={[]}
        kitItems={[]}
        onSaveProductWithRecipe={vi.fn()}
        onSaveProductWithKit={vi.fn()}
        onToggleActive={vi.fn()}
        onToggleShowInSales={vi.fn()}
        onDeleteProduct={vi.fn()}
        onCreateIngredient={vi.fn()}
        onUpdateIngredient={onUpdateIngredient}
        onDeleteIngredient={vi.fn()}
        onRegisterIngredientsPurchase={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /Ingredientes \(1\)/i }));
    const editButtons = screen.getAllByRole('button', { name: /Editar Chocolate Nobre/i });
    await user.click(editButtons[0]);

    const checkbox = await screen.findByRole('checkbox', {
      name: /Registrar cotação no histórico mesmo se o valor não mudar/i,
    });
    expect(checkbox).toBeChecked();

    await user.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    expect(onUpdateIngredient).toHaveBeenCalledWith(
      'ing_1',
      expect.objectContaining({
        name: 'Chocolate Nobre',
        packagePriceCents: 4500,
      }),
      { forceLogHistory: true }
    );
  });

  it('cadastra unidade com equivalência e bloqueia unidade duplicada em Configurações', async () => {
    const user = userEvent.setup();
    const onCreateCustomUnit = vi.fn().mockResolvedValue({
      id: 'u_dz',
      ownerId: 'u1',
      code: 'dz',
      label: 'Dúzia',
      conversionQuantity: 12,
      conversionBaseUnit: 'un',
      createdAtMs: 1,
      updatedAtMs: 1,
    });

    render(
      <SettingsPage
        isMaster={true}
        activeWorkspace={workspace}
        workspaceLogo={null}
        logoSaving={false}
        onUpdateWorkspaceLogo={vi.fn()}
        activeRole="admin"
        memberships={[
          {
            workspaceId: 'ws_1',
            workspaceName: 'Confeitaria Aurora',
            role: 'admin',
            joinedAtMs: 1000,
          },
        ]}
        products={[sampleProduct]}
        customUnits={customUnits}
        ingredients={[sampleIngredient]}
        customers={[]}
        sales={[]}
        saleItems={[]}
        payments={[]}
        syncingHistory={false}
        hasLargeHistory={false}
        onRefreshHistory={vi.fn()}
        onSelectWorkspace={vi.fn()}
        onCreateWorkspace={vi.fn()}
        onDeleteWorkspace={vi.fn()}
        onUpdateWorkspaceDetails={vi.fn()}
        onCreateCustomUnit={onCreateCustomUnit}
      />
    );

    await user.click(screen.getByRole('button', { name: /Unidades \(2\)/i }));

    await user.type(screen.getByPlaceholderText('Sigla (ex.: dz, bdj, cx)'), 'dz');
    await user.type(screen.getByPlaceholderText('Descrição (ex.: Dúzia, Bandeja, Caixa)'), 'Dúzia');
    await user.type(screen.getByPlaceholderText('Qtd (ex: 12)'), '0');
    await user.click(screen.getByRole('button', { name: /Adicionar Unidade/i }));

    expect(await screen.findByText(/Informe uma quantidade equivalente maior que zero/i)).toBeInTheDocument();
    expect(onCreateCustomUnit).not.toHaveBeenCalled();

    const qtyInput = screen.getByPlaceholderText('Qtd (ex: 12)');
    await user.clear(qtyInput);
    await user.type(qtyInput, '12');

    const baseSelect = screen.getAllByRole('combobox').find((el) => el.innerHTML.includes('Selecione a unidade base'))!;
    await user.selectOptions(baseSelect, 'un');

    await user.click(screen.getByRole('button', { name: /Adicionar Unidade/i }));

    await waitFor(() => {
      expect(onCreateCustomUnit).toHaveBeenCalledWith({
        code: 'dz',
        label: 'Dúzia',
        conversionQuantity: 12,
        conversionBaseUnit: 'un',
      });
    });
  });

  it('pré-visualiza arquivo CSV e importa backup com modo de conflito selecionado', async () => {
    const user = userEvent.setup();
    const onImportWorkspaceBackup = vi.fn().mockResolvedValue({
      importedCount: 2,
      updatedCount: 1,
      skippedCount: 0,
    });

    const csvContent = buildWorkspaceCsvBackup({
      workspace,
      products: [sampleProduct],
      ingredients: [sampleIngredient],
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    });

    render(
      <SettingsPage
        isMaster={true}
        activeWorkspace={workspace}
        workspaceLogo={null}
        logoSaving={false}
        onUpdateWorkspaceLogo={vi.fn()}
        activeRole="admin"
        memberships={[
          {
            workspaceId: 'ws_1',
            workspaceName: 'Confeitaria Aurora',
            role: 'admin',
            joinedAtMs: 1000,
          },
        ]}
        products={[sampleProduct]}
        customUnits={customUnits}
        ingredients={[sampleIngredient]}
        customers={[]}
        sales={[]}
        saleItems={[]}
        payments={[]}
        syncingHistory={false}
        hasLargeHistory={false}
        onRefreshHistory={vi.fn()}
        onSelectWorkspace={vi.fn()}
        onCreateWorkspace={vi.fn()}
        onDeleteWorkspace={vi.fn()}
        onUpdateWorkspaceDetails={vi.fn()}
        onImportWorkspaceBackup={onImportWorkspaceBackup}
      />
    );

    await user.click(screen.getByRole('button', { name: /Importar Backup/i }));
    expect(await screen.findByText('Importar Backup de Empresa')).toBeInTheDocument();

    const fileInput = document.querySelector('input[type="file"][accept*=".csv"][accept*=".json"][accept*=".sql"]') as HTMLInputElement;
    const csvFile = new File([csvContent], 'backup-aurora.csv', { type: 'text/csv' });
    await user.upload(fileInput, csvFile);

    expect(await screen.findByText('backup-aurora.csv')).toBeInTheDocument();
    expect(screen.getByText(/Produtos:/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Atualizar existentes/i }));
    await user.click(screen.getByRole('button', { name: /Confirmar Importação/i }));

    expect(onImportWorkspaceBackup).toHaveBeenCalledWith(
      expect.objectContaining({
        products: expect.arrayContaining([expect.objectContaining({ id: 'prod_1' })]),
        ingredients: expect.arrayContaining([expect.objectContaining({ id: 'ing_1' })]),
      }),
      'update_existing'
    );
    expect(await screen.findByText('Backup importado com sucesso!')).toBeInTheDocument();
  });
});
