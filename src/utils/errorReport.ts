import type { AppErrorLogEntry } from '@/src/types/ledger';

export function extractWorkspaceIdFromPath(path: string | null | undefined): string | null {
  if (!path) return null;
  const match = /^workspaces\/([a-zA-Z0-9_-]{1,128})(?:\/|$)/.exec(path.trim());
  return match ? match[1] : null;
}

export function mergeErrorLogs(
  cloudLogs: AppErrorLogEntry[],
  localLogs: AppErrorLogEntry[],
  activeWorkspaceId: string | null
): AppErrorLogEntry[] {
  const byId = new Map<string, AppErrorLogEntry>();
  for (const entry of cloudLogs) {
    byId.set(entry.id, entry);
  }
  for (const entry of localLogs) {
    if (activeWorkspaceId && entry.workspaceId && entry.workspaceId !== activeWorkspaceId) {
      continue;
    }
    if (!byId.has(entry.id)) {
      byId.set(entry.id, entry);
    }
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function formatErrorLogReport(entries: AppErrorLogEntry[], workspaceName?: string): string {
  const header = `ContaCerta — Log de Erros (${workspaceName || 'Geral'}) · Gerado em ${new Date().toLocaleString('pt-BR')}`;
  if (entries.length === 0) {
    return `${header}\n\nNenhum erro registrado.`;
  }
  const blocks = entries.map((entry, idx) => {
    const dt = new Date(entry.createdAtMs).toLocaleString('pt-BR');
    const lines = [
      `[${idx + 1}] ${dt} | Origem: ${entry.source}${entry.operation ? ` (${entry.operation})` : ''} | Build: ${entry.buildId || 'dev'}`,
      `Usuário: ${entry.userEmail || entry.ownerId || 'não identificado'}`,
    ];
    if (entry.path) lines.push(`Caminho: ${entry.path}`);
    lines.push(`Mensagem: ${entry.message}`);
    if (entry.details) lines.push(`Detalhes: ${entry.details}`);
    return lines.join('\n');
  });
  return `${header}\n\n${blocks.join('\n\n---\n\n')}`;
}
