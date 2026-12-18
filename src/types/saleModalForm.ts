/**
 * Contratos de estado e configuração para o formulário de criação/edição de venda (`useSaleModalForm`).
 */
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

export interface SaleModalPersistedState {
  customerId: string;
  customerQuery: string;
  showNewCustomerForm: boolean;
  newCustomerName: string;
  newCustomerPhone: string;
  newCustomerDocument: string;
  newCustomerCreditLimitText: string;
  showNewProductForm: boolean;
  newProductName: string;
  newProductUnit: string;
  newProductPriceText: string;
  newProductCategory: string;
  newProductSku: string;
  saleType: 'credit' | 'cash';
  cashMethod: PaymentMethod;
  saleDate: string;
  dueDate: string;
  dueDateEdited: boolean;
  discountMode: 'brl' | 'percent';
  discountText: string;
  notes: string;
  rowsEdited: boolean;
  rows: SaleDraftRow[];
}
