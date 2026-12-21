import React, { useMemo } from 'react';
import { PaymentMethodCreateForm } from '@/src/components/settings/PaymentMethodCreateForm';
import { PaymentMethodRowItem } from '@/src/components/settings/PaymentMethodRowItem';
import type { SettingsPaymentMethodsTabProps } from '@/src/types/settingsPaymentMethods';

export type { SettingsPaymentMethodsTabProps };

/**
 * Aba de gerenciamento de formas de pagamento personalizadas no banco da empresa.
 */
export function SettingsPaymentMethodsTab(props: SettingsPaymentMethodsTabProps) {
  const { canEditCatalogs, canCreatePaymentMethod, paymentMethods, payments } = props;

  const usageCountByCode = useMemo(() => {
    const counts = new Map<string, number>();
    for (const pay of payments) {
      const key = pay.method.trim().toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [payments]);

  return (
    <div className="space-y-3">
      {canEditCatalogs && canCreatePaymentMethod && (
        <PaymentMethodCreateForm
          label={props.newPmLabel}
          onLabelChange={props.setNewPmLabel}
          code={props.newPmCode}
          onCodeChange={props.setNewPmCode}
          active={props.newPmActive}
          onActiveChange={props.setNewPmActive}
          saving={props.savingPm}
          onSubmit={props.onCreatePmSubmit}
        />
      )}

      {paymentMethods.length === 0 ? (
        <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
          Nenhuma forma de pagamento salva no banco ainda. Clique em &quot;Importar padrões para o banco&quot; ou cadastre acima.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {paymentMethods.map((pm) => {
            const usedPaymentsCount = usageCountByCode.get(pm.code.trim().toLowerCase()) ?? 0;
            return (
              <PaymentMethodRowItem
                key={pm.id}
                pm={pm}
                usedPaymentsCount={usedPaymentsCount}
                canEditCatalogs={canEditCatalogs}
                isEditing={props.editingPmId === pm.id}
                isDeleting={props.confirmDeletePmId === pm.id}
                saving={props.savingPm}
                editLabel={props.editPmLabel}
                onEditLabelChange={props.setEditPmLabel}
                editCode={props.editPmCode}
                onEditCodeChange={props.setEditPmCode}
                editActive={props.editPmActive}
                onEditActiveChange={props.setEditPmActive}
                onStartEdit={() => {
                  props.setCatalogFeedback(null);
                  props.setEditingPmId(pm.id);
                  props.setEditPmLabel(pm.label);
                  props.setEditPmCode(pm.code);
                  props.setEditPmActive(pm.active);
                }}
                onCancelEdit={() => props.setEditingPmId(null)}
                onSaveEdit={() => props.onSavePmEdit(pm.id)}
                onRequestDelete={() => props.setConfirmDeletePmId(pm.id)}
                onCancelDelete={() => props.setConfirmDeletePmId(null)}
                onConfirmDelete={() => props.onDeletePmConfirm(pm.id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
