import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
    hasError: boolean;
    message: string;
}

class ErrorBoundary extends React.Component<
    { children: React.ReactNode },
    ErrorBoundaryState
> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, message: '' };
    }

    static getDerivedStateFromError(): ErrorBoundaryState {
        return {
            hasError: true,
            message: 'An unexpected error occurred. Please reload the page and try again.',
        };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('ErrorBoundary caught error:', error?.name || 'Error', info.componentStack);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen flex items-center justify-center p-6" style={{ background: 'var(--bg-body, #0A0C10)', color: 'var(--text-primary, #F6F5F1)' }}>
                    <div className="max-w-md w-full rounded-3xl p-6 text-center space-y-4 border" style={{ background: 'var(--bg-card, #12151E)', borderColor: 'var(--border, rgba(255,255,255,0.1))' }}>
                        <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center" style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#EF4444' }}>
                            <AlertTriangle size={22} />
                        </div>
                        <h2 className="text-lg font-bold">Something went wrong</h2>
                        <p className="text-xs opacity-75 break-words">{this.state.message}</p>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl text-sm font-bold"
                            style={{ background: '#E5A93B', color: '#0A0C10' }}
                        >
                            <RefreshCw size={15} />
                            <span>Reload App</span>
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
