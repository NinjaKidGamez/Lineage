import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Uncaught app error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-dvh flex items-center justify-center p-6"
          style={{ backgroundColor: 'var(--canvas-bg)', color: 'var(--ink)' }}
        >
          <div
            className="max-w-md w-full rounded-2xl p-6 border text-center"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line-strong)',
            }}
          >
            <h1 className="font-display text-2xl font-semibold mb-2">Something interrupted the canvas</h1>
            <p className="text-sm mb-5" style={{ color: 'var(--ink-muted)' }}>
              Your local progress is safely stored. Reload to return to your family tree.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg text-sm font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Reload Lineage
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
