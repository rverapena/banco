import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  X, 
  ArrowDownLeft, 
  ArrowUpRight, 
  CreditCard, 
  Wallet, 
  RefreshCw,
  Sparkles,
  TrendingUp,
  Fuel
} from 'lucide-react';
import { MovementType, ImputationType } from '../../types/finance';

interface ActionWheelOption {
  id: string;
  label: string;
  sublabel: string;
  movementType?: MovementType;
  imputationType?: ImputationType;
  icon: React.ReactNode;
  angle: number; // degrees
  color: string;
  textColor: string;
}

interface ActionWheelProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAction: (movementType: MovementType, imputationType?: ImputationType) => void;
  onSelectInvestments?: () => void;
  onSelectFuel?: () => void;
  onNavigateTab?: (tab: string) => void;
}

export const ActionWheel: React.FC<ActionWheelProps> = ({
  isOpen,
  onClose,
  onSelectAction,
  onSelectInvestments,
  onSelectFuel,
  onNavigateTab,
}) => {
  const [activeHover, setActiveHover] = useState<string | null>(null);
  const [wheelRotation, setWheelRotation] = useState<number>(0);

  useEffect(() => {
    if (isOpen) {
      // Small entry rotation flair
      setWheelRotation(15);
      const timer = setTimeout(() => setWheelRotation(0), 150);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const options: ActionWheelOption[] = [
    {
      id: 'ingreso',
      label: 'Ingreso Bancario',
      sublabel: 'Abono a Cuenta',
      movementType: 'ingreso',
      imputationType: 'transferencia_recibida',
      icon: <ArrowDownLeft className="w-5 h-5" />,
      angle: 270, // Top (12 o'clock)
      color: 'bg-emerald-500 hover:bg-emerald-600 text-white',
      textColor: 'text-emerald-500',
    },
    {
      id: 'egreso_debito',
      label: 'Gasto / Débito',
      sublabel: 'Cargo en Cuenta',
      movementType: 'egreso',
      imputationType: 'tarjeta_debito',
      icon: <ArrowUpRight className="w-5 h-5" />,
      angle: 321,
      color: 'bg-rose-500 hover:bg-rose-600 text-white',
      textColor: 'text-rose-500',
    },
    {
      id: 'credito_compra',
      label: 'Compra Crédito',
      sublabel: 'Uso de Cupo TC',
      movementType: 'credito_compra',
      icon: <CreditCard className="w-5 h-5" />,
      angle: 13,
      color: 'bg-indigo-600 hover:bg-indigo-700 text-white',
      textColor: 'text-indigo-500',
    },
    {
      id: 'credito_pago',
      label: 'Pago de Tarjeta',
      sublabel: 'Liberar Cupo TC',
      movementType: 'credito_pago',
      icon: <Wallet className="w-5 h-5" />,
      angle: 64,
      color: 'bg-amber-500 hover:bg-amber-600 text-white',
      textColor: 'text-amber-500',
    },
    {
      id: 'combustible',
      label: 'Combustible',
      sublabel: 'Litros & Kilometraje',
      icon: <Fuel className="w-5 h-5" />,
      angle: 116,
      color: 'bg-orange-500 hover:bg-orange-600 text-white',
      textColor: 'text-orange-500',
    },
    {
      id: 'inversiones',
      label: 'Inversiones',
      sublabel: 'APV, AFP & Ahorro',
      icon: <TrendingUp className="w-5 h-5" />,
      angle: 167,
      color: 'bg-teal-500 hover:bg-teal-600 text-white',
      textColor: 'text-teal-400',
    },
    {
      id: 'transferencia',
      label: 'Transferencia',
      sublabel: 'Entre Mis Cuentas',
      movementType: 'transferencia',
      imputationType: 'transferencia',
      icon: <RefreshCw className="w-5 h-5" />,
      angle: 219,
      color: 'bg-sky-500 hover:bg-sky-600 text-white',
      textColor: 'text-sky-500',
    },
  ];

  const handleSelect = (opt: ActionWheelOption) => {
    if (opt.id === 'inversiones') {
      if (onSelectInvestments) {
        onSelectInvestments();
      } else if (onNavigateTab) {
        onNavigateTab('inversiones');
      }
      onClose();
      return;
    }
    if (opt.id === 'combustible') {
      if (onSelectFuel) {
        onSelectFuel();
      } else if (onNavigateTab) {
        onNavigateTab('combustible');
      }
      onClose();
      return;
    }
    if (opt.movementType) {
      onSelectAction(opt.movementType, opt.imputationType);
    }
    onClose();
  };

  // Radius for circular positioning
  const radius = 120; // px on mobile/desktop

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="relative flex flex-col items-center justify-center w-full max-w-sm"
        onClick={e => e.stopPropagation()}
      >
        {/* Title Badge */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 dark:bg-slate-800/80 rounded-full border border-white/20 dark:border-slate-700 text-xs font-semibold text-white tracking-wide shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>RULETA DE REGISTRO RÁPIDO</span>
          </div>
          <p className="text-xs text-slate-300 dark:text-slate-400 mt-1.5">
            Selecciona el tipo de movimiento a imputar
          </p>
        </div>

        {/* Circular Wheel Stage */}
        <div 
          className="relative w-[300px] h-[300px] flex items-center justify-center transition-transform duration-300 ease-out"
          style={{ transform: `rotate(${wheelRotation}deg)` }}
        >
          {/* Subtle Orbit Rings */}
          <div className="absolute inset-2 rounded-full border border-dashed border-white/20 dark:border-slate-700 pointer-events-none animate-spin" style={{ animationDuration: '60s' }} />
          <div className="absolute inset-8 rounded-full border border-white/10 dark:border-slate-800 pointer-events-none" />

          {/* Center Close/Hub Button */}
          <button
            onClick={onClose}
            className="absolute z-20 w-16 h-16 rounded-full bg-slate-900 dark:bg-slate-800 text-white border-2 border-slate-700 shadow-xl flex flex-col items-center justify-center hover:scale-105 active:scale-95 transition-all group"
            title="Cerrar ruleta"
          >
            <X className="w-6 h-6 text-slate-300 group-hover:text-white transition-colors" />
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Cerrar</span>
          </button>

          {/* Radial Option Buttons */}
          {options.map((opt) => {
            const rad = (opt.angle * Math.PI) / 180;
            const x = Math.round(Math.cos(rad) * radius);
            const y = Math.round(Math.sin(rad) * radius);

            const isHovered = activeHover === opt.id;

            return (
              <div
                key={opt.id}
                className="absolute z-10 flex flex-col items-center"
                style={{
                  transform: `translate(${x}px, ${y}px)`,
                }}
              >
                <button
                  onClick={() => handleSelect(opt)}
                  onMouseEnter={() => setActiveHover(opt.id)}
                  onMouseLeave={() => setActiveHover(null)}
                  className={`w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-200 transform hover:scale-115 active:scale-90 ${opt.color} ${isHovered ? 'ring-4 ring-white/40 ring-offset-2 ring-offset-slate-950' : ''}`}
                  title={`${opt.label} - ${opt.sublabel}`}
                >
                  {opt.icon}
                </button>
              </div>
            );
          })}
        </div>

        {/* Selected Option Feedback Card */}
        <div className="mt-4 sm:mt-8 w-full max-w-sm bg-slate-900/90 dark:bg-slate-900 border border-slate-800 rounded-xl p-3 text-center shadow-lg">
          {activeHover ? (
            (() => {
              const current = options.find(o => o.id === activeHover);
              return (
                <div>
                  <p className="text-sm font-bold text-white">{current?.label}</p>
                  <p className="text-xs text-slate-400">{current?.sublabel}</p>
                </div>
              );
            })()
          ) : (
            <div>
              <p className="text-xs font-medium text-slate-300">Toca cualquier tipo de movimiento</p>
              <p className="text-[11px] text-slate-500">Ingresos, Débito, Tarjeta de Crédito, Pago, Combustible, Inversiones o Transferencias</p>
            </div>
          )}
        </div>

        {/* Quick full-access buttons: all 6 types prominent on mobile */}
        <div className="mt-3 grid grid-cols-2 min-[420px]:grid-cols-3 gap-2 w-full max-w-sm">
          {options.map((opt) => (
            <button
              key={`quick-${opt.id}`}
              onClick={() => handleSelect(opt)}
              className="px-2.5 py-2 text-xs font-semibold rounded-xl bg-slate-800/90 hover:bg-slate-700/90 text-white border border-slate-700/80 transition-all flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
            >
              <span className={`p-1 rounded-md ${opt.color} [&>svg]:w-3.5 [&>svg]:h-3.5`}>
                {opt.icon}
              </span>
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
