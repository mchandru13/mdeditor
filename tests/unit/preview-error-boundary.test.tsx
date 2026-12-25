import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PreviewErrorBoundary } from '../../src/components/Viewer/PreviewErrorBoundary';

function Preview({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error('bad preview node');
  return <p>Recovered preview</p>;
}

function Harness({ shouldThrow, resetKey = 1 }: { shouldThrow: boolean; resetKey?: number }) {
  return (
    <PreviewErrorBoundary resetKey={resetKey}>
      <Preview shouldThrow={shouldThrow} />
    </PreviewErrorBoundary>
  );
}

beforeEach(() => {
  // React logs every caught render error; the assertions cover the UI instead.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('preview error boundary', () => {
  it('shows a fallback and retries on demand', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness shouldThrow />);

    expect(screen.getByRole('alert')).toHaveTextContent('The preview could not be displayed.');
    expect(screen.getByText('bad preview node')).toBeInTheDocument();

    rerender(<Harness shouldThrow={false} />);
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByText('Recovered preview')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('retries automatically when a new render arrives', () => {
    const { rerender } = render(<Harness shouldThrow resetKey={1} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(<Harness shouldThrow={false} resetKey={2} />);

    expect(screen.getByText('Recovered preview')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
