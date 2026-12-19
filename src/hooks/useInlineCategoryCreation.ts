import { useState } from 'react';
import type { ProductCategory, ProductCategoryInput } from '@/src/types/ledger';

interface UseInlineCategoryCreationParams {
  value: string;
  onChange: (nextCategory: string) => void;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
}

/**
 * Gerencia o estado de criação rápida inline e persistência de categorias de produto no catálogo.
 */
export function useInlineCategoryCreation({
  value,
  onChange,
  onCreateCategory,
}: UseInlineCategoryCreationParams) {
  const [customMode, setCustomMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openCustomMode(clearValue = true) {
    setError(null);
    if (clearValue) onChange('');
    setCustomMode(true);
  }

  function closeCustomMode() {
    setError(null);
    setCustomMode(false);
  }

  /** Valida e grava a categoria digitada no banco, retornando ao modo seletor. */
  async function handleSaveInlineCategory() {
    if (!onCreateCategory) return;
    const trimmed = value.trim();
    if (!trimmed) {
      setError('Informe o nome da categoria.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const created = await onCreateCategory({ name: trimmed });
      onChange(created.name);
      setCustomMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar categoria.');
    } finally {
      setSaving(false);
    }
  }

  return {
    customMode,
    saving,
    error,
    setError,
    openCustomMode,
    closeCustomMode,
    handleSaveInlineCategory,
  };
}
