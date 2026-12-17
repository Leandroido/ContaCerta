import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CustomerFormModal } from '@/src/components/CustomerFormModal';
import { IngredientFormModal } from '@/src/components/IngredientFormModal';
import { IngredientPurchaseModal } from '@/src/components/IngredientPurchaseModal';
import { KitModal } from '@/src/components/KitModal';
import { PaymentModal } from '@/src/components/PaymentModal';
import { ProductFormModal } from '@/src/components/ProductFormModal';
import { SaleModal } from '@/src/components/SaleModal';
import type { Customer, CustomerBalanceSummary, Ingredient, Product } from '@/src/types/ledger';

const sampleCustomer: Customer = {
  id: 'cust_1',
  ownerId: 'u1',
  name: 'Mariana Souza',
  phone: '11999990000',
  document: '',
  address: '',
  notes: '',
  creditLimitCents: 0,
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

const sampleBalances: CustomerBalanceSummary[] = [
  {
    customer: sampleCustomer,
    totalPurchasedCents: 5000,
    totalPaidCents: 0,
    balanceDueCents: 5000,
    overdueCents: 0,
    openSalesCount: 1,
    itemsCount: 1,
    lastSaleDate: '2026-04-01',
    lastPaymentDate: null,
    nextDueDate: '2026-04-15',
    status: 'em_dia',
    creditLimitExceeded: false,
  },
];

const sampleIngredient: Ingredient = {
  id: 'ing_1',
  ownerId: 'u1',
  name: 'Chocolate Nobre',
  unit: 'kg',
  packageQuantity: 1,
  packagePriceCents: 4500,
  notes: '',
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

function assertPinnedTopRightCancel(dialog: HTMLElement) {
  const cancelButton = screen.getByRole('button', { name: 'Cancelar' });
  const header = cancelButton.parentElement;
  expect(header).not.toBeNull();
  expect(header).toHaveClass('sticky', 'top-0');
  expect(dialog.firstElementChild).toBe(header);
  expect(cancelButton).toHaveTextContent('');
  return cancelButton;
}

describe('Botão Cancelar fixo no topo à direita em telas de cadastro e edição', () => {
  it('mantém Cancelar fixo no topo à direita e fecha CustomerFormModal ao clicar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <CustomerFormModal
        open={true}
        editingCustomer={sampleCustomer}
        form={{
          name: sampleCustomer.name,
          phone: sampleCustomer.phone,
          document: '',
          address: '',
          creditLimitText: '',
          notes: '',
        }}
        setForm={vi.fn()}
        submitting={false}
        formError={null}
        onClose={onClose}
        onSubmit={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog');
    const cancelButton = assertPinnedTopRightCancel(dialog);
    await user.click(cancelButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mantém Cancelar fixo no topo à direita e fecha ProductFormModal ao clicar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <ProductFormModal
        open={true}
        onClose={onClose}
        editingProduct={sampleProduct}
        duplicatingProduct={false}
        convertingFromKit={false}
        canEdit={true}
        form={{
          name: sampleProduct.name,
          sku: sampleProduct.sku,
          category: sampleProduct.category,
          unit: sampleProduct.unit,
          priceText: '6,00',
          manualCostText: '2,00',
          recipeYieldText: '1',
          recipeCompleted: false,
          recipeNotes: '',
          active: true,
          showInSales: true,
        }}
        setForm={vi.fn()}
        recipeRows={[]}
        setRecipeRows={vi.fn()}
        submitting={false}
        formError={null}
        recipeActionError={null}
        setRecipeActionError={vi.fn()}
        showInlineIngForm={false}
        setShowInlineIngForm={vi.fn()}
        inlineIngForm={{
          name: '',
          unit: 'kg',
          packageQuantityText: '1',
          packagePriceText: '',
          recordedDate: '2026-04-01',
          notes: '',
        }}
        setInlineIngForm={vi.fn()}
        inlineIngError={null}
        setInlineIngError={vi.fn()}
        savingInlineIng={false}
        ingredients={[sampleIngredient]}
        ingredientsById={new Map([[sampleIngredient.id, sampleIngredient]])}
        customUnits={[]}
        productUnitOptions={[{ value: 'un', label: 'Unidade' }]}
        measureUnitOptions={[{ value: 'kg', label: 'Quilograma' }]}
        categoryOptions={['Doces']}
        liveRecipeSummary={null}
        sellingPriceCentsDraft={600}
        effectiveDraftCostCents={200}
        onAddRecipeRow={vi.fn()}
        onRemoveRecipeRow={vi.fn()}
        onChangeRecipeIngredient={vi.fn()}
        onConcludeRecipe={vi.fn()}
        onSaveInlineIngredient={vi.fn()}
        onConvertToKit={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog');
    const cancelButton = assertPinnedTopRightCancel(dialog);
    await user.click(cancelButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mantém Cancelar fixo no topo à direita e fecha KitModal ao clicar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <KitModal
        open={true}
        onClose={onClose}
        products={[sampleProduct]}
        customUnits={[]}
        ingredients={[sampleIngredient]}
        recipeItems={[]}
        kitItems={[]}
        editingKit={null}
        onSaveKit={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog');
    const cancelButton = assertPinnedTopRightCancel(dialog);
    await user.click(cancelButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mantém Cancelar fixo no topo à direita e fecha IngredientFormModal ao clicar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <IngredientFormModal
        open={true}
        onClose={onClose}
        editingIngredient={sampleIngredient}
        ingForm={{
          name: sampleIngredient.name,
          unit: sampleIngredient.unit,
          packageQuantityText: '1',
          packagePriceText: '45,00',
          recordedDate: '2026-04-01',
          notes: '',
        }}
        setIngForm={vi.fn()}
        forceLogHistory={true}
        setForceLogHistory={vi.fn()}
        ingSubmitting={false}
        ingFormError={null}
        measureUnitOptions={[{ value: 'kg', label: 'Quilograma' }]}
        ingPreviewQty={1}
        ingPreviewPrice={4500}
        onSubmit={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog');
    const cancelButton = assertPinnedTopRightCancel(dialog);
    await user.click(cancelButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mantém Cancelar fixo no topo à direita e fecha IngredientPurchaseModal ao clicar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <IngredientPurchaseModal
        open={true}
        onClose={onClose}
        ingredients={[sampleIngredient]}
        customUnits={[]}
        recipeItems={[]}
        onCreateIngredient={vi.fn()}
        onRegisterPurchase={vi.fn()}
        onPurchaseCompleted={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog');
    const cancelButton = assertPinnedTopRightCancel(dialog);
    await user.click(cancelButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mantém Cancelar fixo no topo à direita e fecha SaleModal ao clicar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <SaleModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        products={[sampleProduct]}
        onCreateSale={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog');
    const cancelButton = assertPinnedTopRightCancel(dialog);
    await user.click(cancelButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mantém Cancelar fixo no topo à direita e fecha PaymentModal ao clicar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <PaymentModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        onCreatePayment={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog');
    const cancelButton = assertPinnedTopRightCancel(dialog);
    await user.click(cancelButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('fecha o modal ao pressionar a tecla Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <CustomerFormModal
        open={true}
        editingCustomer={null}
        form={{
          name: '',
          phone: '',
          document: '',
          address: '',
          creditLimitText: '',
          notes: '',
        }}
        setForm={vi.fn()}
        submitting={false}
        formError={null}
        onClose={onClose}
        onSubmit={vi.fn()}
      />
    );

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('não fecha o modal com a tecla Escape se cancelDisabled for verdadeiro', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <CustomerFormModal
        open={true}
        editingCustomer={null}
        form={{
          name: 'Teste',
          phone: '',
          document: '',
          address: '',
          creditLimitText: '',
          notes: '',
        }}
        setForm={vi.fn()}
        submitting={true}
        formError={null}
        onClose={onClose}
        onSubmit={vi.fn()}
      />
    );

    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });
});

