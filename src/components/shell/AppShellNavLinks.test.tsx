import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShellNavLinks } from '@/src/components/shell/AppShellNavLinks';

describe('AppShellNavLinks', () => {
  it('exibe contador de convites pendentes e aciona navegação', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<AppShellNavLinks activeSection="overview" pendingInvitesCount={3} onSelect={onSelect} />);
    expect(screen.getByText('3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Vendas' }));
    expect(onSelect).toHaveBeenCalledWith('sales');
  });
});
