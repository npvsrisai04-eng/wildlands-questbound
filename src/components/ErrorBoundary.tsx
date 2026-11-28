import React from 'react';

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
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred in VoxelCraft.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('VoxelCraft ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      let displayDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (parsed && parsed.error) {
          displayDetail = `Cloud sync (${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'account'}): ${parsed.error}`;
        }
      } catch {
        // Plain error string
      }

      return (
        <div className="min-h-screen w-full bg-[#0d150c] text-[#dbe6d5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#192217] border border-[#3c4b39] rounded-2xl p-8 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center gap-3 text-[#ffb4ab]">
              <span className="material-symbols-outlined text-[28px]">error</span>
              <h1
                className="text-[22px] font-bold"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Realm Recovery Needed
              </h1>
            </div>
            <p className="text-[14px] text-[#bbcbb5] leading-relaxed break-words">
              {displayDetail}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="self-start px-5 py-2.5 bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] text-[12px] font-bold uppercase rounded-lg cursor-pointer"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Reload VoxelCraft
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
