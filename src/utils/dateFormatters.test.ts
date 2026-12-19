import { describe, expect, it } from 'vitest';
import {
  addDaysISO,
  formatDateBR,
  getFirstDayOfNextMonthISO,
  getGreetingByHour,
  getTodayISODate,
} from './dateFormatters';

describe('dateFormatters', () => {
  it('manipula e formata datas ISO corretamente', () => {
    expect(getTodayISODate(new Date(2026, 2, 5))).toBe('2026-03-05');
    expect(addDaysISO('2026-03-30', 5)).toBe('2026-04-04');
    expect(getFirstDayOfNextMonthISO('2026-12-15')).toBe('2027-01-01');
    expect(formatDateBR('2026-03-05')).toBe('05/03/2026');
    expect(formatDateBR('')).toBe('—');
  });

  it('retorna saudação conforme o horário', () => {
    expect(getGreetingByHour(new Date(2026, 0, 1, 9))).toBe('Bom dia');
    expect(getGreetingByHour(new Date(2026, 0, 1, 14))).toBe('Boa tarde');
    expect(getGreetingByHour(new Date(2026, 0, 1, 21))).toBe('Boa noite');
  });
});
