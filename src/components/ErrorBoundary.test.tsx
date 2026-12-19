import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const recordErrorLog = vi.hoisted(() => vi.fn());

vi.mock('@/src/services/errorLogService', () => ({
  recordErrorLog,
}));

import { ErrorBoundary } from '@/src/components/ErrorBoundary';

function ThrowingChild({ error }: { error: Error }): never {
  throw error;
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renderiza filhos normalmente quando não há erro', () => {
    render(
      <ErrorBoundary>
        <div>Conteúdo ok</div>
      </ErrorBoundary>
    );

    expect(screen.getByText('Conteúdo ok')).toBeInTheDocument();
    expect(recordErrorLog).not.toHaveBeenCalled();
  });

  it('captura erro comum, exibe mensagem e registra log local', () => {
    render(
      <ErrorBoundary>
        <ThrowingChild error={new Error('Falha de render')} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Erro ao carregar o sistema')).toBeInTheDocument();
    expect(screen.getByText('Falha de render')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Recarregar aplicativo/i })).toBeInTheDocument();
    expect(recordErrorLog).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'boundary',
        operation: 'render',
        message: 'Falha de render',
      })
    );
  });

  it('formata payload JSON de erro do Firestore sem duplicar log no boundary', () => {
    const payload = JSON.stringify({
      error: 'permission-denied',
      operationType: 'list',
      path: 'workspaces/ws-1/sales',
    });

    render(
      <ErrorBoundary>
        <ThrowingChild error={new Error(payload)} />
      </ErrorBoundary>
    );

    expect(
      screen.getByText('Falha na operação (list em workspaces/ws-1/sales): permission-denied')
    ).toBeInTheDocument();
    expect(recordErrorLog).not.toHaveBeenCalled();
  });
});
