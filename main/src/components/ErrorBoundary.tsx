import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="max-w-lg w-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 rounded-lg">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-2">
              Interface Recovery
            </p>
            <h1 className="text-2xl font-semibold mb-3">Something went wrong</h1>
            <p className="text-sm text-[var(--text-secondary)] mb-6">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-4 py-2 text-sm font-medium rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity cursor-pointer"
            >
              Return to Homepage
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
