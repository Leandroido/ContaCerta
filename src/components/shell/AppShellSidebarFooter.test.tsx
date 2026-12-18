import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/src/components/PWAInstallButton', () => ({ PWAInstallButton: () => null }));

import { AppShellSidebarFooter } from '@/src/components/shell/AppShellSidebarFooter';

describe('AppShellSidebarFooter', () => {
  it('permite trocar empresa ativa e sair da conta', async () => {
    const user = userEvent.setup();
    const onSelectWorkspace = vi.fn();
    const onSignOut = vi.fn();

    render(
      <AppShellSidebarFooter
        activeWorkspaceId="w1"
        memberships={[
          { workspaceId: 'w1', workspaceName: 'Loja A', role: 'admin', joinedAtMs: 1 },
          { workspaceId: 'w2', workspaceName: 'Loja B', role: 'viewer', joinedAtMs: 2 },
        ]}
        displayName="Leandro"
        email="leandro@app.com"
        roleLabel="Master"
        onSelectWorkspace={onSelectWorkspace}
        onSignOut={onSignOut}
      />
    );

    await user.selectOptions(screen.getByRole('combobox'), 'w2');
    expect(onSelectWorkspace).toHaveBeenCalledWith('w2');
    await user.click(screen.getByRole('button', { name: 'Sair da conta' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});
