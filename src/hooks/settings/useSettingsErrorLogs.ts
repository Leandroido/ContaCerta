import { useEffect, useMemo, useState } from 'react';
import {
  clearLocalErrorLogs,
  formatErrorLogReport,
  getAppBuildId,
  mergeErrorLogs,
  readLocalErrorLogs,
  subscribeLocalErrorLogs,
} from '@/src/services/errorLogService';
import type { AppErrorLogEntry, AppErrorSource } from '@/src/types/ledger';
import type { UseSettingsErrorLogsOptions } from '@/src/types/settingsMaintenance';

/**
 * Gerencia leitura, filtragem, cópia e limpeza dos logs locais e em nuvem da aplicação.
 */
export function useSettingsErrorLogs({
  activeWorkspace,
  canManageCloudLogs,
  cloudErrorLogs,
  onClearCloudErrorLogs,
}: UseSettingsErrorLogsOptions) {
  const [localErrorLogs, setLocalErrorLogs] = useState<AppErrorLogEntry[]>(() => readLocalErrorLogs());
  const [errorSearch, setErrorSearch] = useState('');
  const [errorSourceFilter, setErrorSourceFilter] = useState<'all' | AppErrorSource>('all');
  const [expandedErrorIds, setExpandedErrorIds] = useState<Record<string, boolean>>({});
  const [copiedErrorLog, setCopiedErrorLog] = useState(false);
  const [clearingErrorLogs, setClearingErrorLogs] = useState(false);
  const [errorLogFeedback, setErrorLogFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLocalErrorLogs(readLocalErrorLogs());
    return subscribeLocalErrorLogs(() => {
      setLocalErrorLogs(readLocalErrorLogs());
    });
  }, []);

  const mergedErrorLogs = useMemo(() => {
    const visibleCloudLogs = canManageCloudLogs ? cloudErrorLogs : [];
    return mergeErrorLogs(visibleCloudLogs, localErrorLogs, activeWorkspace?.id ?? null);
  }, [canManageCloudLogs, cloudErrorLogs, localErrorLogs, activeWorkspace?.id]);

  const filteredErrorLogs = useMemo(() => {
    const term = errorSearch.trim().toLowerCase();
    return mergedErrorLogs.filter((entry) => {
      if (errorSourceFilter !== 'all' && entry.source !== errorSourceFilter) return false;
      if (!term) return true;
      const haystack = `${entry.message} ${entry.path} ${entry.operation} ${entry.userEmail} ${entry.details}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [mergedErrorLogs, errorSearch, errorSourceFilter]);

  const currentBuildId = getAppBuildId();

  async function handleCopyErrorLogs() {
    setErrorLogFeedback(null);
    const report = formatErrorLogReport(filteredErrorLogs, activeWorkspace?.name);
    try {
      await navigator.clipboard.writeText(report);
      setCopiedErrorLog(true);
      setTimeout(() => setCopiedErrorLog(false), 2500);
    } catch {
      setErrorLogFeedback('Seu navegador bloqueou a cópia automática. Selecione e copie manualmente.');
    }
  }

  async function handleClearErrorLogs() {
    setErrorLogFeedback(null);
    setClearingErrorLogs(true);
    try {
      clearLocalErrorLogs();
      if (canManageCloudLogs && activeWorkspace && onClearCloudErrorLogs) {
        await onClearCloudErrorLogs();
      }
      setExpandedErrorIds({});
      setErrorLogFeedback('Histórico de erros limpo.');
    } catch (err) {
      setErrorLogFeedback(err instanceof Error ? err.message : 'Não foi possível limpar o histórico de erros.');
    } finally {
      setClearingErrorLogs(false);
    }
  }

  return {
    currentBuildId,
    mergedErrorLogs,
    filteredErrorLogs,
    errorSearch,
    setErrorSearch,
    errorSourceFilter,
    setErrorSourceFilter,
    expandedErrorIds,
    setExpandedErrorIds,
    copiedErrorLog,
    clearingErrorLogs,
    errorLogFeedback,
    handleCopyErrorLogs,
    handleClearErrorLogs,
  };
}
