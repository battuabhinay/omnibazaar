import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "An unexpected interface error occurred.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#f3f6f4] p-6 text-[#10231d]">
          <div className="max-w-lg border border-[#d8e2dc] bg-white p-8">
            <p className="font-mono text-xs tracking-[0.14em] text-[#a33a34] uppercase">
              Application Recovery
            </p>
            <h1 className="mt-2 font-serif-display text-2xl font-bold">
              Something interrupted this view.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#52655e]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 bg-[#10231d] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2e6f5c]"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
