import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearScheduledRetry,
  createSubscriptionRetryState,
  extractFirestoreErrorCode,
  tryScheduleSubscriptionRetry,
} from './subscriptionRetry';

describe('subscriptionRetry', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('extrai código de erro do Firestore com segurança', () => {
    expect(extractFirestoreErrorCode({ code: 'permission-denied' })).toBe('permission-denied');
    expect(extractFirestoreErrorCode(null)).toBe('');
  });

  it('agenda apenas uma retentativa para permission-denied e dispara callbacks', () => {
    vi.useFakeTimers();
    const state = createSubscriptionRetryState();
    const onClear = vi.fn();
    const onRetry = vi.fn();

    expect(tryScheduleSubscriptionRetry(state, { code: 'permission-denied' }, onClear, onRetry)).toBe(true);
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(tryScheduleSubscriptionRetry(state, { code: 'permission-denied' }, onClear, onRetry)).toBe(false);

    vi.advanceTimersByTime(1800);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('cancela retentativa agendada em clearScheduledRetry', () => {
    vi.useFakeTimers();
    const state = createSubscriptionRetryState();
    const onRetry = vi.fn();

    tryScheduleSubscriptionRetry(state, { code: 'unavailable' }, vi.fn(), onRetry);
    clearScheduledRetry(state);
    vi.advanceTimersByTime(2500);

    expect(onRetry).not.toHaveBeenCalled();
  });
});
