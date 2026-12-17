import React, { useState, useEffect } from 'react';
import { 
  X, 
  TrendingUp, 
  Calendar, 
  Clock, 
  ShieldCheck, 
  Building2, 
  FileText, 
  PlusCircle, 
  MinusCircle, 
  Sparkles,
  Layers
} from 'lucide-react';
import { NumericInput } from '../common/NumericInput';
import { InvestmentRecord, InvestmentMovementType, InvestmentOrigin } from '../../types/investments';
import { getTodayStr, getCurrentTimeStr } from '../../context/FinanceContext';

interface InvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<InvestmentRecord>) => Promise<void>;
  editRecord?: InvestmentRecord | null;
  defaultOrigin?: InvestmentOrigin;
}

export const InvestmentModal: React.FC<InvestmentModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editRecord,
  defaultOrigin = 'APV',
}) => {
  const [importe, setImporte] = useState<string>('');
  const [fecha, setFecha] = useState<string>(getTodayStr());
  const [hora, setHora] = useState<string>(getCurrentTimeStr());
  const [origen, setOrigen] = useState<InvestmentOrigin>(defaultOrigin);
  const [tipo, setTipo] = useState<InvestmentMovementType>('REGISTRO');
  const [detalle, setDetalle] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (editRecord) {
      setImporte(String(editRecord.importe));
      setFecha(editRecord.fecha);
      setHora(editRecord.hora ? editRecord.hora.slice(0, 5) : getCurrentTimeStr());
      setOrigen(editRecord.origen);
      setTipo(editRecord.tipo as InvestmentMovementType);
      setDetalle(editRecord.detalle || '');
    } else {
      setImporte('');
      setFecha(getTodayStr());
      setHora(getCurrentTimeStr());
      setOrigen(defaultOrigin || 'APV');
      setTipo('REGISTRO');
      setDetalle('');
    }
    setErrorMsg(null);
  }, [editRecord, isOpen, defaultOrigin]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numImporte = Number(importe);
    if (!importe || isNaN(numImporte) || numImporte <= 0) {
      setErrorMsg('Por favor ingresa un importe válido mayor a $0.');
      return;
    }
    if (!fecha) {
      setErrorMsg('Por favor selecciona una fecha válida.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      await onSave({
        id: editRecord?.id,
        importe: numImporte,
        fecha,
        hora: hora ? `${hora}:00` : `${getCurrentTimeStr()}:00`,
        origen,
        tipo,
        detalle: detalle.trim() || null,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar el movimiento de inversión.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const originOptions: { id: InvestmentOrigin; label: string; sub: string; icon: any }[] = [
    { id: 'APV', label: 'APV', sub: 'Ahorro Previsional Voluntario', icon: TrendingUp },
    { id: 'AFP', label: 'AFP', sub: 'Fondo de Pensión Obligatorio', icon: ShieldCheck },
    { id: 'POLIZA', label: 'PÓLIZA', sub: 'Seguro con Ahorro / Inversión', icon: Layers },
  ];

  const typeOptions: { id: InvestmentMovementType; label: string; desc: string; icon: any; color: string }[] = [
    {
      id: 'REGISTRO',
      label: 'REGISTRO',
      desc: 'Saldo / Valorización actual',
      icon: Sparkles,
      color: 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    },
    {
      id: 'APORTE',
      label: 'APORTE',
      desc: 'Depósito o inyección de capital (+)',
      icon: PlusCircle,
      color: 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    },
    {
      id: 'RETIRO',
      label: 'RETIRO',
      desc: 'Retiro o liquidación de fondos (-)',
      icon: MinusCircle,
      color: 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    },
  ];

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-xs">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {editRecord ? 'Editar Movimiento de Inversión' : 'Nuevo Registro de Inversión'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Registra la evolución y valorización de tus fondos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Importe Input Hero */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 via-indigo-50/20 to-emerald-50/30 dark:from-slate-950/70 dark:via-slate-900 dark:to-emerald-950/20 border border-slate-200 dark:border-slate-800">
            <label 
              htmlFor="investment-importe"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Importe de la Inversión *
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xl font-bold font-mono text-slate-400 select-none">
                $
              </span>
              <NumericInput
                id="investment-importe"
                value={importe}
                onChange={setImporte}
                placeholder="0"
                className="w-full pl-8 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-2xl font-black font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all tabular-nums shadow-inner"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Ingresa el monto del saldo valorizado o importe aportado/retirado.
            </p>
          </div>

          {/* Selector de Origen (APV, AFP, POLIZA) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Origen del Fondo *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {originOptions.map((opt) => {
                const isSelected = origen === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOrigen(opt.id)}
                    className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-1 ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 shadow-sm ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                    <span className="text-xs font-black tracking-wide">{opt.label}</span>
                    <span className="text-[9px] text-slate-400 dark:text-slate-500 truncate max-w-full">
                      {opt.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selector de Tipo de Movimiento (REGISTRO, APORTE, RETIRO) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Tipo de Movimiento *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {typeOptions.map((opt) => {
                const isSelected = tipo === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTipo(opt.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? `${opt.color} shadow-sm ring-2 ring-indigo-500/20 font-bold`
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-xs font-extrabold">{opt.label}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5 line-clamp-1">
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dual Date & Time Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label 
                htmlFor="inv-fecha"
                className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1"
              >
                <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                <span>Fecha *</span>
              </label>
              <input
                id="inv-fecha"
                type="date"
                required
                value={fecha}
                onChange={e => setFecha(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label 
                htmlFor="inv-hora"
                className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1"
              >
                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                <span>Hora *</span>
              </label>
              <input
                id="inv-hora"
                type="time"
                required
                value={hora}
                onChange={e => setHora(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Detalle / Observación libre */}
          <div className="space-y-1">
            <label 
              htmlFor="inv-detalle"
              className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1"
            >
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>Detalle / Glosa (Opcional)</span>
            </label>
            <input
              id="inv-detalle"
              type="text"
              value={detalle}
              onChange={e => setDetalle(e.target.value)}
              placeholder="Ej: Habitat Fondo A, Consorcio Vida, Aporte mensual..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-md shadow-emerald-600/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Guardando...</span>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-emerald-200" />
                  <span>{editRecord ? 'Actualizar Inversión' : 'Guardar Inversión'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
