import React, { useState } from 'react';
import { 
  Building2, 
  Plus, 
  Trash2, 
  Edit3, 
  Wallet, 
  ArrowDownLeft, 
  ArrowUpRight, 
  X,
  CreditCard,
  ChevronDown
} from 'lucide-react';
import { useFinance, formatCurrency } from '../../context/FinanceContext';
import { NumericInput } from '../common/NumericInput';
import { BankAccount, AccountType } from '../../types/finance';

interface AccountsViewProps {
  onOpenNewTransactionWithAccount: (accId: string) => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  onOpenNewTransactionWithAccount,
}) => {
  const { 
    accounts, 
    addAccount, 
    updateAccount, 
    deleteAccount,
    getAccountCurrentBalance 
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [deletingAccId, setDeletingAccId] = useState<string | null>(null);

  // Form state
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('corriente');
  const [accountNumber, setAccountNumber] = useState('');
  const [initialBalance, setInitialBalance] = useState('0');
  const [color, setColor] = useState('#4F46E5');

  const openModal = (accToEdit?: BankAccount) => {
    if (accToEdit) {
      setEditingAccount(accToEdit);
      setBankName(accToEdit.bankName);
      setAccountName(accToEdit.accountName);
      setAccountType(accToEdit.accountType);
      setAccountNumber(accToEdit.accountNumber);
      setInitialBalance(String(accToEdit.initialBalance));
      setColor(accToEdit.color);
    } else {
      setEditingAccount(null);
      setBankName('');
      setAccountName('');
      setAccountType('corriente');
      setAccountNumber('');
      setInitialBalance('0');
      setColor('#4F46E5');
    }
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const balanceNum = parseFloat(initialBalance) || 0;

    if (editingAccount) {
      updateAccount(editingAccount.id, {
        bankName,
        accountName,
        accountType,
        accountNumber,
        initialBalance: balanceNum,
        color,
      });
    } else {
      addAccount({
        bankName,
        accountName,
        accountType,
        accountNumber,
        initialBalance: balanceNum,
        color,
        currency: 'CLP',
      });
    }
    setIsModalOpen(false);
  };

  const typeLabels: Record<AccountType, string> = {
    corriente: 'Cuenta Corriente',
    vista: 'Cuenta Vista / Débito',
    ahorro: 'Cuenta de Ahorro',
  };

  const totalLiquid = accounts.reduce((sum, a) => sum + getAccountCurrentBalance(a.id), 0);

  return (
    <div className="space-y-6 pb-20 md:pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-indigo-500" />
            <span>Cuentas Bancarias & Entidades</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gestión multbanco: cuentas corrientes, vista y ahorros
          </p>
        </div>

        <button
          onClick={() => openModal()}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Agregar Cuenta Bancaria</span>
        </button>
      </div>

      {/* Global liquid total */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Total Líquido Consolidado en Bancos</span>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {formatCurrency(totalLiquid)}
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          <span>{accounts.length} cuentas bancarias registradas en el sistema</span>
        </div>
      </div>

      {/* Accounts List */}
      {accounts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-10 text-center">
          <Building2 className="w-10 h-10 mx-auto mb-3 text-slate-400" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">No hay cuentas bancarias registradas</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Registra tus cuentas bancarias (corrientes, vista o ahorro) para controlar tus saldos y conciliar movimientos.
          </p>
          <button
            onClick={() => openModal()}
            className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar tu Primera Cuenta</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {accounts.map(acc => {
          const currentBal = getAccountCurrentBalance(acc.id);

          return (
            <div
              key={acc.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800/90 p-5 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-indigo-400/40 dark:hover:border-indigo-500/40 transition-all relative overflow-hidden group"
            >
              {/* Top accent bar with bank color */}
              <div 
                className="absolute top-0 left-0 right-0 h-1.5 transition-all group-hover:h-2"
                style={{ backgroundColor: acc.color || '#6366f1' }}
              />

              <div className="pt-1">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div 
                      className="w-3.5 h-3.5 rounded-full ring-2 ring-white dark:ring-slate-900 shadow-sm"
                      style={{ backgroundColor: acc.color }}
                    />
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {acc.bankName}
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {acc.accountName}
                      </h3>
                    </div>
                  </div>

                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg border border-indigo-200/60 dark:border-indigo-800/50">
                    {typeLabels[acc.accountType]}
                  </span>
                </div>

                <div className="mt-2.5">
                  <span className="inline-flex items-center text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200/60 dark:border-slate-700/60">
                    N° {acc.accountNumber}
                  </span>
                </div>

                <div className="mt-4 p-4 bg-gradient-to-br from-slate-50 via-slate-50/80 to-slate-100/70 dark:from-slate-950/90 dark:via-slate-950/70 dark:to-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 rounded-xl relative overflow-hidden shadow-inner">
                  <div 
                    className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full opacity-10 dark:opacity-20 blur-xl pointer-events-none"
                    style={{ backgroundColor: acc.color || '#6366f1' }}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Saldo Disponible Actual</span>
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      Líquido
                    </span>
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-black font-mono tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(currentBal)}
                  </p>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1.5 block">
                    Saldo inicial configurado: {formatCurrency(acc.initialBalance)}
                  </span>
                </div>
              </div>

              {/* Actions footer */}
              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <button
                  onClick={() => onOpenNewTransactionWithAccount(acc.id)}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Imputar Movimiento</span>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openModal(acc)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Editar cuenta"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {deletingAccId === acc.id ? (
                    <div className="flex items-center gap-1 animate-in fade-in">
                      <button
                        onClick={() => {
                          deleteAccount(acc.id);
                          setDeletingAccId(null);
                        }}
                        className="px-2 py-0.5 text-[10px] font-bold text-white bg-rose-600 rounded hover:bg-rose-700"
                      >
                        Eliminar
                      </button>
                      <button
                        onClick={() => setDeletingAccId(null)}
                        className="px-1 text-[10px] text-slate-400 hover:text-slate-600"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDeletingAccId(acc.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Eliminar cuenta"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Modal New / Edit Account */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div 
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingAccount ? 'Editar Cuenta Bancaria' : 'Nueva Cuenta Bancaria'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de la Institución / Banco *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Banco Santander, Banco de Chile, BCI, BancoEstado..."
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
                  placeholder="Ej: Cuenta Corriente Sueldo, Cuenta Vista Gastos..."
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
                    N° de Cuenta
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: 00-123456"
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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Color Distintivo
                  </label>
                  <input
                    type="color"
                    value={color}
                    onChange={e => setColor(e.target.value)}
                    className="w-full h-[38px] px-1 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700"
                >
                  {editingAccount ? 'Guardar Cambios' : 'Crear Cuenta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
