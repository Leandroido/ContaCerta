import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';

interface TestDraftState {
  name: string;
  amount: string;
}

function setDocumentVisibilityState(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

function triggerVisibilityChange(state: DocumentVisibilityState) {
  setDocumentVisibilityState(state);
  document.dispatchEvent(new Event('visibilitychange'));
}

function renderPersistDraft(storageKey: string, enabled = true) {
  return renderHook(() => {
    const [state, setState] = useState<TestDraftState>({ name: '', amount: '' });
    const { clearPersisted } = usePersistOnHide(storageKey, state, setState, { enabled });
    return { state, setState, clearPersisted };
  });
}

describe('usePersistOnHide', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    setDocumentVisibilityState('visible');
  });

  afterEach(() => {
    setDocumentVisibilityState('visible');
  });

  it('salva apenas quando visibilityState === hidden, restaura ao montar e limpa a chave em seguida', () => {
    const storageKey = 'test:draft:harness';

    const firstMount = renderPersistDraft(storageKey);
    act(() => {
      firstMount.result.current.setState({ name: 'Carlos Silva', amount: '120,50' });
    });

    // Enquanto visível, não grava no sessionStorage
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();

    // Dispara visibilitychange ainda visível -> não deve salvar
    act(() => {
      triggerVisibilityChange('visible');
    });
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();

    // Usuário alterna de app -> visibilityState === 'hidden' -> deve salvar
    act(() => {
      triggerVisibilityChange('hidden');
    });
    expect(window.sessionStorage.getItem(storageKey)).toBe(
      JSON.stringify({ name: 'Carlos Silva', amount: '120,50' })
    );

    // Simula navegador encerrando e recarregando o PWA
    firstMount.unmount();
    setDocumentVisibilityState('visible');

    const secondMount = renderPersistDraft(storageKey);
    expect(secondMount.result.current.state).toEqual({ name: 'Carlos Silva', amount: '120,50' });
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();
  });

  it('clearPersisted remove dados salvos para evitar restauração após envio', () => {
    const storageKey = 'test:draft:clear';

    const firstMount = renderPersistDraft(storageKey);
    act(() => {
      firstMount.result.current.setState({ name: 'Teste', amount: '' });
    });
    act(() => {
      triggerVisibilityChange('hidden');
    });
    expect(window.sessionStorage.getItem(storageKey)).not.toBeNull();

    act(() => {
      firstMount.result.current.clearPersisted();
      firstMount.result.current.setState({ name: '', amount: '' });
    });
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();

    firstMount.unmount();
    const secondMount = renderPersistDraft(storageKey);
    expect(secondMount.result.current.state).toEqual({ name: '', amount: '' });
  });

  it('descarta JSON corrompido no sessionStorage sem quebrar o hook', () => {
    const storageKey = 'test:draft:corrupt';
    window.sessionStorage.setItem(storageKey, '{json-invalido');

    const { result } = renderPersistDraft(storageKey);
    expect(result.current.state).toEqual({ name: '', amount: '' });
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();
  });

  it('respeita enabled=false sem salvar nem restaurar', () => {
    const storageKey = 'test:draft:disabled';
    window.sessionStorage.setItem(storageKey, JSON.stringify({ name: 'Salvo', amount: '10' }));

    const { result } = renderPersistDraft(storageKey, false);
    expect(result.current.state).toEqual({ name: '', amount: '' });

    act(() => {
      result.current.setState({ name: 'Novo', amount: '' });
    });
    act(() => {
      triggerVisibilityChange('hidden');
    });
    // Chave original permanece intacta pois enabled=false
    expect(window.sessionStorage.getItem(storageKey)).toBe(
      JSON.stringify({ name: 'Salvo', amount: '10' })
    );
  });
});
