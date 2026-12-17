import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, X, Sparkles } from 'lucide-react';

export type ToastType = 'success' | 'error';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message: string;
  duration: number;
  isExiting?: boolean;
}

export interface ToastContextType {
  toasts: ToastItem[];
  showSuccess: (message: string, title?: string, duration?: number) => void;
  showError: (message: string, title?: string, duration?: number) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev =>
      prev.map(t => (t.id === id ? { ...t, isExiting: true } : t))
    );
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 280);
  }, []);

  const showSuccess = useCallback((message: string, title = 'Guardado exitoso', duration = 3800) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast: ToastItem = {
      id,
      type: 'success',
      title,
      message,
      duration,
    };
    setToasts(prev => [...prev.slice(-3), newToast]);

    setTimeout(() => {
      dismissToast(id);
    }, duration);
  }, [dismissToast]);

  const showError = useCallback((message: string, title = 'Error al persistir', duration = 5400) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast: ToastItem = {
      id,
      type: 'error',
      title,
      message,
      duration,
    };
    setToasts(prev => [...prev.slice(-3), newToast]);

    setTimeout(() => {
      dismissToast(id);
    }, duration);
  }, [dismissToast]);

  return (
    <ToastContext.Provider value={{ toasts, showSuccess, showError, dismissToast }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast debe usarse dentro de un ToastProvider');
  }
  return context;
};

const ToastContainer: React.FC<{ toasts: ToastItem[]; onDismiss: (id: string) => void }> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 inset-x-3.5 sm:inset-x-auto sm:right-6 sm:top-5 sm:w-96 z-[70] flex flex-col gap-2.5 pointer-events-none"
      role="region"
      aria-label="Notificaciones del sistema"
    >
      {toasts.map(toast => {
        const isSuccess = toast.type === 'success';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto relative overflow-hidden rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl transition-all duration-300 ease-out ${
              toast.isExiting
                ? 'opacity-0 -translate-y-3 scale-95'
                : 'animate-toast-in'
            } ${
              isSuccess
                ? 'bg-white/95 dark:bg-slate-900/95 border-emerald-500/40 text-slate-800 dark:text-slate-100 shadow-emerald-500/10 dark:shadow-emerald-950/60'
                : 'bg-white/95 dark:bg-slate-900/95 border-rose-500/40 text-slate-800 dark:text-slate-100 shadow-rose-500/10 dark:shadow-rose-950/60'
            }`}
          >
            {/* Ambient subtle glow background */}
            <div
              className={`absolute top-0 right-0 -mr-6 -mt-6 w-28 h-28 rounded-full blur-2xl pointer-events-none opacity-25 ${
                isSuccess ? 'bg-emerald-400' : 'bg-rose-500'
              }`}
            />

            <div className="flex items-start gap-3 relative z-10">
              {/* Stylized Badge Icon */}
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  isSuccess
                    ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400'
                }`}
              >
                {isSuccess ? (
                  <CheckCircle2 className="w-5 h-5 drop-shadow-sm" />
                ) : (
                  <AlertCircle className="w-5 h-5 drop-shadow-sm" />
                )}
              </div>

              {/* Title & Message */}
              <div className="flex-1 min-w-0 pr-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider ${
                      isSuccess
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {toast.title}
                  </span>
                  {isSuccess && (
                    <Sparkles className="w-3 h-3 text-emerald-500/80 shrink-0" />
                  )}
                </div>
                <p className="text-xs sm:text-[13px] font-medium text-slate-700 dark:text-slate-200 leading-snug mt-0.5 break-words">
                  {toast.message}
                </p>
              </div>

              {/* Dismiss Button */}
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors shrink-0"
                aria-label="Cerrar notificación"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Bottom animated progress line */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-100 dark:bg-slate-800/60 overflow-hidden rounded-b-2xl">
              <div
                className={`h-full ${
                  isSuccess
                    ? 'bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400'
                    : 'bg-gradient-to-r from-rose-500 via-rose-400 to-red-400'
                }`}
                style={{
                  animation: `toastProgress ${toast.duration}ms linear forwards`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
