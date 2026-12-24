import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    const message = error.message || 'An unexpected error occurred.';
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-8">
          <div className="max-w-md w-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-[12px] p-8">
            <h1 className="font-serif text-2xl text-[var(--text-primary)] mb-3">Something went wrong</h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-[8px] text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-secondary)] transition-colors cursor-pointer"
            >
              Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
