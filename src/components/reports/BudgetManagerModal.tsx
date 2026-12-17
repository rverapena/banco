import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Save,
  Copy,
  Search,
  ChevronDown,
  ChevronRight,
  Calendar,
  Tag,
  Plus,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Layers,
  History
} from 'lucide-react';
import { Category, SubcategoryBudget } from '../../types/finance';
import { formatCurrency, useFinance } from '../../context/FinanceContext';
import { NumericInput } from '../common/NumericInput';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export interface CostCategoryStructure {
  name: string;
  color: string;
  isFavorite: boolean;
  subcategories: string[];
}

interface BudgetManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMonth: string; // YYYY-MM
  onMonthChange: (newMonth: string) => void;
  costCategories: CostCategoryStructure[];
  currentBudgets: SubcategoryBudget[];
  realSpendBySubcat: Record<string, number>; // key: "cat||sub" -> real spent in selectedMonth
  onSaved: (updatedBudgets: SubcategoryBudget[]) => void;
  initialFocusCategory?: string | null;
}

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

export function formatMonthLabel(ym: string): string {
  const parts = (ym || '').split('-');
  if (parts.length < 2) return ym;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const monthName = MONTH_NAMES[monthIdx] || parts[1];
  return `${monthName} ${year}`;
}

export function getPreviousYearMonth(ym: string): string {
  const parts = (ym || '').split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const month = parts[1] || (new Date().getMonth() + 1);
  if (month === 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

export const BudgetManagerModal: React.FC<BudgetManagerModalProps> = ({
  isOpen,
  onClose,
  selectedMonth,
  onMonthChange,
  costCategories,
  currentBudgets,
  realSpendBySubcat,
  onSaved,
  initialFocusCategory,
}) => {
  const { categories, addSubcategory } = useFinance();
  const { showSuccess, showError } = useToast();

  // Map key: `${categoria}||${subcategoria}` -> clean digits string
  const [draftAmounts, setDraftAmounts] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [newSubcatByCat, setNewSubcatByCat] = useState<Record<string, string>>({});
  const [addingSubcatFor, setAddingSubcatFor] = useState<string | null>(null);

  // Build lookup of saved budgets by "cat||sub"
  const savedBudgetMap = useMemo(() => {
    const map = new Map<string, SubcategoryBudget>();
    currentBudgets.forEach(b => {
      if (b && b.categoria && b.subcategoria) {
        map.set(`${b.categoria.trim()}||${b.subcategoria.trim()}`, b);
      }
    });
    return map;
  }, [currentBudgets]);

  // Initialize draft amounts when modal opens or currentBudgets/selectedMonth changes
  useEffect(() => {
    if (!isOpen) return;
    const initialDraft: Record<string, string> = {};
    currentBudgets.forEach(b => {
      if (b && b.categoria && b.subcategoria) {
        const key = `${b.categoria.trim()}||${b.subcategoria.trim()}`;
        const val = Math.round(Number(b.montoPresupuesto) || 0);
        initialDraft[key] = val > 0 ? String(val) : '';
      }
    });
    setDraftAmounts(initialDraft);

    // Expand all categories by default or focus initial category
    const expanded: Record<string, boolean> = {};
    costCategories.forEach(c => {
      expanded[c.name] = initialFocusCategory ? c.name === initialFocusCategory : true;
    });
    setExpandedCats(expanded);
  }, [isOpen, currentBudgets, selectedMonth, initialFocusCategory]);

  if (!isOpen) return null;

  const handleAmountChange = (catName: string, subName: string, cleanVal: string) => {
    const key = `${catName.trim()}||${subName.trim()}`;
    setDraftAmounts(prev => ({
      ...prev,
      [key]: cleanVal,
    }));
  };

  // Copy budgets from previous month
  const prevMonth = getPreviousYearMonth(selectedMonth);
  const handleCopyPreviousMonth = async () => {
    try {
      setIsCopying(true);
      const res = await api.budgets.getByMonth(prevMonth);
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        const nextDraft = { ...draftAmounts };
        let count = 0;
        res.data.forEach(b => {
          const monto = Math.round(Number(b.montoPresupuesto) || 0);
          if (monto > 0) {
            const key = `${b.categoria.trim()}||${b.subcategoria.trim()}`;
            nextDraft[key] = String(monto);
            count++;
          }
        });
        setDraftAmounts(nextDraft);
        showSuccess(
          `Se precargaron ${count} subcategorías desde ${formatMonthLabel(prevMonth)}. Recuerda guardar los cambios.`,
          'Presupuesto copiado'
        );
      } else {
        showError(`No se encontraron presupuestos registrados en ${formatMonthLabel(prevMonth)}.`, 'Sin datos previos');
      }
    } catch (err: any) {
      showError(err?.message || 'Error al consultar el mes anterior.', 'Error');
    } finally {
      setIsCopying(false);
    }
  };

  // Copy real expenses of selected month as budget base
  const handleCopyRealAsBudget = () => {
    const nextDraft = { ...draftAmounts };
    let count = 0;
    Object.entries(realSpendBySubcat).forEach(([key, realVal]) => {
      const rounded = Math.round(Number(realVal) || 0);
      if (rounded > 0) {
        nextDraft[key] = String(rounded);
        count++;
      }
    });
    if (count > 0) {
      setDraftAmounts(nextDraft);
      showSuccess(`Se cargaron los costos reales de ${count} subcategorías como base.`, 'Valores cargados');
    }
  };

  // Calculate modified items and total budget
  let totalDraftBudget = 0;
  let modifiedCount = 0;

  costCategories.forEach(cat => {
    cat.subcategories.forEach(sub => {
      const key = `${cat.name.trim()}||${sub.trim()}`;
      const numVal = parseInt(draftAmounts[key] || '0', 10) || 0;
      totalDraftBudget += numVal;

      const saved = savedBudgetMap.get(key);
      const savedVal = saved ? Math.round(Number(saved.montoPresupuesto) || 0) : 0;
      if (numVal !== savedVal) {
        modifiedCount++;
      }
    });
  });

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const payloadItems: Array<{ categoria: string; subcategoria: string; montoPresupuesto: number }> = [];

      costCategories.forEach(cat => {
        cat.subcategories.forEach(sub => {
          const key = `${cat.name.trim()}||${sub.trim()}`;
          const numVal = parseInt(draftAmounts[key] || '0', 10) || 0;
          const saved = savedBudgetMap.get(key);
          const savedVal = saved ? Math.round(Number(saved.montoPresupuesto) || 0) : 0;

          // Send if modified or if already saved
          if (numVal !== savedVal || saved) {
            payloadItems.push({
              categoria: cat.name.trim(),
              subcategoria: sub.trim(),
              montoPresupuesto: numVal,
            });
          }
        });
      });

      const res = await api.budgets.saveBatch(selectedMonth, payloadItems);
      if (res.success) {
        showSuccess(
          `Presupuesto de ${formatMonthLabel(selectedMonth)} guardado en BigQuery (${res.createdCount} nuevos, ${res.updatedCount} actualizados).`,
          'Presupuesto guardado'
        );
        onSaved(res.data || []);
        onClose();
      }
    } catch (err: any) {
      showError(err?.message || 'Error al guardar presupuestos en BigQuery.', 'Error al guardar');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddInlineSubcat = async (catName: string) => {
    const rawName = (newSubcatByCat[catName] || '').trim();
    if (!rawName) return;
    const catObj = categories.find(c => c.name.trim().toLowerCase() === catName.trim().toLowerCase());
    if (catObj) {
      await addSubcategory(catObj.id, rawName);
      setNewSubcatByCat(prev => ({ ...prev, [catName]: '' }));
      setAddingSubcatFor(null);
    }
  };

  const filteredCategories = costCategories.filter(cat => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    if (cat.name.toLowerCase().includes(q)) return true;
    return cat.subcategories.some(s => s.toLowerCase().includes(q));
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[92vh] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Ingreso de Presupuesto Mensual por Subcategoría
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Exclusivo para Categorías de Costo • Tabla <code className="font-mono text-indigo-600 dark:text-indigo-400">fact_presupuestos_mensuales</code>
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* Selector de Mes */}
            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <input
                type="month"
                value={selectedMonth}
                onChange={e => e.target.value && onMonthChange(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none font-mono"
              />
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
              title="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Toolbar: Search + Quick Actions */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-slate-900">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar categoría o subcategoría de costo..."
              className="w-full pl-9 pr-8 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPreviousMonth}
              disabled={isCopying || isSaving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors disabled:opacity-50"
              title={`Copiar los montos presupuestados desde ${formatMonthLabel(prevMonth)}`}
            >
              {isCopying ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>Copiar de {formatMonthLabel(prevMonth)}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyRealAsBudget}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
              title="Usar el gasto real del mes como monto presupuestado inicial"
            >
              <History className="w-3.5 h-3.5" />
              <span>Usar Costo Real Actual</span>
            </button>
          </div>
        </div>

        {/* Categories & Subcategories Scrollable List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50/50 dark:bg-slate-950/30">
          {filteredCategories.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400">
              No se encontraron categorías o subcategorías de costo que coincidan con "{searchQuery}".
            </div>
          ) : (
            filteredCategories.map(cat => {
              const isExpanded = Boolean(expandedCats[cat.name]);
              const catBudgetTotal = cat.subcategories.reduce((sum, sub) => {
                const key = `${cat.name.trim()}||${sub.trim()}`;
                return sum + (parseInt(draftAmounts[key] || '0', 10) || 0);
              }, 0);

              const catRealTotal = cat.subcategories.reduce((sum, sub) => {
                const key = `${cat.name.trim()}||${sub.trim()}`;
                return sum + (realSpendBySubcat[key] || 0);
              }, 0);

              const visibleSubcats = searchQuery.trim()
                ? cat.subcategories.filter(
                    s =>
                      cat.name.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
                      s.toLowerCase().includes(searchQuery.toLowerCase().trim())
                  )
                : cat.subcategories;

              return (
                <div
                  key={cat.name}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden"
                >
                  {/* Category Header */}
                  <div
                    onClick={() =>
                      setExpandedCats(prev => ({ ...prev, [cat.name]: !prev[cat.name] }))
                    }
                    className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors select-none"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color || '#6366F1' }}
                      />
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {cat.name}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        ({cat.subcategories.length} subcategorías)
                      </span>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      {catRealTotal > 0 && (
                        <div className="text-right hidden sm:block">
                          <span className="text-[10px] text-slate-400 block">Costo Real Mes</span>
                          <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300">
                            {formatCurrency(catRealTotal)}
                          </span>
                        </div>
                      )}
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">Subtotal Presupuesto</span>
                        <span className="text-sm font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          {formatCurrency(catBudgetTotal)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Subcategories Rows */}
                  {isExpanded && (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800">
                      {visibleSubcats.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-slate-400 italic">
                          Esta categoría aún no tiene subcategorías configuradas.
                        </div>
                      ) : (
                        visibleSubcats.map(sub => {
                          const key = `${cat.name.trim()}||${sub.trim()}`;
                          const savedRecord = savedBudgetMap.get(key);
                          const savedVal = savedRecord ? Math.round(Number(savedRecord.montoPresupuesto) || 0) : 0;
                          const draftValStr = draftAmounts[key] ?? '';
                          const draftNum = parseInt(draftValStr || '0', 10) || 0;
                          const isModified = draftNum !== savedVal;
                          const realSpent = realSpendBySubcat[key] || 0;

                          return (
                            <div
                              key={key}
                              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 transition-colors ${
                                isModified
                                  ? 'bg-amber-50/40 dark:bg-amber-950/20'
                                  : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                  {sub}
                                </span>
                                {savedRecord && (
                                  <span
                                    className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-md bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 shrink-0"
                                    title={`Versión activa en BigQuery: v${savedRecord.version}`}
                                  >
                                    v{savedRecord.version}
                                  </span>
                                )}
                                {isModified && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 shrink-0">
                                    {savedRecord ? `Ajuste → v${savedRecord.version + 1}` : 'Nuevo → v1'}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                                <div className="text-right min-w-[95px]">
                                  <span className="text-[10px] text-slate-400 block">Real del mes</span>
                                  <span
                                    className={`text-xs font-mono font-medium ${
                                      realSpent > 0
                                        ? 'text-slate-700 dark:text-slate-300'
                                        : 'text-slate-400 dark:text-slate-600'
                                    }`}
                                  >
                                    {formatCurrency(realSpent)}
                                  </span>
                                </div>

                                <div className="relative w-36 sm:w-44">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                                    $
                                  </span>
                                  <NumericInput
                                    value={draftValStr}
                                    onChange={(cleanVal) => handleAmountChange(cat.name, sub, cleanVal)}
                                    placeholder="0"
                                    className={`w-full pl-7 pr-3 py-1.5 text-right font-mono text-xs font-bold rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                                      isModified
                                        ? 'border-amber-400 dark:border-amber-600 bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200'
                                        : draftNum > 0
                                          ? 'border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/30 dark:bg-indigo-950/30 text-indigo-950 dark:text-indigo-100'
                                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200'
                                    }`}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}

                      {/* Inline Add Subcategory */}
                      <div className="px-4 py-2 bg-slate-50/60 dark:bg-slate-950/40 flex items-center justify-between">
                        {addingSubcatFor === cat.name ? (
                          <div className="flex items-center gap-2 w-full max-w-sm">
                            <input
                              type="text"
                              value={newSubcatByCat[cat.name] || ''}
                              onChange={e =>
                                setNewSubcatByCat(prev => ({ ...prev, [cat.name]: e.target.value }))
                              }
                              placeholder="Nombre de nueva subcategoría..."
                              className="flex-1 px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddInlineSubcat(cat.name);
                                }
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => handleAddInlineSubcat(cat.name)}
                              className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700"
                            >
                              Agregar
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddingSubcatFor(null)}
                              className="p-1 text-slate-400 hover:text-slate-600"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAddingSubcatFor(cat.name)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Nueva subcategoría en {cat.name}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
                Total Presupuesto {formatMonthLabel(selectedMonth)}
              </span>
              <span className="text-lg font-mono font-extrabold text-slate-900 dark:text-white">
                {formatCurrency(totalDraftBudget)}
              </span>
            </div>
            {modifiedCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{modifiedCount} cambio{modifiedCount === 1 ? '' : 's'} sin guardar</span>
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || modifiedCount === 0}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white shadow-sm transition-all"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Guardando en BigQuery...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Guardar Presupuesto ({modifiedCount})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
