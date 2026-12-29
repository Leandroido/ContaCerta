import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductsPage } from '@/src/pages/ProductsPage';
import type {
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Product,
  RecipeItem,
} from '@/src/types/ledger';

const todayIso = new Date().toISOString().slice(0, 10);

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod-1',
    ownerId: 'owner-1',
    name: 'Bolo de Chocolate 1kg',
    sku: 'BOL-01',
    category: 'Confeitaria',
    unit: 'un',
    unitPriceCents: 5000,
    costPriceCents: 3000,
    active: true,
    showInSales: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
    ...overrides,
  };
}

function makeIngredient(overrides: Partial<Ingredient> = {}): Ingredient {
  return {
    id: 'ing-1',
    ownerId: 'owner-1',
    name: 'Farinha de Trigo',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 1000,
    notes: 'Fornecedor A',
    createdAtMs: 1000,
    updatedAtMs: 1000,
    ...overrides,
  };
}

function makeHistoryEntry(overrides: Partial<IngredientPriceHistoryEntry> = {}): IngredientPriceHistoryEntry {
  return {
    id: 'hist-1',
    ownerId: 'owner-1',
    ingredientId: 'ing-1',
    ingredientNameSnapshot: 'Farinha de Trigo',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 1200,
    recordedDate: '2026-04-05',
    notes: 'Atacado Centro',
    createdAtMs: 2000,
    ...overrides,
  };
}

function makeRecipeItem(overrides: Partial<RecipeItem> = {}): RecipeItem {
  return {
    id: 'rec-1',
    ownerId: 'owner-1',
    productId: 'p1',
    ingredientId: 'ing-1',
    ingredientNameSnapshot: 'Ingrediente',
    quantity: 1,
    unit: 'kg',
    createdAtMs: 1000,
    updatedAtMs: 1000,
    ...overrides,
  };
}

function makeKitItem(overrides: Partial<KitItem> = {}): KitItem {
  return {
    id: 'ki-1',
    ownerId: 'owner-1',
    kitProductId: 'kit-1',
    componentProductId: 'p1',
    componentProductNameSnapshot: 'Produto',
    componentUnitSnapshot: 'un',
    quantity: 1,
    createdAtMs: 1000,
    updatedAtMs: 1000,
    ...overrides,
  };
}

function getFieldByLabel(labelText: string | RegExp, container: HTMLElement = document.body): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
  const labels = Array.from(container.querySelectorAll('label')).filter((el) => {
    const text = el.textContent?.trim() ?? '';
    return typeof labelText === 'string' ? text.includes(labelText) : labelText.test(text);
  });
  for (const label of labels) {
    const wrapper = label.parentElement;
    const field = wrapper?.querySelector('input, select, textarea') as
      | HTMLInputElement
      | HTMLSelectElement
      | HTMLTextAreaElement
      | null;
    if (field) return field;
  }
  throw new Error(`Campo não encontrado para o rótulo: ${String(labelText)}`);
}

function getAllFieldsByLabel(labelText: string | RegExp, container: HTMLElement = document.body): Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> {
  const labels = Array.from(container.querySelectorAll('label')).filter((el) => {
    const text = el.textContent?.trim() ?? '';
    return typeof labelText === 'string' ? text.includes(labelText) : labelText.test(text);
  });
  const fields: Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> = [];
  for (const label of labels) {
    const wrapper = label.parentElement;
    const field = wrapper?.querySelector('input, select, textarea') as
      | HTMLInputElement
      | HTMLSelectElement
      | HTMLTextAreaElement
      | null;
    if (field) fields.push(field);
  }
  return fields;
}

