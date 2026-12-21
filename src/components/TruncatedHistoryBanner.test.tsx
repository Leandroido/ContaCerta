import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TruncatedHistoryBanner } from '@/src/components/TruncatedHistoryBanner';

describe('TruncatedHistoryBanner', () => {
  it('não renderiza quando não há histórico truncado ou callback ausente', () => {
    const { container, rerender } = render(
      <TruncatedHistoryBanner hasTruncatedHistory={false} onLoadOlderHistory={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();

    rerender(<TruncatedHistoryBanner hasTruncatedHistory />);
    expect(container).toBeEmptyDOMElement();
  });

  it('exibe erro amigável em falha e limpa o aviso ao tentar novamente com sucesso', async () => {
    const user = userEvent.setup();
    const onLoadOlderHistory = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce(undefined);

    render(<TruncatedHistoryBanner hasTruncatedHistory onLoadOlderHistory={onLoadOlderHistory} />);

    const button = screen.getByRole('button', { name: 'Carregar registros antigos' });
    await user.click(button);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Não foi possível carregar os registros antigos. Tente novamente.'
      );
    });

    await user.click(button);

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(onLoadOlderHistory).toHaveBeenCalledTimes(2);
  });
});
