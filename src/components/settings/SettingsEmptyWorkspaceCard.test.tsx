import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SettingsEmptyWorkspaceCard } from '@/src/components/settings/SettingsEmptyWorkspaceCard';

describe('SettingsEmptyWorkspaceCard', () => {
  it('exibe orientação distinta para master e usuário comum', () => {
    const { rerender } = render(<SettingsEmptyWorkspaceCard isMaster={true} />);
    expect(screen.getByText(/use o formulário acima/i)).toBeInTheDocument();

    rerender(<SettingsEmptyWorkspaceCard isMaster={false} />);
    expect(screen.getByText(/quando um administrador adicionar seu e-mail/i)).toBeInTheDocument();
  });
});
