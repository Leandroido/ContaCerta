import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActiveWorkspaceLogoBlock } from '@/src/components/settings/workspaces/ActiveWorkspaceLogoBlock';

describe('ActiveWorkspaceLogoBlock', () => {
  it('exibe iniciais sem logo e botão remover quando há logo', async () => {
    const user = userEvent.setup();
    const onRemoveLogo = vi.fn(async () => undefined);
    const { rerender } = render(
      <ActiveWorkspaceLogoBlock
        workspaceName="Padaria Sol" workspaceLogo={null} logoSaving={false}
        isAdmin={true} logoError={null} logoSuccess={null}
        logoInputRef={createRef()} onLogoFileChange={vi.fn(async () => undefined)} onRemoveLogo={onRemoveLogo}
      />
    );
    expect(screen.getByText('PS')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remover' })).not.toBeInTheDocument();

    rerender(
      <ActiveWorkspaceLogoBlock
        workspaceName="Padaria Sol" workspaceLogo="data:image/png;base64,ABC" logoSaving={false}
        isAdmin={true} logoError={null} logoSuccess="Logo salvo"
        logoInputRef={createRef()} onLogoFileChange={vi.fn(async () => undefined)} onRemoveLogo={onRemoveLogo}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Remover' }));
    expect(onRemoveLogo).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Logo salvo')).toBeInTheDocument();
  });
});
