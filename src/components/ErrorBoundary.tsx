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
    let message = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        if (parsed.error.includes('Quota exceeded')) {
          message = 'Daily cloud storage quota reached. Please try again tomorrow after midnight Pacific.';
        } else if (parsed.error.includes('Missing or insufficient permissions')) {
          message = `Access denied for ${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'resource'}. Please sign out and sign back in with a verified Google account.`;
        } else {
          message = parsed.error;
        }
      }
    } catch {
      // Keep original message
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-8">
          <div className="max-w-md w-full bg-white border border-[#E6E4DF] p-8">
            <h1 className="font-serif text-2xl text-[#181715] mb-3">Something went wrong</h1>
            <p className="text-sm text-[#64625D] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#181715] hover:bg-[#2F2D29] transition-colors cursor-pointer"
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