function renderProductsPage(overrides: Partial<React.ComponentProps<typeof ProductsPage>> = {}) {
  const props: React.ComponentProps<typeof ProductsPage> = {
    products: [],
    categories: ['Confeitaria', 'Salgados', 'Bebidas', 'Kits'].map((name, idx) => ({
      id: `cat-${idx}`,
      ownerId: 'owner-1',
      name,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    })),
    customUnits: [],
    ingredients: [],
    recipeItems: [],
    kitItems: [],
    ingredientPriceHistory: [],
    loadingPriceHistory: false,
    onLoadIngredientHistory: vi.fn().mockResolvedValue(undefined),
    loading: false,
    canEdit: true,
    onCreateCategory: vi.fn().mockResolvedValue({ id: 'cat-new', ownerId: 'owner-1', name: 'Nova', createdAtMs: 2000, updatedAtMs: 2000 }),
    onCreateCustomUnit: vi.fn().mockResolvedValue({ id: 'u-new', ownerId: 'owner-1', code: 'cx', label: 'Caixa', createdAtMs: 2000, updatedAtMs: 2000 }),
    onSaveProductWithRecipe: vi.fn().mockResolvedValue('prod-new'),
    onSaveProductWithKit: vi.fn().mockResolvedValue('kit-new'),
    onToggleActive: vi.fn().mockResolvedValue(undefined),
    onToggleShowInSales: vi.fn().mockResolvedValue(undefined),
    onDeleteProduct: vi.fn().mockResolvedValue(undefined),
    onCreateIngredient: vi.fn().mockResolvedValue('ing-new'),
    onUpdateIngredient: vi.fn().mockResolvedValue(undefined),
    onRegisterIngredientsPurchase: vi.fn().mockResolvedValue({
      updatedIngredientsCount: 1,
      affectedProductsCount: 1,
      totalSpentCents: 1500,
    }),
    onDeleteIngredient: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  return { ...render(<ProductsPage {...props} />), props };
}

describe('Fluxo de Produtos, Receitas, Kits e Ingredientes', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  describe('Catálogo de produtos, filtros, ações de cartão e erros', () => {
    it('exibe estado vazio, carrega skeletons, respeita modo somente leitura e permite filtrar o catálogo', async () => {
      const user = userEvent.setup();
      const loadingView = renderProductsPage({ loading: true });
      expect(loadingView.container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
      loadingView.unmount();

      const emptyView = renderProductsPage({ products: [], canEdit: true });
      expect(screen.getByText('Nenhum produto cadastrado')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Cadastrar Primeiro Produto/i }));
      expect(await screen.findByText('Novo Produto')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Cancelar/i }));
      emptyView.unmount();

      const products = [
        makeProduct({ id: 'p1', name: 'Bolo de Chocolate', sku: 'BOL-01', category: 'Confeitaria', unitPriceCents: 5000, costPriceCents: 3000, active: true, showInSales: true }),
        makeProduct({ id: 'p2', name: 'Salgado Assado', sku: 'SAL-02', category: 'Salgados', unitPriceCents: 1200, costPriceCents: undefined, active: false, showInSales: false }),
      ];
      renderProductsPage({ products, canEdit: false });

      expect(screen.queryByRole('button', { name: /Cadastrar Produto/i })).not.toBeInTheDocument();
      expect(screen.getByText(/40,0%/)).toBeInTheDocument();
      expect(screen.getByText(/Código: BOL-01/)).toBeInTheDocument();
      expect(screen.getByText('Ativo')).toBeInTheDocument();
      expect(screen.getByText('Inativo')).toBeInTheDocument();
      expect(screen.getByText('Em Nova Venda')).toBeInTheDocument();
      expect(screen.getByText('Oculto em Nova Venda')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Inativos' }));
      expect(screen.queryByText('Bolo de Chocolate')).not.toBeInTheDocument();
      expect(screen.getByText('Salgado Assado')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Todos' }));
      await user.selectOptions(screen.getByLabelText('Filtrar por categoria'), 'Confeitaria');
      expect(screen.getByText('Bolo de Chocolate')).toBeInTheDocument();
      expect(screen.queryByText('Salgado Assado')).not.toBeInTheDocument();

      await user.type(screen.getByPlaceholderText('Buscar por nome, código ou categoria...'), 'Inexistente');
      expect(screen.getByText('Nenhum produto encontrado com esses filtros')).toBeInTheDocument();
    });

    it('alterna status/visibilidade, exige confirmação na exclusão e exibe erros tratados e genéricos', async () => {
      const user = userEvent.setup();
      const onToggleActive = vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce('falha-bruta');
      const onToggleShowInSales = vi
        .fn()
        .mockRejectedValueOnce(new Error('Permissão negada em vendas'));
      const onDeleteProduct = vi
        .fn()
        .mockRejectedValueOnce(new Error('Produto vinculado a pedidos'))
        .mockResolvedValueOnce(undefined);

      const prod = makeProduct({ id: 'p1', name: 'Bolo Especial' });
      renderProductsPage({
        products: [prod],
        onToggleActive,
        onToggleShowInSales,
        onDeleteProduct,
      });

      await user.click(screen.getByRole('button', { name: 'Ativo' }));
      expect(onToggleActive).toHaveBeenCalledWith(prod);

      await user.click(screen.getByRole('button', { name: 'Ativo' }));
      expect(await screen.findByText('Erro ao atualizar status do produto.')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Fechar aviso' }));
      expect(screen.queryByText('Erro ao atualizar status do produto.')).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Exibir em Nova Venda' }));
      expect(await screen.findByText('Permissão negada em vendas')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Excluir Bolo Especial' }));
      await user.click(screen.getByRole('button', { name: 'Cancelar' }));
      expect(onDeleteProduct).not.toHaveBeenCalled();

      await user.click(screen.getByRole('button', { name: 'Excluir Bolo Especial' }));
      await user.click(screen.getByRole('button', { name: 'Confirmar Exclusão' }));
      expect(await screen.findByText('Produto vinculado a pedidos')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Excluir Bolo Especial' }));
      await user.click(screen.getByRole('button', { name: 'Confirmar Exclusão' }));
      expect(onDeleteProduct).toHaveBeenCalledTimes(2);
    });
  });

  describe('Cadastro, edição, duplicação e receita no ProductFormModal', () => {
    it('valida preço, custo manual e erro da API antes de salvar produto simples', async () => {
      const user = userEvent.setup();
      const onSaveProductWithRecipe = vi
        .fn()
        .mockRejectedValueOnce(new Error('Falha ao gravar no banco'))
        .mockResolvedValueOnce('prod-99');

      renderProductsPage({ onSaveProductWithRecipe });
      await user.click(screen.getByRole('button', { name: /Cadastrar Produto/i }));
      expect(await screen.findByText('Novo Produto')).toBeInTheDocument();

      await user.type(getFieldByLabel('Nome do produto *'), 'Torta de Limão');
      await user.type(getFieldByLabel('Preço de venda (R$) *'), 'abc');
      await user.click(screen.getByRole('button', { name: 'Salvar Produto' }));
      expect(screen.getByText('Informe um preço de venda válido (ex.: 29,90).')).toBeInTheDocument();

      const priceInput = getFieldByLabel('Preço de venda (R$) *');
      await user.clear(priceInput);
      await user.type(priceInput, '45,00');
      await user.type(getFieldByLabel(/Custo unitário manual/), 'xpto');
      await user.click(screen.getByRole('button', { name: 'Salvar Produto' }));
      expect(screen.getByText('Informe um custo unitário manual válido (ex.: 12,50) ou deixe em branco.')).toBeInTheDocument();

      const manualCostInput = getFieldByLabel(/Custo unitário manual/);
      await user.clear(manualCostInput);
      await user.type(manualCostInput, '18,50');
      await user.click(screen.getByRole('button', { name: 'Salvar Produto' }));
      expect(await screen.findByText('Falha ao gravar no banco')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Salvar Produto' }));
      await waitFor(() => {
        expect(onSaveProductWithRecipe).toHaveBeenLastCalledWith(
          expect.objectContaining({
            product: expect.objectContaining({
              name: 'Torta de Limão',
              unitPriceCents: 4500,
              costPriceCents: 1850,
            }),
            recipeItems: [],
            recipeYield: 1,
          })
        );
      });
    });

    it('gerencia receita com cadastro inline de ingrediente, troca de unidade incompatível, conclusão e reabertura', async () => {
      const user = userEvent.setup();
      const ingFlour = makeIngredient({ id: 'ing-1', name: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 1000 });
      const ingMilk = makeIngredient({ id: 'ing-2', name: 'Leite', unit: 'L', packageQuantity: 1, packagePriceCents: 600 });
      const onCreateIngredient = vi.fn().mockResolvedValue('ing-3');
      const onSaveProductWithRecipe = vi.fn().mockResolvedValue('prod-1');

      const prod = makeProduct({ id: 'p1', name: 'Bolo Caseiro', unitPriceCents: 4000, recipeYield: 2 });
      const initialRecipe: RecipeItem[] = [
        makeRecipeItem({ id: 'rec-1', productId: 'p1', ingredientId: 'ing-1', quantity: 0.5, unit: 'kg' }),
      ];

      renderProductsPage({
        products: [prod],
        ingredients: [ingFlour, ingMilk],
        recipeItems: initialRecipe,
        onCreateIngredient,
        onSaveProductWithRecipe,
      });

      await user.click(screen.getByRole('button', { name: 'Duplicar Bolo Caseiro' }));
      expect(await screen.findByText('Duplicar Produto')).toBeInTheDocument();
      expect((getFieldByLabel('Nome do produto *') as HTMLInputElement).value).toBe('Bolo Caseiro (cópia)');
      await user.click(screen.getByRole('button', { name: /Cancelar/i }));

      await user.click(screen.getByRole('button', { name: 'Editar Bolo Caseiro' }));
      expect(await screen.findByText('Editar Produto e Receita')).toBeInTheDocument();

      // Abre cadastro inline de ingrediente e valida quantidade/preço inválidos
      await user.click(screen.getByRole('button', { name: '+ Novo ingrediente' }));
      await user.type(getFieldByLabel('Nome *'), 'Cacau em Pó');
      const qtyRefField = getFieldByLabel('Qtd. Ref. *');
      await user.clear(qtyRefField);
      await user.type(qtyRefField, '0');
      await user.click(screen.getByRole('button', { name: 'Salvar e adicionar na receita' }));
      expect(screen.getByText('Informe uma quantidade de embalagem válida (maior que zero).')).toBeInTheDocument();

      await user.clear(qtyRefField);
      await user.type(qtyRefField, '1');
      await user.type(getFieldByLabel('Valor pago (R$) *'), 'abc');
      await user.click(screen.getByRole('button', { name: 'Salvar e adicionar na receita' }));
      expect(screen.getByText('Informe um preço válido (ex.: 18,90).')).toBeInTheDocument();

      await user.clear(getFieldByLabel('Valor pago (R$) *'));
      await user.type(getFieldByLabel('Valor pago (R$) *'), '20,00');
      await user.click(screen.getByRole('button', { name: 'Salvar e adicionar na receita' }));
      await waitFor(() => expect(onCreateIngredient).toHaveBeenCalledTimes(1));

      // Troca o segundo ingrediente para Leite (L) e confirma adaptação de unidade compatível
      const rowSelects = getAllFieldsByLabel(/^Ingrediente$/);
      expect(rowSelects.length).toBeGreaterThanOrEqual(2);
      await user.selectOptions(rowSelects[1], 'ing-2');
      const unitSelects = getAllFieldsByLabel(/^Medida$/);
      expect((unitSelects[1] as HTMLSelectElement).value).toBe('L');

      // Remove a 2ª linha recém-adicionada para manter apenas ingredientes existentes com custo conhecido
      const removeButtons = screen.getAllByRole('button', { name: 'Remover ingrediente da receita' });
      await user.click(removeButtons[1]);

      // Valida rendimento inválido antes de concluir receita
      const yieldField = getFieldByLabel(/Rendimento da receita/);
      await user.clear(yieldField);
      await user.type(yieldField, '0');
      await user.click(screen.getByRole('button', { name: /Concluir receita/i }));
      expect(screen.getByText('Informe um rendimento da receita válido (maior que zero) antes de concluir.')).toBeInTheDocument();

      await user.clear(yieldField);
      await user.type(yieldField, '2');
      await user.click(screen.getByRole('button', { name: /Concluir receita/i }));
      expect(screen.getByText('Receita concluída')).toBeInTheDocument();

      // Reabrir receita e concluir novamente antes de salvar
      await user.click(screen.getByRole('button', { name: /Reabrir receita/i }));
      expect(screen.getByRole('button', { name: /Concluir receita/i })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Concluir receita/i }));

      await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
      await waitFor(() => {
        expect(onSaveProductWithRecipe).toHaveBeenCalledWith(
          expect.objectContaining({
            productId: 'p1',
            recipeYield: 2,
            recipeCompleted: true,
          })
        );
      });
    });
  });

  describe('Kits, ingredientes extras, detecção de ciclo e conversões Kit <-> Produto', () => {
    it('cria kit completo com modo soma/média, ingrediente extra inline, cópia de preço e aviso de preço abaixo do custo', async () => {
      const user = userEvent.setup();
      const prod1 = makeProduct({ id: 'p1', name: 'Café Gourmet', unitPriceCents: 4000, costPriceCents: 2000 });
      const prod2 = makeProduct({ id: 'p2', name: 'Azeite Trufado', unitPriceCents: 6000, costPriceCents: 3000 });
      const ingBox = makeIngredient({ id: 'ing-box', name: 'Caixa Presente', unit: 'un', packageQuantity: 1, packagePriceCents: 1000 });
      const onCreateIngredient = vi.fn().mockResolvedValue('ing-ribbon');
      const onSaveProductWithKit = vi.fn().mockResolvedValue('kit-1');

      renderProductsPage({
        products: [prod1, prod2],
        ingredients: [ingBox],
        onCreateIngredient,
        onSaveProductWithKit,
      });

      await user.click(screen.getByRole('button', { name: /Cadastrar Kit/i }));
      expect(await screen.findByText('Novo Kit de Produtos')).toBeInTheDocument();

      await user.type(getFieldByLabel('Nome do kit *'), 'Kit Presente Especial');
      await user.type(getFieldByLabel('Código / SKU'), 'KIT-10');

      await user.type(screen.getByPlaceholderText('Buscar produto ou kit para adicionar...'), 'Café');
      await user.click(screen.getByRole('button', { name: 'Adicionar' }));
      await user.clear(screen.getByPlaceholderText('Buscar produto ou kit para adicionar...'));
      await user.type(screen.getByPlaceholderText('Buscar produto ou kit para adicionar...'), 'Azeite');
      await user.click(screen.getByRole('button', { name: 'Adicionar' }));

      // Adiciona ingrediente extra existente e cadastra outro inline
      await user.click(screen.getByRole('button', { name: 'Adicionar ingrediente' }));
      await user.click(screen.getByRole('button', { name: 'Novo ingrediente' }));
      await user.type(getFieldByLabel('Nome *'), 'Laço Cetim');
      await user.type(getFieldByLabel('Valor pago (R$) *'), 'invalido');
      await user.click(screen.getByRole('button', { name: 'Salvar e adicionar ao kit' }));
      expect(screen.getByText('Informe um preço válido (ex.: 18,90).')).toBeInTheDocument();

      await user.clear(getFieldByLabel('Valor pago (R$) *'));
      await user.type(getFieldByLabel('Valor pago (R$) *'), '5,00');
      await user.click(screen.getByRole('button', { name: 'Salvar e adicionar ao kit' }));
      await waitFor(() => expect(onCreateIngredient).toHaveBeenCalledTimes(1));

      // Remove a linha do novo ingrediente mockado (sem entry em ingredients) e alterna média vs soma
      const removeExtraBtns = screen.getAllByRole('button', { name: /Remover .* do kit/i });
      await user.click(removeExtraBtns[removeExtraBtns.length - 1]);

      await user.click(screen.getByRole('button', { name: /Média dos custos/i }));
      await user.click(screen.getByRole('button', { name: /Somar custos/i }));

      // Preço abaixo do custo total (30+20+10 = R$ 60,00) exibe alerta
      const kitPriceInput = getFieldByLabel('Preço de venda (R$) *');
      await user.type(kitPriceInput, '45,00');
      expect(screen.getByText(/Atenção: o preço de venda \(R\$ 45,00\) está abaixo do custo calculado \(R\$ 60,00\)\./)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Copiar para venda' }));
      expect((kitPriceInput as HTMLInputElement).value).toBe('100,00');

      await user.click(screen.getByRole('button', { name: 'Salvar Kit' }));
      await waitFor(() => {
        expect(onSaveProductWithKit).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Kit Presente Especial',
            sku: 'KIT-10',
            pricingMode: 'sum',
            unitPriceCents: 10000,
            items: [
              { componentProductId: 'p1', quantity: 1 },
              { componentProductId: 'p2', quantity: 1 },
            ],
            ingredientItems: [{ ingredientId: 'ing-box', quantity: 1, unit: 'un' }],
          })
        );
      });
    });

    it('bloqueia ciclos em kits em cascata, duplica kit e converte entre Kit e Produto preservando ingredientes', async () => {
      const user = userEvent.setup();
      const prod1 = makeProduct({ id: 'p1', name: 'Café', costPriceCents: 1500, unitPriceCents: 3000 });
      const kitA = makeProduct({ id: 'kit-a', name: 'Kit Pai', isKit: true, kitPricingMode: 'sum', unitPriceCents: 8000, costPriceCents: 4000 });
      const kitB = makeProduct({ id: 'kit-b', name: 'Kit Filho', isKit: true, kitPricingMode: 'sum', unitPriceCents: 5000, costPriceCents: 2000 });
      const ingExtra = makeIngredient({ id: 'ing-1', name: 'Embalagem Craft', unit: 'un', packageQuantity: 1, packagePriceCents: 500 });
      const kitItems: KitItem[] = [
        makeKitItem({ id: 'ki-1', kitProductId: 'kit-a', componentProductId: 'p1', quantity: 1 }),
        makeKitItem({ id: 'ki-2', kitProductId: 'kit-b', componentProductId: 'kit-a', quantity: 1 }),
      ];
      const recipeItems: RecipeItem[] = [
        makeRecipeItem({ id: 'ri-1', productId: 'kit-a', ingredientId: 'ing-1', quantity: 2, unit: 'un' }),
      ];
      const onSaveProductWithRecipe = vi.fn().mockResolvedValue('kit-a');

      renderProductsPage({
        products: [prod1, kitA, kitB],
        ingredients: [ingExtra],
        kitItems,
        recipeItems,
        onSaveProductWithRecipe,
      });

      await user.click(screen.getByRole('button', { name: 'Duplicar Kit Pai' }));
      expect(await screen.findByText('Duplicar Kit de Produtos')).toBeInTheDocument();
      expect((getFieldByLabel('Nome do kit *') as HTMLInputElement).value).toBe('Kit Pai (cópia)');
      await user.click(screen.getByRole('button', { name: /Cancelar/i }));

      await user.click(screen.getByRole('button', { name: 'Editar Kit Pai' }));
      expect(await screen.findByText('Editar Kit de Produtos')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Ciclo' })).toBeDisabled();

      // Converte Kit Pai em Produto preservando Embalagem Craft na receita
      await user.click(screen.getByRole('button', { name: 'Converter em Produto' }));
      expect(await screen.findByText('Converter Kit em Produto')).toBeInTheDocument();
      expect(screen.getByText(/Os produtos agrupados deste kit serão removidos ao salvar/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Concluir receita/i })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Converter e Salvar Produto' }));
      await waitFor(() => {
        expect(onSaveProductWithRecipe).toHaveBeenCalledWith(
          expect.objectContaining({
            productId: 'kit-a',
            recipeItems: [{ ingredientId: 'ing-1', quantity: 2, unit: 'un' }],
          })
        );
      });

      // Também valida caminho inverso: Produto -> Converter em Kit
      await user.click(screen.getByRole('button', { name: 'Editar Café' }));
      expect(await screen.findByText('Editar Produto e Receita')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Converter em Kit' }));
      expect(await screen.findByText('Converter Produto em Kit')).toBeInTheDocument();
    });
  });

  describe('Aba Ingredientes, Compra Múltipla e Histórico de Preços', () => {
    it('gerencia busca, edição, exclusão e mensagens da aba de ingredientes', async () => {
      const user = userEvent.setup();
      const ing1 = makeIngredient({ id: 'ing-1', name: 'Açúcar Refinado', unit: 'kg', packageQuantity: 2, packagePriceCents: 1000, notes: 'Mercado Bom' });
      const ing2 = makeIngredient({ id: 'ing-2', name: 'Manteiga Extra', unit: 'kg', packageQuantity: 1, packagePriceCents: 3000, notes: 'Laticínios' });
      const prod1 = makeProduct({ id: 'p1', name: 'Bolo Simples' });
      const recipeItems: RecipeItem[] = [
        makeRecipeItem({ id: 'rec-1', productId: 'p1', ingredientId: 'ing-1', quantity: 0.5, unit: 'kg' }),
      ];
      const onUpdateIngredient = vi.fn().mockResolvedValue(undefined);
      const onDeleteIngredient = vi.fn().mockRejectedValueOnce('raw-err').mockResolvedValueOnce(undefined);

      renderProductsPage({
        products: [prod1],
        ingredients: [ing1, ing2],
        recipeItems,
        onUpdateIngredient,
        onDeleteIngredient,
      });

      await user.click(screen.getByRole('button', { name: /Ingredientes \(2\)/i }));
      expect(screen.getAllByText('1 produto').length).toBeGreaterThan(0);

      await user.type(screen.getByPlaceholderText('Buscar ingrediente por nome ou observação...'), 'Açúcar');
      expect(screen.getAllByText('Açúcar Refinado').length).toBeGreaterThan(0);
      expect(screen.queryByText('Manteiga Extra')).not.toBeInTheDocument();

      await user.click(screen.getAllByRole('button', { name: 'Editar Açúcar Refinado' })[0]);
      expect(await screen.findByText('Editar Ingrediente / Atualizar Preço')).toBeInTheDocument();
      const priceInput = getFieldByLabel('Valor pago (R$) *');
      await user.clear(priceInput);
      await user.type(priceInput, '12,00');
      expect(screen.getByText(/Custo equivalente:/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));

      await waitFor(() => {
        expect(onUpdateIngredient).toHaveBeenCalledWith(
          'ing-1',
          expect.objectContaining({ packagePriceCents: 1200 }),
          { forceLogHistory: true }
        );
      });

      await user.click(screen.getAllByRole('button', { name: 'Excluir Açúcar Refinado' })[0]);
      await user.click(screen.getAllByRole('button', { name: 'Confirmar' })[0]);
      expect(await screen.findByText('Erro ao excluir ingrediente.')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Fechar aviso' }));

      await user.click(screen.getAllByRole('button', { name: 'Excluir Açúcar Refinado' })[0]);
      await user.click(screen.getAllByRole('button', { name: 'Confirmar' })[0]);
      expect(onDeleteIngredient).toHaveBeenCalledTimes(2);
    });

    it('registra compra múltipla com cadastro inline vazio, prévia de variação, erro da API e banner de conclusão', async () => {
      const user = userEvent.setup();
      const onCreateIngredient = vi.fn().mockResolvedValue('ing-inline');
      const onRegisterIngredientsPurchase = vi
        .fn()
        .mockRejectedValueOnce(new Error('Falha de rede'))
        .mockResolvedValueOnce({
          updatedIngredientsCount: 1,
          affectedProductsCount: 2,
          totalSpentCents: 2400,
        });

      const emptyIngView = renderProductsPage({
        ingredients: [],
        onCreateIngredient,
      });

      await user.click(screen.getByRole('button', { name: /Ingredientes \(0\)/i }));
      await user.click(screen.getByRole('button', { name: /Registrar Compra/i }));
      expect(await screen.findByText('Registrar Entrada de Compra')).toBeInTheDocument();
      expect(screen.getByText(/Cadastrar ingrediente que ainda não está na lista/i)).toBeInTheDocument();

      await user.type(getFieldByLabel('Nome *'), 'Fermento');
      await user.type(getAllFieldsByLabel('Valor pago (R$) *')[0], 'invalido');
      await user.click(screen.getByRole('button', { name: 'Cadastrar e incluir na compra' }));
      expect(screen.getByText('Informe o valor pago válido (ex.: 18,90).')).toBeInTheDocument();

      await user.clear(getAllFieldsByLabel('Valor pago (R$) *')[0]);
      await user.type(getAllFieldsByLabel('Valor pago (R$) *')[0], '8,50');
      await user.click(screen.getByRole('button', { name: 'Cadastrar e incluir na compra' }));
      await waitFor(() => expect(onCreateIngredient).toHaveBeenCalledTimes(1));
      emptyIngView.unmount();

      const ing1 = makeIngredient({ id: 'ing-1', name: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 1000 });
      const ing2 = makeIngredient({ id: 'ing-2', name: 'Ovos', unit: 'un', packageQuantity: 12, packagePriceCents: 1200 });
      renderProductsPage({
        ingredients: [ing1, ing2],
        recipeItems: [
          makeRecipeItem({ id: 'r1', productId: 'p1', ingredientId: 'ing-1', quantity: 0.5, unit: 'kg' }),
          makeRecipeItem({ id: 'r2', productId: 'p2', ingredientId: 'ing-1', quantity: 1, unit: 'kg' }),
        ],
        onRegisterIngredientsPurchase,
      });

      await user.click(screen.getByRole('button', { name: /Ingredientes \(2\)/i }));
      await user.click(screen.getByRole('button', { name: /Registrar Compra/i }));
      expect(await screen.findByText('Registrar Entrada de Compra')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Adicionar item' }));
      const rowRemoveButtons = screen.getAllByRole('button', { name: 'Remover item da compra' });
      expect(rowRemoveButtons.length).toBe(2);
      await user.click(rowRemoveButtons[1]);

      const purchasePriceField = getAllFieldsByLabel('Valor pago (R$) *')[0];
      await user.clear(purchasePriceField);
      await user.type(purchasePriceField, '24,00');
      expect(
        screen.getByText((_text, el) => el?.textContent === '1 item selecionado · 2 produtos com custo recalculado')
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Registrar Compra e Atualizar Preços' }));
      expect(await screen.findByText('Falha de rede')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Registrar Compra e Atualizar Preços' }));
      expect(await screen.findByText(/1 ingrediente atualizado/i)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Fechar confirmação' }));
      expect(screen.queryByText(/1 ingrediente atualizado/i)).not.toBeInTheDocument();
    });

    it('exibe modal de histórico vazio e preenchido, aplica filtro personalizado, registra cotação e fecha com Escape', async () => {
      const user = userEvent.setup();
      const ing1 = makeIngredient({ id: 'ing-1', name: 'Mussarela', unit: 'kg', packageQuantity: 1, packagePriceCents: 4800 });
      const ing2 = makeIngredient({ id: 'ing-2', name: 'Orégano', unit: 'kg', packageQuantity: 1, packagePriceCents: 2000 });
      const entries = [
        makeHistoryEntry({ id: 'h-2', ingredientId: 'ing-1', recordedDate: '2026-04-10', packageQuantity: 1, packagePriceCents: 4800, notes: 'Alta recente' }),
        makeHistoryEntry({ id: 'h-1', ingredientId: 'ing-1', recordedDate: '2026-04-01', packageQuantity: 1, packagePriceCents: 4000, notes: 'Compra base' }),
      ];
      const onLoadIngredientHistory = vi.fn().mockResolvedValue(undefined);
      const onUpdateIngredient = vi.fn().mockResolvedValue(undefined);

      renderProductsPage({
        ingredients: [ing1, ing2],
        ingredientPriceHistory: entries,
        onLoadIngredientHistory,
        onUpdateIngredient,
      });

      await user.click(screen.getByRole('button', { name: /Ingredientes \(2\)/i }));

      // Abre histórico sem registros (Orégano - 2ª linha da tabela desktop)
      const historyBtns = screen.getAllByTitle('Ver histórico de preços');
      await user.click(historyBtns[1]);
      expect(onLoadIngredientHistory).toHaveBeenCalledWith('ing-2');
      expect(await screen.findByText('Nenhum registro histórico encontrado para este ingrediente.')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Fechar janela' }));

      // Abre histórico com série de preços (Mussarela - 1ª linha da tabela desktop)
      await user.click(screen.getAllByTitle('Ver histórico de preços')[0]);
      expect(await screen.findByText('Histórico de Preços — Mussarela')).toBeInTheDocument();
      expect(screen.getAllByText('+20,0%').length).toBeGreaterThan(0);

      await user.click(screen.getByRole('button', { name: 'Personalizado' }));
      const startInput = getFieldByLabel('Data inicial') as HTMLInputElement;
      const endInput = getFieldByLabel('Data final') as HTMLInputElement;
      fireEvent.change(startInput, { target: { value: '2026-04-01' } });
      fireEvent.change(endInput, { target: { value: '2026-04-30' } });
      expect(screen.getByText(/2 registros no período/)).toBeInTheDocument();

      // Abre e valida formulário rápido de cotação
      await user.click(screen.getByRole('button', { name: /Registrar Nova Cotação \/ Preço/i }));
      const quickQty = getFieldByLabel('Qtd. (kg)');
      await user.clear(quickQty);
      await user.type(quickQty, '0');
      await user.click(screen.getByRole('button', { name: 'Salvar Cotação' }));
      expect(screen.getByText('Informe uma quantidade válida (maior que zero).')).toBeInTheDocument();

      await user.clear(quickQty);
      await user.type(quickQty, '2');
      const quickPrice = getFieldByLabel('Novo valor (R$)');
      await user.clear(quickPrice);
      await user.type(quickPrice, '90,00');
      await user.type(getFieldByLabel('Observação'), 'Atacado Sul');
      await user.click(screen.getByRole('button', { name: 'Salvar Cotação' }));

      await waitFor(() => {
        expect(onUpdateIngredient).toHaveBeenCalledWith(
          'ing-1',
          expect.objectContaining({
            packageQuantity: 2,
            packagePriceCents: 9000,
            notes: 'Atacado Sul',
          }),
          { forceLogHistory: true }
        );
      });

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByText('Histórico de Preços — Mussarela')).not.toBeInTheDocument();
    });
  });

  describe('Persistência de rascunhos no sessionStorage', () => {
    it('restaura estado da página de produtos e rascunhos de kit e compra, limpando ao cancelar', async () => {
      const user = userEvent.setup();
      window.sessionStorage.setItem(
        'contacerta:catalog:products',
        JSON.stringify({
          viewTab: 'ingredients',
          ingModalOpen: true,
          ingForm: { name: 'Sal Marinho', unit: 'kg', packageQuantityText: '1', packagePriceText: '4,50', recordedDate: todayIso, notes: '' },
        })
      );
      window.sessionStorage.setItem(
        'contacerta:form:kit:new',
        JSON.stringify({ name: 'Kit Salvo', priceText: '95,00' })
      );
      window.sessionStorage.setItem(
        'contacerta:form:ingredient_purchase',
        JSON.stringify({ supplierOrNotes: 'Nota 445', purchaseDate: todayIso })
      );

      renderProductsPage({
        ingredients: [makeIngredient({ id: 'ing-1', name: 'Farinha Especial' })],
      });

      expect(screen.getByPlaceholderText('Buscar ingrediente por nome ou observação...')).toBeInTheDocument();
      expect(await screen.findByText('Novo Ingrediente')).toBeInTheDocument();
      expect((getFieldByLabel('Nome do ingrediente *') as HTMLInputElement).value).toBe('Sal Marinho');
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Cancelar/i }));

      await user.click(screen.getByRole('button', { name: /Registrar Compra/i }));
      expect(await screen.findByText('Registrar Entrada de Compra')).toBeInTheDocument();
      expect((getFieldByLabel('Fornecedor / Nota ou observação') as HTMLInputElement).value).toBe('Nota 445');
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Cancelar/i }));
      expect(window.sessionStorage.getItem('contacerta:form:ingredient_purchase')).toBeNull();

      await user.click(screen.getByRole('button', { name: /Produtos \(0\)/i }));
      await user.click(screen.getByRole('button', { name: /Cadastrar Kit/i }));
      expect(await screen.findByText('Novo Kit de Produtos')).toBeInTheDocument();
      expect((getFieldByLabel('Nome do kit *') as HTMLInputElement).value).toBe('Kit Salvo');
      const kitDialog = screen.getByRole('dialog');
      await user.click(within(kitDialog).getByRole('button', { name: /Cancelar/i }));
      expect(window.sessionStorage.getItem('contacerta:form:kit:new')).toBeNull();
    });
  });
});
