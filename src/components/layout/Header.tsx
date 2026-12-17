import React from 'react';
import { 
  Sun, 
  Moon, 
  Sparkles,
  LogOut,
  Database,
  Landmark,
  Download,
  Home,
  ArrowLeftRight,
  TrendingUp,
  Fuel,
  CreditCard,
  BarChart3,
  Settings
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useFinance } from '../../context/FinanceContext';
import { useAuth } from '../../context/AuthContext';
import { usePwa } from '../../context/PwaContext';

import { APP_VERSION } from '../../config/version';

interface HeaderProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenWheel: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSelectTab,
  onOpenWheel,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { isSyncing, refreshFromBigQuery } = useFinance();
  const { user, logout } = useAuth();
  const { isInstallable, isInstalled, installApp } = usePwa();
  const [version, setVersion] = React.useState<string>(APP_VERSION);

  React.useEffect(() => {
    fetch('/api/version')
      .then(res => res.json())
      .then(data => {
        if (data?.version) {
          setVersion(data.version);
        }
      })
      .catch(() => {});
  }, []);

  const navLinks = [
    { id: 'home', label: 'Inicio', fullLabel: 'Inicio', icon: Home },
    { id: 'movimientos', label: 'Movimientos', fullLabel: 'Movimientos', icon: ArrowLeftRight },
    { id: 'inversiones', label: 'Inversiones', fullLabel: 'Inversiones', icon: TrendingUp },
    { id: 'combustible', label: 'Combustible', fullLabel: 'Combustible', icon: Fuel },
    { id: 'tarjetas', label: 'Tarjetas', fullLabel: 'Tarjetas de Crédito', icon: CreditCard },
    { id: 'reportes', label: 'Reportes', fullLabel: 'Reportes & Análisis', icon: BarChart3 },
    { id: 'config', label: 'Configuración', fullLabel: 'Configuración', icon: Settings },
  ];

  const renderNavItems = () =>
    navLinks.map(link => {
      const Icon = link.icon;
      const isActive = currentTab === link.id || (link.id === 'config' && currentTab === 'cuentas');
      return (
        <button
          key={link.id}
          type="button"
          onClick={() => onSelectTab(link.id)}
          title={link.fullLabel}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
            isActive
              ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70 shadow-2xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70 border border-transparent'
          }`}
        >
          <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'}`} />
          <span>{link.label}</span>
        </button>
      );
    });

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 py-2.5 sm:py-3">
        {/* Zone 1: Brand + Version + BigQuery */}
        <div className="flex items-center gap-2 shrink-0">
          <button 
            type="button"
            onClick={() => onSelectTab('home')}
            className="text-left group flex items-center gap-2 focus:outline-none"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm group-hover:bg-indigo-700 transition-colors">
              <Landmark className="w-4 h-4 text-white" />
            </div>
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              RVPBGT
            </span>
          </button>

          {/* Versión Real en Cápsula (3 decimales) */}
          <div 
            className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-[11px] font-mono font-medium text-slate-700 dark:text-slate-300 shadow-xs select-none"
            title={`Versión desplegada: v${version}`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-slate-400 dark:text-slate-500 font-sans text-[10px]">v</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">{version}</span>
          </div>

          {/* BigQuery status & Sync trigger */}
          <div className="hidden sm:flex items-center px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => refreshFromBigQuery(true)}
              disabled={isSyncing}
              className="flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors focus:outline-none disabled:opacity-50"
              title="Sincronizar con Google BigQuery (rvera-507123.Finan)"
            >
              <Database className={`w-3.5 h-3.5 ${isSyncing ? 'text-indigo-500 animate-spin' : 'text-emerald-500'}`} />
              <span className="font-semibold hidden md:inline">{isSyncing ? 'Sincronizando...' : 'BigQuery'}</span>
            </button>
          </div>
        </div>

        {/* Zone 2 (xl+): Single-row centered navigation pills */}
        <nav className="hidden xl:flex items-center justify-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar px-2">
          {renderNavItems()}
        </nav>

        {/* Zone 3: Ruleta + Theme + User/Logout (always pinned & visible) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* PWA Install Button */}
          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={installApp}
              className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl text-indigo-700 dark:text-indigo-300 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 transition-colors flex items-center gap-1.5 focus:outline-none shadow-2xs font-semibold text-xs"
              title="Instalar aplicación en tu dispositivo"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden 2xl:inline">Instalar App</span>
            </button>
          )}

          {/* Dark / Light Mode Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100/80 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700/80 transition-colors flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-2xs"
            title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-label="Alternar modo claro y oscuro"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-600" />
            )}
          </button>

          {/* Ruleta Action Trigger Button (Always visible on sm+ and never clipped) */}
          <button
            type="button"
            onClick={onOpenWheel}
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-600 dark:hover:bg-indigo-500 rounded-xl shadow-sm shadow-indigo-600/20 transition-all whitespace-nowrap shrink-0 group cursor-pointer"
            title="Abrir Ruleta de Registro Rápido"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-spin shrink-0" style={{ animationDuration: '8s' }} />
            <span>Ruleta de Registro</span>
          </button>

          {/* User profile & Logout */}
          {user && (
            <div className="flex items-center gap-2 pl-1.5 sm:pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="hidden 2xl:flex flex-col text-right">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                  {user.name}
                </span>
                <span className="text-[10px] text-slate-400 leading-tight truncate max-w-[130px]">
                  {user.email}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('¿Deseas cerrar tu sesión actual?')) {
                    logout();
                  }
                }}
                className="p-2 rounded-xl text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-900/40 transition-colors flex items-center gap-1.5 focus:outline-none"
                title={`Cerrar sesión (${user.email})`}
                aria-label="Cerrar sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Zone 2 (md..lg): Clean secondary navigation bar so menus & Ruleta never overlap or clip */}
      <nav className="hidden md:flex xl:hidden items-center justify-center gap-1 px-4 py-1.5 border-t border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-950/40 overflow-x-auto no-scrollbar">
        {renderNavItems()}
      </nav>
    </header>
  );
};
