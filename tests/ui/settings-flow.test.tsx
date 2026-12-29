import type React from 'react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CategorySelectWithCreate } from '@/src/components/CategorySelectWithCreate';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import { SettingsPage } from '@/src/pages/SettingsPage';
import { resizeLogoFileToDataUrl } from '@/src/services/logoService';
import { triggerBlobDownload } from '@/src/services/reportExportService';
import { clearLocalErrorLogs, readLocalErrorLogs, subscribeLocalErrorLogs } from '@/src/services/errorLogService';
import type {
  AppErrorLogEntry,
  CustomUnit,
  Product,
  ProductCategory,
  UserMembership,
  Workspace,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';
import type { SettingsPageProps } from '@/src/types/settingsPage';

vi.mock('@/src/services/logoService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/src/services/logoService')>();
  return {
    ...actual,
    resizeLogoFileToDataUrl: vi.fn(),
  };
});

vi.mock('@/src/services/reportExportService', () => ({
  triggerBlobDownload: vi.fn(),
}));

vi.mock('@/src/services/errorLogService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/src/services/errorLogService')>();
  return {
    ...actual,
    readLocalErrorLogs: vi.fn(() => []),
    clearLocalErrorLogs: vi.fn(),
    subscribeLocalErrorLogs: vi.fn(() => () => {}),
  };
});

const mockedResizeLogo = vi.mocked(resizeLogoFileToDataUrl);
const mockedTriggerDownload = vi.mocked(triggerBlobDownload);
const mockedReadLocalLogs = vi.mocked(readLocalErrorLogs);
const mockedClearLocalLogs = vi.mocked(clearLocalErrorLogs);
const mockedSubscribeLocalLogs = vi.mocked(subscribeLocalErrorLogs);

const WORKSPACE_ID = 'ws-1';
const OWNER_ID = 'owner-1';

const WORKSPACE: Workspace = {
  id: WORKSPACE_ID,
  name: 'Padaria Sol',
  pixKey: '11999999999',
  ownerId: OWNER_ID,
  createdAtMs: 1700000000000,
  updatedAtMs: 1700000000000,
};

const MEMBERSHIPS: UserMembership[] = [
  { workspaceId: WORKSPACE_ID, workspaceName: 'Padaria Sol', role: 'admin', joinedAtMs: 1700000000000 },
  { workspaceId: 'ws-2', workspaceName: 'Confeitaria Lua', role: 'admin', joinedAtMs: 1700000000000 },
];

const CATEGORY_BOLOS: ProductCategory = {
  id: 'cat-1',
  ownerId: OWNER_ID,
  name: 'Bolos',
  createdAtMs: 1700000000000,
  updatedAtMs: 1700000000000,
};

const UNIT_DZ: CustomUnit = {
  id: 'unit-1',
  ownerId: OWNER_ID,
  code: 'dz',
  label: 'Dúzia',
  conversionQuantity: 12,
  conversionBaseUnit: 'un',
  createdAtMs: 1700000000000,
  updatedAtMs: 1700000000000,
};

const PM_PIX: WorkspacePaymentMethod = {
  id: 'pm-1',
  ownerId: OWNER_ID,
  code: 'pix',
  label: 'Pix',
  active: true,
  createdAtMs: 1700000000000,
  updatedAtMs: 1700000000000,
};

const SAMPLE_PRODUCT: Product = {
  id: 'prod-1',
  ownerId: OWNER_ID,
  name: 'Bolo de Cenoura',
  sku: 'BOL-01',
  category: 'Bolos',
  unit: 'dz',
  unitPriceCents: 2500,
  active: true,
  createdAtMs: 1700000000000,
  updatedAtMs: 1700000000000,
};

