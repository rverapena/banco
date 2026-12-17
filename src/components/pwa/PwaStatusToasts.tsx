import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi, RefreshCw } from 'lucide-react';
import { usePwa } from '../../context/PwaContext';

export const PwaStatusToasts: React.FC = () => {
  const { isOffline, hasUpdate, updateApp } = usePwa();
  const [showRestored, setShowRestored] = useState(false);
  const [prevOffline, setPrevOffline] = useState(isOffline);

  // Detect transition from offline to online to show temporary "Conexión recuperada" notification
  useEffect(() => {
    if (prevOffline && !isOffline) {
      setShowRestored(true);
      const timer = setTimeout(() => setShowRestored(false), 3500);
      return () => clearTimeout(timer);
    }
    setPrevOffline(isOffline);
  }, [isOffline, prevOffline]);

  return (
    <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none px-4 max-w-md w-full">
      {/* 1. Offline Banner */}
      {isOffline && (
        <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-amber-500/95 dark:bg-amber-600/95 backdrop-blur-md text-white shadow-lg text-xs font-semibold animate-in fade-in slide-in-from-top-2 duration-200">
          <WifiOff className="w-3.5 h-3.5 shrink-0 animate-pulse" />
          <span>Modo sin conexión activo — Los cambios locales se sincronizarán al reconectar</span>
        </div>
      )}

      {/* 2. Connection Restored Banner */}
      {showRestored && !isOffline && (
        <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-emerald-600/95 backdrop-blur-md text-white shadow-lg text-xs font-semibold animate-in fade-in slide-in-from-top-2 duration-200">
          <Wifi className="w-3.5 h-3.5 shrink-0" />
          <span>Conexión restablecida — Sincronizando datos</span>
        </div>
      )}

      {/* 3. New PWA Version Available Banner */}
      {hasUpdate && (
        <div className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-slate-900/95 dark:bg-indigo-950/95 border border-indigo-500/40 text-white shadow-2xl text-xs font-semibold animate-in fade-in slide-in-from-top-3 duration-200 w-full sm:w-auto">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" style={{ animationDuration: '6s' }} />
            <span>Nueva versión de RVPBGT lista</span>
          </div>
          <button
            type="button"
            onClick={updateApp}
            className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-colors shrink-0 shadow-sm"
          >
            Actualizar
          </button>
        </div>
      )}
    </div>
  );
};
