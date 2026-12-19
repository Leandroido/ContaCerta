import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useInlineUnitCreation } from './useInlineUnitCreation';

describe('useInlineUnitCreation', () => {
  it('valida sigla e conversão, salva nova unidade e limpa o formulário', async () => {
    const onCreateUnit = vi.fn().mockResolvedValue({
      id: 'u-1',
      ownerId: 'ws-1',
      code: 'dz',
      label: 'Dúzia',
      conversionQuantity: 12,
      conversionBaseUnit: 'un',
      createdAtMs: 1,
      updatedAtMs: 1,
    });
    const onCreated = vi.fn();

    const { result } = renderHook(() =>
      useInlineUnitCreation({
        enableConversion: true,
        onCreateUnit,
        onCreated,
      })
    );

    act(() => {
      result.current.toggleCreating();
      result.current.setCode('dz');
      result.current.setLabel('Dúzia');
      result.current.setConversionQtyText('12');
      result.current.setConversionBaseUnit('un');
    });

    await act(async () => {
      await result.current.handleSaveCustomUnit();
    });

    expect(onCreateUnit).toHaveBeenCalledWith({
      code: 'dz',
      label: 'Dúzia',
      conversionQuantity: 12,
      conversionBaseUnit: 'un',
    });
    expect(onCreated).toHaveBeenCalledWith('dz');
    expect(result.current.creating).toBe(false);
    expect(result.current.code).toBe('');
  });

  it('exibe erro quando unidade equivalente é igual à própria sigla', async () => {
    const onCreateUnit = vi.fn();
    const { result } = renderHook(() =>
      useInlineUnitCreation({
        enableConversion: true,
        onCreateUnit,
        onCreated: vi.fn(),
      })
    );

    act(() => {
      result.current.setCode('un');
      result.current.setConversionQtyText('2');
      result.current.setConversionBaseUnit('un');
    });

    await act(async () => {
      await result.current.handleSaveCustomUnit();
    });

    expect(onCreateUnit).not.toHaveBeenCalled();
    expect(result.current.error).toContain('não pode ser igual');
  });
});
