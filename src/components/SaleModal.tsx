/**
 * Modal de lançamento e edição de vendas à vista ou a prazo.
 */
import { Check } from 'lucide-react';
import { FormModalShell } from '@/src/components/FormModalShell';
import { SaleCustomerSection } from '@/src/components/saleModal/SaleCustomerSection';
import { SaleDatesPaymentSection } from '@/src/components/saleModal/SaleDatesPaymentSection';
import { SaleFooterSummary } from '@/src/components/saleModal/SaleFooterSummary';
import { SaleItemsSection } from '@/src/components/saleModal/SaleItemsSection';
import { SaleNotesDiscountSection } from '@/src/components/saleModal/SaleNotesDiscountSection';
import { useSaleModalForm } from '@/src/hooks/useSaleModalForm';
import type {
  CustomerBalanceSummary,
  CustomerInput,
  CustomUnit,
  CustomUnitInput,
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

export function SaleModal(props: SaleModalProps) {
  if (!props.open) return null;
  return <SaleModalContent {...props} />;
}

function SaleModalContent(props: SaleModalProps) {
  const { paymentMethods = [], onDeleteSale, onCreateCustomer, onCreateProduct, onCreateCategory, onCreateCustomUnit } = props;
  const f = useSaleModalForm(props);

  return (
    <FormModalShell
      title={
        f.isEditing ? 'Editar Venda para Pagamento Futuro' : (
          <>
            <span className="md:hidden">Nova Venda</span>
            <span className="hidden md:inline">Nova Venda para Pagamento Futuro</span>
          </>
        )
      }
      subtitle={
        f.isEditing
          ? 'Atualize cliente, datas, itens vendidos ou observações desta venda.'
          : f.isCashSale
            ? 'A venda será registrada e o pagamento será baixado automaticamente na mesma data.'
            : 'Os itens selecionados serão somados ao saldo devedor do cliente.'
      }
      subtitleClassName={`${f.isEditing ? '' : 'hidden md:block '}text-xs text-slate-500 mt-0.5`}
      maxWidthClassName="max-w-2xl"
      bodyClassName="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 pb-safe"
      onCancel={f.handleClose}
      cancelDisabled={f.submitting}
    >
      <form onSubmit={f.handleSubmit} className="space-y-4 sm:space-y-5">
        {f.error && <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{f.error}</div>}
        {f.consecutiveSuccess && (
          <div className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{f.consecutiveSuccess}</span>
          </div>
        )}

        <SaleCustomerSection
          canCreateCustomer={Boolean(onCreateCustomer)} showNewCustomerForm={f.showNewCustomerForm}
          openNewCustomerForm={f.openNewCustomerForm} cancelNewCustomerForm={f.cancelNewCustomerForm}
          newCustomerNameRef={f.newCustomerNameRef} newCustomerName={f.newCustomerName} setNewCustomerName={f.setNewCustomerName}
          newCustomerPhone={f.newCustomerPhone} setNewCustomerPhone={f.setNewCustomerPhone}
          newCustomerDocument={f.newCustomerDocument} setNewCustomerDocument={f.setNewCustomerDocument}
          newCustomerCreditLimitText={f.newCustomerCreditLimitText} setNewCustomerCreditLimitText={f.setNewCustomerCreditLimitText}
          newCustomerError={f.newCustomerError} savingNewCustomer={f.savingNewCustomer} handleSaveNewCustomer={f.handleSaveNewCustomer}
          customerInputRef={f.customerInputRef} customerId={f.customerId} customerQuery={f.customerQuery}
          customerDropdownOpen={f.customerDropdownOpen} setCustomerDropdownOpen={f.setCustomerDropdownOpen}
          highlightedIndex={f.highlightedIndex} selectedSummary={f.selectedSummary} lastCustomerSummary={f.lastCustomerSummary}
          mergedBalances={f.mergedBalances} filteredCustomers={f.filteredCustomers} selectCustomer={f.selectCustomer}
          clearSelectedCustomer={f.clearSelectedCustomer} handleCustomerInputChange={f.handleCustomerInputChange}
          handleCustomerKeyDown={f.handleCustomerKeyDown}
        />

        <SaleDatesPaymentSection
          isEditing={f.isEditing} saleType={f.saleType} setSaleType={f.setSaleType} clearError={() => f.setError(null)}
          saleDate={f.saleDate} handleSaleDateChange={f.handleSaleDateChange}
          dueDate={f.dueDate} handleDueDateChange={f.handleDueDateChange}
          isCashSale={f.isCashSale} cashMethod={f.cashMethod} setCashMethod={f.setCashMethod}
          paymentMethodOptions={f.paymentMethodOptions}
        />

        <SaleItemsSection
          canCreateProduct={Boolean(onCreateProduct)} showNewProductForm={f.showNewProductForm}
          setShowNewProductForm={f.setShowNewProductForm} openNewProductForm={f.openNewProductForm}
          newProductNameRef={f.newProductNameRef} newProductName={f.newProductName} setNewProductName={f.setNewProductName}
          newProductUnit={f.newProductUnit} setNewProductUnit={f.setNewProductUnit}
          newProductPriceText={f.newProductPriceText} setNewProductPriceText={f.setNewProductPriceText}
          newProductCategory={f.newProductCategory} setNewProductCategory={f.setNewProductCategory}
          newProductSku={f.newProductSku} setNewProductSku={f.setNewProductSku}
          productUnitOptions={f.productUnitOptions} categoryOptions={f.categoryOptions}
          onCreateCategory={onCreateCategory} onCreateCustomUnit={onCreateCustomUnit}
          newProductError={f.newProductError} savingNewProduct={f.savingNewProduct} handleSaveNewProduct={f.handleSaveNewProduct}
          rows={f.rows} mergedProducts={f.mergedProducts} selectableProducts={f.selectableProducts}
          addRow={f.addRow} removeRow={f.removeRow} handleSelectProduct={f.handleSelectProduct} updateRowField={f.updateRowField}
        />

        <SaleNotesDiscountSection
          notes={f.notes} setNotes={f.setNotes} discountMode={f.discountMode} setDiscountMode={f.setDiscountMode}
          discountText={f.discountText} setDiscountText={f.setDiscountText}
          exceedsCreditLimit={f.exceedsCreditLimit} selectedSummary={f.selectedSummary} projectedBalanceCents={f.projectedBalanceCents}
        />

        <SaleFooterSummary
          isEditing={f.isEditing} canDeleteSale={Boolean(onDeleteSale)} confirmDelete={f.confirmDelete}
          setConfirmDelete={f.setConfirmDelete} submitting={f.submitting} handleDelete={f.handleDelete} submitSale={f.submitSale}
          grossTotalCents={f.grossTotalCents} parsedDiscountCents={f.parsedDiscountCents} totalCents={f.totalCents}
          isCashSale={f.isCashSale} cashMethod={f.cashMethod} paymentMethods={paymentMethods}
          hasAnyCostPreview={f.hasAnyCostPreview} estimatedCostCents={f.estimatedCostCents} estimatedProfitCents={f.estimatedProfitCents}
        />
      </form>
    </FormModalShell>
  );
}