const CLOUD_LOGS: AppErrorLogEntry[] = [
  {
    id: 'err-1',
    ownerId: OWNER_ID,
    origin: 'cloud',
    source: 'firestore',
    message: 'Falha ao gravar venda',
    path: '/vendas',
    operation: 'createSale',
    userEmail: 'ana@padaria.com',
    details: 'permission-denied: regras bloquearam escrita',
    buildId: 'build-1',
    workspaceId: WORKSPACE_ID,
    createdAtMs: 1700000100000,
  },
  {
    id: 'err-2',
    ownerId: OWNER_ID,
    origin: 'local',
    source: 'runtime',
    message: 'Timeout de rede',
    path: '/configuracoes',
    operation: 'sync',
    userEmail: 'master@padaria.com',
    details: '',
    buildId: 'build-1',
    workspaceId: WORKSPACE_ID,
    createdAtMs: 1700000200000,
  },
];

function createBaseProps(overrides: Partial<SettingsPageProps> = {}): SettingsPageProps {
  return {
    currentUserEmail: 'master@padaria.com',
    isMaster: true,
    activeWorkspace: WORKSPACE,
    workspaceLogo: null,
    logoSaving: false,
    onUpdateWorkspaceLogo: vi.fn(async () => {}),
    activeRole: 'admin',
    memberships: MEMBERSHIPS,
    products: [SAMPLE_PRODUCT],
    categories: [CATEGORY_BOLOS],
    customUnits: [UNIT_DZ],
    paymentMethods: [PM_PIX],
    ingredients: [],
    ingredientPriceHistory: [],
    recipeItems: [],
    kitItems: [],
    customers: [],
    sales: [],
    saleItems: [],
    payments: [
      {
        id: 'pay-1',
        ownerId: OWNER_ID,
        customerId: 'cust-1',
        amountCents: 2500,
        paymentDate: '2026-01-10',
        method: 'pix',
        notes: '',
        createdAtMs: 1700000000000,
      },
    ],
    syncingHistory: false,
    hasLargeHistory: false,
    onRefreshHistory: vi.fn(async () => {}),
    onCreateCategory: vi.fn(async (input) => ({
      id: 'cat-new',
      ownerId: OWNER_ID,
      name: input.name,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    })),
    onUpdateCategory: vi.fn(async () => {}),
    onDeleteCategory: vi.fn(async () => {}),
    onCreateCustomUnit: vi.fn(async (input) => ({
      id: 'unit-new',
      ownerId: OWNER_ID,
      code: input.code,
      label: input.label,
      ...(input.conversionQuantity !== undefined ? { conversionQuantity: input.conversionQuantity } : {}),
      ...(input.conversionBaseUnit ? { conversionBaseUnit: input.conversionBaseUnit } : {}),
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    })),
    onUpdateCustomUnit: vi.fn(async () => {}),
    onDeleteCustomUnit: vi.fn(async () => {}),
    onCreatePaymentMethod: vi.fn(async (input) => ({
      id: 'pm-new',
      ownerId: OWNER_ID,
      code: input.code,
      label: input.label,
      active: input.active,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    })),
    onUpdatePaymentMethod: vi.fn(async () => {}),
    onDeletePaymentMethod: vi.fn(async () => {}),
    onInitializeDefaultCatalogs: vi.fn(async () => ({
      addedCategories: 2,
      addedUnits: 1,
      addedPaymentMethods: 3,
    })),
    onSelectWorkspace: vi.fn(),
    onCreateWorkspace: vi.fn(async () => 'ws-new'),
    onDeleteWorkspace: vi.fn(async () => {}),
    onUpdateWorkspaceDetails: vi.fn(async () => {}),
    cloudErrorLogs: [],
    onClearCloudErrorLogs: vi.fn(async () => {}),
    onLoadOlderHistory: vi.fn(async () => {}),
    onLoadIngredientPriceHistory: vi.fn(async () => {}),
    onImportWorkspaceBackup: vi.fn(async () => ({
      importedCount: 1,
      updatedCount: 0,
      skippedCount: 0,
    })),
    ...overrides,
  };
}

function mockClipboardWrite(impl: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(impl) },
  });
}

