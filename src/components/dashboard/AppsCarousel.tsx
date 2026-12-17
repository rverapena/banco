import React, { useRef } from 'react';
import { 
  TrendingUp, 
  Building2, 
  CreditCard, 
  BarChart3, 
  Settings, 
  ChevronLeft, 
  ChevronRight,
  Sparkles,
  ArrowRight
} from 'lucide-react';

interface AppsCarouselProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  investmentTotal?: number;
}

export const AppsCarousel: React.FC<AppsCarouselProps> = ({
  currentTab,
  onSelectTab,
  investmentTotal,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = 320;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  const apps = [
    {
      id: 'inversiones',
      title: 'Evolución de Inversiones',
      subtitle: 'APV, AFP & Pólizas de Ahorro',
      desc: 'Registro patrimonial, aportes, retiros y evolución temporal.',
      icon: TrendingUp,
      color: 'from-emerald-500 via-teal-500 to-cyan-600',
      badge: 'NUEVO',
      badgeColor: 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
      metric: investmentTotal !== undefined ? `$${investmentTotal.toLocaleString('es-CL')}` : 'Activo',
      metricLabel: 'Patrimonio Total',
    },
    {
      id: 'cuentas',
      title: 'Cuentas Corrientes',
      subtitle: 'Bancos & Conciliación',
      desc: 'Control de saldo consolidado, ingresos y conciliación de cartola.',
      icon: Building2,
      color: 'from-indigo-600 via-indigo-500 to-violet-600',
      badge: 'Activo',
      badgeColor: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
      metricLabel: 'Gestión Bancaria',
    },
    {
      id: 'tarjetas',
      title: 'Tarjetas de Crédito',
      subtitle: 'Cupos & Facturación',
      desc: 'Seguimiento de cupo utilizado, disponible, cortes y pago.',
      icon: CreditCard,
      color: 'from-violet-600 via-purple-500 to-pink-500',
      badge: 'Crédito',
      badgeColor: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
      metricLabel: 'Líneas & Plásticos',
    },
    {
      id: 'reportes',
      title: 'Reportes & Análisis',
      subtitle: 'Métricas de Flujo Neto',
      desc: 'Distribución por categorías, evolución mensual y descalces.',
      icon: BarChart3,
      color: 'from-amber-500 via-orange-500 to-rose-500',
      badge: 'BI & KPIs',
      badgeColor: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      metricLabel: 'Flujos & Cartola',
    },
    {
      id: 'config',
      title: 'Ajustes & Parámetros',
      subtitle: 'Configuración General',
      desc: 'Bancos emisores, categorías, subcategorías y temas.',
      icon: Settings,
      color: 'from-slate-600 via-slate-700 to-slate-800',
      badge: 'Ajustes',
      badgeColor: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
      metricLabel: 'Personalización',
    },
  ];

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
              Carrusel de Aplicaciones & Módulos
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Acceso directo a las herramientas del ecosistema financiero
            </p>
          </div>
        </div>

        {/* Carousel Scroll Arrows */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scroll('left')}
            className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-2xs"
            aria-label="Desplazar a la izquierda"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll('right')}
            className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-2xs"
            aria-label="Desplazar a la derecha"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Snap Carousel Container */}
      <div
        ref={scrollRef}
        className="flex items-stretch gap-3.5 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory pb-1 pt-0.5"
      >
        {apps.map((app) => {
          const Icon = app.icon;
          const isActive = currentTab === app.id;
          const isHighlighted = app.id === 'inversiones';

          return (
            <div
              key={app.id}
              onClick={() => onSelectTab(app.id)}
              className={`snap-start shrink-0 w-[270px] sm:w-[300px] cursor-pointer rounded-2xl p-4 sm:p-4.5 border transition-all duration-200 relative overflow-hidden group flex flex-col justify-between select-none ${
                isActive
                  ? 'bg-white dark:bg-slate-900 border-indigo-500/80 shadow-md ring-2 ring-indigo-500/30'
                  : isHighlighted
                    ? 'bg-gradient-to-br from-emerald-50/50 via-white to-teal-50/30 dark:from-emerald-950/20 dark:via-slate-900 dark:to-slate-900 border-emerald-300 dark:border-emerald-800/60 shadow-xs hover:shadow-md hover:border-emerald-400'
                    : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800/90 shadow-2xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {/* Top Accent Strip */}
              <div
                className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${app.color} transition-all duration-300 group-hover:h-2`}
              />

              <div>
                {/* Header row: Icon & Badge */}
                <div className="flex items-start justify-between gap-2 pt-1 mb-3">
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${app.color} text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-200`}
                  >
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border ${app.badgeColor}`}
                  >
                    {app.badge}
                  </span>
                </div>

                {/* Title & Subtitle */}
                <div className="space-y-0.5">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {app.title}
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {app.subtitle}
                  </p>
                </div>

                {/* Description */}
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2 line-clamp-2 leading-relaxed">
                  {app.desc}
                </p>
              </div>

              {/* Footer action / metric */}
              <div className="mt-4 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                {app.metric ? (
                  <div>
                    <span className="text-[9px] uppercase tracking-wider text-slate-400 block font-semibold">
                      {app.metricLabel}
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums text-xs sm:text-sm">
                      {app.metric}
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {app.metricLabel}
                  </span>
                )}

                <div className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform">
                  <span>Abrir</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
