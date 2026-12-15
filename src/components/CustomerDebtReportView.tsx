import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Pencil,
  Printer,
  Wallet,
  X,
} from 'lucide-react';
import {
  buildCustomerStatement,
  buildStatementCsv,
  buildWhatsAppDebtSummary,
  formatBRL,
  formatDateBR,
  getReceivableSales,
  getTodayISODate,
} from '@/src/lib/ledger';
import {
  formatPhoneForWhatsApp,
  renderStatementToShareBlobs,
  triggerBlobDownload,
} from '@/src/lib/reportExport';
import { getCompanyInitials } from '@/src/lib/workspaceLogo';
import type {
  CustomerBalanceSummary,
  Payment,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

interface CustomerDebtReportViewProps {
  loading: boolean;
  canEdit: boolean;
  workspaceName: string;
  workspaceLogo: string | null;
  workspacePixKey?: string;
  balances: CustomerBalanceSummary[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  paymentMethods?: WorkspacePaymentMethod[];
  selectedCustomerId: string;
  onSelectCustomer: (customerId: string) => void;
  onRecordPayment: (customerId: string) => void;
  onEditSale: (saleId: string) => void;
}

interface SharePreviewState {
  previewUrl: string;
  pngBlob: Blob;
  waUrl: string;
  summaryText: string;
  customerName: string;
}

/**
 * Tela de Relatório e Extrato Individual de Saldo Devedor por Cliente.
 * Gera visualização detalhada com logotipo e chave Pix da empresa, além de exportação
 * em imagem (PNG) e compartilhamento direto pelo WhatsApp.
 */
export function CustomerDebtReportView({
  loading,
  canEdit,
  workspaceName,
  workspaceLogo,
  workspacePixKey,
  balances,
  sales,
  saleItems,
  payments,
  paymentMethods = [],
  selectedCustomerId,
  onSelectCustomer,
  onRecordPayment,
  onEditSale,
}: CustomerDebtReportViewProps) {
  const [copied, setCopied] = useState(false);
  const [sharingWhatsApp, setSharingWhatsApp] = useState(false);
  const [shareModal, setShareModal] = useState<SharePreviewState | null>(null);
  const [copiedImage, setCopiedImage] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    return () => {
      if (shareModal?.previewUrl) {
        URL.revokeObjectURL(shareModal.previewUrl);
      }
    };
  }, [shareModal]);

  function closeShareModal() {
    setShareModal(null);
    setCopiedImage(false);
  }

  const debtorBalances = useMemo(
    () => balances.filter((b) => b.balanceDueCents > 0),
    [balances]
  );

  const effectiveCustomerId =
    selectedCustomerId && debtorBalances.some((b) => b.customer.id === selectedCustomerId)
      ? selectedCustomerId
      : debtorBalances[0]?.customer.id ?? '';

  const selectedCustomer = debtorBalances.find((b) => b.customer.id === effectiveCustomerId)?.customer ?? null;

  const statement = useMemo(() => {
    if (!selectedCustomer) return null;
    return buildCustomerStatement(
      selectedCustomer,
      sales,
      saleItems,
      payments,
      getTodayISODate(),
      undefined,
      paymentMethods
    );
  }, [selectedCustomer, sales, saleItems, payments, paymentMethods]);

  const receivableSales = useMemo(
    () => (statement ? getReceivableSales(statement) : []),
    [statement]
  );

  function getCustomerSlug(): string {
    if (!statement) return 'cliente';
    return (
      statement.summary.customer.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'cliente'
    );
  }

  function handleExportCsv() {
    if (!statement) return;
    const csv = buildStatementCsv(statement);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, `relatorio-${getCustomerSlug()}.csv`);
  }

  async function handleCopyWhatsApp() {
    if (!statement) return;
    const text = buildWhatsAppDebtSummary(statement, workspaceName, workspacePixKey);
    try {
      await navigator.clipboard.writeText(text);
      setActionFeedback(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionFeedback({
        type: 'error',
        text: 'Seu navegador bloqueou a cópia automática para a área de transferência.',
      });
    }
  }

  async function handleShareWhatsApp() {
    if (!statement || sharingWhatsApp) return;
    setActionFeedback(null);
    setSharingWhatsApp(true);

    const summaryText = buildWhatsAppDebtSummary(statement, workspaceName, workspacePixKey);
    const filename = `relatorio-${getCustomerSlug()}.jpg`;

    try {
      const { jpgBlob, pngBlob } = await renderStatementToShareBlobs({
        statement,
        workspaceName,
        workspaceLogo,
        workspacePixKey,
      });
      const jpgFile = new File([jpgBlob], filename, { type: 'image/jpeg' });

      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [jpgFile] }))) {
        try {
          await nav.share({
            files: [jpgFile],
            title: `Relatório — ${statement.summary.customer.name}`,
            text: summaryText,
          });
          setActionFeedback({ type: 'success', text: 'Relatório compartilhado com sucesso.' });
          return;
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === 'AbortError') {
            return;
          }
          // Fall through to inline preview + copy/WhatsApp modal (without saving file to disk)
        }
      }

      const waPhone = formatPhoneForWhatsApp(statement.summary.customer.phone);
      const waUrl = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(summaryText)}`
        : `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

      const previewUrl = URL.createObjectURL(jpgBlob);
      setCopiedImage(false);
      setShareModal({
        previewUrl,
        pngBlob,
        waUrl,
        summaryText,
        customerName: statement.summary.customer.name,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível gerar a imagem para compartilhamento.',
      });
    } finally {
      setSharingWhatsApp(false);
    }
  }

  async function handleCopyModalImage() {
    if (!shareModal) return;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': shareModal.pngBlob })]);
        setCopiedImage(true);
        setTimeout(() => setCopiedImage(false), 2500);
        return;
      }
    } catch {
      // Fall back to copying text summary if image clipboard write is blocked
    }
    try {
      await navigator.clipboard.writeText(shareModal.summaryText);
      setActionFeedback({
        type: 'success',
        text: 'Seu navegador bloqueou a cópia de imagem; copiamos o resumo em texto para colar no WhatsApp.',
      });
    } catch {
      setActionFeedback({
        type: 'error',
        text: 'Não foi possível copiar automaticamente neste navegador.',
      });
    }
  }

  const companyDisplayName = workspaceName.trim() || 'Minha Empresa';
  const companyInitials = getCompanyInitials(companyDisplayName);

  return (
    <div className="flex flex-col gap-6 print:block print:space-y-0">
      {/* Toolbar (hidden on print) */}
      <div
        className={
          statement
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

        {statement && (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            {canEdit && statement.summary.balanceDueCents > 0 && (
              <button
                type="button"
                onClick={() => onRecordPayment(statement.summary.customer.id)}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <Wallet className="w-4 h-4" />
                Abater / Quitar
              </button>
            )}
            <button
              type="button"
              onClick={handleShareWhatsApp}
              disabled={sharingWhatsApp}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-emerald-800 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <MessageCircle className="w-4 h-4" />
              {sharingWhatsApp ? 'Gerando...' : 'Compartilhar WhatsApp'}
            </button>
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado' : 'Copiar Resumo'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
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

      {actionFeedback && (
        <div
          className={`no-print p-3 text-sm rounded-lg border ${
            actionFeedback.type === 'error'
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {actionFeedback.text}
        </div>
      )}

      {/* Customer Picker (hidden on print) */}
      {debtorBalances.length > 0 && (
        <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
          <label className="text-sm font-medium text-slate-700 whitespace-nowrap">Selecionar cliente:</label>
          <select
            value={effectiveCustomerId}
            onChange={(e) => onSelectCustomer(e.target.value)}
            className="flex-1 max-w-md min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {debtorBalances.map((b) => (
              <option key={b.customer.id} value={b.customer.id}>
                {b.customer.name} — {formatBRL(b.balanceDueCents)}
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4 animate-pulse">
          <div className="h-6 w-64 bg-slate-100 rounded" />
          <div className="h-24 w-full bg-slate-100 rounded" />
        </div>
      ) : !statement ? (
        <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center space-y-2">
          <p className="text-base font-medium text-slate-900">
            {balances.length === 0 ? 'Nenhum cliente cadastrado' : 'Nenhum cliente com contas a pagar'}
          </p>
          <p className="text-sm text-slate-500">
            {balances.length === 0
              ? 'Cadastre um cliente primeiro para gerar o relatório individual de saldo devedor.'
              : 'Todos os clientes estão quitados ou sem vendas a receber em aberto no momento.'}
          </p>
        </div>
      ) : (
        <div className="print-only-container bg-white border border-slate-200 rounded-xl p-4 sm:p-8 space-y-6">
          {/* Simplified Statement Header with Company Logo & Name + Amount Owed */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="space-y-3 min-w-0">
              <div className="flex items-center gap-3">
                {workspaceLogo ? (
                  <img
                    src={workspaceLogo}
                    alt={companyDisplayName}
                    className="h-11 max-w-[160px] w-auto object-contain shrink-0"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="w-10 h-10 rounded-lg bg-slate-900 text-white font-display font-bold text-sm flex items-center justify-center shrink-0"
                  >
                    {companyInitials}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-base font-bold text-slate-900 truncate">{companyDisplayName}</p>
                  <p className="text-xs text-slate-500 truncate">
                    Relatório de Conta
                    {workspacePixKey?.trim() ? ` · Pix: ${workspacePixKey.trim()}` : ''}
                  </p>
                </div>
              </div>

              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{statement.summary.customer.name}</h2>
                {(statement.summary.customer.document ||
                  statement.summary.customer.phone ||
                  statement.summary.customer.address) && (
                  <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
                    {statement.summary.customer.document && (
                      <span>CPF/CNPJ: {statement.summary.customer.document}</span>
                    )}
                    {statement.summary.customer.document && statement.summary.customer.phone && (
                      <span aria-hidden="true">·</span>
                    )}
                    {statement.summary.customer.phone && <span>Telefone: {statement.summary.customer.phone}</span>}
                    {statement.summary.customer.address && (
                      <>
                        {(statement.summary.customer.document || statement.summary.customer.phone) && (
                          <span aria-hidden="true">·</span>
                        )}
                        <span>{statement.summary.customer.address}</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
              <p className="text-xs text-slate-500">Emitido em {formatDateBR(getTodayISODate())}</p>
              <div className="text-right">
                <span className="block text-xs font-medium text-slate-500">Valor Devido</span>
                <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {formatBRL(Math.max(0, statement.summary.balanceDueCents))}
                </span>
              </div>
            </div>
          </div>

          {/* Receivable Sales with Respective Items */}
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Vendas a Receber e Itens</h3>
            {receivableSales.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">Nenhuma venda a receber em aberto para este cliente.</p>
            ) : (
              <>
                {/* Mobile Card List (hidden on desktop and print) */}
                <div className="md:hidden print:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {receivableSales.map((sale) => (
                    <div key={sale.id} className="p-3.5 space-y-2.5 text-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs text-slate-500 font-mono">
                          <span>{formatDateBR(sale.saleDate)}</span>
                          <span> · Venc. {formatDateBR(sale.dueDate)}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono tabular-nums font-semibold text-slate-900 block">
                            {formatBRL(sale.unpaidPortionCents)}
                          </span>
                          {sale.unpaidPortionCents < sale.totalCents && (
                            <span className="block text-[11px] font-mono text-slate-500">
                              Saldo de {formatBRL(sale.totalCents)}
                            </span>
                          )}
                        </div>
                      </div>

                      {sale.items.length > 0 && (
                        <div className="space-y-1 pt-1 border-t border-slate-100">
                          {sale.items.map((item) => (
                            <div key={item.id} className="flex items-start justify-between gap-2 text-xs text-slate-700">
                              <span className="min-w-0">
                                {item.quantity} {item.unitSnapshot} × {item.productNameSnapshot}{' '}
                                <span className="text-slate-400 font-mono">({formatBRL(item.unitPriceCents)})</span>
                              </span>
                              <span className="font-mono tabular-nums text-slate-900 shrink-0">
                                {formatBRL(item.subtotalCents)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {(sale.discountCents ?? 0) > 0 && (
                        <div className="flex items-center justify-between text-xs text-emerald-700 pt-1">
                          <span>Desconto aplicado</span>
                          <span className="font-mono tabular-nums">-{formatBRL(sale.discountCents!)}</span>
                        </div>
                      )}

                      {sale.notes && <p className="text-xs text-slate-500">{sale.notes}</p>}

                      {canEdit && (
                        <div className="pt-2 border-t border-slate-100 flex justify-end print:hidden">
                          <button
                            type="button"
                            onClick={() => onEditSale(sale.id)}
                            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar venda
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop & Print Table */}
                <div className="hidden md:block print:block border border-slate-200 rounded-lg overflow-hidden print:overflow-visible">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-4">Data</th>
                        <th className="py-2.5 px-4">Itens da Venda</th>
                        <th className="py-2.5 px-4">Vencimento</th>
                        <th className="py-2.5 px-4 text-right">A Receber</th>
                        {canEdit && <th className="py-2.5 px-4 text-right print:hidden">Ações</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {receivableSales.map((sale) => (
                        <tr key={sale.id} className="print:break-inside-avoid">
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap align-top">
                            {formatDateBR(sale.saleDate)}
                          </td>
                          <td className="py-2.5 px-4 align-top">
                            {sale.items.length > 0 ? (
                              <div className="space-y-1">
                                {sale.items.map((item) => (
                                  <div
                                    key={item.id}
                                    className="flex items-baseline justify-between gap-4 text-xs text-slate-800"
                                  >
                                    <span>
                                      {item.quantity} {item.unitSnapshot} × {item.productNameSnapshot}{' '}
                                      <span className="text-slate-500 font-mono">
                                        ({formatBRL(item.unitPriceCents)})
                                      </span>
                                    </span>
                                    <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                      {formatBRL(item.subtotalCents)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-600">
                                {sale.itemCount} {sale.itemCount === 1 ? 'item' : 'itens'}
                              </span>
                            )}
                            {(sale.discountCents ?? 0) > 0 && (
                              <div className="flex items-baseline justify-between gap-4 text-xs text-emerald-700 mt-1">
                                <span>Desconto aplicado</span>
                                <span className="font-mono tabular-nums whitespace-nowrap">
                                  -{formatBRL(sale.discountCents!)}
                                </span>
                              </div>
                            )}
                            {sale.notes && <div className="text-xs text-slate-500 mt-1">{sale.notes}</div>}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap align-top">
                            {formatDateBR(sale.dueDate)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap align-top">
                            <span>{formatBRL(sale.unpaidPortionCents)}</span>
                            {sale.unpaidPortionCents < sale.totalCents && (
                              <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                                Saldo de {formatBRL(sale.totalCents)}
                              </div>
                            )}
                          </td>
                          {canEdit && (
                            <td className="py-2.5 px-4 text-right align-top print:hidden">
                              <button
                                type="button"
                                onClick={() => onEditSale(sale.id)}
                                title="Editar venda"
                                aria-label={`Editar venda de ${formatDateBR(sale.saleDate)}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Editar
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Share Preview Modal (used when native Web Share with files is unavailable, avoiding disk download) */}
      {shareModal && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-xl p-5 sm:p-6 space-y-4 max-h-[92dvh] flex flex-col pb-safe">
            <div className="flex items-start justify-between gap-3 shrink-0">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Compartilhar Relatório no WhatsApp</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Imagem gerada para <span className="font-medium text-slate-700">{shareModal.customerName}</span>. Copie a imagem e cole na conversa do WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={closeShareModal}
                aria-label="Fechar"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto border border-slate-200 rounded-lg bg-slate-50 p-2">
              <img
                src={shareModal.previewUrl}
                alt={`Relatório de ${shareModal.customerName}`}
                className="w-full h-auto rounded border border-slate-200 bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 shrink-0">
              <button
                type="button"
                onClick={handleCopyModalImage}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
              >
                {copiedImage ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                {copiedImage ? 'Imagem Copiada!' : 'Copiar Imagem'}
              </button>

              <a
                href={shareModal.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Abrir WhatsApp
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
