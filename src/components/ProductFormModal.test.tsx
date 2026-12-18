import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ProductFormModal, type ProductFormModalProps } from '@/src/components/ProductFormModal';
import type { Ingredient, Product } from '@/src/types/ledger';

const sampleIngredient: Ingredient = {
  id: 'ing_1',
  ownerId: 'u1',
  name: 'Farinha de Trigo',
  unit: 'kg',
  packageQuantity: 1,
  packagePriceCents: 800,
  notes: '',
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

const sampleProduct: Product = {
  id: 'prod_1',
  ownerId: 'u1',
  name: 'Bolo de Cenoura',
  sku: 'BOL-01',
  category: 'Bolos',
  unit: 'un',
  unitPriceCents: 3500,
  costPriceCents: 1200,
  active: true,
  showInSales: true,
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

function buildProps(overrides?: Partial<ProductFormModalProps>): ProductFormModalProps {
  return {
    open: true,
    onClose: vi.fn(),
    editingProduct: null,
    duplicatingProduct: false,
    convertingFromKit: false,
    canEdit: true,
    form: {
      name: 'Bolo de Cenoura',
      sku: 'BOL-01',
      category: 'Bolos',
      unit: 'un',
      priceText: '35,00',
      manualCostText: '',
      recipeYieldText: '1',
      recipeNotes: '',
      recipeCompleted: false,
      active: true,
      showInSales: true,
    },
    setForm: vi.fn(),
    recipeRows: [],
    setRecipeRows: vi.fn(),
    submitting: false,
    formError: null,
    recipeActionError: null,
    setRecipeActionError: vi.fn(),
    showInlineIngForm: false,
    setShowInlineIngForm: vi.fn(),
    inlineIngForm: {
      name: '',
      unit: 'kg',
      packageQuantityText: '1',
      packagePriceText: '',
      recordedDate: '2026-04-01',
      notes: '',
    },
    setInlineIngForm: vi.fn(),
    inlineIngError: null,
    setInlineIngError: vi.fn(),
    savingInlineIng: false,
    ingredients: [sampleIngredient],
    ingredientsById: new Map([[sampleIngredient.id, sampleIngredient]]),
    customUnits: [],
    productUnitOptions: [{ value: 'un', label: 'Unidade' }],
    measureUnitOptions: [{ value: 'kg', label: 'Quilograma' }],
    categoryOptions: ['Bolos'],
    liveRecipeSummary: null,
    sellingPriceCentsDraft: 3500,
    effectiveDraftCostCents: 1200,
    onAddRecipeRow: vi.fn(),
    onRemoveRecipeRow: vi.fn(),
    onChangeRecipeIngredient: vi.fn(),
    onConcludeRecipe: vi.fn(),
    onSaveInlineIngredient: vi.fn().mockResolvedValue(undefined),
    onConvertToKit: vi.fn(),
    onSubmit: vi.fn((e) => {
      e.preventDefault();
      return Promise.resolve();
    }),
    ...overrides,
  };
}

describe('ProductFormModal', () => {
  it('exibe receita concluída, permite reabrir receita e alerta quando preço está abaixo do custo', async () => {
    const user = userEvent.setup();
    const setForm = vi.fn();
    const onConvertToKit = vi.fn();

    render(
      <ProductFormModal
        {...buildProps({
          editingProduct: sampleProduct,
          recipeRows: [{ key: 'r1', ingredientId: 'ing_1', quantityText: '0,5', unit: 'kg' }],
          form: {
            ...buildProps().form,
            recipeCompleted: true,
          },
          setForm,
          liveRecipeSummary: {
            batchCostCents: 4000,
            unitCostCents: 4000,
            recipeYield: 1,
            hasIncompatibleUnits: false,
            missingIngredientsCount: 0,
            lines: [],
          },
          sellingPriceCentsDraft: 3500,
          effectiveDraftCostCents: 4000,
          onConvertToKit,
        })}
      />
    );

    expect(screen.getByText('Editar Produto e Receita')).toBeInTheDocument();
    expect(screen.getByText('Receita concluída')).toBeInTheDocument();
    expect(screen.getByText(/está abaixo do custo unitário calculado/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reabrir receita' }));
    expect(setForm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Converter em Kit' }));
    expect(onConvertToKit).toHaveBeenCalledWith(sampleProduct);
  });

  it('renderiza editor de receita e formulário inline de ingrediente quando ativos', async () => {
    const user = userEvent.setup();
    const onSaveInlineIngredient = vi.fn().mockResolvedValue(undefined);
    const onConcludeRecipe = vi.fn();

    render(
      <ProductFormModal
        {...buildProps({
          convertingFromKit: true,
          showInlineIngForm: true,
          recipeRows: [{ key: 'r1', ingredientId: 'ing_1', quantityText: '1', unit: 'kg' }],
          liveRecipeSummary: {
            batchCostCents: 800,
            unitCostCents: 800,
            recipeYield: 1,
            hasIncompatibleUnits: false,
            missingIngredientsCount: 0,
            lines: [],
          },
          onSaveInlineIngredient,
          onConcludeRecipe,
        })}
      />
    );

    expect(screen.getByText('Converter Kit em Produto')).toBeInTheDocument();
    expect(screen.getByText('Cadastrar novo ingrediente')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar e adicionar na receita' }));
    expect(onSaveInlineIngredient).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Concluir receita' }));
    expect(onConcludeRecipe).toHaveBeenCalledTimes(1);
  });
});
