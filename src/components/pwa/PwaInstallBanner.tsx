import React, { useState } from 'react';
import { Download, X, Share, PlusSquare, Smartphone, Sparkles, CheckCircle2 } from 'lucide-react';
import { usePwa } from '../../context/PwaContext';

export const PwaInstallBanner: React.FC = () => {
  const { 
    isInstallable, 
    isInstalled, 
    isIOS, 
    isInstallBannerDismissed, 
    installApp, 
    dismissInstallBanner 
  } = usePwa();

  const [showIosGuide, setShowIosGuide] = useState(false);

  // If already installed or dismissed, do not show
  if (isInstalled || isInstallBannerDismissed) {
    return null;
  }

  // Only show if browser supports install prompt or it is iOS Safari not in standalone
  if (!isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      <aside 
        aria-label="Aviso para instalar la aplicación"
        className="fixed bottom-20 md:bottom-6 left-3 right-3 sm:left-auto sm:right-6 sm:max-w-md z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-indigo-200 dark:border-indigo-900/50 rounded-2xl shadow-2xl p-4 animate-in slide-in-from-bottom-5 duration-300"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-indigo-600/30">
            <Smartphone className="w-5 h-5 text-white" />
          </div>

          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Instalar RVPBGT
              </span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                PWA
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
              Instala la aplicación en tu pantalla de inicio para acceso instantáneo, navegación a pantalla completa y uso sin conexión.
            </p>

            <div className="flex items-center gap-2 mt-3">
              {isIOS ? (
                <button
                  type="button"
                  onClick={() => setShowIosGuide(true)}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
                >
                  <Share className="w-3.5 h-3.5" />
                  <span>Ver cómo instalar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={installApp}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Instalar App</span>
                </button>
              )}

              <button
                type="button"
                onClick={dismissInstallBanner}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Ahora no
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissInstallBanner}
            title="Cerrar aviso"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* iOS Instructions Modal */}
      {showIosGuide && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setShowIosGuide(false)}
        >
          <div 
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-indigo-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Instalar en iPhone / iPad
                </h3>
              </div>
              <button 
                onClick={() => setShowIosGuide(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold flex items-center justify-center shrink-0 text-xs">
                  1
                </span>
                <p>
                  En la barra inferior de Safari, presiona el botón <strong>Compartir</strong> (<Share className="w-3.5 h-3.5 inline text-indigo-500" />).
                </p>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold flex items-center justify-center shrink-0 text-xs">
                  2
                </span>
                <p>
                  Desplázate hacia abajo en las opciones y selecciona <strong>"Agregar a pantalla de inicio"</strong> (<PlusSquare className="w-3.5 h-3.5 inline text-indigo-500" />).
                </p>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold flex items-center justify-center shrink-0 text-xs">
                  3
                </span>
                <p>
                  Toca <strong>"Agregar"</strong> en la esquina superior derecha para finalizar.
                </p>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="w-full py-2 px-4 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
