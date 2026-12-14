import React, { useState } from 'react';
import { List, Plus } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '@/src/lib/ledger';

interface CategorySelectWithCreateProps {
  value: string;
  onChange: (nextCategory: string) => void;
  categories: string[];
  placeholder?: string;
  required?: boolean;
  ariaLabel?: string;
}

const NEW_CATEGORY_SENTINEL = '__new_category__';

export function CategorySelectWithCreate({
  value,
  onChange,
  categories,
  placeholder = 'Ex.: Confeitaria',
  required = true,
  ariaLabel = 'Categoria do produto',
}: CategorySelectWithCreateProps) {
  const [customMode, setCustomMode] = useState(false);

  const hasListedCategories = categories.length > 0;
  const showTextInput = !hasListedCategories || customMode;
  const hasCurrentValueInList = Boolean(value && categories.includes(value));

  if (showTextInput) {
    return (
      <div className="flex items-stretch gap-1.5">
        <input
          type="text"
          required={required}
          maxLength={BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoFocus={customMode}
          aria-label={ariaLabel}
          className="flex-1 min-w-0 px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
        {hasListedCategories && (
          <button
            type="button"
            onClick={() => setCustomMode(false)}
            title="Voltar para a lista de categorias"
            aria-label="Voltar para a lista de categorias"
            className="min-h-[42px] sm:min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg shrink-0 whitespace-nowrap transition-colors"
          >
            <List className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Lista</span>
          </button>
        )}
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
            onChange('');
            setCustomMode(true);
            return;
          }
          onChange(selected);
        }}
        aria-label={ariaLabel}
        className="flex-1 min-w-0 px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
      >
        <option value="">Selecione uma categoria...</option>
        {value && !hasCurrentValueInList && (
          <option value={value}>{value}</option>
        )}
        {categories.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
        <option value={NEW_CATEGORY_SENTINEL}>+ Nova categoria...</option>
      </select>

      <button
        type="button"
        onClick={() => {
          onChange('');
          setCustomMode(true);
        }}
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
