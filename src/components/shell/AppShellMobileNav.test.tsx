import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShellMobileNav } from '@/src/components/shell/AppShellMobileNav';

describe('AppShellMobileNav', () => {
  it('abre drawer pelo botão Mais e fecha pelo botão Fechar menu', async () => {
    const user = userEvent.setup();
    const setMobileMenuOpen = vi.fn();

    const { rerender } = render(
      <AppShellMobileNav
        activeSection="overview"
        activeWorkspaceName="Padaria Sol"
        pendingInvitesCount={2}
        mobileMenuOpen={false}
        setMobileMenuOpen={setMobileMenuOpen}
        onSelect={vi.fn()}
        footer={<div>Rodapé</div>}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Mais (2)' }));
    expect(setMobileMenuOpen).toHaveBeenCalledWith(true);

    rerender(
      <AppShellMobileNav
        activeSection="overview"
        activeWorkspaceName="Padaria Sol"
        pendingInvitesCount={2}
        mobileMenuOpen={true}
        setMobileMenuOpen={setMobileMenuOpen}
        onSelect={vi.fn()}
        footer={<div>Rodapé</div>}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Fechar menu' }));
    expect(setMobileMenuOpen).toHaveBeenCalledWith(false);
  });
});
