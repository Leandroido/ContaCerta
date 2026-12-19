import type React from 'react';
import type {
  CustomUnit,
  CustomUnitInput,
  ProductCategory,
  ProductCategoryInput,
  UnitOption,
} from '@/src/types/ledger';

/** Propriedades do formulário inline de cadastro rápido de produto na venda. */
export interface SaleInlineProductFormProps {
  nameInputRef: React.RefObject<HTMLInputElement | null>;
  name: string;
  onNameChange: (value: string) => void;
  unit: string;
  onUnitChange: (value: string) => void;
  priceText: string;
  onPriceTextChange: (value: string) => void;
  category: string;
  onCategoryChange: (value: string) => void;
  sku: string;
  onSkuChange: (value: string) => void;
  productUnitOptions: UnitOption[];
  categoryOptions: string[];
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  error: string | null;
  saving: boolean;
  onCancel: () => void;
  onSave: () => Promise<void>;
}
