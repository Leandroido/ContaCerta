import { useState } from 'react';
import { useSettingsCategories } from '@/src/hooks/catalogs/useSettingsCategories';
import { useSettingsPaymentMethods } from '@/src/hooks/catalogs/useSettingsPaymentMethods';
import { useSettingsUnits } from '@/src/hooks/catalogs/useSettingsUnits';
import type {
  CustomUnit,
  CustomUnitInput,
  ProductCategory,
  ProductCategoryInput,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
} from '@/src/types/ledger';

interface UseSettingsCatalogsOptions {
  customUnits: CustomUnit[];
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onUpdateCategory?: (categoryId: string, input: ProductCategoryInput) => Promise<void>;
  onDeleteCategory?: (categoryId: string) => Promise<void>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onUpdateCustomUnit?: (unitId: string, input: CustomUnitInput) => Promise<void>;
  onDeleteCustomUnit?: (unitId: string) => Promise<void>;
  onCreatePaymentMethod?: (input: WorkspacePaymentMethodInput) => Promise<WorkspacePaymentMethod>;
  onUpdatePaymentMethod?: (methodId: string, input: WorkspacePaymentMethodInput) => Promise<void>;
  onDeletePaymentMethod?: (methodId: string) => Promise<void>;
  onInitializeDefaultCatalogs?: () => Promise<unknown>;
}

/**
 * Gerencia cadastros auxiliares (categorias, unidades personalizadas e formas de pagamento).
 */
export function useSettingsCatalogs({
  customUnits,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onCreateCustomUnit,
  onUpdateCustomUnit,
  onDeleteCustomUnit,
  onCreatePaymentMethod,
  onUpdatePaymentMethod,
  onDeletePaymentMethod,
  onInitializeDefaultCatalogs,
}: UseSettingsCatalogsOptions) {
  const [catalogTab, setCatalogTab] = useState<'categories' | 'units' | 'paymentMethods'>('categories');
  const [catalogFeedback, setCatalogFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [initializingCatalogs, setInitializingCatalogs] = useState(false);

  const categories = useSettingsCategories({
    setCatalogFeedback, onCreateCategory, onUpdateCategory, onDeleteCategory,
  });
  const units = useSettingsUnits({
    customUnits, setCatalogFeedback, onCreateCustomUnit, onUpdateCustomUnit, onDeleteCustomUnit,
  });
  const paymentMethods = useSettingsPaymentMethods({
    setCatalogFeedback, onCreatePaymentMethod, onUpdatePaymentMethod, onDeletePaymentMethod,
  });

  async function handleImportDefaultCatalogs() {
    if (!onInitializeDefaultCatalogs) return;
    setCatalogFeedback(null);
    setInitializingCatalogs(true);
    try {
      const res = (await onInitializeDefaultCatalogs()) as
        | { addedCategories?: number; addedUnits?: number; addedPaymentMethods?: number }
        | undefined;
      const addedTotal =
        (res?.addedCategories ?? 0) + (res?.addedUnits ?? 0) + (res?.addedPaymentMethods ?? 0);
      setCatalogFeedback({
        type: 'success',
        text:
          addedTotal > 0
            ? `Importado para o banco: ${res?.addedCategories ?? 0} categoria(s), ${res?.addedUnits ?? 0} unidade(s) e ${res?.addedPaymentMethods ?? 0} forma(s) de pagamento.`
            : 'Todos os cadastros padrão (categorias, unidades básicas e formas de pagamento) já estavam salvos no banco.',
      });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível importar os cadastros padrão.',
      });
    } finally {
      setInitializingCatalogs(false);
    }
  }

  return {
    catalogTab,
    setCatalogTab,
    catalogFeedback,
    setCatalogFeedback,
    initializingCatalogs,
    handleImportDefaultCatalogs,
    ...categories,
    ...units,
    ...paymentMethods,
  };
}
