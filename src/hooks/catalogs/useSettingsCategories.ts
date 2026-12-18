import React, { useState } from 'react';
import type { ProductCategory, ProductCategoryInput } from '@/src/types/ledger';

type CatalogFeedbackSetter = (feedback: { type: 'success' | 'error'; text: string } | null) => void;

interface UseSettingsCategoriesOptions {
  setCatalogFeedback: CatalogFeedbackSetter;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onUpdateCategory?: (categoryId: string, input: ProductCategoryInput) => Promise<void>;
  onDeleteCategory?: (categoryId: string) => Promise<void>;
}

/**
 * Gerencia estado e operações de CRUD para categorias de produto nas Configurações.
 */
export function useSettingsCategories({
  setCatalogFeedback,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
}: UseSettingsCategoriesOptions) {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);

  async function handleCreateCategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      const created = await onCreateCategory({ name: newCategoryName });
      setNewCategoryName('');
      setCatalogFeedback({ type: 'success', text: `Categoria "${created.name}" salva no banco.` });
    } catch (err) {
      setCatalogFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao salvar categoria.' });
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleSaveCategoryEdit(categoryId: string) {
    if (!onUpdateCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      await onUpdateCategory(categoryId, { name: editCategoryName });
      setEditingCategoryId(null);
      setCatalogFeedback({ type: 'success', text: 'Categoria atualizada no banco e nos produtos vinculados.' });
    } catch (err) {
      setCatalogFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao atualizar categoria.' });
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleDeleteCategoryConfirm(categoryId: string) {
    if (!onDeleteCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      await onDeleteCategory(categoryId);
      setConfirmDeleteCategoryId(null);
      setCatalogFeedback({ type: 'success', text: 'Categoria excluída do banco de dados.' });
    } catch (err) {
      setConfirmDeleteCategoryId(null);
      setCatalogFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao excluir categoria.' });
    } finally {
      setSavingCategory(false);
    }
  }

  return {
    newCategoryName, setNewCategoryName, savingCategory,
    editingCategoryId, setEditingCategoryId, editCategoryName, setEditCategoryName,
    confirmDeleteCategoryId, setConfirmDeleteCategoryId,
    handleCreateCategorySubmit, handleSaveCategoryEdit, handleDeleteCategoryConfirm,
  };
}
