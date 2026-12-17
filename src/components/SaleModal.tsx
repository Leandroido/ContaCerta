import React from 'react';
import { AlertTriangle, Check, PackagePlus, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import { SaleInlineCustomerForm } from '@/src/components/SaleInlineCustomerForm';
import { SaleInlineProductForm } from '@/src/components/SaleInlineProductForm';
import { useSaleModalForm } from '@/src/hooks/useSaleModalForm';
import {
  BLUEPRINT_LIMITS,
  calculateLineSubtotalCents,
  formatBRL,
  getPaymentMethodLabel,
  parseBRLToCents,
} from '@/src/utils/ledger';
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

/**
 * Modal de lançamento e edição de vendas à vista ou a prazo.
 */
export function SaleModal(props: SaleModalProps) {
  if (!props.open) return null;
  return <SaleModalContent {...props} />;
}

function SaleModalContent(props: SaleModalProps) {
  const {
    paymentMethods = [],
    onDeleteSale,
    onCreateCustomer,
    onCreateProduct,
    onCreateCategory,
    onCreateCustomUnit,
  } = props;

  const {
    isEditing,
    productUnitOptions,
    paymentMethodOptions,
    categoryOptions,
    mergedBalances,
    mergedProducts,
    selectableProducts,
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
  } = useSaleModalForm(props);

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
            onClick={handleClose}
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
              <SaleInlineCustomerForm
                nameInputRef={newCustomerNameRef}
                name={newCustomerName}
                onNameChange={setNewCustomerName}
                phone={newCustomerPhone}
                onPhoneChange={setNewCustomerPhone}
                document={newCustomerDocument}
                onDocumentChange={setNewCustomerDocument}
                creditLimitText={newCustomerCreditLimitText}
                onCreditLimitTextChange={setNewCustomerCreditLimitText}
                error={newCustomerError}
                saving={savingNewCustomer}
                onCancel={cancelNewCustomerForm}
                onSave={handleSaveNewCustomer}
              />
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
                        Nenhum cliente cadastrado ainda. Toque em &quot;Novo cliente&quot; para cadastrar.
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Data da venda *</label>
              <input
                type="date"
                required
                value={saleDate}
                onChange={(e) => handleSaleDateChange(e.target.value)}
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
                  onChange={(e) => handleDueDateChange(e.target.value)}
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            )}
          </div>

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
              <SaleInlineProductForm
                nameInputRef={newProductNameRef}
                name={newProductName}
                onNameChange={setNewProductName}
                unit={newProductUnit}
                onUnitChange={setNewProductUnit}
                priceText={newProductPriceText}
                onPriceTextChange={setNewProductPriceText}
                category={newProductCategory}
                onCategoryChange={setNewProductCategory}
                sku={newProductSku}
                onSkuChange={setNewProductSku}
                productUnitOptions={productUnitOptions}
                categoryOptions={categoryOptions}
                onCreateCategory={onCreateCategory}
                onCreateCustomUnit={onCreateCustomUnit}
                error={newProductError}
                saving={savingNewProduct}
                onCancel={() => setShowNewProductForm(false)}
                onSave={handleSaveNewProduct}
              />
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
                          onChange={(e) => updateRowField(row.key, 'quantityText', e.target.value)}
                          className="w-full px-2.5 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                      </div>

                      <div className="col-span-4 sm:col-span-2">
                        <label className="block text-xs text-slate-500 mb-1">Unit. (R$)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.unitPriceText}
                          onChange={(e) => updateRowField(row.key, 'unitPriceText', e.target.value)}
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
                onClick={handleClose}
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
