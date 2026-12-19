import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AppErrorLogEntry } from '@/src/types/ledger';
import { ErrorLogEntryItem } from './ErrorLogEntryItem';

const sampleEntry: AppErrorLogEntry = {
  id: 'err-1',
  workspaceId: 'ws-1',
  ownerId: 'u-1',
  origin: 'cloud',
  source: 'firestore',
  operation: 'getDoc',
  path: 'workspaces/ws-1/sales',
  message: 'Permissão negada ao consultar vendas',
  details: 'Stack trace detalhado',
  userEmail: 'operador@loja.com',
  buildId: 'b-123',
  createdAtMs: 1700000000000,
};

describe('ErrorLogEntryItem', () => {
  it('exibe metadados do erro e alterna expansão dos detalhes', async () => {
    const user = userEvent.setup();
    const onToggleExpand = vi.fn();

    const { rerender } = render(
      <ErrorLogEntryItem entry={sampleEntry} isExpanded={false} onToggleExpand={onToggleExpand} />
    );

    expect(screen.getByText('Banco de dados')).toBeInTheDocument();
    expect(screen.getByText('Permissão negada ao consultar vendas')).toBeInTheDocument();
    expect(screen.queryByText('Stack trace detalhado')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /ver detalhes/i }));
    expect(onToggleExpand).toHaveBeenCalledWith('err-1');

    rerender(
      <ErrorLogEntryItem entry={sampleEntry} isExpanded={true} onToggleExpand={onToggleExpand} />
    );

    expect(screen.getByText('Stack trace detalhado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ocultar detalhes/i })).toBeInTheDocument();
  });
});
