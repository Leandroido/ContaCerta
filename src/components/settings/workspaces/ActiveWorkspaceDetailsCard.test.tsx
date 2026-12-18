import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActiveWorkspaceDetailsCard } from '@/src/components/settings/workspaces/ActiveWorkspaceDetailsCard';
import type { UserMembership, Workspace } from '@/src/types/ledger';

describe('ActiveWorkspaceDetailsCard', () => {
  it('exibe dados da empresa ativa e permite alternar entre empresas', async () => {
    const user = userEvent.setup();
    const onSelectWorkspace = vi.fn();
    const activeWorkspace: Workspace = {
      id: 'w1', name: 'Padaria Sol', ownerId: 'u1', createdAtMs: 1, updatedAtMs: 1,
    };
    const memberships: UserMembership[] = [
      { workspaceId: 'w1', workspaceName: 'Padaria Sol', role: 'admin', joinedAtMs: 1 },
      { workspaceId: 'w2', workspaceName: 'Café Lua', role: 'viewer', joinedAtMs: 1 },
    ];

    render(
      <ActiveWorkspaceDetailsCard
        activeWorkspace={activeWorkspace} activeRole="admin" isAdmin={true}
        memberships={memberships} companyName="Padaria Sol" setCompanyName={vi.fn()}
        companyPixKey="pix@sol.com" setCompanyPixKey={vi.fn()}
        savingName={false} nameFeedback={null} workspaceLogo={null}
        logoSaving={false} logoError={null} logoSuccess={null}
        logoInputRef={createRef()} onSelectWorkspace={onSelectWorkspace}
        onSaveName={vi.fn(async () => undefined)}
        onLogoFileChange={vi.fn(async () => undefined)} onRemoveLogo={vi.fn(async () => undefined)}
      />
    );

    await user.selectOptions(screen.getByRole('combobox'), 'w2');
    expect(onSelectWorkspace).toHaveBeenCalledWith('w2');
    expect(screen.getByText(/empresas disponíveis \(2\)/i)).toBeInTheDocument();
  });
});
