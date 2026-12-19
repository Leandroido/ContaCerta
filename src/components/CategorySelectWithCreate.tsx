import React from 'react';
import { Check, List, Plus } from 'lucide-react';
import { useInlineCategoryCreation } from '@/src/hooks/useInlineCategoryCreation';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';
import type { ProductCategory, ProductCategoryInput } from '@/src/types/ledger';

interface CategorySelectWithCreateProps {
  value: string;
  onChange: (nextCategory: string) => void;
  categories: string[];
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  placeholder?: string;
  required?: boolean;
  ariaLabel?: string;
}

const NEW_CATEGORY_SENTINEL = '__new_category__';

/**
 * Seletor de categoria com criação rápida inline.
 * Quando `onCreateCategory` é informado, permite gravar a nova categoria diretamente no banco
 * para reutilização imediata em outros produtos e kits.
 */
export function CategorySelectWithCreate({
  value,
  onChange,
  categories,
  onCreateCategory,
  placeholder = 'Ex.: Confeitaria',
  required = true,
  ariaLabel = 'Categoria do produto',
}: CategorySelectWithCreateProps) {
  const inline = useInlineCategoryCreation({ value, onChange, onCreateCategory });
  const hasListedCategories = categories.length > 0;
  const showTextInput = !hasListedCategories || inline.customMode;
  const hasCurrentValueInList = Boolean(value && categories.includes(value));

  if (showTextInput) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-stretch gap-1.5">
          <input
            type="text"
            required={required}
            maxLength={BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX}
            value={value}
            onChange={(e) => {
              inline.setError(null);
              onChange(e.target.value);
            }}
            placeholder={placeholder}
            autoFocus={inline.customMode}
            aria-label={ariaLabel}
            className="flex-1 min-w-0 px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {onCreateCategory && (
            <button
              type="button"
              disabled={inline.saving || !value.trim()}
              onClick={() => void inline.handleSaveInlineCategory()}
              title="Salvar categoria no banco"
              aria-label="Salvar categoria no banco"
              className="min-h-[42px] sm:min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg shrink-0 whitespace-nowrap transition-colors disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{inline.saving ? 'Salvando...' : 'Salvar'}</span>
            </button>
          )}
          {hasListedCategories && (
            <button
              type="button"
              onClick={inline.closeCustomMode}
              title="Voltar para a lista de categorias"
              aria-label="Voltar para a lista de categorias"
              className="min-h-[42px] sm:min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg shrink-0 whitespace-nowrap transition-colors"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lista</span>
            </button>
          )}
        </div>
        {inline.error && <p className="text-xs text-red-700">{inline.error}</p>}
      </div>
    );
  }

  return (
    <div className="flex items-stretch gap-1.5">
      <select
        required={required}
        value={value}
        onChange={(e) => {
          const selected = e.target.value;
          if (selected === NEW_CATEGORY_SENTINEL) {
            inline.openCustomMode(true);
            return;
          }
          onChange(selected);
        }}
        aria-label={ariaLabel}
        className="flex-1 min-w-0 px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
      >
        <option value="">Selecione uma categoria...</option>
        {value && !hasCurrentValueInList && <option value={value}>{value}</option>}
        {categories.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
        <option value={NEW_CATEGORY_SENTINEL}>+ Nova categoria...</option>
      </select>

      <button
        type="button"
        onClick={() => inline.openCustomMode(true)}
        title="Criar nova categoria"
        aria-label="Criar nova categoria"
        className="min-h-[42px] sm:min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg shrink-0 whitespace-nowrap transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Nova</span>
      </button>
    </div>
  );
}
