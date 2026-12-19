import React from 'react';
import { AlertTriangle, ArrowRight, RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let display = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(display);
      if (parsed && parsed.error) {
        display = `Database access error (${parsed.operationType}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, errorMessage: display };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090714] text-[#F8F7FC] flex items-center justify-center p-6">
          <div className="surface-card max-w-md w-full rounded-3xl p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-400/25 flex items-center justify-center mx-auto text-red-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-lg font-bold text-white">Application Recovery</h2>
              <p className="text-xs text-[#9892B8] leading-relaxed break-words">
                {this.state.errorMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="morph-btn morph-primary w-full py-2 pl-5 pr-2 rounded-full text-sm font-bold inline-flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="morph-btn-label inline-flex items-center justify-center gap-2 flex-1">
                <RotateCcw className="w-4 h-4 text-cyan-300" />
                <span>Reload Application</span>
              </span>
              <span className="morph-orb w-8 h-8" aria-hidden="true">
                <ArrowRight className="morph-arrow w-4 h-4 text-white" />
              </span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
