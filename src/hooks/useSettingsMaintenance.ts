import { useSettingsBackup } from '@/src/hooks/settings/useSettingsBackup';
import { useSettingsErrorLogs } from '@/src/hooks/settings/useSettingsErrorLogs';
import type { UseSettingsMaintenanceOptions } from '@/src/types/settingsMaintenance';

/**
 * Gerencia exportação/importação de backups (CSV/SQL) e visualização de logs de diagnóstico.
 */
export function useSettingsMaintenance(options: UseSettingsMaintenanceOptions) {
  const backup = useSettingsBackup(options);
  const errorLogs = useSettingsErrorLogs(options);

  return {
    ...errorLogs,
    ...backup,
  };
}
