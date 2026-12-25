import { Component, type ReactNode } from 'react';

interface PreviewErrorBoundaryProps {
  children: ReactNode;
  /** Changing this retries the preview automatically (for a new render). */
  resetKey?: unknown;
}

interface PreviewErrorBoundaryState {
  message: string | null;
}

/**
 * Keeps a rendering failure inside the preview. React would otherwise unmount
 * the whole root, taking the tabs, editor and Save controls with it.
 */
export class PreviewErrorBoundary extends Component<
  PreviewErrorBoundaryProps,
  PreviewErrorBoundaryState
> {
  constructor(props: PreviewErrorBoundaryProps) {
    super(props);
    this.state = { message: null };
  }

  static getDerivedStateFromError(error: unknown): PreviewErrorBoundaryState {
    return { message: error instanceof Error ? error.message : String(error) };
  }

  override componentDidUpdate(prevProps: PreviewErrorBoundaryProps): void {
    if (this.state.message !== null && !Object.is(prevProps.resetKey, this.props.resetKey)) {
      this.setState({ message: null });
    }
  }

  private retry = () => {
    this.setState({ message: null });
  };

  override render(): ReactNode {
    if (this.state.message === null) return this.props.children;

    return (
      <div className="viewer-error" role="alert">
        <p>The preview could not be displayed.</p>
        <p className="viewer-error-detail">{this.state.message}</p>
        <p>
          Your document is safe. Switch to Edit Mode to view or copy the source, or try the preview
          again.
        </p>
        <button type="button" className="button" onClick={this.retry}>
          Try again
        </button>
      </div>
    );
  }
}
