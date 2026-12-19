import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearLocalErrorLogs,
  installGlobalErrorHandlers,
  recordErrorLog,
  registerCloudErrorWriter,
  setErrorLogContext,
} from '@/src/services/errorLogService';

describe('errorLogService', () => {
  beforeEach(() => {
    clearLocalErrorLogs();
    registerCloudErrorWriter(null);
    setErrorLogContext({ workspaceId: 'ws_1', uid: 'user_1', email: 'u@test.com' });
  });

  it('registra erro localmente, envia para nuvem e deduplica repetição imediata', async () => {
    const writer = vi.fn(() => Promise.resolve());
    registerCloudErrorWriter(writer);

    const uniqueMsg = `Falha teste ${Date.now()}-${Math.random()}`;
    const first = recordErrorLog({
      source: 'firestore',
      operation: 'get',
      path: 'workspaces/ws_1/products',
      message: uniqueMsg,
    });
    const duplicate = recordErrorLog({
      source: 'firestore',
      operation: 'get',
      path: 'workspaces/ws_1/products',
      message: uniqueMsg,
    });

    expect(first).not.toBeNull();
    expect(duplicate).toBeNull();
    expect(writer).toHaveBeenCalledTimes(1);
    expect(writer).toHaveBeenCalledWith(expect.objectContaining({ workspaceId: 'ws_1', message: uniqueMsg }));
  });

  it('não envia para nuvem quando skipCloud é true ou caminho é errorLogs', () => {
    const writer = vi.fn(() => Promise.resolve());
    registerCloudErrorWriter(writer);

    recordErrorLog({
      source: 'firestore',
      operation: 'write',
      path: 'workspaces/ws_1/errorLogs/e1',
      message: `Loop ${Math.random()}`,
    });
    recordErrorLog({
      source: 'runtime',
      message: `Local only ${Math.random()}`,
      skipCloud: true,
    });

    expect(writer).not.toHaveBeenCalled();
  });

  it('instala manipuladores globais sem lançar erro', () => {
    expect(() => installGlobalErrorHandlers()).not.toThrow();
  });
});
