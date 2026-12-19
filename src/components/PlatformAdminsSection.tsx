import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { PlatformAdminCreateForm } from '@/src/components/team/PlatformAdminCreateForm';
import { PlatformAdminRowItem } from '@/src/components/team/PlatformAdminRowItem';
import type { PlatformAdminsSectionProps } from '@/src/types/platformAdminsSection';

/**
 * Seção de gestão dos administradores Master globais salvos em `/platformAdmins`.
 */
export function PlatformAdminsSection(props: PlatformAdminsSectionProps) {
  const { currentUserEmail, isBaseMaster, platformAdmins, adminFeedback } = props;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
      <div className="flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-slate-900 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Administradores Master no Banco ({platformAdmins.length})
          </h2>
          <p className="text-xs text-slate-500">
            Conectado como <span className="font-mono">{currentUserEmail || 'usuário autenticado'}</span>. Gerencie contas com acesso administrativo global armazenadas no banco de dados.
          </p>
        </div>
      </div>

      {adminFeedback && (
        <div
          className={`p-2.5 text-xs rounded-lg border ${
            adminFeedback.type === 'error'
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {adminFeedback.text}
        </div>
      )}

      {isBaseMaster && props.canCreateAdmin && (
        <PlatformAdminCreateForm
          email={props.newAdminEmail}
          onEmailChange={props.setNewAdminEmail}
          label={props.newAdminLabel}
          onLabelChange={props.setNewAdminLabel}
          saving={props.savingAdmin}
          onSubmit={props.onCreateSubmit}
        />
      )}

      {platformAdmins.length === 0 ? (
        <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg p-3">
          Nenhum administrador Master adicional cadastrado no banco até o momento.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {platformAdmins.map((admin) => (
            <PlatformAdminRowItem
              key={admin.id}
              admin={admin}
              isBaseMaster={isBaseMaster}
              canUpdate={props.canUpdateAdmin}
              canDelete={props.canDeleteAdmin}
              isEditing={props.editingAdminId === admin.id}
              isDeleting={props.confirmDeleteAdminId === admin.id}
              saving={props.savingAdmin}
              editEmail={props.editAdminEmail}
              onEditEmailChange={props.setEditAdminEmail}
              editLabel={props.editAdminLabel}
              onEditLabelChange={props.setEditAdminLabel}
              onStartEdit={() => {
                props.setAdminFeedback(null);
                props.setEditingAdminId(admin.id);
                props.setEditAdminEmail(admin.email);
                props.setEditAdminLabel(admin.label);
              }}
              onCancelEdit={() => props.setEditingAdminId(null)}
              onSaveEdit={() => props.onSaveEdit(admin.id)}
              onRequestDelete={() => props.setConfirmDeleteAdminId(admin.id)}
              onCancelDelete={() => props.setConfirmDeleteAdminId(null)}
              onConfirmDelete={() => props.onDelete(admin.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
