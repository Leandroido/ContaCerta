/**
 * Gerencia a lista editável de linhas de produto da venda (adição, remoção e troca de produto).
 */
import { useState } from 'react';
import type { Product, Sale, SaleItem } from '@/src/types/ledger';
import type { SaleDraftRow } from '@/src/types/saleModalForm';
import { centsToInputString } from '@/src/utils/ledger';
import { buildInitialSaleRows, createInitialSaleRows } from '@/src/utils/saleModalDrafts';

export function useSaleLineRows(opts: {
  editingSale?: Sale | null;
  editingSaleItems?: SaleItem[];
  activeProducts: Product[];
  mergedProducts: Product[];
}) {
  const [rowsEdited, setRowsEdited] = useState(Boolean(opts.editingSale));
  const [rows, setRows] = useState<SaleDraftRow[]>(() =>
    buildInitialSaleRows(opts.editingSale, opts.editingSaleItems, opts.activeProducts)
  );

  function handleSelectProduct(rowKey: string, nextProductId: string) {
    const product = opts.mergedProducts.find((p) => p.id === nextProductId);
    setRowsEdited(true);
    setRows((prev) =>
      prev.map((row) =>
        row.key === rowKey
          ? {
              ...row,
              productId: nextProductId,
              fallbackName: product?.name ?? row.fallbackName,
              fallbackUnit: product?.unit ?? row.fallbackUnit,
              unitPriceText: product ? centsToInputString(product.unitPriceCents) : row.unitPriceText,
            }
          : row
      )
    );
  }

  function updateRowField(rowKey: string, field: 'quantityText' | 'unitPriceText', value: string) {
    setRowsEdited(true);
    setRows((prev) => prev.map((r) => (r.key === rowKey ? { ...r, [field]: value } : r)));
  }

  function addRow() {
    const first = opts.activeProducts[0] ?? opts.mergedProducts[0];
    setRowsEdited(true);
    setRows((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${prev.length}`,
        productId: first?.id ?? '',
        fallbackName: first?.name,
        fallbackUnit: first?.unit,
        quantityText: '1',
        unitPriceText: first ? centsToInputString(first.unitPriceCents) : '',
      },
    ]);
  }

  function removeRow(rowKey: string) {
    setRowsEdited(true);
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.key !== rowKey)));
  }

  function appendCreatedProductRow(product: Product) {
    setRows((prev) => {
      const newRow: SaleDraftRow = {
        key: `row-${Date.now()}-${prev.length}`,
        productId: product.id,
        fallbackName: product.name,
        fallbackUnit: product.unit,
        quantityText: '1',
        unitPriceText: centsToInputString(product.unitPriceCents),
      };
      if (prev.length === 1 && (!prev[0].productId || !rowsEdited)) return [newRow];
      return [...prev, newRow];
    });
    setRowsEdited(true);
  }

  function resetRows() {
    setRows(createInitialSaleRows(opts.activeProducts));
    setRowsEdited(false);
  }

  return {
    rows,
    setRows,
    rowsEdited,
    setRowsEdited,
    handleSelectProduct,
    updateRowField,
    addRow,
    removeRow,
    appendCreatedProductRow,
    resetRows,
  };
}