describe('Fluxo de Configurações, Catálogos, Backup e Workspaces', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mockedReadLocalLogs.mockReturnValue([]);
    mockedSubscribeLocalLogs.mockReturnValue(() => {});
    mockClipboardWrite(async () => {});
  });

  it('exibe estado vazio quando não há empresa ativa e respeita permissões master/viewer', () => {
    const { rerender } = render(<SettingsPage {...createBaseProps({ activeWorkspace: null, isMaster: true })} />);
    expect(screen.getByText('Nenhuma empresa selecionada no momento')).toBeInTheDocument();
    expect(screen.getByText(/Use o formulário acima para criar uma empresa/)).toBeInTheDocument();
    expect(screen.getByText('Empresas da Plataforma (Master)')).toBeInTheDocument();
    expect(screen.queryByText('Cadastros Auxiliares no Banco de Dados')).not.toBeInTheDocument();
    expect(screen.getByText(/ocorridas neste dispositivo/)).toBeInTheDocument();

    rerender(<SettingsPage {...createBaseProps({ isMaster: false, activeRole: 'viewer' })} />);
    expect(screen.queryByText('Empresas da Plataforma (Master)')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Padaria Sol')).toBeDisabled();
    expect(screen.getByDisplayValue('11999999999')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Salvar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Importar Backup' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar categoria/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir categoria/i })).not.toBeInTheDocument();
  });

  it('gerencia empresas no painel Master (criar, trocar, excluir em duas etapas) e trata erros', async () => {
    const user = userEvent.setup();
    const onCreateWorkspace = vi
      .fn<(name: string, pixKey?: string) => Promise<string>>()
      .mockRejectedValueOnce(new Error('Limite atingido'))
      .mockRejectedValueOnce('falha não tipada')
      .mockResolvedValueOnce('ws-3');
    const onDeleteWorkspace = vi
      .fn<(workspaceId: string) => Promise<void>>()
      .mockRejectedValueOnce(new Error('Empresa protegida'))
      .mockRejectedValueOnce('erro opaco')
      .mockResolvedValueOnce(undefined);
    const onSelectWorkspace = vi.fn();

    render(
      <SettingsPage
        {...createBaseProps({ onCreateWorkspace, onDeleteWorkspace, onSelectWorkspace })}
      />
    );

    const nameInput = screen.getByPlaceholderText('Nome da empresa (ex.: Empório Bom Preço)');
    const pixInput = screen.getByPlaceholderText('Chave Pix (opcional)');
    await user.type(nameInput, 'Empório Norte');
    await user.type(pixInput, 'pix@norte.com');

    await user.click(screen.getByRole('button', { name: 'Criar Empresa' }));
    expect(await screen.findByText('Limite atingido')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Criar Empresa' }));
    expect(await screen.findByText('Não foi possível criar a empresa.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Criar Empresa' }));
    expect(await screen.findByText('Empresa "Empório Norte" criada e selecionada.')).toBeInTheDocument();
    expect(nameInput).toHaveValue('');
    expect(pixInput).toHaveValue('');

    // Troca via select e via botão Abrir
    await user.selectOptions(screen.getByDisplayValue('Padaria Sol (Administrador)'), 'ws-2');
    expect(onSelectWorkspace).toHaveBeenCalledWith('ws-2');
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(onSelectWorkspace).toHaveBeenCalledTimes(2);

    // Exclusão em duas etapas: cancelar e depois falhas + sucesso
    await user.click(screen.getByRole('button', { name: 'Excluir empresa Confeitaria Lua' }));
    expect(screen.getByText('Apagar todos os dados?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByText('Apagar todos os dados?')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir empresa Confeitaria Lua' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Empresa protegida')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Não foi possível excluir a empresa.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Empresa "Confeitaria Lua" excluída permanentemente.')).toBeInTheDocument();
    expect(onDeleteWorkspace).toHaveBeenCalledWith('ws-2');
  });

  it('edita dados da empresa ativa e envia/remove logotipo com tratamento de erro', async () => {
    const user = userEvent.setup();
    const onUpdateWorkspaceDetails = vi
      .fn<(name: string, pixKey: string) => Promise<void>>()
      .mockRejectedValueOnce(new Error('Nome inválido'))
      .mockRejectedValueOnce('erro')
      .mockResolvedValueOnce(undefined);
    const onUpdateWorkspaceLogo = vi
      .fn<(dataUrl: string | null) => Promise<void>>()
      .mockRejectedValueOnce(new Error('Falha ao salvar logo'))
      .mockRejectedValueOnce('erro')
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('Falha ao remover logo'))
      .mockRejectedValueOnce('erro')
      .mockResolvedValueOnce(undefined);
    mockedResizeLogo.mockResolvedValue('data:image/webp;base64,abc');

    const { container, rerender } = render(
      <SettingsPage
        {...createBaseProps({ onUpdateWorkspaceDetails, onUpdateWorkspaceLogo, workspaceLogo: null })}
      />
    );

    expect(screen.getByText('PS')).toBeInTheDocument();
    const nameInput = screen.getByDisplayValue('Padaria Sol');
    await user.clear(nameInput);
    await user.type(nameInput, 'Padaria Central');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Nome inválido')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Erro ao atualizar dados da empresa.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Dados da empresa atualizados.')).toBeInTheDocument();

    // Upload vazio não dispara atualização
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [] } });
    expect(mockedResizeLogo).not.toHaveBeenCalled();

    const logoFile = new File(['img'], 'logo.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [logoFile] } });
    expect(await screen.findByText('Falha ao salvar logo')).toBeInTheDocument();
    fireEvent.change(fileInput, { target: { files: [logoFile] } });
    expect(await screen.findByText('Não foi possível carregar ou salvar a imagem.')).toBeInTheDocument();
    fireEvent.change(fileInput, { target: { files: [logoFile] } });
    expect(await screen.findByText('Logo salvo na nuvem e sincronizado com a equipe.')).toBeInTheDocument();

    rerender(
      <SettingsPage
        {...createBaseProps({
          onUpdateWorkspaceDetails,
          onUpdateWorkspaceLogo,
          workspaceLogo: 'data:image/webp;base64,abc',
        })}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Remover' }));
    expect(await screen.findByText('Falha ao remover logo')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remover' }));
    expect(await screen.findByText('Não foi possível remover o logotipo.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remover' }));
    expect(await screen.findByText('Logo removido da nuvem.')).toBeInTheDocument();
  });

  it('importa cadastros padrão e executa CRUD completo de Categorias, Unidades e Formas de Pagamento', async () => {
    const user = userEvent.setup();
    const onInitializeDefaultCatalogs = vi
      .fn()
      .mockResolvedValueOnce({ addedCategories: 2, addedUnits: 1, addedPaymentMethods: 3 })
      .mockResolvedValueOnce({ addedCategories: 0, addedUnits: 0, addedPaymentMethods: 0 })
      .mockRejectedValueOnce(new Error('Falha ao importar padrões'));
    const onCreateCategory = vi
      .fn()
      .mockRejectedValueOnce('erro')
      .mockResolvedValueOnce({ id: 'cat-2', ownerId: OWNER_ID, name: 'Salgados', createdAtMs: 1, updatedAtMs: 1 });
    const onUpdateCategory = vi.fn().mockRejectedValueOnce(new Error('Categoria duplicada')).mockResolvedValueOnce(undefined);
    const onDeleteCategory = vi.fn().mockResolvedValueOnce(undefined);
    const onCreateCustomUnit = vi.fn().mockResolvedValueOnce({
      id: 'unit-2', ownerId: OWNER_ID, code: 'cx', label: 'Caixa', createdAtMs: 1, updatedAtMs: 1,
    });
    const onUpdateCustomUnit = vi.fn().mockRejectedValueOnce('erro').mockResolvedValueOnce(undefined);
    const onDeleteCustomUnit = vi.fn().mockResolvedValueOnce(undefined);
    const onCreatePaymentMethod = vi.fn(async (input) => ({
      id: 'pm-2', ownerId: OWNER_ID, ...input, createdAtMs: 1, updatedAtMs: 1,
    }));
    const onUpdatePaymentMethod = vi.fn().mockResolvedValueOnce(undefined);
    const onDeletePaymentMethod = vi.fn().mockResolvedValueOnce(undefined);

    render(
      <SettingsPage
        {...createBaseProps({
          onInitializeDefaultCatalogs,
          onCreateCategory,
          onUpdateCategory,
          onDeleteCategory,
          onCreateCustomUnit,
          onUpdateCustomUnit,
          onDeleteCustomUnit,
          onCreatePaymentMethod,
          onUpdatePaymentMethod,
          onDeletePaymentMethod,
        })}
      />
    );

    // Importar padrões
    const importDefaultsBtn = screen.getByRole('button', { name: 'Importar padrões para o banco' });
    await user.click(importDefaultsBtn);
    expect(
      await screen.findByText(/Importado para o banco: 2 categoria\(s\), 1 unidade\(s\) e 3 forma\(s\)/)
    ).toBeInTheDocument();
    await user.click(importDefaultsBtn);
    expect(await screen.findByText(/Todos os cadastros padrão/)).toBeInTheDocument();
    await user.click(importDefaultsBtn);
    expect(await screen.findByText('Falha ao importar padrões')).toBeInTheDocument();

    // Categorias: uso, erro genérico, criação, edição e exclusão
    expect(screen.getByText('1 produto vinculado')).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText('Nova categoria (ex.: Confeitaria, Bebidas)'), 'Salgados');
    await user.click(screen.getByRole('button', { name: 'Adicionar Categoria' }));
    expect(await screen.findByText('Erro ao salvar categoria.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Adicionar Categoria' }));
    expect(await screen.findByText('Categoria "Salgados" salva no banco.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Editar categoria Bolos' }));
    const editCatInput = screen.getByDisplayValue('Bolos');
    const editCatRow = editCatInput.closest('div.p-3') as HTMLElement;
    await user.clear(editCatInput);
    await user.type(editCatInput, 'Bolos Especiais');
    await user.click(within(editCatRow).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Categoria duplicada')).toBeInTheDocument();
    await user.click(within(editCatRow).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText(/Categoria atualizada/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir categoria Bolos' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Excluir categoria Bolos' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Categoria excluída do banco de dados.')).toBeInTheDocument();

    // Unidades: troca de aba limpa feedback
    await user.click(screen.getByRole('button', { name: 'Unidades (1)' }));
    expect(screen.queryByText('Categoria excluída do banco de dados.')).not.toBeInTheDocument();

    const codeInput = screen.getByPlaceholderText('Sigla (ex.: dz, bdj, cx)');
    await user.type(codeInput, 'cx');
    await user.type(screen.getByPlaceholderText('Descrição (ex.: Dúzia, Bandeja, Caixa)'), 'Caixa');
    await user.click(screen.getByRole('button', { name: 'Adicionar Unidade' }));
    expect(await screen.findByText('Unidade "cx" cadastrada no banco.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Editar unidade dz' }));
    // Verifica que a própria sigla não aparece como opção de conversão
    const editUnitRow = screen.getByDisplayValue('dz').closest('div.p-3') as HTMLElement;
    const editSelect = within(editUnitRow).getByRole('combobox');
    expect(within(editSelect).queryByRole('option', { name: /Dúzia/ })).not.toBeInTheDocument();
    await user.click(within(editUnitRow).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Erro ao atualizar unidade.')).toBeInTheDocument();
    await user.click(within(editUnitRow).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Unidade atualizada no banco de dados.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir unidade dz' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Unidade excluída do banco de dados.')).toBeInTheDocument();

    // Formas de Pagamento: auto código, código explícito + inativa, código bloqueado quando em uso
    await user.click(screen.getByRole('button', { name: 'Formas de Pagamento (1)' }));
    expect(screen.getByText('1 pagamento registrado')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Nome exibido (ex.: Cartão de Débito)'), 'Pix Instantâneo');
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onCreatePaymentMethod).toHaveBeenCalledWith({
      label: 'Pix Instantâneo',
      code: 'pix_instantaneo',
      active: true,
    });
    expect(await screen.findByText('Forma de pagamento "Pix Instantâneo" salva no banco.')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Nome exibido (ex.: Cartão de Débito)'), 'Vale Alimentação');
    await user.type(screen.getByPlaceholderText('Código (auto se vazio)'), 'va');
    await user.click(screen.getByLabelText('Ativa'));
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onCreatePaymentMethod).toHaveBeenLastCalledWith({
      label: 'Vale Alimentação',
      code: 'va',
      active: false,
    });

    await user.click(screen.getByRole('button', { name: 'Editar forma de pagamento Pix' }));
    const editPmCodeInput = screen.getByDisplayValue('pix');
    const editPmRow = editPmCodeInput.closest('div.p-3') as HTMLElement;
    expect(editPmCodeInput).toBeDisabled();
    await user.click(within(editPmRow).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Forma de pagamento atualizada.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir forma de pagamento Pix' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Forma de pagamento excluída do banco.')).toBeInTheDocument();
  });

  it('exporta CSV/JSON/SQL, sincroniza histórico e importa backup JSON com tratamento de erro', async () => {
    const user = userEvent.setup();
    const onLoadIngredientPriceHistory = vi.fn().mockRejectedValueOnce(new Error('offline'));
    const onRefreshHistory = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('Falha de rede'));
    const onLoadOlderHistory = vi.fn(async () => {});
    const onImportWorkspaceBackup = vi
      .fn()
      .mockRejectedValueOnce(new Error('Quota excedida'))
      .mockResolvedValueOnce({ importedCount: 2, updatedCount: 0, skippedCount: 1 });

    render(
      <SettingsPage
        {...createBaseProps({
          hasLargeHistory: true,
          hasTruncatedHistory: true,
          onLoadOlderHistory,
          onRefreshHistory,
          onLoadIngredientPriceHistory,
          onImportWorkspaceBackup,
        })}
      />
    );

    expect(screen.getByText(/Modo de histórico grande ativo/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Carregar registros antigos' }));
    expect(onLoadOlderHistory).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Atualizar histórico' }));
    expect(await screen.findByText('Histórico completo sincronizado com a nuvem.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Atualizar histórico' }));
    expect(await screen.findByText('Falha de rede')).toBeInTheDocument();

    // Exportações toleram falha ao carregar histórico de preços
    await user.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    expect(await screen.findByText('Backup CSV gerado com sucesso.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Exportar JSON' }));
    expect(await screen.findByText('Backup JSON gerado com sucesso.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Exportar SQL' }));
    expect(await screen.findByText('Backup SQL gerado com sucesso.')).toBeInTheDocument();
    expect(mockedTriggerDownload).toHaveBeenCalledTimes(3);

    // Importação de backup: arquivo vazio -> erro -> JSON válido com skip_existing
    await user.click(screen.getByRole('button', { name: 'Importar Backup' }));
    expect(await screen.findByText('Importar Backup de Empresa')).toBeInTheDocument();

    const modalInput = screen
      .getByText('Selecionar Arquivo de Backup')
      .closest('label')!
      .querySelector('input[type="file"]') as HTMLInputElement;

    const emptyFile = new File(['{}'], 'vazio.json', { type: 'application/json' });
    Object.defineProperty(emptyFile, 'text', { value: async () => '{}' });
    fireEvent.change(modalInput, { target: { files: [emptyFile] } });
    expect(await screen.findByText('Nenhum registro válido encontrado no arquivo de backup.')).toBeInTheDocument();

    const validJson = JSON.stringify({
      version: 1,
      products: [
        {
          id: 'p-imp',
          name: 'Pão Francês',
          category: 'Pães',
          unit: 'un',
          defaultPriceCents: 100,
          type: 'resale',
        },
      ],
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    });
    const validFile = new File([validJson], 'backup.json', { type: 'application/json' });
    Object.defineProperty(validFile, 'text', { value: async () => validJson });
    fireEvent.change(modalInput, { target: { files: [validFile] } });

    expect(await screen.findByText('backup.json')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar Importação' }));
    expect(await screen.findByText('Quota excedida')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar Importação' }));
    expect(await screen.findByText('Backup importado com sucesso!')).toBeInTheDocument();
    expect(screen.getByText(/2 registros criados · 0 atualizados · 1 ignorados/)).toBeInTheDocument();
    expect(onImportWorkspaceBackup).toHaveBeenLastCalledWith(expect.anything(), 'skip_existing');
  });

  it('filtra, expande, copia e limpa logs de erro com tratamento de falhas', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SettingsPage {...createBaseProps({ cloudErrorLogs: [] })} />);
    expect(screen.getByText('Nenhum erro registrado recentemente.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar log' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Limpar log' })).toBeDisabled();

    const onClearCloudErrorLogs = vi
      .fn()
      .mockRejectedValueOnce(new Error('Falha ao limpar nuvem'))
      .mockResolvedValueOnce(undefined);

    rerender(
      <SettingsPage
        {...createBaseProps({ cloudErrorLogs: CLOUD_LOGS, onClearCloudErrorLogs })}
      />
    );

    expect(screen.getByText('Log de Erros (2)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver detalhes' }));
    expect(screen.getByText(/permission-denied/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ocultar detalhes' }));
    expect(screen.queryByText(/permission-denied/)).not.toBeInTheDocument();

    // Filtro por origem e busca sem resultado
    const sourceSelect = screen.getByDisplayValue('Todas as origens');
    await user.selectOptions(sourceSelect, 'firestore');
    expect(screen.getByText('Falha ao gravar venda')).toBeInTheDocument();
    expect(screen.queryByText('Timeout de rede')).not.toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Buscar por mensagem, caminho ou usuário...'), 'inexistente');
    expect(screen.getByText('Nenhum erro encontrado para os filtros selecionados.')).toBeInTheDocument();
    await user.clear(screen.getByPlaceholderText('Buscar por mensagem, caminho ou usuário...'));
    await user.selectOptions(sourceSelect, 'all');

    // Cópia com sucesso e bloqueio
    await user.click(screen.getByRole('button', { name: 'Copiar log' }));
    expect(await screen.findByText('Copiado')).toBeInTheDocument();

    mockClipboardWrite(async () => {
      throw new Error('denied');
    });
    await user.click(screen.getByRole('button', { name: /Copia/ }));
    expect(
      await screen.findByText('Seu navegador bloqueou a cópia automática. Selecione e copie manualmente.')
    ).toBeInTheDocument();

    // Limpeza com erro e depois sucesso
    await user.click(screen.getByRole('button', { name: 'Limpar log' }));
    expect(await screen.findByText('Falha ao limpar nuvem')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar log' }));
    expect(await screen.findByText('Histórico de erros limpo.')).toBeInTheDocument();
    expect(mockedClearLocalLogs).toHaveBeenCalledTimes(2);
  });

  it('persiste e restaura rascunho de formulário em contacerta:form:settings ao ocultar a aba', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<SettingsPage {...createBaseProps()} />);

    await user.type(screen.getByPlaceholderText('Nome da empresa (ex.: Empório Bom Preço)'), 'Bistrô Rascunho');
    await user.click(screen.getByRole('button', { name: 'Unidades (1)' }));

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    fireEvent(document, new Event('visibilitychange'));
    unmount();

    const saved = JSON.parse(sessionStorage.getItem('contacerta:form:settings') || '{}') as Record<
      string,
      unknown
    >;
    expect(saved.newCompanyName).toBe('Bistrô Rascunho');
    expect(saved.catalogTab).toBe('units');

    render(<SettingsPage {...createBaseProps()} />);
    expect(screen.getByDisplayValue('Bistrô Rascunho')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adicionar Unidade' })).toBeInTheDocument();

    // JSON inválido no sessionStorage é ignorado silenciosamente
    sessionStorage.setItem('contacerta:form:settings', '{invalid');
    expect(() => render(<SettingsPage {...createBaseProps()} />)).not.toThrow();
    await waitFor(() => {
      expect(screen.getAllByText('Cadastros Auxiliares no Banco de Dados').length).toBeGreaterThan(0);
    });
  });

  describe('Seletores inline de Categoria e Unidade', () => {
    it('valida e cria categoria inline via CategorySelectWithCreate', async () => {
      const user = userEvent.setup();
      const onCreateCategory = vi
        .fn()
        .mockRejectedValueOnce(new Error('Categoria já existe'))
        .mockResolvedValueOnce({ id: 'cat-9', ownerId: OWNER_ID, name: 'Tortas', createdAtMs: 1, updatedAtMs: 1 });

      function Harness() {
        const [value, setValue] = useState('Bolos');
        return (
          <CategorySelectWithCreate
            value={value}
            onChange={setValue}
            categories={['Bolos', 'Doces']}
            onCreateCategory={onCreateCategory}
          />
        );
      }

      render(<Harness />);
      await user.selectOptions(screen.getByLabelText('Categoria do produto'), 'Doces');
      expect(screen.getByLabelText('Categoria do produto')).toHaveValue('Doces');

      await user.selectOptions(screen.getByLabelText('Categoria do produto'), '__new_category__');
      await user.click(screen.getByRole('button', { name: 'Voltar para a lista de categorias' }));
      expect(screen.getByLabelText('Categoria do produto')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Criar nova categoria' }));
      const input = screen.getByLabelText('Categoria do produto');
      await user.type(input, 'Tortas');
      await user.click(screen.getByRole('button', { name: 'Salvar categoria no banco' }));
      expect(await screen.findByText('Categoria já existe')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Salvar categoria no banco' }));
      expect(onCreateCategory).toHaveBeenCalledWith({ name: 'Tortas' });
    });

    it('valida sigla, conversão e erros na criação inline via UnitSelectWithCreate', async () => {
      const user = userEvent.setup();
      const onCreateUnit = vi
        .fn()
        .mockRejectedValueOnce(new Error('Unidade já cadastrada'))
        .mockRejectedValueOnce('falha desconhecida')
        .mockResolvedValueOnce({
          id: 'u-9',
          ownerId: OWNER_ID,
          code: 'bdj',
          label: 'Bandeja',
          conversionQuantity: 12,
          conversionBaseUnit: 'un',
          createdAtMs: 1,
          updatedAtMs: 1,
        });

      function Harness() {
        const [value, setValue] = useState('un');
        return (
          <UnitSelectWithCreate
            value={value}
            onChange={setValue}
            options={[
              { value: 'un', label: 'un — Unidade' },
              { value: 'kg', label: 'kg — Quilograma' },
            ]}
            onCreateUnit={onCreateUnit}
            enableConversion
            ariaLabel="Unidade"
          />
        );
      }

      render(<Harness />);
      await user.click(screen.getByRole('button', { name: 'Criar nova unidade' }));
      await user.click(screen.getByRole('button', { name: 'Criar unidade' }));
      expect(screen.getByText('Informe a sigla da unidade (ex.: dz, bdj).')).toBeInTheDocument();

      const codeInput = screen.getByPlaceholderText('Sigla * (ex.: dz, bdj)');
      const qtyInput = screen.getByPlaceholderText('Ex.: 12');
      await user.type(codeInput, 'bdj');
      await user.type(qtyInput, '12');
      await user.click(screen.getByRole('button', { name: 'Criar unidade' }));
      expect(
        screen.getByText('Para configurar conversão, informe o fator numérico e a unidade equivalente.')
      ).toBeInTheDocument();

      await user.selectOptions(screen.getByLabelText('Unidade equivalente da conversão'), 'un');
      await user.type(screen.getByPlaceholderText('Nome (ex.: Dúzia)'), 'Bandeja');
      await user.click(screen.getByRole('button', { name: 'Criar unidade' }));
      expect(await screen.findByText('Unidade já cadastrada')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Criar unidade' }));
      expect(await screen.findByText('Erro ao criar unidade.')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Criar unidade' }));
      expect(onCreateUnit).toHaveBeenLastCalledWith({
        code: 'bdj',
        label: 'Bandeja',
        conversionQuantity: 12,
        conversionBaseUnit: 'un',
      });
      await waitFor(() => {
        expect(screen.queryByText('Nova unidade de medida')).not.toBeInTheDocument();
      });
    });
  });
});
