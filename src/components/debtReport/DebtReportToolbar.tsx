import { Check, Copy, Download, MessageCircle, Printer, Wallet } from 'lucide-react';

interface DebtReportToolbarProps {
  hasStatement: boolean;
  canEdit: boolean;
  customerId: string;
  balanceDueCents: number;
  sharingWhatsApp: boolean;
  copied: boolean;
  onRecordPayment: (customerId: string) => void;
  onShareWhatsApp: () => void;
  onCopyWhatsApp: () => void;
  onExportCsv: () => void;
}

/**
 * Barra superior do relatório individual de saldo devedor com ações de cobrança, exportação e impressão.
 */
export function DebtReportToolbar({
  hasStatement,
  canEdit,
  customerId,
  balanceDueCents,
  sharingWhatsApp,
  copied,
  onRecordPayment,
  onShareWhatsApp,
  onCopyWhatsApp,
  onExportCsv,
}: DebtReportToolbarProps) {
  return (
    <div
      className={
        hasStatement
          ? 'no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4'
          : 'no-print hidden md:flex md:items-end justify-between gap-4'
      }
    >
      <div className="hidden md:block">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Relatório de Saldo Devedor Individual
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Extrato simplificado por cliente com valor devido e vendas a receber.
        </p>
      </div>

      {hasStatement && (
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
          {canEdit && balanceDueCents > 0 && (
            <button
              type="button"
              onClick={() => onRecordPayment(customerId)}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <Wallet className="w-4 h-4" />
              Abater / Quitar
            </button>
          )}
          <button
            type="button"
            onClick={onShareWhatsApp}
            disabled={sharingWhatsApp}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-emerald-800 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <MessageCircle className="w-4 h-4" />
            {sharingWhatsApp ? 'Gerando...' : 'Compartilhar WhatsApp'}
          </button>
          <button
            type="button"
            onClick={onCopyWhatsApp}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado' : 'Copiar Resumo'}
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="col-span-2 sm:col-span-1 min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
        </div>
      )}
    </div>
  );
}
