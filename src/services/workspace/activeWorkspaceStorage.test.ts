import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearSavedActiveWorkspaceId,
  getSavedActiveWorkspaceId,
  saveActiveWorkspaceId,
} from '@/src/services/workspace/activeWorkspaceStorage';

describe('activeWorkspaceStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('salva, recupera e remove o identificador da empresa ativa por usuário', () => {
    expect(getSavedActiveWorkspaceId('user-1')).toBeNull();

    saveActiveWorkspaceId('user-1', 'ws-alpha');
    saveActiveWorkspaceId('user-2', 'ws-beta');

    expect(getSavedActiveWorkspaceId('user-1')).toBe('ws-alpha');
    expect(getSavedActiveWorkspaceId('user-2')).toBe('ws-beta');

    clearSavedActiveWorkspaceId('user-1');
    expect(getSavedActiveWorkspaceId('user-1')).toBeNull();
    expect(getSavedActiveWorkspaceId('user-2')).toBe('ws-beta');
  });

  it('tolera falhas do localStorage sem lançar exceções', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(getSavedActiveWorkspaceId('user-1')).toBeNull();
    expect(() => saveActiveWorkspaceId('user-1', 'ws-1')).not.toThrow();
    expect(() => clearSavedActiveWorkspaceId('user-1')).not.toThrow();
  });
});
