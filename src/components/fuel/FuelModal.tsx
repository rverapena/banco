import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Fuel,
  Car,
  Gauge,
  Calendar,
  Clock,
  Sparkles,
  TrendingUp,
  Plus,
} from 'lucide-react';
import { NumericInput, formatThousands } from '../common/NumericInput';
import { FuelRecord } from '../../types/fuel';
import { getTodayStr, getCurrentTimeStr } from '../../context/FinanceContext';

interface FuelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<FuelRecord>) => Promise<void>;
  editRecord?: FuelRecord | null;
  knownVehicles?: string[];
  lastOdometers?: Record<string, number>;
  defaultVehicle?: string;
}

export const FuelModal: React.FC<FuelModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editRecord,
  knownVehicles = [],
  lastOdometers = {},
  defaultVehicle = '',
}) => {
  const [vehiculo, setVehiculo] = useState<string>('');
  const [fecha, setFecha] = useState<string>(getTodayStr());
  const [hora, setHora] = useState<string>(getCurrentTimeStr());
  const [kilometraje, setKilometraje] = useState<string>('');
  const [litros, setLitros] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (editRecord) {
      setVehiculo(editRecord.vehiculo || '');
      setFecha(editRecord.fecha || getTodayStr());
      setHora(editRecord.hora ? editRecord.hora.slice(0, 5) : getCurrentTimeStr());
      setKilometraje(String(editRecord.kilometraje || ''));
      setLitros(String(editRecord.litros || ''));
    } else {
      const initialVeh = defaultVehicle || (knownVehicles.length > 0 ? knownVehicles[0] : '');
      setVehiculo(initialVeh);
      setFecha(getTodayStr());
      setHora(getCurrentTimeStr());
      setKilometraje('');
      setLitros('');
    }
    setErrorMsg(null);
  }, [editRecord, isOpen, defaultVehicle, knownVehicles]);

  const normalizedVehiculo = vehiculo.trim().toUpperCase();
  const prevOdometer = normalizedVehiculo ? lastOdometers[normalizedVehiculo] : undefined;

  const liveStats = useMemo(() => {
    const kmNum = Number(kilometraje);
    const litNum = Number(litros.replace(',', '.'));
    if (!kmNum || kmNum <= 0 || !litNum || litNum <= 0) return null;
    if (!prevOdometer || editRecord) return null;
    const delta = kmNum - prevOdometer;
    if (delta <= 0) return null;
    const kml = (delta / litNum).toFixed(2);
    return { delta, kml };
  }, [kilometraje, litros, prevOdometer, editRecord]);

  if (!isOpen) return null;

  const handleLitrosChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Permitir dígitos y un separador decimal (. o ,) con hasta 2 decimales
    let raw = e.target.value.replace(',', '.');
    raw = raw.replace(/[^0-9.]/g, '');
    const parts = raw.split('.');
    if (parts.length > 2) {
      raw = `${parts[0]}.${parts.slice(1).join('')}`;
    }
    const [intPart, decPart] = raw.split('.');
    const cleanInt = intPart ? intPart.slice(0, 8) : '';
    const cleanDec = decPart !== undefined ? `.${decPart.slice(0, 2)}` : '';
    setLitros(`${cleanInt}${cleanDec}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanVehiculo = vehiculo.trim().toUpperCase();
    if (!cleanVehiculo) {
      setErrorMsg('Por favor ingresa el identificador o patente del vehículo.');
      return;
    }

    const numKm = Number(kilometraje);
    if (!kilometraje || isNaN(numKm) || numKm <= 0) {
      setErrorMsg('Por favor ingresa una lectura de kilometraje válida mayor a 0.');
      return;
    }

    const numLitros = litros ? Number(litros.replace(',', '.')) : 0;
    if (isNaN(numLitros) || numLitros < 0) {
      setErrorMsg('Por favor ingresa una cantidad de litros válida mayor o igual a 0.');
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
        vehiculo: cleanVehiculo,
        fecha,
        hora: hora ? (hora.length === 5 ? `${hora}:00` : hora) : `${getCurrentTimeStr()}:00`,
        kilometraje: Math.round(numKm),
        litros: Number(numLitros.toFixed(2)),
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar el registro de combustible.');
    } finally {
      setIsSubmitting(false);
    }
  };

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
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-xs">
              <Fuel className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {editRecord ? 'Editar Carga de Combustible' : 'Registrar Carga de Combustible'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Control de odómetro, litros cargados y rendimiento por vehículo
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Vehículo / Patente */}
          <div className="space-y-2">
            <label
              htmlFor="fuel-vehiculo"
              className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
            >
              <Car className="w-3.5 h-3.5 text-orange-500" />
              <span>Vehículo / Patente *</span>
            </label>

            {knownVehicles.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {knownVehicles.map(v => {
                  const isSelected = normalizedVehiculo === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setVehiculo(v)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all flex items-center gap-1.5 ${
                        isSelected
                          ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 ring-2 ring-orange-500/20 shadow-2xs'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <Car className="w-3 h-3" />
                      <span>{v}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <input
              id="fuel-vehiculo"
              type="text"
              required
              value={vehiculo}
              onChange={e => setVehiculo(e.target.value.toUpperCase())}
              placeholder="Ej: ABCD-12, SUV, CAMIONETA..."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono font-bold uppercase text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Litros y Kilometraje en grilla destacada */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Litros Cargados */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-orange-50/60 via-amber-50/30 to-slate-50 dark:from-slate-950/80 dark:via-orange-950/20 dark:to-slate-900 border border-orange-200/70 dark:border-orange-900/40">
              <label
                htmlFor="fuel-litros"
                className="text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400 flex items-center gap-1.5 mb-1.5"
              >
                <Fuel className="w-3.5 h-3.5" />
                <span>Litros Cargados *</span>
              </label>
              <div className="relative">
                <input
                  id="fuel-litros"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={litros}
                  onChange={handleLitrosChange}
                  placeholder="0.00"
                  className="w-full pl-3.5 pr-9 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xl font-black font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 tabular-nums shadow-inner"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-extrabold font-mono text-slate-400 select-none">
                  L
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5">
                Ej: <span className="font-mono font-semibold">42.50</span> (hasta 2 decimales)
              </p>
            </div>

            {/* Kilometraje / Odómetro */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 via-indigo-50/20 to-slate-100/50 dark:from-slate-950/80 dark:via-indigo-950/20 dark:to-slate-900 border border-slate-200 dark:border-slate-800">
              <label
                htmlFor="fuel-kilometraje"
                className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5 mb-1.5"
              >
                <Gauge className="w-3.5 h-3.5" />
                <span>Kilometraje (Km) *</span>
              </label>
              <div className="relative">
                <NumericInput
                  id="fuel-kilometraje"
                  value={kilometraje}
                  onChange={cleanVal => setKilometraje(cleanVal)}
                  placeholder="0"
                  className="w-full pl-3.5 pr-11 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xl font-black font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums shadow-inner"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-extrabold font-mono text-slate-400 select-none">
                  km
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 truncate">
                {prevOdometer
                  ? `Último: ${formatThousands(prevOdometer)} km`
                  : 'Lectura actual del odómetro'}
              </p>
            </div>
          </div>

          {/* Vista Previa de Rendimiento si hay odómetro anterior */}
          {liveStats && (
            <div className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between text-xs animate-in fade-in duration-150">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold">
                <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Recorrido desde última carga:</span>
                <span className="font-mono font-bold">+{formatThousands(liveStats.delta)} km</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white font-mono font-extrabold text-[11px]">
                {liveStats.kml} km/L
              </span>
            </div>
          )}

          {/* Fecha y Hora */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="fuel-fecha"
                className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1"
              >
                <Calendar className="w-3.5 h-3.5 text-orange-500" />
                <span>Fecha de Carga *</span>
              </label>
              <input
                id="fuel-fecha"
                type="date"
                required
                value={fecha}
                onChange={e => setFecha(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="fuel-hora"
                className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1"
              >
                <Clock className="w-3.5 h-3.5 text-orange-500" />
                <span>Hora *</span>
              </label>
              <input
                id="fuel-hora"
                type="time"
                required
                value={hora}
                onChange={e => setHora(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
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
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold shadow-md shadow-orange-500/25 transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Guardando...</span>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-100" />
                  <span>{editRecord ? 'Actualizar Carga' : 'Guardar Carga'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
