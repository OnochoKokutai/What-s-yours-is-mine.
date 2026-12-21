import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || '予期せぬエラーが発生しました。',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0f1c2e] border border-rose-400/40 p-6 text-center shadow-2xl space-y-3">
            <h2 className="text-base font-bold text-rose-200">
              {this.props.fallbackTitle ?? 'オンライン通信エラー'}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              接続中にエラーが発生しました。1人プレイのデータには影響ありません。
            </p>
            {this.state.errorMessage ? (
              <p className="text-[11px] text-rose-300/90 font-mono break-all bg-black/30 rounded-lg px-2.5 py-1.5">
                {this.state.errorMessage}
              </p>
            ) : null}
            <button
              type="button"
              onClick={this.handleReset}
              className="px-5 py-2 text-xs font-semibold rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors"
            >
              閉じて戻る
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
