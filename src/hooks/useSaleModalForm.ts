import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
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
} from '@/src/utils/ledger';
import type {
  CustomerBalanceSummary,
  CustomerInput,
  CustomUnit,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductInput,
  Sale,
  SaleInput,
  SaleItem,
  SaleLineDraft,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

export interface SaleDraftRow {
  key: string;
  productId: string;
  fallbackName?: string;
  fallbackUnit?: string;
  quantityText: string;
  unitPriceText: string;
}

function createInitialSaleRows(activeProducts: Product[]): SaleDraftRow[] {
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

export interface UseSaleModalFormOptions {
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
  onSaleCustomerUsed?: (customerId: string) => void;
}

/**
 * Gerencia estado, busca de cliente, cadastro inline e cálculo de totais/margem do modal de venda.
 */
export function useSaleModalForm({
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
  onSaleCustomerUsed,
}: UseSaleModalFormOptions) {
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
  const [rows, setRows] = useState<SaleDraftRow[]>(() => {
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
    return createInitialSaleRows(activeProducts);
  });
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consecutiveSuccess, setConsecutiveSuccess] = useState<string | null>(null);

  const persistedSaleState = useMemo(
    () => ({
      customerId,
      customerQuery,
      showNewCustomerForm,
      newCustomerName,
      newCustomerPhone,
      newCustomerDocument,
      newCustomerCreditLimitText,
      showNewProductForm,
      newProductName,
      newProductUnit,
      newProductPriceText,
      newProductCategory,
      newProductSku,
      saleType,
      cashMethod,
      saleDate,
      dueDate,
      dueDateEdited,
      discountMode,
      discountText,
      notes,
      rowsEdited,
      rows,
    }),
    [
      customerId,
      customerQuery,
      showNewCustomerForm,
      newCustomerName,
      newCustomerPhone,
      newCustomerDocument,
      newCustomerCreditLimitText,
      showNewProductForm,
      newProductName,
      newProductUnit,
      newProductPriceText,
      newProductCategory,
      newProductSku,
      saleType,
      cashMethod,
      saleDate,
      dueDate,
      dueDateEdited,
      discountMode,
      discountText,
      notes,
      rowsEdited,
      rows,
    ]
  );

  const restoreSaleState = useCallback((saved: typeof persistedSaleState) => {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.customerId === 'string') setCustomerId(saved.customerId);
    if (typeof saved.customerQuery === 'string') setCustomerQuery(saved.customerQuery);
    if (typeof saved.showNewCustomerForm === 'boolean') setShowNewCustomerForm(saved.showNewCustomerForm);
    if (typeof saved.newCustomerName === 'string') setNewCustomerName(saved.newCustomerName);
    if (typeof saved.newCustomerPhone === 'string') setNewCustomerPhone(saved.newCustomerPhone);
    if (typeof saved.newCustomerDocument === 'string') setNewCustomerDocument(saved.newCustomerDocument);
    if (typeof saved.newCustomerCreditLimitText === 'string') {
      setNewCustomerCreditLimitText(saved.newCustomerCreditLimitText);
    }
    if (typeof saved.showNewProductForm === 'boolean') setShowNewProductForm(saved.showNewProductForm);
    if (typeof saved.newProductName === 'string') setNewProductName(saved.newProductName);
    if (typeof saved.newProductUnit === 'string') setNewProductUnit(saved.newProductUnit);
    if (typeof saved.newProductPriceText === 'string') setNewProductPriceText(saved.newProductPriceText);
    if (typeof saved.newProductCategory === 'string') setNewProductCategory(saved.newProductCategory);
    if (typeof saved.newProductSku === 'string') setNewProductSku(saved.newProductSku);
    if (saved.saleType === 'credit' || saved.saleType === 'cash') setSaleType(saved.saleType);
    if (typeof saved.cashMethod === 'string') setCashMethod(saved.cashMethod);
    if (typeof saved.saleDate === 'string') setSaleDate(saved.saleDate);
    if (typeof saved.dueDate === 'string') setDueDate(saved.dueDate);
    if (typeof saved.dueDateEdited === 'boolean') setDueDateEdited(saved.dueDateEdited);
    if (saved.discountMode === 'brl' || saved.discountMode === 'percent') setDiscountMode(saved.discountMode);
    if (typeof saved.discountText === 'string') setDiscountText(saved.discountText);
    if (typeof saved.notes === 'string') setNotes(saved.notes);
    if (typeof saved.rowsEdited === 'boolean') setRowsEdited(saved.rowsEdited);
    if (Array.isArray(saved.rows) && saved.rows.length > 0) setRows(saved.rows);
  }, []);

  const { clearPersisted } = usePersistOnHide(
    `contacerta:form:sale:${editingSale?.id ?? 'new'}`,
    persistedSaleState,
    restoreSaleState,
    { enabled: open }
  );

  function handleClose() {
    clearPersisted();
    onClose();
  }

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

  function cancelNewCustomerForm() {
    setShowNewCustomerForm(false);
    customerInputRef.current?.focus();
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

      const newRow: SaleDraftRow = {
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

  function updateRowField(rowKey: string, field: 'quantityText' | 'unitPriceText', value: string) {
    setRowsEdited(true);
    setRows((prev) => prev.map((r) => (r.key === rowKey ? { ...r, [field]: value } : r)));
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

  function handleSaleDateChange(nextSaleDate: string) {
    setSaleDate(nextSaleDate);
    if (!dueDateEdited && BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(nextSaleDate)) {
      setDueDate(getFirstDayOfNextMonthISO(nextSaleDate));
    }
  }

  function handleDueDateChange(nextDueDate: string) {
    setDueDate(nextDueDate);
    setDueDateEdited(true);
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
        clearPersisted();
        onSaleCustomerUsed?.(selectedSummary.customer.id);
        onClose();
      } else {
        await onCreateSale(payload);
        clearPersisted();
        onSaleCustomerUsed?.(selectedSummary.customer.id);
        if (keepOpenForSameCustomer) {
          setRows(createInitialSaleRows(activeProducts));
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
      clearPersisted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir venda.');
      setSubmitting(false);
    }
  }

  return {
    isEditing,
    productUnitOptions,
    paymentMethodOptions,
    categoryOptions,
    mergedBalances,
    mergedProducts,
    selectableProducts: activeProducts,
    customerId,
    customerQuery,
    customerDropdownOpen,
    setCustomerDropdownOpen,
    highlightedIndex,
    selectedSummary,
    lastCustomerSummary,
    filteredCustomers,
    selectCustomer,
    clearSelectedCustomer,
    handleCustomerInputChange,
    handleCustomerKeyDown,
    showNewCustomerForm,
    openNewCustomerForm,
    cancelNewCustomerForm,
    newCustomerName,
    setNewCustomerName,
    newCustomerPhone,
    setNewCustomerPhone,
    newCustomerDocument,
    setNewCustomerDocument,
    newCustomerCreditLimitText,
    setNewCustomerCreditLimitText,
    newCustomerError,
    savingNewCustomer,
    handleSaveNewCustomer,
    showNewProductForm,
    setShowNewProductForm,
    openNewProductForm,
    newProductName,
    setNewProductName,
    newProductUnit,
    setNewProductUnit,
    newProductPriceText,
    setNewProductPriceText,
    newProductCategory,
    setNewProductCategory,
    newProductSku,
    setNewProductSku,
    newProductError,
    savingNewProduct,
    handleSaveNewProduct,
    saleType,
    setSaleType,
    cashMethod,
    setCashMethod,
    saleDate,
    handleSaleDateChange,
    dueDate,
    handleDueDateChange,
    discountMode,
    setDiscountMode,
    discountText,
    setDiscountText,
    notes,
    setNotes,
    rows,
    handleSelectProduct,
    updateRowField,
    addRow,
    removeRow,
    grossTotalCents,
    parsedDiscountCents,
    totalCents,
    isCashSale,
    hasAnyCostPreview,
    estimatedCostCents,
    estimatedProfitCents,
    projectedBalanceCents,
    exceedsCreditLimit,
    submitting,
    confirmDelete,
    setConfirmDelete,
    error,
    setError,
    consecutiveSuccess,
    customerInputRef,
    newCustomerNameRef,
    newProductNameRef,
    submitSale,
    handleSubmit,
    handleDelete,
    handleClose,
  };
}
