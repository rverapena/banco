import React from 'react';
import { 
  Home, 
  ArrowLeftRight, 
  BarChart3, 
  Building2,
  Sparkles
} from 'lucide-react';

interface MobileNavProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenWheel: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenWheel,
}) => {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-2xl overflow-visible">
      <div className="grid grid-cols-5 items-center w-full max-w-md mx-auto px-1 py-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        {/* Tab: Inicio */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all active:scale-95 min-w-0 select-none ${
            currentTab === 'home'
              ? 'text-indigo-600 dark:text-indigo-400 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Home className={`w-5 h-5 transition-transform shrink-0 ${currentTab === 'home' ? 'scale-110' : ''}`} />
          <span className="text-[10px] tracking-tight leading-tight mt-0.5 truncate max-w-full text-center">
            Inicio
          </span>
        </button>

        {/* Tab: Movimientos */}
        <button
          type="button"
          onClick={() => onSelectTab('movimientos')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all active:scale-95 min-w-0 select-none ${
            currentTab === 'movimientos'
              ? 'text-indigo-600 dark:text-indigo-400 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <ArrowLeftRight className={`w-5 h-5 transition-transform shrink-0 ${currentTab === 'movimientos' ? 'scale-110' : ''}`} />
          <span className="text-[10px] tracking-tight leading-tight mt-0.5 truncate max-w-full text-center">
            Movimientos
          </span>
        </button>

        {/* Center Ruleta Action Button (Floating elevated in exact center) */}
        <div className="relative flex flex-col items-center justify-center min-w-0">
          <button
            type="button"
            onClick={onOpenWheel}
            className="-mt-7 w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-500 text-white flex items-center justify-center shadow-xl shadow-indigo-500/40 ring-4 ring-white dark:ring-slate-900 active:scale-90 hover:scale-105 transition-all duration-200 group focus:outline-none shrink-0"
            aria-label="Abrir Ruleta de Registro"
          >
            <div className="absolute inset-0 rounded-full bg-indigo-400/25 blur-sm pointer-events-none -z-10 group-hover:bg-indigo-400/40 transition-colors" />
            <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300 drop-shadow-sm group-hover:rotate-12 transition-transform duration-300" />
          </button>
        </div>

        {/* Tab: Reportes */}
        <button
          type="button"
          onClick={() => onSelectTab('reportes')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all active:scale-95 min-w-0 select-none ${
            currentTab === 'reportes'
              ? 'text-indigo-600 dark:text-indigo-400 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <BarChart3 className={`w-5 h-5 transition-transform shrink-0 ${currentTab === 'reportes' ? 'scale-110' : ''}`} />
          <span className="text-[10px] tracking-tight leading-tight mt-0.5 truncate max-w-full text-center">
            Reportes
          </span>
        </button>

        {/* Tab: Ajustes */}
        <button
          type="button"
          onClick={() => onSelectTab('config')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all active:scale-95 min-w-0 select-none ${
            currentTab === 'config'
              ? 'text-indigo-600 dark:text-indigo-400 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Building2 className={`w-5 h-5 transition-transform shrink-0 ${currentTab === 'config' ? 'scale-110' : ''}`} />
          <span className="text-[10px] tracking-tight leading-tight mt-0.5 truncate max-w-full text-center">
            Ajustes
          </span>
        </button>
      </div>
    </nav>
  );
};
