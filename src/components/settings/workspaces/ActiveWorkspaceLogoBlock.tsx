import React from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { getCompanyInitials } from '@/src/services/logoService';

interface ActiveWorkspaceLogoBlockProps {
  workspaceName: string;
  workspaceLogo: string | null;
  logoSaving: boolean;
  isAdmin: boolean;
  logoError: string | null;
  logoSuccess: string | null;
  logoInputRef: React.RefObject<HTMLInputElement | null>;
  onLogoFileChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onRemoveLogo: () => Promise<void>;
}

/**
 * Bloco de visualização, upload e remoção do logotipo da empresa ativa.
 */
export function ActiveWorkspaceLogoBlock({
  workspaceName,
  workspaceLogo,
  logoSaving,
  isAdmin,
  logoError,
  logoSuccess,
  logoInputRef,
  onLogoFileChange,
  onRemoveLogo,
}: ActiveWorkspaceLogoBlockProps) {
  return (
    <div className="pt-2 border-t border-slate-100 space-y-2">
      <label className="block text-sm font-medium text-slate-700">
        Logo da empresa (salvo na nuvem para toda a equipe)
      </label>
      <div className="flex flex-wrap items-center gap-3">
        {workspaceLogo ? (
          <img
            src={workspaceLogo}
            alt={workspaceName}
            className="h-11 max-w-[140px] w-auto object-contain rounded border border-slate-200 bg-white p-1"
          />
        ) : (
          <div className="w-11 h-11 rounded-lg bg-slate-900 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
            {getCompanyInitials(workspaceName || 'Empresa')}
          </div>
        )}

        {isAdmin && (
          <>
            <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onLogoFileChange} className="hidden" />
            <button
              type="button" disabled={logoSaving}
              onClick={() => logoInputRef.current?.click()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-60 whitespace-nowrap"
            >
              <ImagePlus className="w-3.5 h-3.5 shrink-0" />
              {logoSaving ? 'Salvando na nuvem...' : workspaceLogo ? 'Trocar logo' : 'Enviar logo'}
            </button>
            {workspaceLogo && (
              <button
                type="button" disabled={logoSaving} onClick={() => void onRemoveLogo()}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-60 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                Remover
              </button>
            )}
          </>
        )}
      </div>
      {logoSuccess && <p className="text-xs text-emerald-700">{logoSuccess}</p>}
      {logoError && <p className="text-xs text-red-700">{logoError}</p>}
    </div>
  );
}
