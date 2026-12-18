import { Sparkles } from 'lucide-react';
import type { CatalogFeedback, CatalogTab } from '@/src/types/settingsCatalogs';

interface SettingsCatalogsHeaderProps {
  canEditCatalogs: boolean;
  canInitializeDefaults: boolean;
  initializingCatalogs: boolean;
  onImportDefaultCatalogs: () => Promise<void>;
  catalogTab: CatalogTab;
  setCatalogTab: (tab: CatalogTab) => void;
  catalogFeedback: CatalogFeedback | null;
  setCatalogFeedback: (feedback: CatalogFeedback | null) => void;
  categoriesCount: number;
  unitsCount: number;
  paymentMethodsCount: number;
}

/**
 * Cabeçalho, seletor de abas e feedback visual da seção de cadastros auxiliares.
 */
export function SettingsCatalogsHeader({
  canEditCatalogs,
  canInitializeDefaults,
  initializingCatalogs,
  onImportDefaultCatalogs,
  catalogTab,
  setCatalogTab,
  catalogFeedback,
  setCatalogFeedback,
  categoriesCount,
  unitsCount,
  paymentMethodsCount,
}: SettingsCatalogsHeaderProps) {
  const tabs: ReadonlyArray<{ id: CatalogTab; label: string }> = [
    { id: 'categories', label: `Categorias (${categoriesCount})` },
    { id: 'units', label: `Unidades (${unitsCount})` },
    { id: 'paymentMethods', label: `Formas de Pagamento (${paymentMethodsCount})` },
  ];

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">Cadastros Auxiliares no Banco de Dados</h2>
          <p className="text-xs text-slate-500">
            Edite ou exclua categorias de produtos, unidades de medida com equivalência e formas de pagamento direto no banco da empresa.
          </p>
        </div>
        {canEditCatalogs && canInitializeDefaults && (
          <button
            type="button"
            disabled={initializingCatalogs}
            onClick={() => void onImportDefaultCatalogs()}
            className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            {initializingCatalogs ? 'Importando...' : 'Importar padrões para o banco'}
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto self-start w-full sm:w-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setCatalogFeedback(null);
              setCatalogTab(tab.id);
            }}
            className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              catalogTab === tab.id ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {catalogFeedback && (
        <div
          className={`p-3 text-xs rounded-lg border ${
            catalogFeedback.type === 'error'
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {catalogFeedback.text}
        </div>
      )}
    </>
  );
}
