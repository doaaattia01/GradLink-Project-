import { useApp } from '../context/AppContext.jsx';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

const ICONS = {
    success: <CheckCircle size={18} />,
    error: <AlertCircle size={18} />,
    info: <Info size={18} />,
};

const COLORS = {
    success: 'var(--accent-500)',
    error: 'var(--danger-500)',
    info: 'var(--primary-500)',
};

export default function ToastContainer() {
    const { state, dispatch } = useApp();

    return (
        <div className="toast-container">
            {state.toasts.map(toast => (
                <div key={toast.id} className="toast">
                    <span style={{ color: COLORS[toast.type] || COLORS.info }}>
                        {ICONS[toast.type] || ICONS.info}
                    </span>
                    <span style={{ flex: 1, fontSize: '0.875rem' }}>{toast.message}</span>
                    <button
                        className="btn btn-icon btn-ghost"
                        onClick={() => dispatch({ type: 'REMOVE_TOAST', payload: toast.id })}
                        style={{ width: 28, height: 28 }}
                    >
                        <X size={14} />
                    </button>
                </div>
            ))}
        </div>
    );
}
