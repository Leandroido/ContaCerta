import { SettingsCatalogsHeader } from '@/src/components/settings/SettingsCatalogsHeader';
import { SettingsCategoriesTab } from '@/src/components/settings/SettingsCategoriesTab';
import { SettingsUnitsTab } from '@/src/components/settings/SettingsUnitsTab';
import { SettingsPaymentMethodsTab } from '@/src/components/settings/SettingsPaymentMethodsTab';
import type { SettingsCatalogsSectionProps } from '@/src/types/settingsCatalogs';

/**
 * Seção de cadastros auxiliares no banco da empresa (categorias, unidades com equivalência e formas de pagamento).
 * Orquestra o cabeçalho e as abas modulares preservando o contrato de props existente.
 */
export function SettingsCatalogsSection(props: SettingsCatalogsSectionProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
      <SettingsCatalogsHeader
        canEditCatalogs={props.canEditCatalogs}
        canInitializeDefaults={props.canInitializeDefaults}
        initializingCatalogs={props.initializingCatalogs}
        onImportDefaultCatalogs={props.onImportDefaultCatalogs}
        catalogTab={props.catalogTab}
        setCatalogTab={props.setCatalogTab}
        catalogFeedback={props.catalogFeedback}
        setCatalogFeedback={props.setCatalogFeedback}
        categoriesCount={props.categories.length}
        unitsCount={props.customUnits.length}
        paymentMethodsCount={props.paymentMethods.length}
      />

      {props.catalogTab === 'categories' && <SettingsCategoriesTab {...props} />}
      {props.catalogTab === 'units' && <SettingsUnitsTab {...props} />}
      {props.catalogTab === 'paymentMethods' && <SettingsPaymentMethodsTab {...props} />}
    </div>
  );
}
