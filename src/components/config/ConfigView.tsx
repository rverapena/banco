import React, { useState } from 'react';
import { 
  Building2, 
  FolderTree, 
  Plus, 
  Trash2, 
  Edit3, 
  Tag, 
  Wallet, 
  ShieldCheck, 
  CreditCard, 
  Check, 
  X, 
  ChevronRight,
  ChevronDown,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  Sun,
  Moon,
  Palette,
  Star,
  Database,
  Copy,
  Code2,
  Terminal,
  ExternalLink,
  Smartphone,
  Download,
  Wifi,
  CheckCircle2,
  RefreshCw,
  Target
} from 'lucide-react';
import { useFinance, formatCurrency } from '../../context/FinanceContext';
import { NumericInput } from '../common/NumericInput';
import { useTheme } from '../../context/ThemeContext';
import { usePwa } from '../../context/PwaContext';
import { BankAccount, AccountType, Category, ImputationConfig } from '../../types/finance';
import { BudgetComparisonReport } from '../reports/BudgetComparisonReport';

const COMMON_ASSOCIATED_PRODUCTS = [
  'Línea de Crédito / Sobregiro',
  'Tarjeta de Débito',
  'Tarjeta de Crédito',
  'Chequera Física o Electrónica',
  'PAC Automático (Cargos directos)',
  'Seguro Fraude & Desgravamen',
  'Banca Móvil Empresas',
  'Depósito a Plazo Asociado',
];

