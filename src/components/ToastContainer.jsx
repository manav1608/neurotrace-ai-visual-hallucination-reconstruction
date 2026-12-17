import React from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function ToastContainer() {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map((toast) => {
        const icons = {
          success: <CheckCircle2 size={18} color="var(--accent-emerald)" />,
          error: <AlertCircle size={18} color="var(--accent-rose)" />,
          warning: <AlertTriangle size={18} color="var(--accent-amber)" />,
          info: <Info size={18} color="var(--accent-cyan)" />,
        };

        return (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {icons[toast.type] || icons.info}
            <div style={{ flex: 1, fontSize: '13px', color: 'var(--text-primary)' }}>
              {toast.message}
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '2px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
