import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, PackagePlus, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import { CategorySelectWithCreate } from '@/src/components/CategorySelectWithCreate';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import {
  BLUEPRINT_LIMITS,
  calculateLineSubtotalCents,
  centsToInputString,
  collectProductCategories,
  filterCustomerBalancesByQuery,
  formatBRL,
  getFirstDayOfNextMonthISO,
  getPaymentMethodLabel,
  getTodayISODate,
  mergePaymentMethodOptions,
  mergeUnitOptions,
  parseBRLToCents,
  PRODUCT_UNITS,
} from '@/src/lib/ledger';
import type {
  CustomerBalanceSummary,
  CustomerInput,
  CustomUnit,
  CustomUnitInput,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductCategoryInput,
  ProductInput,
  Sale,
  SaleInput,
  SaleItem,
  SaleLineDraft,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

interface SaleModalProps {
  open: boolean;
  onClose: () => void;
  balances: CustomerBalanceSummary[];
  products: Product[];
  categories?: ProductCategory[];
  customUnits?: CustomUnit[];
  paymentMethods?: WorkspacePaymentMethod[];
  initialCustomerId?: string;
  lastCustomerId?: string;
  editingSale?: Sale | null;
  editingSaleItems?: SaleItem[];
  onCreateSale: (input: SaleInput) => Promise<string>;
  onUpdateSale?: (saleId: string, input: SaleInput) => Promise<void>;
  onDeleteSale?: (saleId: string) => Promise<void>;
  onCreateCustomer?: (input: CustomerInput) => Promise<string>;
  onCreateProduct?: (input: ProductInput) => Promise<string>;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onSaleCustomerUsed?: (customerId: string) => void;
}

interface DraftRow {
  key: string;
  productId: string;
  fallbackName?: string;
  fallbackUnit?: string;
  quantityText: string;
  unitPriceText: string;
}

function createInitialRows(activeProducts: Product[]): DraftRow[] {
  const first = activeProducts[0];
  return [
    {
      key: `row-${Date.now()}`,
      productId: first?.id ?? '',
      fallbackName: first?.name,
      fallbackUnit: first?.unit,
      quantityText: '1',
      unitPriceText: first ? centsToInputString(first.unitPriceCents) : '',
    },
  ];
}

/**
 * Modal de lançamento e edição de vendas (a prazo ou com baixa automática à vista).
 * Suporta busca rápida de cliente e produto, cadastro inline de cliente/produto,
 * aplicação de desconto, preservação de custo histórico e alerta de limite de crédito.
 */
export function SaleModal({
  open,
  onClose,
  balances,
  products,
  categories = [],
  customUnits = [],
  paymentMethods = [],
  initialCustomerId,
  lastCustomerId,
  editingSale,
  editingSaleItems,
  onCreateSale,
  onUpdateSale,
  onDeleteSale,
  onCreateCustomer,
  onCreateProduct,
  onCreateCategory,
  onCreateCustomUnit,
  onSaleCustomerUsed,
}: SaleModalProps) {
  const isEditing = Boolean(editingSale);
  const today = getTodayISODate();

  const [createdCustomers, setCreatedCustomers] = useState<CustomerBalanceSummary[]>([]);
  const [createdProducts, setCreatedProducts] = useState<Product[]>([]);

  const productUnitOptions = useMemo(() => mergeUnitOptions(PRODUCT_UNITS, customUnits), [customUnits]);
  const paymentMethodOptions = useMemo(() => mergePaymentMethodOptions(paymentMethods), [paymentMethods]);
  const defaultCashMethod: PaymentMethod =
    paymentMethodOptions.find((m) => m.code === 'pix')?.code ?? paymentMethodOptions[0]?.code ?? 'pix';

  const mergedBalances = useMemo(() => {
    const existingIds = new Set(balances.map((b) => b.customer.id));
    const extras = createdCustomers.filter((c) => !existingIds.has(c.customer.id));
    return [...balances, ...extras].sort((a, b) =>
      a.customer.name.localeCompare(b.customer.name, 'pt-BR', { sensitivity: 'base' })
    );
  }, [balances, createdCustomers]);

  const mergedProducts = useMemo(() => {
    const existingIds = new Set(products.map((p) => p.id));
    const extras = createdProducts.filter((p) => !existingIds.has(p.id));
    return [...products, ...extras].sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
    );
  }, [products, createdProducts]);

  const categoryOptions = useMemo(
    () => collectProductCategories(mergedProducts, categories),
    [mergedProducts, categories]
  );

  const activeProducts = useMemo(
    () => mergedProducts.filter((p) => p.active && p.showInSales !== false),
    [mergedProducts]
  );

  const initialSelectedId = editingSale?.customerId || initialCustomerId || '';
  const initialSelectedSummary = mergedBalances.find((b) => b.customer.id === initialSelectedId) ?? null;

  const [customerId, setCustomerId] = useState(initialSelectedSummary ? initialSelectedId : '');
  const [customerQuery, setCustomerQuery] = useState(initialSelectedSummary?.customer.name ?? '');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerDocument, setNewCustomerDocument] = useState('');
  const [newCustomerCreditLimitText, setNewCustomerCreditLimitText] = useState('');
  const [newCustomerError, setNewCustomerError] = useState<string | null>(null);
  const [savingNewCustomer, setSavingNewCustomer] = useState(false);

  const [showNewProductForm, setShowNewProductForm] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newProductUnit, setNewProductUnit] = useState('un');
  const [newProductPriceText, setNewProductPriceText] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('Geral');
  const [newProductSku, setNewProductSku] = useState('');
  const [newProductError, setNewProductError] = useState<string | null>(null);
  const [savingNewProduct, setSavingNewProduct] = useState(false);

  const [saleType, setSaleType] = useState<'credit' | 'cash'>('credit');
  const [cashMethod, setCashMethod] = useState<PaymentMethod>(defaultCashMethod);
  const [saleDate, setSaleDate] = useState(editingSale?.saleDate || today);
  const [dueDate, setDueDate] = useState(editingSale?.dueDate || getFirstDayOfNextMonthISO(today));
  const [dueDateEdited, setDueDateEdited] = useState(Boolean(editingSale));
  const [discountMode, setDiscountMode] = useState<'brl' | 'percent'>('brl');
  const [discountText, setDiscountText] = useState(
    editingSale?.discountCents && editingSale.discountCents > 0
      ? centsToInputString(editingSale.discountCents)
      : ''
  );
  const [notes, setNotes] = useState(editingSale?.notes || '');
  const [rowsEdited, setRowsEdited] = useState(Boolean(editingSale));
  const [rows, setRows] = useState<DraftRow[]>(() => {
    if (editingSale && editingSaleItems && editingSaleItems.length > 0) {
      return editingSaleItems.map((item, idx) => ({
        key: `edit-${item.id}-${idx}`,
        productId: item.productId,
        fallbackName: item.productNameSnapshot,
        fallbackUnit: item.unitSnapshot,
        quantityText: String(item.quantity),
        unitPriceText: centsToInputString(item.unitPriceCents),
      }));
    }
    return createInitialRows(activeProducts);
  });
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consecutiveSuccess, setConsecutiveSuccess] = useState<string | null>(null);

  const customerInputRef = useRef<HTMLInputElement | null>(null);
  const newCustomerNameRef = useRef<HTMLInputElement | null>(null);
  const newProductNameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || isEditing) return;
    const frame = requestAnimationFrame(() => {
      customerInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, isEditing]);

  useEffect(() => {
    if (showNewCustomerForm) {
      const frame = requestAnimationFrame(() => {
        newCustomerNameRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [showNewCustomerForm]);

  useEffect(() => {
    if (showNewProductForm) {
      const frame = requestAnimationFrame(() => {
        newProductNameRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [showNewProductForm]);

  const selectedSummary = mergedBalances.find((b) => b.customer.id === customerId) ?? null;
  const lastCustomerSummary =
    !isEditing && lastCustomerId && lastCustomerId !== customerId
      ? mergedBalances.find((b) => b.customer.id === lastCustomerId) ?? null
      : null;

  const filteredCustomers = useMemo(() => {
    if (selectedSummary && customerQuery.trim() === selectedSummary.customer.name.trim()) {
      return mergedBalances;
    }
    return filterCustomerBalancesByQuery(mergedBalances, customerQuery);
  }, [mergedBalances, customerQuery, selectedSummary]);

  if (!open) return null;

  function selectCustomer(summary: CustomerBalanceSummary) {
    setCustomerId(summary.customer.id);
    setCustomerQuery(summary.customer.name);
    setCustomerDropdownOpen(false);
    setHighlightedIndex(0);
    setShowNewCustomerForm(false);
    setError(null);
  }

  function clearSelectedCustomer() {
    setCustomerId('');
    setCustomerQuery('');
    setCustomerDropdownOpen(true);
    setHighlightedIndex(0);
    customerInputRef.current?.focus();
  }

  function handleCustomerInputChange(nextValue: string) {
    setCustomerQuery(nextValue);
    setCustomerDropdownOpen(true);
    setHighlightedIndex(0);
    if (selectedSummary && nextValue !== selectedSummary.customer.name) {
      setCustomerId('');
    }
  }

  function handleCustomerKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCustomerDropdownOpen(true);
      setHighlightedIndex((prev) =>
        filteredCustomers.length === 0 ? 0 : Math.min(prev + 1, filteredCustomers.length - 1)
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && customerDropdownOpen && filteredCustomers.length > 0) {
      e.preventDefault();
      const target = filteredCustomers[highlightedIndex] ?? filteredCustomers[0];
      if (target) {
        selectCustomer(target);
      }
    } else if (e.key === 'Escape') {
      setCustomerDropdownOpen(false);
    }
  }

  function openNewCustomerForm(prefillName?: string) {
    const candidateName = prefillName ?? (selectedSummary ? '' : customerQuery.trim());
    setNewCustomerName(candidateName);
    setNewCustomerPhone('');
    setNewCustomerDocument('');
    setNewCustomerCreditLimitText('');
    setNewCustomerError(null);
    setCustomerDropdownOpen(false);
    setShowNewCustomerForm(true);
  }

  async function handleSaveNewCustomer() {
    if (!onCreateCustomer) return;
    setNewCustomerError(null);

    let creditLimitCents = 0;
    if (newCustomerCreditLimitText.trim()) {
      const parsed = parseBRLToCents(newCustomerCreditLimitText);
      if (parsed === null) {
        setNewCustomerError('Informe um limite de crédito válido (ex.: 500,00) ou deixe em branco.');
        return;
      }
      creditLimitCents = parsed;
    }

    const payload: CustomerInput = {
      name: newCustomerName.trim(),
      phone: newCustomerPhone.trim(),
      document: newCustomerDocument.trim(),
      address: '',
      creditLimitCents,
      notes: '',
    };

    setSavingNewCustomer(true);
    try {
      const newId = await onCreateCustomer(payload);
      const now = Date.now();
      const syntheticSummary: CustomerBalanceSummary = {
        customer: {
          id: newId,
          ownerId: '',
          name: payload.name,
          phone: payload.phone,
          document: payload.document,
          address: '',
          creditLimitCents: payload.creditLimitCents,
          notes: '',
          createdAtMs: now,
          updatedAtMs: now,
        },
        totalPurchasedCents: 0,
        totalPaidCents: 0,
        balanceDueCents: 0,
        overdueCents: 0,
        openSalesCount: 0,
        itemsCount: 0,
        lastSaleDate: null,
        lastPaymentDate: null,
        nextDueDate: null,
        status: 'quitado',
        creditLimitExceeded: false,
      };
      setCreatedCustomers((prev) => [...prev, syntheticSummary]);
      selectCustomer(syntheticSummary);
      setConsecutiveSuccess(`Cliente "${payload.name}" cadastrado e selecionado.`);
    } catch (err) {
      setNewCustomerError(err instanceof Error ? err.message : 'Erro ao cadastrar cliente.');
    } finally {
      setSavingNewCustomer(false);
    }
  }

  function openNewProductForm() {
    setNewProductName('');
    setNewProductUnit('un');
    setNewProductPriceText('');
    setNewProductCategory('Geral');
    setNewProductSku('');
    setNewProductError(null);
    setShowNewProductForm(true);
  }

  async function handleSaveNewProduct() {
    if (!onCreateProduct) return;
    setNewProductError(null);

    const parsedCents = parseBRLToCents(newProductPriceText);
    if (parsedCents === null) {
      setNewProductError('Informe um preço válido (ex.: 29,90 ou 0,00).');
      return;
    }

    const payload: ProductInput = {
      name: newProductName.trim(),
      sku: newProductSku.trim(),
      category: newProductCategory.trim() || 'Geral',
      unit: newProductUnit || 'un',
      unitPriceCents: parsedCents,
      active: true,
      showInSales: true,
    };

    setSavingNewProduct(true);
    try {
      const newId = await onCreateProduct(payload);
      const now = Date.now();
      const syntheticProduct: Product = {
        id: newId,
        ownerId: '',
        name: payload.name,
        sku: payload.sku,
        category: payload.category,
        unit: payload.unit,
        unitPriceCents: payload.unitPriceCents,
        active: true,
        showInSales: true,
        createdAtMs: now,
        updatedAtMs: now,
      };
      setCreatedProducts((prev) => [...prev, syntheticProduct]);

      const newRow: DraftRow = {
        key: `row-${Date.now()}-${rows.length}`,
        productId: newId,
        fallbackName: payload.name,
        fallbackUnit: payload.unit,
        quantityText: '1',
        unitPriceText: centsToInputString(payload.unitPriceCents),
      };

      setRows((prev) => {
        if (prev.length === 1 && (!prev[0].productId || !rowsEdited)) {
          return [newRow];
        }
        return [...prev, newRow];
      });
      setRowsEdited(true);
      setShowNewProductForm(false);
      setError(null);
      setConsecutiveSuccess(`Produto "${payload.name}" cadastrado e adicionado aos itens da venda.`);
    } catch (err) {
      setNewProductError(err instanceof Error ? err.message : 'Erro ao cadastrar produto.');
    } finally {
      setSavingNewProduct(false);
    }
  }

  function handleSelectProduct(rowKey: string, nextProductId: string) {
    const product = mergedProducts.find((p) => p.id === nextProductId);
    setRowsEdited(true);
    setRows((prev) =>
      prev.map((row) =>
        row.key === rowKey
          ? {
              ...row,
              productId: nextProductId,
              fallbackName: product?.name ?? row.fallbackName,
              fallbackUnit: product?.unit ?? row.fallbackUnit,
              unitPriceText: product ? centsToInputString(product.unitPriceCents) : row.unitPriceText,
            }
          : row
      )
    );
  }

  function addRow() {
    const first = activeProducts[0] ?? mergedProducts[0];
    setRowsEdited(true);
    setRows((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${prev.length}`,
        productId: first?.id ?? '',
        fallbackName: first?.name,
        fallbackUnit: first?.unit,
        quantityText: '1',
        unitPriceText: first ? centsToInputString(first.unitPriceCents) : '',
      },
    ]);
  }

  function removeRow(rowKey: string) {
    setRowsEdited(true);
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.key !== rowKey)));
  }

  const hasInvalidUnitPrice = rows.some((row) => row.productId && parseBRLToCents(row.unitPriceText) === null);

  const computedItems: SaleLineDraft[] = rows
    .map((row) => {
      const product = mergedProducts.find((p) => p.id === row.productId);
      const qty = Number(row.quantityText.replace(',', '.'));
      const priceCents = parseBRLToCents(row.unitPriceText) ?? 0;
      return {
        productId: row.productId,
        productNameSnapshot: product?.name ?? row.fallbackName ?? '',
        unitSnapshot: product?.unit ?? row.fallbackUnit ?? 'un',
        quantity: Number.isFinite(qty) && qty > 0 ? qty : 0,
        unitPriceCents: priceCents,
      };
    })
    .filter((i) => i.productId && i.productNameSnapshot);

  const grossTotalCents = computedItems.reduce(
    (acc, item) => acc + calculateLineSubtotalCents(item.quantity, item.unitPriceCents),
    0
  );

  let parsedDiscountCents = 0;
  let discountInvalid = false;
  if (discountText.trim()) {
    if (discountMode === 'brl') {
      const parsed = parseBRLToCents(discountText);
      if (parsed === null) {
        discountInvalid = true;
      } else {
        parsedDiscountCents = parsed;
      }
    } else {
      const pct = Number(discountText.replace('%', '').replace(',', '.').trim());
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        discountInvalid = true;
      } else {
        parsedDiscountCents = Math.round(grossTotalCents * (pct / 100));
      }
    }
  }

  const totalCents = Math.max(0, grossTotalCents - parsedDiscountCents);
  const isCashSale = !isEditing && saleType === 'cash';

  let estimatedCostCents = 0;
  let hasAnyCostPreview = false;
  for (const item of computedItems) {
    const prod = mergedProducts.find((p) => p.id === item.productId);
    const existingItemMatch = editingSaleItems?.find((ei) => ei.productId === item.productId);
    const unitCost = existingItemMatch?.unitCostCents ?? prod?.costPriceCents;
    if (typeof unitCost === 'number' && Number.isFinite(unitCost)) {
      hasAnyCostPreview = true;
      estimatedCostCents += calculateLineSubtotalCents(item.quantity, unitCost);
    }
  }
  const estimatedProfitCents = totalCents - estimatedCostCents;

  const previousSaleContribution =
    editingSale && editingSale.status !== 'cancelled' && editingSale.customerId === customerId
      ? editingSale.totalCents
      : 0;
  const projectedBalanceCents =
    (selectedSummary?.balanceDueCents ?? 0) - previousSaleContribution + (isCashSale ? 0 : totalCents);
  const exceedsCreditLimit =
    !isCashSale &&
    Boolean(selectedSummary) &&
    selectedSummary!.customer.creditLimitCents > 0 &&
    projectedBalanceCents > selectedSummary!.customer.creditLimitCents;

  async function submitSale(keepOpenForSameCustomer: boolean) {
    setError(null);
    setConsecutiveSuccess(null);

    if (!customerId || !selectedSummary) {
      setError('Busque e selecione um cliente da lista (ou cadastre um novo) antes de salvar a venda.');
      setCustomerDropdownOpen(true);
      customerInputRef.current?.focus();
      return;
    }

    if (hasInvalidUnitPrice) {
      setError('Informe um preço unitário válido para todos os itens selecionados.');
      return;
    }

    if (discountInvalid) {
      setError(
        discountMode === 'percent'
          ? 'Informe um percentual de desconto válido entre 0% e 100%.'
          : 'Informe um valor de desconto válido (ex.: 10,00).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload: SaleInput = {
        customerId: selectedSummary.customer.id,
        saleDate,
        dueDate: isCashSale ? saleDate : dueDate,
        discountCents: parsedDiscountCents,
        notes,
        items: computedItems,
        cashPayment: isCashSale ? { method: cashMethod } : undefined,
      };
      if (editingSale && onUpdateSale) {
        await onUpdateSale(editingSale.id, payload);
        onSaleCustomerUsed?.(selectedSummary.customer.id);
        onClose();
      } else {
        await onCreateSale(payload);
        onSaleCustomerUsed?.(selectedSummary.customer.id);
        if (keepOpenForSameCustomer) {
          setRows(createInitialRows(activeProducts));
          setRowsEdited(false);
          setDiscountText('');
          setDiscountMode('brl');
          setNotes('');
          setConsecutiveSuccess(
            isCashSale
              ? `Venda à vista de ${formatBRL(totalCents)} (${getPaymentMethodLabel(cashMethod, paymentMethods)}) registrada e baixada para ${selectedSummary.customer.name}. Lance a próxima abaixo.`
              : `Venda de ${formatBRL(totalCents)} registrada para ${selectedSummary.customer.name}. Lance a próxima abaixo.`
          );
        } else {
          onClose();
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEditing
            ? 'Erro ao atualizar venda.'
            : isCashSale
              ? 'Erro ao registrar venda à vista.'
              : 'Erro ao registrar venda a prazo.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitSale(false);
  }

  async function handleDelete() {
    if (!editingSale || !onDeleteSale) return;
    setError(null);
    setSubmitting(true);
    try {
      await onDeleteSale(editingSale.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir venda.');
      setSubmitting(false);
    }
  }

  const selectableProducts = activeProducts;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEditing ? (
                'Editar Venda para Pagamento Futuro'
              ) : (
                <>
                  <span className="md:hidden">Nova Venda</span>
                  <span className="hidden md:inline">Nova Venda para Pagamento Futuro</span>
                </>
              )}
            </h2>
            <p className={`${isEditing ? '' : 'hidden md:block '}text-xs text-slate-500 mt-0.5`}>
              {isEditing
                ? 'Atualize cliente, datas, itens vendidos ou observações desta venda.'
                : isCashSale
                  ? 'A venda será registrada e o pagamento será baixado automaticamente na mesma data.'
                  : 'Os itens selecionados serão somados ao saldo devedor do cliente.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center -mr-2 -mt-1 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
          {error && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{error}</div>
          )}
          {consecutiveSuccess && (
            <div className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{consecutiveSuccess}</span>
            </div>
          )}

          {!isEditing && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Modalidade da venda</label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setSaleType('credit');
                    setError(null);
                  }}
                  className={`min-h-[40px] sm:min-h-0 py-1.5 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors ${
                    saleType === 'credit'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  A prazo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaleType('cash');
                    setError(null);
                  }}
                  className={`min-h-[40px] sm:min-h-0 py-1.5 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors ${
                    saleType === 'cash'
                      ? 'bg-white text-emerald-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  À vista
                </button>
              </div>
            </div>
          )}

          {/* Customer Search + Inline New Customer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-sm font-medium text-slate-700">Cliente *</label>
              {onCreateCustomer && !showNewCustomerForm && (
                <button
                  type="button"
                  onClick={() => openNewCustomerForm()}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-2 text-xs font-medium text-slate-900 hover:bg-slate-100 rounded-lg"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Novo cliente
                </button>
              )}
            </div>

            {showNewCustomerForm ? (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 sm:p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Cadastrar novo cliente</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewCustomerForm(false);
                      customerInputRef.current?.focus();
                    }}
                    className="min-h-[36px] px-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Cancelar
                  </button>
                </div>

                {newCustomerError && (
                  <div className="p-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                    {newCustomerError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nome completo *</label>
                    <input
                      ref={newCustomerNameRef}
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX}
                      value={newCustomerName}
                      onChange={(e) => setNewCustomerName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSaveNewCustomer();
                        }
                      }}
                      placeholder="Ex.: Maria Oliveira"
                      className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Telefone / WhatsApp</label>
                    <input
                      type="tel"
                      maxLength={BLUEPRINT_LIMITS.CUSTOMER_PHONE_MAX}
                      value={newCustomerPhone}
                      onChange={(e) => setNewCustomerPhone(e.target.value)}
                      placeholder="Ex.: (11) 99999-0000"
                      className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">CPF / CNPJ</label>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.CUSTOMER_DOCUMENT_MAX}
                      value={newCustomerDocument}
                      onChange={(e) => setNewCustomerDocument(e.target.value)}
                      placeholder="Opcional"
                      className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Limite de crédito (R$)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={newCustomerCreditLimitText}
                      onChange={(e) => setNewCustomerCreditLimitText(e.target.value)}
                      placeholder="Ex.: 500,00 (opcional)"
                      className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div className="flex items-end justify-end">
                    <button
                      type="button"
                      disabled={savingNewCustomer}
                      onClick={() => void handleSaveNewCustomer()}
                      className="w-full sm:w-auto min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      {savingNewCustomer ? 'Salvando...' : 'Salvar e Selecionar'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={customerInputRef}
                    type="text"
                    value={customerQuery}
                    onClick={() => setCustomerDropdownOpen(true)}
                    onBlur={() => {
                      setTimeout(() => setCustomerDropdownOpen(false), 150);
                    }}
                    onChange={(e) => handleCustomerInputChange(e.target.value)}
                    onKeyDown={handleCustomerKeyDown}
                    placeholder="Digite o nome, telefone ou CPF/CNPJ..."
                    aria-label="Buscar cliente"
                    className={`w-full pl-9 pr-11 py-2.5 sm:py-2 text-base sm:text-sm bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 ${
                      selectedSummary ? 'border-slate-300 text-slate-900 font-medium' : 'border-slate-300 text-slate-900'
                    }`}
                  />
                  {(customerQuery || customerId) && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={clearSelectedCustomer}
                      aria-label="Limpar cliente selecionado"
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}

                  {customerDropdownOpen && (
                    <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                      {filteredCustomers.length === 0 ? (
                        <div className="px-3 py-3 text-xs text-slate-600 flex items-center justify-between gap-3">
                          <span>
                            {mergedBalances.length === 0
                              ? 'Nenhum cliente cadastrado ainda.'
                              : `Nenhum cliente encontrado para "${customerQuery}".`}
                          </span>
                          {onCreateCustomer && (
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => openNewCustomerForm(customerQuery.trim())}
                              className="inline-flex items-center gap-1 min-h-[36px] px-2 font-medium text-slate-900 hover:underline whitespace-nowrap shrink-0"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              Cadastrar novo
                            </button>
                          )}
                        </div>
                      ) : (
                        filteredCustomers.map((b, idx) => {
                          const isSelected = b.customer.id === customerId;
                          const isHighlighted = idx === highlightedIndex;
                          return (
                            <button
                              key={b.customer.id}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => selectCustomer(b)}
                              className={`w-full min-h-[48px] px-3 py-2.5 text-left text-sm flex items-center justify-between gap-3 transition-colors ${
                                isHighlighted ? 'bg-slate-100' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900 truncate flex items-center gap-1.5">
                                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                                  <span className="truncate">{b.customer.name}</span>
                                </div>
                                {(b.customer.phone || b.customer.document) && (
                                  <div className="text-xs text-slate-500 truncate">
                                    {[b.customer.phone, b.customer.document].filter(Boolean).join(' · ')}
                                  </div>
                                )}
                              </div>
                              <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                                Saldo: {formatBRL(b.balanceDueCents)}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {(selectedSummary || mergedBalances.length === 0 || lastCustomerSummary) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    {selectedSummary ? (
                      <span className="text-emerald-700 font-medium">
                        Selecionado: {selectedSummary.customer.name} (Saldo:{' '}
                        <span className="font-mono tabular-nums">{formatBRL(selectedSummary.balanceDueCents)}</span>)
                      </span>
                    ) : mergedBalances.length === 0 ? (
                      <span className="text-slate-500">
                        Nenhum cliente cadastrado ainda. Toque em "Novo cliente" para cadastrar.
                      </span>
                    ) : (
                      <span />
                    )}

                    {lastCustomerSummary && (
                      <button
                        type="button"
                        onClick={() => selectCustomer(lastCustomerSummary)}
                        className="min-h-[32px] text-slate-700 hover:text-slate-900 font-medium underline whitespace-nowrap"
                      >
                        Usar último: {lastCustomerSummary.customer.name}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Dates (2 columns, no quick-term buttons) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Data da venda *</label>
              <input
                type="date"
                required
                value={saleDate}
                onChange={(e) => {
                  const nextSaleDate = e.target.value;
                  setSaleDate(nextSaleDate);
                  if (!dueDateEdited && BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(nextSaleDate)) {
                    setDueDate(getFirstDayOfNextMonthISO(nextSaleDate));
                  }
                }}
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {isCashSale ? (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Forma de recebimento *</label>
                <select
                  value={cashMethod}
                  onChange={(e) => setCashMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {paymentMethodOptions.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-emerald-700 mt-1">
                  Baixa automática registrada na data da venda.
                </p>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Vencimento combinado *</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => {
                    setDueDate(e.target.value);
                    setDueDateEdited(true);
                  }}
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            )}
          </div>

          {/* Line Items + Inline New Product */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-medium text-slate-700">Itens vendidos *</label>
              <div className="flex items-center gap-2 sm:gap-4">
                {onCreateProduct && !showNewProductForm && (
                  <button
                    type="button"
                    onClick={openNewProductForm}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-2 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                    Novo produto
                  </button>
                )}
                <button
                  type="button"
                  onClick={addRow}
                  disabled={selectableProducts.length === 0}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-2 text-xs font-medium text-slate-900 hover:bg-slate-100 rounded-lg disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar item
                </button>
              </div>
            </div>

            {showNewProductForm && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 sm:p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Cadastrar novo produto</span>
                  <button
                    type="button"
                    onClick={() => setShowNewProductForm(false)}
                    className="min-h-[36px] px-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Cancelar
                  </button>
                </div>

                {newProductError && (
                  <div className="p-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                    {newProductError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nome do produto *</label>
                    <input
                      ref={newProductNameRef}
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
                      value={newProductName}
                      onChange={(e) => setNewProductName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSaveNewProduct();
                        }
                      }}
                      placeholder="Ex.: Café Torrado 500g"
                      className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Unidade *</label>
                    <UnitSelectWithCreate
                      value={newProductUnit}
                      onChange={setNewProductUnit}
                      options={productUnitOptions}
                      onCreateUnit={onCreateCustomUnit}
                      ariaLabel="Unidade do novo produto"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Preço padrão (R$) *</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={newProductPriceText}
                      onChange={(e) => setNewProductPriceText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSaveNewProduct();
                        }
                      }}
                      placeholder="Ex.: 19,90 ou 0,00"
                      className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Categoria</label>
                    <CategorySelectWithCreate
                      value={newProductCategory}
                      onChange={setNewProductCategory}
                      categories={categoryOptions}
                      onCreateCategory={onCreateCategory}
                      placeholder="Geral"
                      required={false}
                      ariaLabel="Categoria do novo produto"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Código / SKU</label>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.PRODUCT_SKU_MAX}
                      value={newProductSku}
                      onChange={(e) => setNewProductSku(e.target.value)}
                      placeholder="Opcional"
                      className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-4 flex items-end justify-end">
                    <button
                      type="button"
                      disabled={savingNewProduct}
                      onClick={() => void handleSaveNewProduct()}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      {savingNewProduct ? 'Salvando...' : 'Salvar Produto'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {selectableProducts.length === 0 ? (
              <div className="border border-dashed border-slate-300 rounded-lg p-4 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>
                  Nenhum produto disponível para venda. Cadastre um produto acima ou habilite a exibição na página Produtos.
                </span>
                {onCreateProduct && !showNewProductForm && (
                  <button
                    type="button"
                    onClick={openNewProductForm}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg shrink-0"
                  >
                    <PackagePlus className="w-4 h-4" />
                    Cadastrar produto
                  </button>
                )}
              </div>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {rows.map((row) => {
                  const product = mergedProducts.find((p) => p.id === row.productId);
                  const qty = Number(row.quantityText.replace(',', '.')) || 0;
                  const unitPriceCents = parseBRLToCents(row.unitPriceText) ?? 0;
                  const subtotal = calculateLineSubtotalCents(qty, unitPriceCents);

                  const rowHasInSelectable = selectableProducts.some((p) => p.id === row.productId);
                  return (
                    <div key={row.key} className="p-3 grid grid-cols-12 gap-2.5 sm:gap-3 items-end">
                      <div className="col-span-12 sm:col-span-5">
                        <label className="block text-xs text-slate-500 mb-1">Produto</label>
                        <select
                          value={row.productId}
                          onChange={(e) => handleSelectProduct(row.key, e.target.value)}
                          className="w-full px-2.5 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                        >
                          {!row.productId && <option value="">Selecione um produto...</option>}
                          {!rowHasInSelectable && row.productId && (
                            <option value={row.productId}>
                              {product?.name ?? row.fallbackName ?? 'Produto anterior'} (
                              {product?.unit ?? row.fallbackUnit ?? 'un'})
                            </option>
                          )}
                          {selectableProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {`${p.name} (${p.unit})`}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-4 sm:col-span-2">
                        <label className="block text-xs text-slate-500 mb-1 truncate">
                          Qtd ({product?.unit || row.fallbackUnit || 'un'})
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.quantityText}
                          onChange={(e) => {
                            setRowsEdited(true);
                            setRows((prev) =>
                              prev.map((r) => (r.key === row.key ? { ...r, quantityText: e.target.value } : r))
                            );
                          }}
                          className="w-full px-2.5 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                      </div>

                      <div className="col-span-4 sm:col-span-2">
                        <label className="block text-xs text-slate-500 mb-1">Unit. (R$)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.unitPriceText}
                          onChange={(e) => {
                            setRowsEdited(true);
                            setRows((prev) =>
                              prev.map((r) => (r.key === row.key ? { ...r, unitPriceText: e.target.value } : r))
                            );
                          }}
                          className="w-full px-2.5 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                      </div>

                      <div className="col-span-3 sm:col-span-2 text-right">
                        <span className="block text-xs text-slate-500 mb-1">Subtotal</span>
                        <span className="inline-block py-2.5 sm:py-2 text-xs sm:text-sm font-mono tabular-nums font-medium text-slate-900">
                          {formatBRL(subtotal)}
                        </span>
                      </div>

                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeRow(row.key)}
                          disabled={rows.length <= 1}
                          aria-label="Remover item"
                          className="min-h-[44px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg disabled:opacity-30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
            <div className="sm:col-span-7">
              <label className="block text-sm font-medium text-slate-700 mb-1">Observações da venda</label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.SALE_NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Retirado pelo portador, pagamento na sexta-feira"
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="sm:col-span-5">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-slate-700">Desconto no total</label>
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => {
                      setDiscountMode('brl');
                      setDiscountText('');
                    }}
                    className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                      discountMode === 'brl' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    R$
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDiscountMode('percent');
                      setDiscountText('');
                    }}
                    className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                      discountMode === 'percent' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    %
                  </button>
                </div>
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={discountText}
                onChange={(e) => setDiscountText(e.target.value)}
                placeholder={discountMode === 'brl' ? '0,00' : '0'}
                aria-label="Desconto no total"
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {exceedsCreditLimit && selectedSummary && (
            <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <span className="font-semibold">Atenção ao limite de crédito:</span> com esta venda, o saldo de{' '}
                {selectedSummary.customer.name} passará para{' '}
                <span className="font-mono font-semibold">{formatBRL(projectedBalanceCents)}</span>, acima do limite
                configurado de{' '}
                <span className="font-mono font-semibold">
                  {formatBRL(selectedSummary.customer.creditLimitCents)}
                </span>
                .
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-200">
            <div className="space-y-0.5">
              {parsedDiscountCents > 0 && (
                <div className="text-xs text-slate-500 font-mono tabular-nums flex items-center gap-2">
                  <span>Subtotal: {formatBRL(grossTotalCents)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700">Desconto: -{formatBRL(parsedDiscountCents)}</span>
                </div>
              )}
              {isCashSale && totalCents > 0 && (
                <div className="text-xs font-medium text-emerald-700 font-mono tabular-nums">
                  Baixa automática ({getPaymentMethodLabel(cashMethod, paymentMethods)}): -{formatBRL(totalCents)}
                </div>
              )}
              {hasAnyCostPreview && totalCents > 0 && (
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  Custo est.: {formatBRL(estimatedCostCents)} · Lucro est.:{' '}
                  <span className={estimatedProfitCents < 0 ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'}>
                    {formatBRL(estimatedProfitCents)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between sm:block">
                <span className="text-xs text-slate-500">Total da venda</span>
                <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {formatBRL(totalCents)}
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2">
              {isEditing && onDeleteSale && (
                confirmDelete ? (
                  <div className="grid grid-cols-2 sm:inline-flex items-center gap-2 sm:mr-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleDelete()}
                      className="min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                    >
                      Confirmar Exclusão
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[44px] px-2.5 py-2 text-xs font-medium text-slate-600 bg-slate-100 sm:bg-transparent hover:text-slate-900 rounded-lg"
                    >
                      Manter
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap sm:mr-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Excluir Venda
                  </button>
                )
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              {!isEditing && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitSale(true)}
                  className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  Registrar Venda e Nova
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {submitting
                  ? isEditing
                    ? 'Salvando...'
                    : 'Registrando...'
                  : isEditing
                    ? 'Salvar Alterações'
                    : 'Registrar Venda'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