export const ConfigView: React.FC = () => {
  const { 
    accounts, 
    creditCards,
    transactions,
    addAccount, 
    updateAccount, 
    deleteAccount,
    getAccountCurrentBalance,
    categories,
    addCategory,
    updateCategory,
    deleteCategory,
    addSubcategory,
    updateSubcategory,
    deleteSubcategory,
    imputationTypes,
    addImputationType,
    updateImputationType,
    deleteImputationType,
    toggleAccountFavorite,
    toggleCreditCardFavorite,
    toggleImputationFavorite,
    toggleCategoryFavorite,
    toggleSubcategoryFavorite,
    dateMode,
    setDateMode
  } = useFinance();

  const { theme, setTheme } = useTheme();
  const { isInstallable, isInstalled, isOffline, installApp, updateApp } = usePwa();

  const [activeTab, setActiveTab] = useState<'bancos' | 'categorias' | 'presupuestos' | 'imputaciones' | 'bigquery' | 'preferencias'>('bancos');
  const [copiedBq, setCopiedBq] = useState(false);
  const [activeBqCodeTab, setActiveBqCodeTab] = useState<'ddl' | 'views' | 'procedures'>('ddl');

  const handleCopyBqCode = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedBq(true);
    setTimeout(() => setCopiedBq(false), 2000);
  };

  // Account Modal State
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);

  // Bank Account Form
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('corriente');
  const [accountNumber, setAccountNumber] = useState('');
  const [initialBalance, setInitialBalance] = useState('');
  const [overdraftLimit, setOverdraftLimit] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [customProductInput, setCustomProductInput] = useState('');
  const [color, setColor] = useState('#E60000');

  // Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'ingreso' | 'egreso' | 'ambos'>('egreso');
  const [catColor, setCatColor] = useState('#6366F1');
  const [initialSubcats, setInitialSubcats] = useState<string[]>([]);
  const [newSubcatInput, setNewSubcatInput] = useState('');

  // Imputation Modal State
  const [isImputationModalOpen, setIsImputationModalOpen] = useState(false);
  const [editingImputation, setEditingImputation] = useState<ImputationConfig | null>(null);
  const [impName, setImpName] = useState('');
  const [impType, setImpType] = useState<'ingreso' | 'egreso' | 'ambos'>('egreso');
  const [impDesc, setImpDesc] = useState('');
  const [filterImpTab, setFilterImpTab] = useState<'todos' | 'favoritos' | 'ingreso' | 'egreso' | 'ambos'>('todos');
  const [deletingImpId, setDeletingImpId] = useState<string | null>(null);

  // Inline subcategory editing state: { catId: string; subName: string; isEditing: boolean; val: string }
  const [editingSubcatState, setEditingSubcatState] = useState<{ catId: string; oldName: string; val: string } | null>(null);
  const [quickAddSubcatMap, setQuickAddSubcatMap] = useState<Record<string, string>>({});

  // Open Account Modal
  const openAccountModal = (accToEdit?: BankAccount) => {
    if (accToEdit) {
      setEditingAccount(accToEdit);
      setBankName(accToEdit.bankName);
      setAccountName(accToEdit.accountName);
      setAccountType(accToEdit.accountType);
      setAccountNumber(accToEdit.accountNumber);
      setInitialBalance(String(accToEdit.initialBalance));
      setOverdraftLimit(String(accToEdit.overdraftLimit || 0));
      setSelectedProducts(accToEdit.associatedProducts || []);
      setColor(accToEdit.color);
    } else {
      setEditingAccount(null);
      setBankName('');
      setAccountName('');
      setAccountType('corriente');
      setAccountNumber('');
      setInitialBalance('0');
      setOverdraftLimit('0');
      setSelectedProducts([]);
      setColor('#4F46E5');
    }
    setCustomProductInput('');
    setIsAccountModalOpen(true);
  };

  const handleToggleProduct = (product: string) => {
    setSelectedProducts(prev => 
      prev.includes(product) ? prev.filter(p => p !== product) : [...prev, product]
    );
  };

  const handleAddCustomProduct = () => {
    if (customProductInput.trim() && !selectedProducts.includes(customProductInput.trim())) {
      setSelectedProducts(prev => [...prev, customProductInput.trim()]);
      setCustomProductInput('');
    }
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const initBalNum = parseFloat(initialBalance) || 0;
    const overdraftNum = parseFloat(overdraftLimit) || 0;

    if (editingAccount) {
      updateAccount(editingAccount.id, {
        bankName,
        accountName,
        accountType,
        accountNumber,
        initialBalance: initBalNum,
        overdraftLimit: overdraftNum,
        associatedProducts: selectedProducts,
        color,
      });
    } else {
      addAccount({
        bankName,
        accountName,
        accountType,
        accountNumber,
        initialBalance: initBalNum,
        overdraftLimit: overdraftNum,
        associatedProducts: selectedProducts,
        color,
        currency: 'CLP',
      });
    }
    setIsAccountModalOpen(false);
  };

  // Category Modal Handlers
  const openCategoryModal = (catToEdit?: Category) => {
    if (catToEdit) {
      setEditingCategory(catToEdit);
      setCatName(catToEdit.name);
      setCatType(catToEdit.type);
      setCatColor(catToEdit.color);
      setInitialSubcats([...catToEdit.subcategories]);
    } else {
      setEditingCategory(null);
      setCatName('');
      setCatType('egreso');
      setCatColor('#6366F1');
      setInitialSubcats([]);
    }
    setNewSubcatInput('');
    setIsCategoryModalOpen(true);
  };

  const handleAddInitialSubcat = () => {
    if (newSubcatInput.trim() && !initialSubcats.includes(newSubcatInput.trim())) {
      setInitialSubcats(prev => [...prev, newSubcatInput.trim()]);
      setNewSubcatInput('');
    }
  };

  const handleRemoveInitialSubcat = (subToRemove: string) => {
    setInitialSubcats(prev => prev.filter(s => s !== subToRemove));
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    if (editingCategory) {
      updateCategory(editingCategory.id, {
        name: catName.trim(),
        type: catType,
        color: catColor,
        subcategories: initialSubcats,
      });
    } else {
      addCategory({
        name: catName.trim(),
        type: catType,
        icon: 'Tag',
        color: catColor,
        subcategories: initialSubcats,
      });
    }
    setIsCategoryModalOpen(false);
  };

  const handleInlineAddSubcategory = (catId: string) => {
    const val = quickAddSubcatMap[catId]?.trim();
    if (val) {
      addSubcategory(catId, val);
      setQuickAddSubcatMap(prev => ({ ...prev, [catId]: '' }));
    }
  };

  const handleSaveSubcatEdit = () => {
    if (editingSubcatState && editingSubcatState.val.trim()) {
      updateSubcategory(editingSubcatState.catId, editingSubcatState.oldName, editingSubcatState.val.trim());
      setEditingSubcatState(null);
    }
  };

  // Imputation Handlers
  const openImputationModal = (impToEdit?: ImputationConfig) => {
    if (impToEdit) {
      setEditingImputation(impToEdit);
      setImpName(impToEdit.name);
      setImpType(impToEdit.type);
      setImpDesc(impToEdit.description || '');
    } else {
      setEditingImputation(null);
      setImpName('');
      setImpType('egreso');
      setImpDesc('');
    }
    setIsImputationModalOpen(true);
  };

  const handleSaveImputation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!impName.trim()) return;

    if (editingImputation) {
      updateImputationType(editingImputation.id, {
        name: impName.trim(),
        type: impType,
        description: impDesc.trim() || undefined,
      });
    } else {
      addImputationType({
        name: impName.trim(),
        type: impType,
        description: impDesc.trim() || undefined,
      });
    }
    setIsImputationModalOpen(false);
  };

  const handleDeleteImputation = (id: string) => {
    deleteImputationType(id);
    setDeletingImpId(null);
  };

  const accountTypeNames: Record<AccountType, string> = {
    corriente: 'Cuenta Corriente',
    vista: 'Cuenta Vista / Débito',
    ahorro: 'Cuenta de Ahorro',
  };

  return (
    <div className="space-y-6 pb-20 md:pb-10">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-indigo-500" />
            <span>Configuración y Mantenimiento</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gestión de bancos, cuentas con productos asociados, categorías y tipos de imputación
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm self-start sm:self-auto overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('bancos')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'bancos'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Bancos & Cuentas</span>
          </button>
          <button
            onClick={() => setActiveTab('categorias')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'categorias'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" />
            <span>Categorías</span>
          </button>
          <button
            onClick={() => setActiveTab('presupuestos')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'presupuestos'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Presupuestos</span>
          </button>
          <button
            onClick={() => setActiveTab('imputaciones')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'imputaciones'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Tipos de Imputación</span>
          </button>
          <button
            onClick={() => setActiveTab('bigquery')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'bigquery'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Database className="w-3.5 h-3.5 text-amber-400" />
            <span>Dataset BigQuery</span>
          </button>
          <button
            onClick={() => setActiveTab('preferencias')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'preferencias'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Tema & Sistema</span>
          </button>
        </div>
      </div>

      {/* TAB PRESUPUESTOS MENSUALES POR SUBCATEGORÍA */}
      {activeTab === 'presupuestos' && (
        <BudgetComparisonReport
          period="current_month"
          dateMode={dateMode}
          selectedAccount="all"
          selectedStatus="vigente"
        />
      )}

      {/* TAB 1: BANCOS Y CUENTAS */}
      {activeTab === 'bancos' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Bancos y Cuentas Bancarias Registradas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configura instituciones bancarias, números de cuenta, saldo inicial y productos asociados
              </p>
            </div>
            <button
              onClick={() => openAccountModal()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear Banco / Cuenta</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {accounts.map(acc => {
              const currentBal = getAccountCurrentBalance(acc.id);

              return (
                <div
                  key={acc.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between hover:border-indigo-300 dark:hover:border-indigo-700 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <div 
                          className="w-4 h-4 rounded-full shadow-sm shrink-0" 
                          style={{ backgroundColor: acc.color }}
                        />
                        <div>
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                            {acc.bankName}
                          </span>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            {acc.accountName}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {acc.isFavorite && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5 fill-amber-400" /> Fav
                          </span>
                        )}
                        <button
                          onClick={() => toggleAccountFavorite(acc.id)}
                          title={acc.isFavorite ? 'Quitar banco de favoritos' : 'Marcar banco como favorito'}
                          className={`p-1.5 rounded-lg border transition-all ${
                            acc.isFavorite
                              ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-amber-500 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${acc.isFavorite ? 'fill-amber-400' : ''}`} />
                        </button>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {accountTypeNames[acc.accountType]}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      N° de Cuenta: <strong className="text-slate-800 dark:text-slate-200">{acc.accountNumber}</strong>
                    </div>

                    {/* Balances */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Saldo Disponible:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(currentBal)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span>Saldo Inicial Configurado:</span>
                        <span className="font-mono tabular-nums">{formatCurrency(acc.initialBalance)}</span>
                      </div>
                      {acc.overdraftLimit ? (
                        <div className="flex justify-between text-[11px] text-indigo-600 dark:text-indigo-400 pt-1 border-t border-slate-200 dark:border-slate-800">
                          <span>Línea Sobregiro / Crédito:</span>
                          <span className="font-mono font-semibold tabular-nums">{formatCurrency(acc.overdraftLimit)}</span>
                        </div>
                      ) : null}
                    </div>

                    {/* Associated Products */}
                    <div>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1.5">
                        Productos Asociados a la Cuenta:
                      </span>
                      {acc.associatedProducts && acc.associatedProducts.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {acc.associatedProducts.map(prod => (
                            <span
                              key={prod}
                              className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/40"
                            >
                              {prod}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">Sin productos adicionales asignados</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                    <button
                      onClick={() => openAccountModal(acc)}
                      className="px-3 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-lg transition-colors flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Editar</span>
                    </button>
                    <button
                      onClick={() => {
                        if (accounts.length <= 1) {
                          alert('Debes mantener al menos una cuenta configurada.');
                          return;
                        }
                        if (window.confirm(`¿Deseas eliminar la cuenta ${acc.accountName}?`)) {
                          deleteAccount(acc.id);
                        }
                      }}
                      className="px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORÍAS Y SUBCATEGORÍAS */}
      {activeTab === 'categorias' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Mantenedor de Categorías y Subcategorías
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Crea nuevas categorías de imputación, edita nombres y gestiona subcategorías
              </p>
            </div>
            <button
              onClick={() => openCategoryModal()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva Categoría</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {categories.map(cat => {
              const isIncome = cat.type === 'ingreso';

              return (
                <div
                  key={cat.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div 
                        className="w-4 h-4 rounded-full shadow-sm shrink-0" 
                        style={{ backgroundColor: cat.color }}
                      />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {cat.name}
                        </h3>
                        <span className={`text-[10px] font-semibold uppercase ${
                          isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400'
                        }`}>
                          {cat.type === 'ingreso' ? 'Ingreso' : cat.type === 'egreso' ? 'Egreso / Costo' : 'Ambos'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => toggleCategoryFavorite(cat.id)}
                        title={cat.isFavorite ? 'Quitar categoría de favoritas' : 'Marcar categoría como favorita'}
                        className={`p-1.5 rounded-lg border transition-all ${
                          cat.isFavorite
                            ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-amber-500 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${cat.isFavorite ? 'fill-amber-400' : ''}`} />
                      </button>
                      <button
                        onClick={() => openCategoryModal(cat)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Editar categoría"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`¿Deseas eliminar la categoría ${cat.name} y todas sus subcategorías?`)) {
                            deleteCategory(cat.id);
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        title="Eliminar categoría"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Subcategories list */}
                  <div>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                      Subcategorías ({cat.subcategories.length})
                    </span>

                    <div className="space-y-1.5">
                      {cat.subcategories.map(sub => {
                        const isEditingThis = 
                          editingSubcatState?.catId === cat.id && editingSubcatState?.oldName === sub;
                        const isSubFav = (cat.favoriteSubcategories || []).includes(sub);

                        return (
                          <div
                            key={sub}
                            className={`flex items-center justify-between p-2 rounded-xl text-xs border transition-colors ${
                              isSubFav
                                ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/60'
                                : 'bg-slate-50 dark:bg-slate-950/50 border-slate-100 dark:border-slate-800/80'
                            }`}
                          >
                            {isEditingThis ? (
                              <div className="flex items-center gap-1.5 flex-1 mr-2">
                                <input
                                  type="text"
                                  value={editingSubcatState.val}
                                  onChange={e => setEditingSubcatState({ ...editingSubcatState, val: e.target.value })}
                                  className="flex-1 px-2 py-1 bg-white dark:bg-slate-900 border border-indigo-400 rounded-lg text-xs"
                                  autoFocus
                                />
                                <button
                                  onClick={handleSaveSubcatEdit}
                                  className="p-1 bg-indigo-600 text-white rounded-md"
                                  title="Guardar"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setEditingSubcatState(null)}
                                  className="p-1 text-slate-400 hover:text-slate-600"
                                  title="Cancelar"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                  <button
                                    onClick={() => toggleSubcategoryFavorite(cat.id, sub)}
                                    title={isSubFav ? 'Quitar subcategoría de favoritas' : 'Marcar subcategoría como favorita'}
                                    className={`p-0.5 rounded transition-colors ${
                                      isSubFav
                                        ? 'text-amber-500'
                                        : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                                    }`}
                                  >
                                    <Star className={`w-3.5 h-3.5 ${isSubFav ? 'fill-amber-400' : ''}`} />
                                  </button>
                                  <span className={`font-medium truncate ${
                                    isSubFav ? 'text-amber-800 dark:text-amber-200 font-semibold' : 'text-slate-700 dark:text-slate-300'
                                  }`}>
                                    {sub}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    onClick={() => setEditingSubcatState({ catId: cat.id, oldName: sub, val: sub })}
                                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                    title="Renombrar subcategoría"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => deleteSubcategory(cat.id, sub)}
                                    className="p-1 text-slate-400 hover:text-rose-500"
                                    title="Eliminar subcategoría"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Quick Add Subcategory Input */}
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="Agregar nueva subcategoría..."
                        value={quickAddSubcatMap[cat.id] || ''}
                        onChange={e => setQuickAddSubcatMap({ ...quickAddSubcatMap, [cat.id]: e.target.value })}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleInlineAddSubcategory(cat.id);
                          }
                        }}
                        className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        onClick={() => handleInlineAddSubcategory(cat.id)}
                        className="px-3 py-1.5 bg-slate-900 dark:bg-slate-800 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors"
                      >
                        Agregar
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: TIPOS DE IMPUTACIÓN (MANTENEDOR) */}
      {activeTab === 'imputaciones' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-500" />
                <span>Mantenedor de Tipos de Imputación</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Configura los medios de cargo o abono asociados a Ingresos o Egresos (débito, transferencias, cheques, PAC, depósitos)
              </p>
            </div>
            <button
              onClick={() => openImputationModal()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 self-start sm:self-auto shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo Tipo de Imputación</span>
            </button>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 no-scrollbar">
            {(
              [
                { id: 'todos', label: `Todos (${imputationTypes.length})` },
                { id: 'favoritos', label: `⭐ Favoritos (${imputationTypes.filter(i => i.isFavorite).length})` },
                { id: 'ingreso', label: `Solo Ingresos (${imputationTypes.filter(i => i.type === 'ingreso').length})` },
                { id: 'egreso', label: `Solo Egresos (${imputationTypes.filter(i => i.type === 'egreso').length})` },
                { id: 'ambos', label: `Ambos (${imputationTypes.filter(i => i.type === 'ambos').length})` },
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                onClick={() => setFilterImpTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  filterImpTab === tab.id
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Imputations Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {imputationTypes
              .filter(imp => 
                filterImpTab === 'todos' 
                  ? true 
                  : filterImpTab === 'favoritos'
                    ? imp.isFavorite
                    : imp.type === filterImpTab
              )
              .map(imp => {
                const isDeleting = deletingImpId === imp.id;

                return (
                  <div
                    key={imp.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between hover:border-indigo-300 dark:hover:border-indigo-700 transition-all gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            imp.type === 'ingreso'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                              : imp.type === 'egreso'
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                                : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                          }`}>
                            {imp.type === 'ingreso' ? (
                              <ArrowDownLeft className="w-4 h-4" />
                            ) : imp.type === 'egreso' ? (
                              <ArrowUpRight className="w-4 h-4" />
                            ) : (
                              <Layers className="w-4 h-4" />
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {imp.name}
                          </h3>
                        </div>

                        {/* Associated type badge & favorite star */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => toggleImputationFavorite(imp.id)}
                            title={imp.isFavorite ? 'Quitar de favoritos' : 'Marcar como favorito'}
                            className={`p-1.5 rounded-lg border transition-all ${
                              imp.isFavorite
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-amber-500 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${imp.isFavorite ? 'fill-amber-400' : ''}`} />
                          </button>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap ${
                            imp.type === 'ingreso'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                              : imp.type === 'egreso'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                                : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300'
                          }`}>
                            {imp.type === 'ingreso' ? 'Ingreso' : imp.type === 'egreso' ? 'Egreso' : 'Ambos'}
                          </span>
                        </div>
                      </div>

                      {imp.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">
                          {imp.description}
                        </p>
                      )}
                    </div>

                    {/* Bottom action row */}
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-[11px] text-slate-400 truncate min-w-0 mr-2">
                        {imp.type === 'ingreso' 
                          ? 'Vía de ingreso' 
                          : imp.type === 'egreso' 
                            ? 'Vía de egreso' 
                            : 'Vía bidireccional'}
                      </span>

                      {isDeleting ? (
                        <div className="flex items-center gap-1.5 animate-in fade-in shrink-0">
                          <button
                            onClick={() => handleDeleteImputation(imp.id)}
                            className="px-2 py-0.5 text-[11px] font-bold text-white bg-rose-600 rounded-md hover:bg-rose-700"
                          >
                            Eliminar
                          </button>
                          <button
                            onClick={() => setDeletingImpId(null)}
                            className="px-1.5 py-0.5 text-[11px] text-slate-500 hover:text-slate-700"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => openImputationModal(imp)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Editar tipo de imputación"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeletingImpId(imp.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="Eliminar tipo de imputación"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB 4: PREFERENCIAS & TEMA */}
      {activeTab === 'preferencias' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Palette className="w-5 h-5 text-indigo-500" />
              <span>Preferencias de Visualización y Sistema</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Personaliza el tema visual (Modo Claro / Modo Oscuro) y la configuración de operación
            </p>
          </div>

          {/* Theme Selector Section */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tema de la Aplicación
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Selecciona entre la interfaz clara o la interfaz oscura de alto contraste
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Light Mode Option */}
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`text-left p-4 rounded-xl border-2 transition-all flex flex-col justify-between gap-3 ${
                  theme === 'light'
                    ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/20 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shadow-xs">
                      <Sun className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Modo Claro
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Fondo blanco y contrastes nítidos
                      </div>
                    </div>
                  </div>
                  {theme === 'light' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-600 text-white rounded-full">
                      Activo
                    </span>
                  )}
                </div>

                {/* Visual miniature preview */}
                <div className="w-full h-12 bg-white rounded-lg border border-slate-200 p-2 flex items-center gap-2 shadow-xs">
                  <div className="w-6 h-6 rounded bg-indigo-600"></div>
                  <div className="flex-1 space-y-1">
                    <div className="w-20 h-2 rounded bg-slate-200"></div>
                    <div className="w-12 h-1.5 rounded bg-slate-100"></div>
                  </div>
                  <div className="w-8 h-4 rounded bg-emerald-100"></div>
                </div>
              </button>

              {/* Dark Mode Option */}
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`text-left p-4 rounded-xl border-2 transition-all flex flex-col justify-between gap-3 ${
                  theme === 'dark'
                    ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/20 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-slate-800 text-amber-400 flex items-center justify-center shadow-xs">
                      <Moon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Modo Oscuro
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Fondo oscuro óptimo para baja luz
                      </div>
                    </div>
                  </div>
                  {theme === 'dark' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-600 text-white rounded-full">
                      Activo
                    </span>
                  )}
                </div>

                {/* Visual miniature preview */}
                <div className="w-full h-12 bg-slate-950 rounded-lg border border-slate-800 p-2 flex items-center gap-2 shadow-xs">
                  <div className="w-6 h-6 rounded bg-indigo-500"></div>
                  <div className="flex-1 space-y-1">
                    <div className="w-20 h-2 rounded bg-slate-800"></div>
                    <div className="w-12 h-1.5 rounded bg-slate-900"></div>
                  </div>
                  <div className="w-8 h-4 rounded bg-emerald-950"></div>
                </div>
              </button>
            </div>
          </div>

          {/* Date Mode Preference Section */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Modo Predeterminado de Análisis Financiero
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Define qué fecha se utiliza para agrupar ingresos, egresos y generar reportes mensuales
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setDateMode('contable')}
                className={`text-left p-4 rounded-xl border-2 transition-all ${
                  dateMode === 'contable'
                    ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Fecha Contable (Cartola Bancaria)
                  </span>
                  {dateMode === 'contable' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-600 text-white rounded-full">
                      Activo
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Agrupa por el día en que el dinero se liquidó efectivamente en la cartola bancaria.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDateMode('registro')}
                className={`text-left p-4 rounded-xl border-2 transition-all ${
                  dateMode === 'registro'
                    ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Fecha Registro (Operación Real)
                  </span>
                  {dateMode === 'registro' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-600 text-white rounded-full">
                      Activo
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Agrupa por el momento exacto (fecha y hora) en que realizaste la compra o transacción.
                </p>
              </button>
            </div>
          </div>


        </div>
      )}

      {/* TAB 4: DATASET BIGQUERY (CANÓNICO) */}
      {activeTab === 'bigquery' && (
        <div className="space-y-6">
          {/* Hero Banner */}
          <div className="bg-gradient-to-r from-indigo-900/90 via-slate-900 to-slate-900 text-white rounded-2xl p-6 border border-indigo-700/50 shadow-md">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider mb-1">
                  <Database className="w-4 h-4" />
                  <span>Google Cloud BigQuery · Data Warehouse Canónico</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  Dataset Canónico: <code className="text-indigo-300 font-mono text-lg">rvera-507123.Finan</code>
                </h2>
                <p className="text-xs text-slate-300 max-w-2xl mt-1">
                  Esquema en estrella optimizado con particionamiento por <strong className="text-white">fecha_contable</strong>, 
                  clustering dimensional, vistas analíticas de liquidez y procedimientos de ingesta idempotente (MERGE).
                </p>
              </div>

              {/* Action Buttons */}
            </div>

            {/* Quick Metrics of Data Ready to Sync */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-indigo-800/60 text-xs">
              <div className="bg-slate-950/40 p-2.5 rounded-xl border border-white/5">
                <span className="text-slate-400 block text-[10px]">Cuentas Bancarias</span>
                <span className="text-base font-bold font-mono text-white">{accounts.length}</span>
              </div>
              <div className="bg-slate-950/40 p-2.5 rounded-xl border border-white/5">
                <span className="text-slate-400 block text-[10px]">Tarjetas de Crédito</span>
                <span className="text-base font-bold font-mono text-white">{creditCards.length}</span>
              </div>
              <div className="bg-slate-950/40 p-2.5 rounded-xl border border-white/5">
                <span className="text-slate-400 block text-[10px]">Categorías</span>
                <span className="text-base font-bold font-mono text-white">{categories.length}</span>
              </div>
              <div className="bg-slate-950/40 p-2.5 rounded-xl border border-white/5">
                <span className="text-slate-400 block text-[10px]">Movimientos Activos</span>
                <span className="text-base font-bold font-mono text-emerald-400">{transactions.length}</span>
              </div>
            </div>
          </div>

          {/* Tables Canonical Architecture Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center gap-2 mb-2 text-indigo-600 dark:text-indigo-400">
                <Building2 className="w-4 h-4" />
                <h3 className="text-xs font-bold uppercase tracking-wider">Dimensiones Core</h3>
              </div>
              <ul className="text-xs space-y-2 text-slate-600 dark:text-slate-300">
                <li className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">dim_bancos_cuentas</span>
                  <span className="text-[10px] text-slate-400">Ctas. Corrientes & Vista</span>
                </li>
                <li className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">dim_tarjetas_credito</span>
                  <span className="text-[10px] text-slate-400">Cupos & Facturación</span>
                </li>
                <li className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">dim_categorias</span>
                  <span className="text-[10px] text-slate-400">Subcategorías Array</span>
                </li>
                <li className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">dim_tipos_imputacion</span>
                  <span className="text-[10px] text-slate-400">Medios de Cartola</span>
                </li>
              </ul>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center gap-2 mb-2 text-emerald-600 dark:text-emerald-400">
                <Database className="w-4 h-4" />
                <h3 className="text-xs font-bold uppercase tracking-wider">Tabla de Hechos (Fact)</h3>
              </div>
              <div className="space-y-2 text-xs">
                <div className="p-2.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50">
                  <p className="font-mono font-bold text-emerald-900 dark:text-emerald-300">fact_transacciones</p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                    Granularidad a nivel de cada movimiento contable y financiero.
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-[11px] space-y-1">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">⚡ Optimización BigQuery:</p>
                  <p className="text-slate-500 font-mono text-[10px]">PARTITION BY fecha_contable</p>
                  <p className="text-slate-500 font-mono text-[10px]">CLUSTER BY tipo_movimiento, id_cuenta_origen, nombre_categoria</p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center gap-2 mb-2 text-amber-600 dark:text-amber-400">
                <Code2 className="w-4 h-4" />
                <h3 className="text-xs font-bold uppercase tracking-wider">Vistas y Procedimientos</h3>
              </div>
              <ul className="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                <li className="p-1.5 rounded bg-slate-50 dark:bg-slate-800/50 font-mono text-[11px]">
                  vw_saldos_cuentas_consolidado
                </li>
                <li className="p-1.5 rounded bg-slate-50 dark:bg-slate-800/50 font-mono text-[11px]">
                  vw_resumen_tarjetas_credito
                </li>
                <li className="p-1.5 rounded bg-slate-50 dark:bg-slate-800/50 font-mono text-[11px]">
                  vw_flujo_caja_mensual
                </li>
                <li className="p-1.5 rounded bg-slate-50 dark:bg-slate-800/50 font-mono text-[11px]">
                  sp_upsert_transaccion (MERGE)
                </li>
              </ul>
            </div>
          </div>

          {/* Interactive Code Viewer */}
          <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-lg">
            <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveBqCodeTab('ddl')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    activeBqCodeTab === 'ddl'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  01_ddl_canonical_tables.sql
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBqCodeTab('views')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    activeBqCodeTab === 'views'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  02_views_analytics.sql
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBqCodeTab('procedures')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    activeBqCodeTab === 'procedures'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  04_procedures_and_merge.sql
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (activeBqCodeTab === 'ddl') {
                    handleCopyBqCode(`-- DDL BigQuery: CREATE TABLE fact_transacciones...`);
                  } else if (activeBqCodeTab === 'views') {
                    handleCopyBqCode(`-- Vistas BigQuery: CREATE VIEW vw_saldos_cuentas_consolidado...`);
                  } else {
                    handleCopyBqCode(`-- MERGE BigQuery: CREATE PROCEDURE sp_upsert_transaccion...`);
                  }
                }}
                className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1 transition-colors"
              >
                <Copy className="w-3 h-3 text-slate-400" />
                <span>{copiedBq ? '¡Copiado!' : 'Copiar Script'}</span>
              </button>
            </div>

            <div className="p-4 font-mono text-xs text-slate-300 overflow-x-auto max-h-[380px] leading-relaxed">
              {activeBqCodeTab === 'ddl' && (
                <pre className="text-slate-300">
{`-- 1. CREACIÓN DEL DATASET
CREATE SCHEMA IF NOT EXISTS \`rvera-507123.Finan\`
OPTIONS (location = 'southamerica-west1');

-- 2. TABLA DE HECHOS CANÓNICA
CREATE TABLE IF NOT EXISTS \`rvera-507123.Finan.fact_transacciones\` (
  id_transaccion STRING NOT NULL,
  tipo_movimiento STRING NOT NULL,  -- 'ingreso', 'egreso', 'transferencia', 'credito_compra', 'credito_pago'
  id_cuenta_origen STRING,
  id_cuenta_destino STRING,
  id_tarjeta_credito STRING,
  monto NUMERIC NOT NULL,
  id_imputacion STRING,
  nombre_categoria STRING NOT NULL,
  nombre_subcategoria STRING,
  fecha_registro DATE NOT NULL,
  hora_registro TIME,
  fecha_contable DATE NOT NULL,
  detalle STRING NOT NULL,
  comprobante_url STRING,
  comprobante_nombre STRING,
  estado STRING NOT NULL DEFAULT 'vigente',
  cuota_actual INT64,
  cuotas_totales INT64,
  fecha_creacion_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  fecha_actualizacion_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP()
)
PARTITION BY fecha_contable
CLUSTER BY tipo_movimiento, id_cuenta_origen, nombre_categoria;`}
                </pre>
              )}

              {activeBqCodeTab === 'views' && (
                <pre className="text-slate-300">
{`-- VISTA DE CONCILIACIÓN DE SALDOS POR CARTOLA
CREATE OR REPLACE VIEW \`rvera-507123.Finan.vw_saldos_cuentas_consolidado\` AS
SELECT
  c.id_cuenta,
  c.nombre_banco,
  c.nombre_cuenta,
  c.numero_cuenta,
  c.saldo_inicial,
  FORMAT_DATE('%Y-%m', m.fecha_contable) AS periodo_mes,
  SUM(CASE WHEN m.tipo_movimiento = 'ingreso' THEN m.monto ELSE 0 END) AS total_abonos_mes,
  SUM(CASE WHEN m.tipo_movimiento IN ('egreso', 'credito_pago') THEN m.monto ELSE 0 END) AS total_cargos_mes,
  c.saldo_inicial + 
    SUM(CASE WHEN m.tipo_movimiento = 'ingreso' THEN m.monto ELSE 0 END) -
    SUM(CASE WHEN m.tipo_movimiento IN ('egreso', 'credito_pago') THEN m.monto ELSE 0 END) AS saldo_calculado
FROM \`rvera-507123.Finan.dim_bancos_cuentas\` c
LEFT JOIN \`rvera-507123.Finan.fact_transacciones\` m ON c.id_cuenta = m.id_cuenta_origen
WHERE m.estado = 'vigente'
GROUP BY c.id_cuenta, c.nombre_banco, c.nombre_cuenta, c.numero_cuenta, c.saldo_inicial, periodo_mes;`}
                </pre>
              )}

              {activeBqCodeTab === 'procedures' && (
                <pre className="text-slate-300">
{`-- PROCEDIMIENTO ALMACENADO PARA INGESTA IDEMPOTENTE (MERGE)
CREATE OR REPLACE PROCEDURE \`rvera-507123.Finan.sp_upsert_transaccion\`(
  IN p_id_transaccion STRING,
  IN p_tipo_movimiento STRING,
  IN p_id_cuenta_origen STRING,
  IN p_id_cuenta_destino STRING,
  IN p_id_tarjeta_credito STRING,
  IN p_monto NUMERIC,
  IN p_id_imputacion STRING,
  IN p_nombre_categoria STRING,
  IN p_nombre_subcategoria STRING,
  IN p_fecha_registro DATE,
  IN p_hora_registro TIME,
  IN p_fecha_contable DATE,
  IN p_detalle STRING,
  IN p_comprobante_url STRING,
  IN p_comprobante_nombre STRING,
  IN p_estado STRING,
  IN p_cuota_actual INT64,
  IN p_cuotas_totales INT64
)
BEGIN
  MERGE INTO \`rvera-507123.Finan.fact_transacciones\` AS target
  USING (
    SELECT p_id_transaccion AS id, p_fecha_contable AS f_contable
  ) AS source
  ON target.id_transaccion = source.id AND target.fecha_contable = source.f_contable
  WHEN MATCHED THEN
    UPDATE SET
      monto = p_monto,
      detalle = p_detalle,
      fecha_actualizacion_registro = CURRENT_TIMESTAMP()
  WHEN NOT MATCHED THEN
    INSERT (id_transaccion, tipo_movimiento, id_cuenta_origen, monto, fecha_registro, fecha_contable, detalle, estado)
    VALUES (p_id_transaccion, p_tipo_movimiento, p_id_cuenta_origen, p_monto, p_fecha_registro, p_fecha_contable, p_detalle, p_estado);
END;`}
                </pre>
              )}
            </div>
          </div>

          {/* Quick CLI Execution Snippet */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                <Terminal className="w-4 h-4 text-indigo-500" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Ejecución automática con Google Cloud SDK (bq CLI)
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Los scripts completos ya están guardados en el directorio <code className="text-indigo-600 dark:text-indigo-400 font-mono">/bigquery/</code> de este proyecto.
                </p>
              </div>
            </div>
            <code className="text-[11px] font-mono px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl shrink-0">
              bq query &lt; bigquery/01_ddl_canonical_tables.sql
            </code>
          </div>
        </div>
      )}

      {/* TAB 5: TEMA, PWA Y SISTEMA */}
      {activeTab === 'preferencias' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Preferencias del Sistema & PWA
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personalización de apariencia, configuración de la aplicación web progresiva y opciones de sincronización
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Card 1: Tema de la Interfaz */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <Palette className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tema de la Interfaz</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Modo de visualización de colores</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 transition-all ${
                    theme === 'light'
                      ? 'border-indigo-600 bg-indigo-50/60 text-indigo-900 dark:text-white ring-2 ring-indigo-500/20 font-bold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span className="text-xs">Modo Claro</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 transition-all ${
                    theme === 'dark'
                      ? 'border-indigo-600 bg-indigo-950/40 text-indigo-200 ring-2 ring-indigo-500/20 font-bold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <Moon className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs">Modo Oscuro</span>
                </button>
              </div>
            </div>

            {/* Card 2: Modo de Fecha Predeterminado */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-950/60 flex items-center justify-center text-violet-600 dark:text-violet-400">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Criterio Temporal de Saldos</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Base para balances y análisis mensual</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDateMode('contable')}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 transition-all ${
                    dateMode === 'contable'
                      ? 'border-indigo-600 bg-indigo-50/60 text-indigo-900 dark:text-white ring-2 ring-indigo-500/20 font-bold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <span className="text-xs">Fecha Contable (Cartola)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDateMode('registro')}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 transition-all ${
                    dateMode === 'registro'
                      ? 'border-indigo-600 bg-indigo-50/60 text-indigo-900 dark:text-white ring-2 ring-indigo-500/20 font-bold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <span className="text-xs">Fecha de Registro (Real)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Card 3: PWA Status & Controls */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-indigo-600/30">
                  <Smartphone className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Aplicación Web Progresiva (PWA)
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      Instalable & Offline
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Permite usar RVPBGT como aplicación nativa en Windows, macOS, Android y iOS con acceso rápido y caché local.
                  </p>
                </div>
              </div>

              {isInstallable && !isInstalled && (
                <button
                  type="button"
                  onClick={installApp}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 self-start sm:self-auto shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Instalar Aplicación</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
              {/* Estado PWA */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Modo de Ejecución
                </span>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${isInstalled ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {isInstalled ? 'App Nativa (Standalone)' : 'Navegador Web'}
                  </span>
                </div>
              </div>

              {/* Service Worker */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Service Worker & Caché
                </span>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    Activo (v1.0 - Stale-While-Revalidate)
                  </span>
                </div>
              </div>

              {/* Estado de Red */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Conectividad de Red
                </span>
                <div className="flex items-center gap-2">
                  <Wifi className={`w-3.5 h-3.5 ${isOffline ? 'text-amber-500' : 'text-emerald-500'}`} />
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {isOffline ? 'Sin conexión (Offline)' : 'En Línea'}
                  </span>
                </div>
              </div>
            </div>

            {/* Acciones de actualización PWA */}
            <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Los recursos estáticos y vistas se guardan automáticamente para permitir navegación continua aún sin internet.
              </span>
              <button
                type="button"
                onClick={updateApp}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium transition-colors flex items-center gap-1.5 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Verificar Actualización</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: BANCO & CUENTA CON PRODUCTOS ASOCIADOS */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
          <div 
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 my-6 max-h-[92vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingAccount ? 'Editar Cuenta Bancaria' : 'Crear Banco y Cuenta'}
              </h3>
              <button onClick={() => setIsAccountModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de la Institución / Banco *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Banco Santander, Banco de Chile, BCI, BancoEstado, Scotiabank..."
                  value={bankName}
                  onChange={e => setBankName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre o Alias de la Cuenta *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Cuenta Corriente Operativa, Cuenta Vista Personal..."
                  value={accountName}
                  onChange={e => setAccountName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Cuenta
                  </label>
                  <div className="relative">
                    <select
                      value={accountType}
                      onChange={e => setAccountType(e.target.value as AccountType)}
                      className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      <option value="corriente">Cuenta Corriente</option>
                      <option value="vista">Cuenta Vista / Débito</option>
                      <option value="ahorro">Cuenta de Ahorro</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    N° de Cuenta *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: 00-5829-192"
                    value={accountNumber}
                    onChange={e => setAccountNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Saldo Inicial ($ CLP)
                    </label>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                      Miles sin decimales
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                      $
                    </span>
                    <NumericInput
                      placeholder="0"
                      value={initialBalance}
                      onChange={val => setInitialBalance(val)}
                      className="w-full pl-7 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Cupo Línea Sobregiro ($ CLP)
                    </label>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                      Miles sin decimales
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                      $
                    </span>
                    <NumericInput
                      placeholder="0"
                      value={overdraftLimit}
                      onChange={val => setOverdraftLimit(val)}
                      className="w-full pl-7 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* PRODUCTOS ASOCIADOS */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Productos Bancarios Asociados a la Cuenta
                </label>
                <div className="space-y-1.5 max-h-36 overflow-y-auto p-2 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800">
                  {Array.from(new Set([...COMMON_ASSOCIATED_PRODUCTS, ...selectedProducts])).map(prod => {
                    const isChecked = selectedProducts.includes(prod);
                    return (
                      <label 
                        key={prod}
                        className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none hover:text-indigo-600"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleProduct(prod)}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>{prod}</span>
                      </label>
                    );
                  })}
                </div>

                {/* Custom product input */}
                <div className="flex gap-1.5 mt-2">
                  <input
                    type="text"
                    placeholder="Otro producto (ej: Seguro Automotriz PAC)..."
                    value={customProductInput}
                    onChange={e => setCustomProductInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomProduct}
                    className="px-3 py-1.5 bg-slate-800 text-white rounded-xl text-xs font-semibold hover:bg-slate-700"
                  >
                    Añadir
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Color Identificador
                </label>
                <input
                  type="color"
                  value={color}
                  onChange={e => setColor(e.target.value)}
                  className="w-full h-8 px-1 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700"
                >
                  {editingAccount ? 'Actualizar Cuenta' : 'Guardar Cuenta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: NUEVA O EDITAR CATEGORÍA */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
          <div 
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingCategory ? 'Editar Categoría' : 'Nueva Categoría'}
              </h3>
              <button onClick={() => setIsCategoryModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de la Categoría *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Inversiones Inmobiliarias, Salud y Seguros..."
                  value={catName}
                  onChange={e => setCatName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Imputación
                  </label>
                  <div className="relative">
                    <select
                      value={catType}
                      onChange={e => setCatType(e.target.value as any)}
                      className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      <option value="egreso">Egreso / Gasto</option>
                      <option value="ingreso">Ingreso</option>
                      <option value="ambos">Ambos</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Color
                  </label>
                  <input
                    type="color"
                    value={catColor}
                    onChange={e => setCatColor(e.target.value)}
                    className="w-full h-[38px] px-1 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer"
                  />
                </div>
              </div>

              {/* Subcategorías iniciales */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Subcategorías
                </label>
                <div className="flex gap-1.5 mb-2">
                  <input
                    type="text"
                    placeholder="Ej: Farmacia, Consulta médica..."
                    value={newSubcatInput}
                    onChange={e => setNewSubcatInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddInitialSubcat();
                      }
                    }}
                    className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddInitialSubcat}
                    className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-semibold"
                  >
                    Agregar
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800">
                  {initialSubcats.map(sub => (
                    <span 
                      key={sub}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <span>{sub}</span>
                      <button 
                        type="button"
                        onClick={() => handleRemoveInitialSubcat(sub)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  {initialSubcats.length === 0 && (
                    <span className="text-xs text-slate-400 italic">Sin subcategorías aún</span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700"
                >
                  {editingCategory ? 'Guardar Cambios' : 'Crear Categoría'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: TIPO DE IMPUTACIÓN */}
      {isImputationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
          <div 
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 my-6 overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-500" />
                <span>{editingImputation ? 'Editar Tipo de Imputación' : 'Nuevo Tipo de Imputación'}</span>
              </h3>
              <button 
                onClick={() => setIsImputationModalOpen(false)} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveImputation} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de la Imputación *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Transferencia Electrónica, Cheque al Día, Cargo PAC, Tarjeta Débito..."
                  value={impName}
                  onChange={e => setImpName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tipo de Registro Asociado *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setImpType('ingreso')}
                    className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                      impType === 'ingreso'
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowDownLeft className="w-4 h-4 text-emerald-500" />
                    <span className="text-xs">Ingreso</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImpType('egreso')}
                    className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                      impType === 'egreso'
                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4 text-rose-500" />
                    <span className="text-xs">Egreso</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImpType('ambos')}
                    className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                      impType === 'ambos'
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    <Layers className="w-4 h-4 text-indigo-500" />
                    <span className="text-xs">Ambos</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  {impType === 'ingreso'
                    ? 'Aparecerá únicamente al registrar ingresos bancarios.'
                    : impType === 'egreso'
                      ? 'Aparecerá únicamente al registrar gastos y egresos de cuentas.'
                      : 'Estará disponible tanto para registrar ingresos como egresos.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descripción o Nota (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: Canal de recaudación o medio bancario"
                  value={impDesc}
                  onChange={e => setImpDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsImputationModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700"
                >
                  {editingImputation ? 'Guardar Cambios' : 'Crear Imputación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
