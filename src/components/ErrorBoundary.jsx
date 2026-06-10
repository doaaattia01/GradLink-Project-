import { Component } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        this.setState({ errorInfo });
        console.error('ErrorBoundary caught:', error, errorInfo);
    }

    handleReload = () => {
        window.location.reload();
    };

    handleGoHome = () => {
        window.location.href = '/';
    };

    render() {
        if (this.state.hasError) {
            return (
                <div style={styles.container}>
                    <div style={styles.card}>
                        <div style={styles.iconWrap}>
                            <AlertTriangle size={48} color="#f59e0b" />
                        </div>
                        <h1 style={styles.title}>Something went wrong</h1>
                        <p style={styles.subtitle}>
                            An unexpected error occurred. Don't worry — your data is safe.
                        </p>
                        {this.state.error && (
                            <pre style={styles.errorBox}>
                                {this.state.error.toString()}
                            </pre>
                        )}
                        <div style={styles.actions}>
                            <button style={styles.btnPrimary} onClick={this.handleReload}>
                                <RefreshCw size={16} /> Reload Page
                            </button>
                            <button style={styles.btnSecondary} onClick={this.handleGoHome}>
                                <Home size={16} /> Go Home
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

const styles = {
    container: {
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 100%)',
        padding: '20px',
    },
    card: {
        background: 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(12px)',
        borderRadius: '20px',
        padding: '48px',
        maxWidth: '500px',
        width: '100%',
        textAlign: 'center',
        border: '1px solid rgba(255,255,255,0.1)',
        boxShadow: '0 24px 48px rgba(0,0,0,0.4)',
    },
    iconWrap: {
        width: '80px',
        height: '80px',
        borderRadius: '50%',
        background: 'rgba(245, 158, 11, 0.12)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0 auto 24px',
    },
    title: {
        fontSize: '24px',
        fontWeight: '700',
        color: '#fff',
        margin: '0 0 8px',
    },
    subtitle: {
        fontSize: '15px',
        color: 'rgba(255,255,255,0.6)',
        margin: '0 0 24px',
        lineHeight: '1.5',
    },
    errorBox: {
        background: 'rgba(239, 68, 68, 0.1)',
        border: '1px solid rgba(239, 68, 68, 0.25)',
        borderRadius: '10px',
        padding: '12px 16px',
        fontSize: '12px',
        color: '#f87171',
        textAlign: 'left',
        overflow: 'auto',
        maxHeight: '120px',
        marginBottom: '24px',
        fontFamily: 'monospace',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
    },
    actions: {
        display: 'flex',
        gap: '12px',
        justifyContent: 'center',
    },
    btnPrimary: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '12px 24px',
        borderRadius: '12px',
        border: 'none',
        background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
        color: '#fff',
        fontSize: '14px',
        fontWeight: '600',
        cursor: 'pointer',
    },
    btnSecondary: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '12px 24px',
        borderRadius: '12px',
        border: '1px solid rgba(255,255,255,0.15)',
        background: 'transparent',
        color: 'rgba(255,255,255,0.7)',
        fontSize: '14px',
        fontWeight: '600',
        cursor: 'pointer',
    },
};

export default ErrorBoundary;
