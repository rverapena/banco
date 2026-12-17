import React, { useState, useEffect, useRef, useId } from 'react';
import { 
  X, 
  Upload, 
  Calendar, 
  Clock,
  AlertCircle, 
  FileImage, 
  Trash2, 
  Plus, 
  CreditCard as CreditCardIcon,
  Building2,
  ArrowRight,
  ChevronDown,
  TrendingDown,
  TrendingUp,
  Repeat,
  Wallet,
  Star,
  FileText,
  Eye,
  Camera,
  ClipboardPaste,
  Sparkles,
  Loader2,
  Calculator
} from 'lucide-react';
import { useFinance, formatCurrency, formatDateSpanish, getTodayStr, getCurrentTimeStr } from '../../context/FinanceContext';
import { NumericInput } from '../common/NumericInput';
import { 
  MovementType, 
  ImputationType, 
  TransactionStatus, 
  Transaction 
} from '../../types/finance';
import { isImputationAvailableForAccount } from '../../utils/productImputations';
import { isImageFile, isPdfReceipt, processComprobanteFile, isLazyReceipt } from '../../utils/fileUtils';
import { ReceiptViewerModal } from '../receipts/ReceiptViewerModal';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  editTransaction?: Transaction | null;
  prefillDraft?: Partial<Transaction> | null;
  initialMovementType?: MovementType;
  initialImputationType?: ImputationType;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  editTransaction,
  prefillDraft,
  initialMovementType = 'egreso',
  initialImputationType = 'tarjeta_debito',
}) => {
  const { 
    accounts, 
    creditCards, 
    categories, 
    imputationTypes,
    addTransaction, 
    updateTransaction,
    addSubcategory,
    toggleAccountFavorite,
    toggleCreditCardFavorite,
    toggleImputationFavorite,
    toggleCategoryFavorite,
    toggleSubcategoryFavorite,
    loadTransactionReceipt
  } = useFinance();

  const [movementType, setMovementType] = useState<MovementType>(initialMovementType);
  const [accountId, setAccountId] = useState<string>('');
  const [destinationAccountId, setDestinationAccountId] = useState<string>('');
  const [creditCardId, setCreditCardId] = useState<string>('');
  
  const [monto, setMonto] = useState<string>('');
  const [tipoImputacion, setTipoImputacion] = useState<ImputationType>(initialImputationType);
  const [categoria, setCategoria] = useState<string>('');
  const [subcategoria, setSubcategoria] = useState<string>('');
  
  const [fechaRegistro, setFechaRegistro] = useState<string>(getTodayStr());
  const [horaRegistro, setHoraRegistro] = useState<string>(getCurrentTimeStr());
  const [fechaContable, setFechaContable] = useState<string>(getTodayStr());
  
  const [detalle, setDetalle] = useState<string>('');
  const [estado, setEstado] = useState<TransactionStatus>('vigente');
  
  // Installments for credit cards
  const [totalCuotas, setTotalCuotas] = useState<number>(1);
  const [actualCuota, setActualCuota] = useState<number>(1);
  
  // Voucher & Vertex AI OCR
  const [comprobanteUrl, setComprobanteUrl] = useState<string | undefined>(undefined);
  const [comprobanteNombre, setComprobanteNombre] = useState<string | undefined>(undefined);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);
  const [isProcessingReceipt, setIsProcessingReceipt] = useState<boolean>(false);
  const [isAnalyzingVertex, setIsAnalyzingVertex] = useState<boolean>(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [vertexSuccessMsg, setVertexSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const { showSuccess, showError } = useToast();
  
  // New subcategory inline input
  const [showNewSubcat, setShowNewSubcat] = useState(false);
  const [newSubcatName, setNewSubcatName] = useState('');
  
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Referential UF conversion state (never mutates monto CLP)
  const [ufQuote, setUfQuote] = useState<{
    date: string;
    ufValue: number;
    rawText: string;
    sourceUrl: string;
  } | null>(null);
  const [isLoadingUf, setIsLoadingUf] = useState<boolean>(false);
  const [ufError, setUfError] = useState<string | null>(null);
  const [isUfCapsuleVisible, setIsUfCapsuleVisible] = useState<boolean>(false);
  const draftCheckboxId = useId();
  const montoInputId = useId();

  const prevIsOpenRef = useRef(false);
  const prevEditTxIdRef = useRef<string | null | undefined>(undefined);

  // Initialize or reset form ONLY when opening modal or when editTransaction changes
  useEffect(() => {
    if (!isOpen) {
      prevIsOpenRef.current = false;
      prevEditTxIdRef.current = undefined;
      return;
    }

    const isOpening = !prevIsOpenRef.current;
    const isEditTxChange = editTransaction?.id !== prevEditTxIdRef.current;

    prevIsOpenRef.current = true;
    prevEditTxIdRef.current = editTransaction?.id;

    // If modal is already open and not switching the edited transaction, PRESERVE all user inputs!
    if (!isOpening && !isEditTxChange) {
      return;
    }

    if (editTransaction) {
      setMovementType(editTransaction.movementType);
      setAccountId(editTransaction.accountId || '');
      setDestinationAccountId(editTransaction.destinationAccountId || '');
      setCreditCardId(editTransaction.creditCardId || '');
      setMonto(String(editTransaction.monto));
      setTipoImputacion(editTransaction.tipoImputacion || 'tarjeta_debito');
      setCategoria(editTransaction.categoria || '');
      setSubcategoria(editTransaction.subcategoria || '');
      setFechaRegistro(editTransaction.fechaRegistro);
      setHoraRegistro(editTransaction.horaRegistro || '');
      setFechaContable(editTransaction.fechaContable);
      setDetalle(editTransaction.detalle);
      setEstado(editTransaction.estado);
      setComprobanteUrl(editTransaction.comprobanteUrl);
      setComprobanteNombre(editTransaction.comprobanteNombre);
      setReceiptError(null);
      setVertexSuccessMsg(null);
      if (isLazyReceipt(editTransaction.comprobanteUrl) && editTransaction.id) {
        loadTransactionReceipt(editTransaction.id, editTransaction.fechaContable).then(realUrl => {
          if (realUrl) {
            setComprobanteUrl(prev => (isLazyReceipt(prev) ? realUrl : prev));
          }
        });
      }
      if (editTransaction.cuotas) {
        setTotalCuotas(editTransaction.cuotas.total);
        setActualCuota(editTransaction.cuotas.actual);
      }
    } else {
      const effectiveType = prefillDraft?.movementType || initialMovementType;
      setMovementType(effectiveType);
      
      // 1. Banco & Cuenta: Pre-seleccionar cuenta de prefillDraft o cuenta favorita si existe
      const favAcc = accounts.find(a => a.isFavorite);
      const targetAcc = (prefillDraft?.accountId ? accounts.find(a => a.id === prefillDraft.accountId) : null) || favAcc || accounts[0];
      const targetAccId = prefillDraft?.accountId || targetAcc?.id || '';

      // 2. Tipo de Imputación: Pre-seleccionar imputación favorita válida para la cuenta y flujo
      const validImps = imputationTypes.filter(imp => {
        const matchesMovement = effectiveType === 'ingreso' 
          ? (imp.type === 'ingreso' || imp.type === 'ambos') 
          : (imp.type === 'egreso' || imp.type === 'ambos');
        return matchesMovement && isImputationAvailableForAccount(imp, targetAcc);
      });

      const favImp = validImps.find(i => i.isFavorite);
      const desiredImp = prefillDraft?.tipoImputacion || initialImputationType;
      const initialMatch = desiredImp && validImps.some(i => i.id === desiredImp);
      setTipoImputacion(
        initialMatch
          ? desiredImp
          : (favImp?.id || validImps[0]?.id || (effectiveType === 'ingreso' ? 'transferencia_recibida' : 'tarjeta_debito'))
      );

      setAccountId(targetAccId);
      
      // 3. Cuenta Destino para transferencias: Pre-seleccionar otra cuenta favorita o siguiente
      const destAcc = accounts.find(a => a.id !== targetAccId && a.isFavorite) || accounts.find(a => a.id !== targetAccId) || accounts[1];
      setDestinationAccountId(prefillDraft?.destinationAccountId || destAcc?.id || '');

      // 4. Tarjeta de Crédito: Pre-seleccionar tarjeta favorita si existe
      const favCard = creditCards.find(c => c.isFavorite);
      setCreditCardId(prefillDraft?.creditCardId || favCard?.id || creditCards[0]?.id || '');

      setMonto(prefillDraft?.monto ? String(prefillDraft.monto) : '');
      setFechaRegistro(prefillDraft?.fechaRegistro || getTodayStr());
      setHoraRegistro(prefillDraft?.horaRegistro || getCurrentTimeStr());
      setFechaContable(prefillDraft?.fechaContable || prefillDraft?.fechaRegistro || getTodayStr());
      setDetalle(prefillDraft?.detalle || '');
      setEstado(prefillDraft?.estado || 'vigente');
      setComprobanteUrl(prefillDraft?.comprobanteUrl);
      setComprobanteNombre(prefillDraft?.comprobanteNombre);
      setReceiptError(null);
      setVertexSuccessMsg(null);
      setTotalCuotas(1);
      setActualCuota(1);

      // 5. Categoría & Subcategoría: Pre-seleccionar categoría favorita para este flujo
      const validCats = categories.filter(c => 
        effectiveType === 'ingreso' 
          ? (c.type === 'ingreso' || c.type === 'ambos') 
          : (c.type === 'egreso' || c.type === 'ambos')
      );
      const favCat = validCats.find(c => c.isFavorite);
      if (prefillDraft?.categoria) {
        setCategoria(prefillDraft.categoria);
        setSubcategoria(prefillDraft.subcategoria || '');
      } else if (favCat) {
        setCategoria(favCat.name);
        setSubcategoria(favCat.favoriteSubcategories?.[0] || '');
      } else {
        setCategoria('');
        setSubcategoria('');
      }
    }
    setErrorMsg(null);
    setUfQuote(null);
    setUfError(null);
    setIsLoadingUf(false);
    setIsUfCapsuleVisible(false);
  }, [isOpen, editTransaction, prefillDraft, initialMovementType, initialImputationType, imputationTypes, accounts, creditCards, categories]);

  const effectiveAccountingDate = (fechaContable || fechaRegistro || getTodayStr()).trim();

  const fetchUfForDate = async (targetDate: string) => {
    setIsLoadingUf(true);
    setUfError(null);
    try {
      const res = await api.indicators.getUfByDate(targetDate);
      setUfQuote(res.data);
    } catch (err: any) {
      setUfQuote(null);
      setUfError(err?.message || 'No se pudo obtener el valor de la UF desde el Banco Central.');
    } finally {
      setIsLoadingUf(false);
    }
  };

  const handleConvertUf = async () => {
    const numericMonto = parseFloat(monto);
    setIsUfCapsuleVisible(true);
    if (!monto || isNaN(numericMonto) || numericMonto <= 0) {
      setUfError('Ingresa un monto en pesos ($ CLP) mayor a 0 para calcular su referencia en UF.');
      return;
    }
    if (ufQuote && ufQuote.date === effectiveAccountingDate) {
      setUfError(null);
      return;
    }
    await fetchUfForDate(effectiveAccountingDate);
  };

  // Mantener actualizada la tasa UF si el usuario cambia la Fecha Contable mientras la cápsula está abierta
  useEffect(() => {
    if (!isOpen || !isUfCapsuleVisible) return;
    const numericMonto = parseFloat(monto);
    if (!monto || isNaN(numericMonto) || numericMonto <= 0) return;
    if (ufQuote?.date === effectiveAccountingDate) return;
    fetchUfForDate(effectiveAccountingDate);
  }, [effectiveAccountingDate, isOpen, isUfCapsuleVisible]);

  const formatUfFourDecimals = (val: number): string =>
    new Intl.NumberFormat('es-CL', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    }).format(val);

  // Handle bank account change and auto-adjust imputation if no longer valid for selected account
  const handleAccountChange = (newAccId: string) => {
    setAccountId(newAccId);
    const newAcc = accounts.find(a => a.id === newAccId);
    const allowedImps = imputationTypes.filter(imp => {
      const matches = movementType === 'ingreso'
        ? (imp.type === 'ingreso' || imp.type === 'ambos')
        : (imp.type === 'egreso' || imp.type === 'ambos');
      return matches && isImputationAvailableForAccount(imp, newAcc);
    });
    if (allowedImps.length > 0 && !allowedImps.some(i => i.id === tipoImputacion)) {
      const favImp = allowedImps.find(i => i.isFavorite);
      setTipoImputacion(favImp ? favImp.id : allowedImps[0].id);
    }
  };

  // Adjust default category and imputation type when movementType changes
  const handleMovementTypeChange = (type: MovementType) => {
    setMovementType(type);

    const currAcc = accounts.find(a => a.id === accountId) || accounts.find(a => a.isFavorite) || accounts[0];

    // Switch imputation type to favorite or appropriate one allowed for this account
    const validImps = imputationTypes.filter(imp => {
      const matches = type === 'ingreso' 
        ? (imp.type === 'ingreso' || imp.type === 'ambos') 
        : (imp.type === 'egreso' || imp.type === 'ambos');
      return matches && isImputationAvailableForAccount(imp, currAcc);
    });
    const favImp = validImps.find(i => i.isFavorite);
    if (favImp) {
      setTipoImputacion(favImp.id);
    } else if (validImps.length > 0) {
      setTipoImputacion(validImps[0].id);
    }

    const validCats = categories.filter(c => 
      type === 'ingreso' ? (c.type === 'ingreso' || c.type === 'ambos') : (c.type === 'egreso' || c.type === 'ambos')
    );
    if (!validCats.some(c => c.name === categoria)) {
      const favCat = validCats.find(c => c.isFavorite);
      if (favCat) {
        setCategoria(favCat.name);
        setSubcategoria(favCat.favoriteSubcategories?.[0] || '');
      } else {
        setCategoria('');
        setSubcategoria('');
      }
    }
  };

  const handleCategoryChange = (catName: string) => {
    setCategoria(catName);
    setSubcategoria('');
  };

  const handleAddSubcatSubmit = () => {
    if (!newSubcatName.trim() || !categoria) return;
    const catObj = categories.find(c => c.name === categoria);
    if (catObj) {
      addSubcategory(catObj.id, newSubcatName.trim());
      setSubcategoria(newSubcatName.trim());
      setNewSubcatName('');
      setShowNewSubcat(false);
    }
  };

  const analyzeReceiptWithVertexAI = async (dataUrl: string, mimeType?: string) => {
    try {
      setIsAnalyzingVertex(true);
      setReceiptError(null);
      setVertexSuccessMsg(null);
      const res = await api.transactions.analyzeReceipt(dataUrl, mimeType);
      const extractedText = res.data?.detalle?.trim();
      if (extractedText) {
        setDetalle(extractedText);
        setVertexSuccessMsg('Detalle de compras extraído con Vertex AI.');
        showSuccess('Detalle libre completado automáticamente desde el comprobante.', 'Lectura Vertex AI');
      }
    } catch (err: any) {
      const msg = err?.message || 'No se pudo leer el comprobante con Vertex AI.';
      setReceiptError(msg);
      showError(msg, 'Error Vertex AI');
    } finally {
      setIsAnalyzingVertex(false);
    }
  };

  const processReceiptFile = async (file: File) => {
    setIsProcessingReceipt(true);
    setReceiptError(null);
    setErrorMsg(null);
    setVertexSuccessMsg(null);

    try {
      const processed = await processComprobanteFile(file);
      setComprobanteUrl(processed.dataUrl);
      setComprobanteNombre(processed.fileName);
    } catch (err: any) {
      const msg = err?.message || 'Error al procesar la foto o archivo de comprobante.';
      setReceiptError(msg);
      setErrorMsg(msg);
      showError(msg, 'Error al cargar comprobante');
    } finally {
      setIsProcessingReceipt(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;

    try {
      await processReceiptFile(file);
    } finally {
      // Importante en móviles: limpiar el input recién DESPUÉS de terminar la lectura asíncrona del blob de cámara
      if (inputEl) {
        inputEl.value = '';
      }
    }
  };

  const handlePasteFromClipboard = async () => {
    if (isProcessingReceipt || isAnalyzingVertex) return;
    setReceiptError(null);

    if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
      const msg = 'Tu navegador no permite leer el portapapeles mediante botón directo. Presiona Ctrl+V (o Cmd+V) directamente en esta ventana para pegar la imagen.';
      setReceiptError(msg);
      showError(msg, 'Portapapeles');
      return;
    }

    try {
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        const imageType = item.types.find(type => type.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          const ext = imageType.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
          const file = new File([blob], `portapapeles_${Date.now()}.${ext}`, { type: imageType });
          await processReceiptFile(file);
          showSuccess('Imagen pegada desde el portapapeles.', 'Comprobante adjunto');
          return;
        }
      }
      const noImgMsg = 'No se encontró ninguna imagen en el portapapeles del sistema. Copia una imagen o captura de pantalla primero.';
      setReceiptError(noImgMsg);
      showError(noImgMsg, 'Sin imagen en portapapeles');
    } catch {
      const msg = 'Permiso denegado o sin imagen en el portapapeles. También puedes presionar Ctrl+V (o Cmd+V) directamente en esta ventana para pegar.';
      setReceiptError(msg);
      showError(msg, 'Portapapeles');
    }
  };

  // Soporte directo para pegar imágenes desde el portapapeles del sistema con Ctrl+V / Cmd+V
  useEffect(() => {
    if (!isOpen) return;

    const handleWindowPaste = async (e: ClipboardEvent) => {
      if (isProcessingReceipt || isAnalyzingVertex) return;
      const clipboardData = e.clipboardData;
      if (!clipboardData) return;

      // 1. Revisar items del portapapeles (capturas de pantalla, imágenes copiadas)
      if (clipboardData.items) {
        for (let i = 0; i < clipboardData.items.length; i++) {
          const item = clipboardData.items[i];
          if (item.type.startsWith('image/') || item.type === 'application/pdf') {
            const blob = item.getAsFile();
            if (blob) {
              e.preventDefault();
              const isPdf = item.type === 'application/pdf';
              const ext = isPdf ? 'pdf' : (item.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png');
              const customName = (!blob.name || blob.name === 'image.png' || blob.name === 'blob')
                ? `portapapeles_${Date.now()}.${ext}`
                : blob.name;
              const file = new File([blob], customName, { type: item.type || blob.type });
              await processReceiptFile(file);
              showSuccess('Imagen pegada desde el portapapeles.', 'Comprobante adjunto');
              return;
            }
          }
        }
      }

      // 2. Fallback para archivos de imagen o PDF copiados directamente desde el explorador del sistema
      if (clipboardData.files && clipboardData.files.length > 0) {
        for (let i = 0; i < clipboardData.files.length; i++) {
          const f = clipboardData.files[i];
          if (isImageFile(f) || f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
            e.preventDefault();
            await processReceiptFile(f);
            showSuccess('Archivo pegado desde el portapapeles.', 'Comprobante adjunto');
            return;
          }
        }
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [isOpen, isProcessingReceipt, isAnalyzingVertex]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessingReceipt || isAnalyzingVertex) {
      return;
    }
    const numMonto = parseFloat(monto);
    if (isNaN(numMonto) || numMonto <= 0) {
      setErrorMsg('Por favor ingresa un monto válido mayor a 0.');
      return;
    }

    if (movementType === 'transferencia') {
      if (!accountId || !destinationAccountId) {
        setErrorMsg('Debes seleccionar cuenta origen y destino.');
        return;
      }
      if (accountId === destinationAccountId) {
        setErrorMsg('La cuenta origen y destino deben ser distintas.');
        return;
      }
    } else if (movementType === 'credito_compra') {
      if (!creditCardId) {
        setErrorMsg('Debes seleccionar una tarjeta de crédito.');
        return;
      }
    } else if (movementType === 'credito_pago') {
      if (!creditCardId || !accountId) {
        setErrorMsg('Debes seleccionar la tarjeta y la cuenta bancaria de origen de los fondos.');
        return;
      }
    } else {
      if (!accountId) {
        setErrorMsg('Debes seleccionar una cuenta bancaria.');
        return;
      }
    }

    const payload = {
      movementType,
      accountId: (movementType !== 'credito_compra') ? accountId : undefined,
      destinationAccountId: movementType === 'transferencia' ? destinationAccountId : undefined,
      creditCardId: (movementType === 'credito_compra' || movementType === 'credito_pago') ? creditCardId : undefined,
      monto: numMonto,
      tipoImputacion: movementType === 'transferencia' ? 'transferencia' : tipoImputacion,
      categoria: (categoria || '').trim(),
      subcategoria: (subcategoria || '').trim(),
      fechaRegistro,
      horaRegistro: horaRegistro ? horaRegistro.trim() : undefined,
      fechaContable: fechaContable || fechaRegistro,
      detalle: detalle.trim(),
      comprobanteUrl,
      comprobanteNombre,
      estado,
      cuotas: movementType === 'credito_compra' && totalCuotas > 1 ? { total: totalCuotas, actual: actualCuota } : undefined,
    };

    if (editTransaction) {
      updateTransaction(editTransaction.id, payload);
    } else {
      addTransaction(payload);
    }

    onClose();
  };

  if (!isOpen) return null;

  const currentCategoryObj = categories.find(c => c.name === categoria);
  const currentAccount = accounts.find(a => a.id === accountId);

  // Favorite helpers
  const favoriteAccounts = accounts.filter(a => a.isFavorite);
  const favoriteCards = creditCards.filter(c => c.isFavorite);

  const validImputations = imputationTypes.filter(imp => {
    const matchesMovement = movementType === 'ingreso'
      ? (imp.type === 'ingreso' || imp.type === 'ambos')
      : (imp.type === 'egreso' || imp.type === 'ambos');
    if (!matchesMovement) return false;

    // If editing existing transaction, preserve its current imputation
    if (editTransaction && editTransaction.tipoImputacion === imp.id) return true;

    // Filter by configured products on selected account
    return isImputationAvailableForAccount(imp, currentAccount);
  });
  const favoriteImputations = validImputations.filter(i => i.isFavorite);

  const validCategories = categories.filter(c => 
    movementType === 'ingreso' ? (c.type === 'ingreso' || c.type === 'ambos') : (c.type === 'egreso' || c.type === 'ambos')
  );
  const favoriteCategories = validCategories.filter(c => c.isFavorite);
  const favoriteSubcategories = currentCategoryObj?.favoriteSubcategories || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div 
        className="relative flex flex-col w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl my-6 max-h-[95vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {editTransaction ? 'Editar Movimiento' : 'Nuevo Registro Contable'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gestión de imputaciones bancarias y tarjetas
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Movement Type Responsive Grid Selector - All 5 types accessible on mobile */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Tipo de Registro
              </label>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                5 tipos disponibles
              </span>
            </div>
            <div className="grid grid-cols-2 min-[460px]:grid-cols-3 sm:grid-cols-5 gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
              <button
                type="button"
                onClick={() => handleMovementTypeChange('egreso')}
                className={`px-2.5 py-2.5 text-xs font-semibold rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                  movementType === 'egreso'
                    ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-500/20'
                    : 'bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60'
                }`}
              >
                <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Gasto Débito</span>
              </button>
              <button
                type="button"
                onClick={() => handleMovementTypeChange('ingreso')}
                className={`px-2.5 py-2.5 text-xs font-semibold rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                  movementType === 'ingreso'
                    ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/20'
                    : 'bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Ingreso</span>
              </button>
              <button
                type="button"
                onClick={() => handleMovementTypeChange('credito_compra')}
                className={`px-2.5 py-2.5 text-xs font-semibold rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                  movementType === 'credito_compra'
                    ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-500/20'
                    : 'bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60'
                }`}
              >
                <CreditCardIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Tarjeta Crédito</span>
              </button>
              <button
                type="button"
                onClick={() => handleMovementTypeChange('credito_pago')}
                className={`px-2.5 py-2.5 text-xs font-semibold rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                  movementType === 'credito_pago'
                    ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-500/20'
                    : 'bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60'
                }`}
              >
                <Wallet className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Pago TC</span>
              </button>
              <button
                type="button"
                onClick={() => handleMovementTypeChange('transferencia')}
                className={`col-span-2 min-[460px]:col-span-1 px-2.5 py-2.5 text-xs font-semibold rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                  movementType === 'transferencia'
                    ? 'bg-sky-600 text-white shadow-sm ring-2 ring-sky-500/20'
                    : 'bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60'
                }`}
              >
                <Repeat className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Transferencia</span>
              </button>
            </div>
          </div>

          {/* Amount input, UF Conversion action & compact Borrador flag */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor={montoInputId}
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Monto ($ CLP) *
                  </label>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                    Separador de miles
                  </span>
                </div>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400"
                  >
                    $
                  </span>
                  <NumericInput
                    id={montoInputId}
                    name="monto"
                    required
                    placeholder="0"
                    value={monto}
                    onChange={(val, numericVal) => {
                      setMonto(val);
                      if (errorMsg) setErrorMsg(null);
                      if (isUfCapsuleVisible && numericVal > 0) {
                        if (ufError) setUfError(null);
                        if (!ufQuote || ufQuote.date !== effectiveAccountingDate) {
                          fetchUfForDate(effectiveAccountingDate);
                        }
                      }
                    }}
                    className="w-full min-h-[44px] pl-8 pr-4 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-base font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Action Button: Conversión UF (referencial) */}
                <button
                  type="button"
                  onClick={handleConvertUf}
                  disabled={isLoadingUf}
                  className="flex-1 sm:flex-initial min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-1.5 disabled:opacity-60 disabled:cursor-wait"
                  title="Calcular valor referencial en UF según la Fecha Contable (Banco Central)"
                >
                  {isLoadingUf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>Conversión UF</span>
                </button>

                {/* Compact Flag: Marcar como Borrador */}
                <label
                  htmlFor={draftCheckboxId}
                  title="Dejar marcado este movimiento como borrador"
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer select-none inline-flex items-center gap-2 transition-colors ${
                    estado === 'borrador'
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700 shadow-2xs'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <input
                    id={draftCheckboxId}
                    name="borrador"
                    type="checkbox"
                    checked={estado === 'borrador'}
                    onChange={e => setEstado(e.target.checked ? 'borrador' : 'vigente')}
                    className="w-[1.15em] aspect-square m-0 cursor-pointer accent-amber-500 rounded focus-visible:outline-2 focus-visible:outline-amber-500 focus-visible:outline-offset-2"
                  />
                  <span>Borrador</span>
                </label>
              </div>
            </div>

            {/* Referential UF Capsule (4 decimals, never modifies CLP amount) */}
            {isUfCapsuleVisible && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-xl px-3.5 py-2.5 border text-xs flex items-center justify-between gap-2.5 animate-in fade-in duration-150 ${
                  ufError
                    ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200'
                    : 'bg-cyan-50/80 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800/70 text-cyan-950 dark:text-cyan-100'
                }`}
              >
                {isLoadingUf ? (
                  <div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-300 font-medium">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>
                      Consultando UF del {formatDateSpanish(effectiveAccountingDate)} en Banco Central...
                    </span>
                  </div>
                ) : ufError ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>{ufError}</span>
                  </div>
                ) : ufQuote ? (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-cyan-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-mono font-extrabold text-sm tabular-nums shadow-2xs">
                      {formatUfFourDecimals((parseFloat(monto) || 0) / ufQuote.ufValue)} UF
                    </span>
                    <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                      1 UF = <strong className="font-mono text-slate-900 dark:text-white">${ufQuote.rawText}</strong>
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Fecha Contable: <strong className="text-slate-700 dark:text-slate-200">{formatDateSpanish(ufQuote.date)}</strong>
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-cyan-100/80 dark:bg-cyan-900/60 text-cyan-800 dark:text-cyan-300">
                      Solo referencial · Banco Central
                    </span>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => setIsUfCapsuleVisible(false)}
                  aria-label="Cerrar referencia UF"
                  title="Ocultar referencia UF"
                  className="p-1 min-w-6 min-h-6 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Account / Card Selectors depending on movementType */}
          {movementType === 'credito_compra' ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tarjeta de Crédito *
                </label>
                {favoriteCards.length > 0 && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5">
                    <Star className="w-2.5 h-2.5 fill-amber-400" /> {favoriteCards.length} {favoriteCards.length === 1 ? 'favorita' : 'favoritas'}
                  </span>
                )}
              </div>

              {/* Favorite cards quick chips */}
              {favoriteCards.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {favoriteCards.map(fav => (
                    <button
                      key={`fav-card-${fav.id}`}
                      type="button"
                      onClick={() => setCreditCardId(fav.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
                        creditCardId === fav.id
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 dark:border-amber-700 shadow-2xs'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-transparent'
                      }`}
                    >
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0" />
                      <span>{fav.bankName} • {fav.cardName}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <select
                    value={creditCardId}
                    onChange={e => setCreditCardId(e.target.value)}
                    className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                  >
                    {creditCards.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.isFavorite ? '⭐ ' : ''}{c.bankName} • {c.cardName} (•••• {c.lastFourDigits}) - Cupo: {formatCurrency(c.totalLimit)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <button
                  type="button"
                  onClick={() => creditCardId && toggleCreditCardFavorite(creditCardId)}
                  title={creditCards.find(c => c.id === creditCardId)?.isFavorite ? 'Quitar tarjeta de favoritos' : 'Marcar tarjeta como favorita'}
                  className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                    creditCards.find(c => c.id === creditCardId)?.isFavorite
                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                      : 'bg-white dark:bg-slate-950 text-slate-400 hover:text-amber-500 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <Star className={`w-4 h-4 ${creditCards.find(c => c.id === creditCardId)?.isFavorite ? 'fill-amber-400' : ''}`} />
                </button>
              </div>
            </div>
          ) : movementType === 'credito_pago' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tarjeta a Pagar *
                  </label>
                  {favoriteCards.length > 0 && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-amber-400" /> Fav
                    </span>
                  )}
                </div>
                {favoriteCards.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 mb-1.5">
                    {favoriteCards.map(fav => (
                      <button
                        key={`fav-pay-card-${fav.id}`}
                        type="button"
                        onClick={() => setCreditCardId(fav.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                          creditCardId === fav.id
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        ⭐ {fav.cardName}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <select
                      value={creditCardId}
                      onChange={e => setCreditCardId(e.target.value)}
                      className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      {creditCards.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.isFavorite ? '⭐ ' : ''}{c.bankName} • {c.cardName} (•••• {c.lastFourDigits})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    onClick={() => creditCardId && toggleCreditCardFavorite(creditCardId)}
                    title="Alternar favorito de tarjeta"
                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                      creditCards.find(c => c.id === creditCardId)?.isFavorite
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                        : 'bg-white dark:bg-slate-950 text-slate-400 hover:text-amber-500 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${creditCards.find(c => c.id === creditCardId)?.isFavorite ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Cuenta Débito Origen *
                  </label>
                  {favoriteAccounts.length > 0 && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-amber-400" /> Fav
                    </span>
                  )}
                </div>
                {favoriteAccounts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 mb-1.5">
                    {favoriteAccounts.map(fav => (
                      <button
                        key={`fav-pay-acc-${fav.id}`}
                        type="button"
                        onClick={() => setAccountId(fav.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                          accountId === fav.id
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        ⭐ {fav.bankName}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <select
                      value={accountId}
                      onChange={e => setAccountId(e.target.value)}
                      className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      {accounts.map(a => (
                        <option key={a.id} value={a.id}>
                          {a.isFavorite ? '⭐ ' : ''}{a.bankName} • {a.accountName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    onClick={() => accountId && toggleAccountFavorite(accountId)}
                    title="Alternar favorito de cuenta"
                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                      accounts.find(a => a.id === accountId)?.isFavorite
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                        : 'bg-white dark:bg-slate-950 text-slate-400 hover:text-amber-500 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${accounts.find(a => a.id === accountId)?.isFavorite ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>
              </div>
            </div>
          ) : movementType === 'transferencia' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Cuenta Origen *
                  </label>
                  {favoriteAccounts.length > 0 && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-amber-400" /> Fav
                    </span>
                  )}
                </div>
                {favoriteAccounts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 mb-1.5">
                    {favoriteAccounts.map(fav => (
                      <button
                        key={`fav-tx-orig-${fav.id}`}
                        type="button"
                        onClick={() => handleAccountChange(fav.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                          accountId === fav.id
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        ⭐ {fav.bankName}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <select
                      value={accountId}
                      onChange={e => handleAccountChange(e.target.value)}
                      className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      {accounts.map(a => (
                        <option key={a.id} value={a.id}>
                          {a.isFavorite ? '⭐ ' : ''}{a.bankName} • {a.accountName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    onClick={() => accountId && toggleAccountFavorite(accountId)}
                    title="Alternar favorito"
                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                      accounts.find(a => a.id === accountId)?.isFavorite
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                        : 'bg-white dark:bg-slate-950 text-slate-400 hover:text-amber-500 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${accounts.find(a => a.id === accountId)?.isFavorite ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Cuenta Destino *
                  </label>
                  {favoriteAccounts.length > 0 && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-amber-400" /> Fav
                    </span>
                  )}
                </div>
                {favoriteAccounts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 mb-1.5">
                    {favoriteAccounts.map(fav => (
                      <button
                        key={`fav-tx-dest-${fav.id}`}
                        type="button"
                        onClick={() => setDestinationAccountId(fav.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                          destinationAccountId === fav.id
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        ⭐ {fav.bankName}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <select
                      value={destinationAccountId}
                      onChange={e => setDestinationAccountId(e.target.value)}
                      className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      {accounts.map(a => (
                        <option key={a.id} value={a.id}>
                          {a.isFavorite ? '⭐ ' : ''}{a.bankName} • {a.accountName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    onClick={() => destinationAccountId && toggleAccountFavorite(destinationAccountId)}
                    title="Alternar favorito"
                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                      accounts.find(a => a.id === destinationAccountId)?.isFavorite
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                        : 'bg-white dark:bg-slate-950 text-slate-400 hover:text-amber-500 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${accounts.find(a => a.id === destinationAccountId)?.isFavorite ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Banco & Cuenta *
                  </label>
                  {favoriteAccounts.length > 0 && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-amber-400" /> {favoriteAccounts.length} {favoriteAccounts.length === 1 ? 'favorito' : 'favoritos'}
                    </span>
                  )}
                </div>

                {/* Favorite accounts quick chips */}
                {favoriteAccounts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {favoriteAccounts.map(fav => (
                      <button
                        key={`fav-acc-${fav.id}`}
                        type="button"
                        onClick={() => handleAccountChange(fav.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
                          accountId === fav.id
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 dark:border-amber-700 shadow-2xs'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-transparent'
                        }`}
                      >
                        <Star className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0" />
                        <span>{fav.bankName}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <select
                      value={accountId}
                      onChange={e => handleAccountChange(e.target.value)}
                      className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      {favoriteAccounts.length > 0 && (
                        <optgroup label="⭐ Cuentas Favoritas">
                          {favoriteAccounts.map(a => (
                            <option key={`fav-opt-${a.id}`} value={a.id}>
                              ⭐ {a.bankName} • {a.accountName}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Todas las Cuentas">
                        {accounts.map(a => (
                          <option key={a.id} value={a.id}>
                            {a.isFavorite ? '⭐ ' : ''}{a.bankName} • {a.accountName} (N° {a.accountNumber})
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    onClick={() => accountId && toggleAccountFavorite(accountId)}
                    title={accounts.find(a => a.id === accountId)?.isFavorite ? 'Quitar banco de favoritos' : 'Marcar banco como favorito'}
                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                      accounts.find(a => a.id === accountId)?.isFavorite
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                        : 'bg-white dark:bg-slate-950 text-slate-400 hover:text-amber-500 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${accounts.find(a => a.id === accountId)?.isFavorite ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <span>Tipo de Imputación *</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      movementType === 'ingreso'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                    }`}>
                      {movementType === 'ingreso' ? 'Ingreso' : 'Egreso Débito'}
                    </span>
                  </label>
                  {favoriteImputations.length > 0 && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-amber-400" /> {favoriteImputations.length} {favoriteImputations.length === 1 ? 'favorita' : 'favoritas'}
                    </span>
                  )}
                </div>

                {/* Favorite Imputations quick chips */}
                {favoriteImputations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {favoriteImputations.map(imp => (
                      <button
                        key={`fav-imp-${imp.id}`}
                        type="button"
                        onClick={() => setTipoImputacion(imp.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
                          tipoImputacion === imp.id
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 dark:border-amber-700 shadow-2xs'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-transparent'
                        }`}
                      >
                        <Star className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0" />
                        <span>{imp.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <select
                      value={tipoImputacion}
                      onChange={e => setTipoImputacion(e.target.value)}
                      className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      {favoriteImputations.length > 0 && (
                        <optgroup label="⭐ Imputaciones Favoritas">
                          {favoriteImputations.map(imp => (
                            <option key={`fav-imp-opt-${imp.id}`} value={imp.id}>
                              ⭐ {imp.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Todas las Imputaciones">
                        {validImputations.map(imp => (
                          <option key={imp.id} value={imp.id}>
                            {imp.isFavorite ? '⭐ ' : ''}{imp.name}
                          </option>
                        ))}
                      </optgroup>
                      {validImputations.length === 0 && (
                        <option value="otro">Otro</option>
                      )}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    onClick={() => tipoImputacion && toggleImputationFavorite(tipoImputacion)}
                    title={imputationTypes.find(i => i.id === tipoImputacion)?.isFavorite ? 'Quitar imputación de favoritos' : 'Marcar tipo de imputación como favorito'}
                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                      imputationTypes.find(i => i.id === tipoImputacion)?.isFavorite
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                        : 'bg-white dark:bg-slate-950 text-slate-400 hover:text-amber-500 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${imputationTypes.find(i => i.id === tipoImputacion)?.isFavorite ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Installments when Credit Card Purchase */}
          {movementType === 'credito_compra' && (
            <div className="p-3 bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-indigo-900 dark:text-indigo-200 mb-1">
                  Cantidad de Cuotas
                </label>
                <div className="relative">
                  <select
                    value={totalCuotas}
                    onChange={e => setTotalCuotas(parseInt(e.target.value, 10))}
                    className="w-full pl-3 pr-9 py-2 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                  >
                    <option value={1}>1 Cuota (Sin cuotas / Directo)</option>
                    <option value={2}>2 Cuotas</option>
                    <option value={3}>3 Cuotas (Sin interés)</option>
                    <option value={6}>6 Cuotas</option>
                    <option value={10}>10 Cuotas</option>
                    <option value={12}>12 Cuotas</option>
                    <option value={24}>24 Cuotas</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-indigo-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-indigo-900 dark:text-indigo-200 mb-1">
                  Cuota Actual
                </label>
                <input
                  type="number"
                  min={1}
                  max={totalCuotas}
                  value={actualCuota}
                  onChange={e => setActualCuota(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {/* DUAL DATES: Fecha Registro y Fecha Contable */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-200/70 dark:border-slate-800/70">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Fechas Contables y Registro</span>
              </span>
              <button
                type="button"
                onClick={() => setFechaContable(fechaRegistro)}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline transition-colors flex items-center gap-1"
                title="Copiar fecha de registro a fecha contable"
              >
                <span>Igualar fechas</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Fecha y Hora de Registro */}
              <div className="bg-white dark:bg-slate-900/80 p-3 rounded-lg border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-slate-100 dark:border-slate-800/60">
                  <div className="min-w-0">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block leading-tight truncate">
                      Fecha y Hora Registro
                    </label>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block leading-tight mt-0.5 truncate">
                      Fecha real de compra / operación
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const today = getTodayStr();
                        setFechaRegistro(today);
                        if (!fechaContable) setFechaContable(today);
                      }}
                      className="px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 bg-slate-100 dark:bg-slate-800 rounded transition-colors"
                      title="Fijar fecha de hoy"
                    >
                      Hoy
                    </button>
                    <button
                      type="button"
                      onClick={() => setHoraRegistro(getCurrentTimeStr())}
                      className="px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 rounded flex items-center gap-1 transition-colors"
                      title="Fijar hora actual"
                    >
                      <Clock className="w-2.5 h-2.5" />
                      <span>Ahora</span>
                    </button>
                  </div>
                </div>

                {/* Date & Time fields: Stacked on small mobile screens to prevent transposition, responsive on tablet/desktop */}
                <div className="grid grid-cols-1 min-[440px]:grid-cols-12 gap-2">
                  <div className="min-[440px]:col-span-7">
                    <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Fecha (Día)
                    </label>
                    <input
                      type="date"
                      required
                      value={fechaRegistro}
                      onChange={e => {
                        setFechaRegistro(e.target.value);
                        if (!fechaContable) setFechaContable(e.target.value);
                      }}
                      className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 h-[38px] block"
                    />
                  </div>
                  <div className="min-[440px]:col-span-5">
                    <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Hora (HH:mm)
                    </label>
                    <input
                      type="time"
                      value={horaRegistro}
                      onChange={e => setHoraRegistro(e.target.value)}
                      className="w-full px-2 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 h-[38px] block"
                      title="Hora de registro (HH:mm)"
                    />
                  </div>
                </div>
              </div>

              {/* Fecha Contable */}
              <div className="bg-white dark:bg-slate-900/80 p-3 rounded-lg border border-slate-200/80 dark:border-slate-800 space-y-2.5 flex flex-col justify-between">
                <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-slate-100 dark:border-slate-800/60">
                  <div className="min-w-0">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block leading-tight truncate">
                      Fecha Contable
                    </label>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block leading-tight mt-0.5 truncate">
                      Aparición en cartola bancaria
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFechaContable(fechaRegistro)}
                    className="px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 bg-slate-100 dark:bg-slate-800 rounded transition-colors shrink-0"
                    title="Copiar fecha de registro"
                  >
                    = Registro
                  </button>
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Fecha en Cartola
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaContable}
                    onChange={e => setFechaContable(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 h-[38px] block"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Categories & Subcategories (if not transfer) */}
          {movementType !== 'transferencia' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Categoría
                  </label>
                  {favoriteCategories.length > 0 && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-amber-400" /> {favoriteCategories.length} {favoriteCategories.length === 1 ? 'favorita' : 'favoritas'}
                    </span>
                  )}
                </div>

                {/* Favorite Categories Quick Chips */}
                {favoriteCategories.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {favoriteCategories.map(favCat => (
                      <button
                        key={`fav-cat-${favCat.id}`}
                        type="button"
                        onClick={() => handleCategoryChange(favCat.name)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
                          categoria === favCat.name
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 dark:border-amber-700 shadow-2xs'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-transparent'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: favCat.color }} />
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500 shrink-0" />
                        <span>{favCat.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <select
                      value={categoria}
                      onChange={e => handleCategoryChange(e.target.value)}
                      className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      <option value="">(Sin categoría / Opcional)</option>
                      {favoriteCategories.length > 0 && (
                        <optgroup label="⭐ Categorías Favoritas">
                          {favoriteCategories.map(c => (
                            <option key={`fav-cat-opt-${c.id}`} value={c.name}>
                              ⭐ {c.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Todas las Categorías">
                        {validCategories.map(c => (
                          <option key={c.id} value={c.name}>
                            {c.isFavorite ? '⭐ ' : ''}{c.name}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    onClick={() => currentCategoryObj && toggleCategoryFavorite(currentCategoryObj.id)}
                    title={currentCategoryObj?.isFavorite ? 'Quitar categoría de favoritas' : 'Marcar categoría como favorita'}
                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                      currentCategoryObj?.isFavorite
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                        : 'bg-white dark:bg-slate-950 text-slate-400 hover:text-amber-500 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${currentCategoryObj?.isFavorite ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Subcategoría
                  </label>
                  <div className="flex items-center gap-2">
                    {favoriteSubcategories.length > 0 && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-0.5">
                        <Star className="w-2.5 h-2.5 fill-amber-400" /> {favoriteSubcategories.length} {favoriteSubcategories.length === 1 ? 'favorita' : 'favoritas'}
                      </span>
                    )}
                    {!showNewSubcat && (
                      <button
                        type="button"
                        onClick={() => setShowNewSubcat(true)}
                        className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
                      >
                        <Plus className="w-3 h-3" />
                        Nueva
                      </button>
                    )}
                  </div>
                </div>

                {/* Favorite Subcategories Quick Chips */}
                {favoriteSubcategories.length > 0 && !showNewSubcat && (
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {favoriteSubcategories.map(subName => (
                      <button
                        key={`fav-sub-${subName}`}
                        type="button"
                        onClick={() => setSubcategoria(subName)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
                          subcategoria === subName
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 dark:border-amber-700 shadow-2xs'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-transparent'
                        }`}
                      >
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500 shrink-0" />
                        <span>{subName}</span>
                      </button>
                    ))}
                  </div>
                )}

                {showNewSubcat ? (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Nombre subcategoría"
                      value={newSubcatName}
                      onChange={e => setNewSubcatName(e.target.value)}
                      className="flex-1 px-3 py-2 bg-white dark:bg-slate-950 border border-indigo-400 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddSubcatSubmit}
                      className="px-2.5 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-medium"
                    >
                      Crear
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewSubcat(false)}
                      className="px-2 py-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <select
                        value={subcategoria}
                        onChange={e => setSubcategoria(e.target.value)}
                        className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                      >
                        <option value="">(Sin subcategoría)</option>
                        {favoriteSubcategories.length > 0 && (
                          <optgroup label="⭐ Subcategorías Favoritas">
                            {favoriteSubcategories.map(s => (
                              <option key={`fav-sub-opt-${s}`} value={s}>
                                ⭐ {s}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {currentCategoryObj && currentCategoryObj.subcategories.length > 0 && (
                          <optgroup label="Todas las Subcategorías">
                            {currentCategoryObj.subcategories.map(s => (
                              <option key={s} value={s}>
                                {favoriteSubcategories.includes(s) ? '⭐ ' : ''}{s}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    {subcategoria && currentCategoryObj && (
                      <button
                        type="button"
                        onClick={() => toggleSubcategoryFavorite(currentCategoryObj.id, subcategoria)}
                        title={favoriteSubcategories.includes(subcategoria) ? 'Quitar subcategoría de favoritas' : 'Marcar subcategoría como favorita'}
                        className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                          favoriteSubcategories.includes(subcategoria)
                            ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500 border-amber-300 dark:border-amber-800'
                            : 'bg-white dark:bg-slate-950 text-slate-400 hover:text-amber-500 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${favoriteSubcategories.includes(subcategoria) ? 'fill-amber-400' : ''}`} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Free Text Detail */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Detalle Libre (Descripción)
              </label>
              {isAnalyzingVertex && (
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 animate-pulse">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Vertex AI leyendo compras...</span>
                </span>
              )}
              {!isAnalyzingVertex && vertexSuccessMsg && (
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>{vertexSuccessMsg}</span>
                </span>
              )}
            </div>
            <textarea
              rows={2}
              placeholder="Ej: Pago de servicios, número de boleta, compra de insumos..."
              value={detalle}
              onChange={e => setDetalle(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Voucher Receipt Upload */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Comprobante (Opcional)
            </label>

            {receiptError && (
              <div className="flex items-center gap-2 p-2.5 text-xs rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{receiptError}</span>
              </div>
            )}

            {/* Inputs ocultos con refs explícitos para máxima compatibilidad en cámaras móviles y galería */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileUpload}
              className="hidden"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf,.pdf"
              onChange={handleFileUpload}
              className="hidden"
            />

            {isProcessingReceipt ? (
              <div className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-indigo-300 dark:border-indigo-700 rounded-xl bg-indigo-50/30 dark:bg-indigo-950/20">
                <Loader2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin mb-1.5" />
                <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                  Procesando y optimizando foto del comprobante...
                </span>
                <span className="text-[10px] text-indigo-600/80 dark:text-indigo-400 mt-0.5">
                  Preparando imagen para persistencia segura
                </span>
              </div>
            ) : comprobanteUrl ? (
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl">
                <div className="flex items-center gap-3 min-w-0">
                  {isPdfReceipt(comprobanteUrl, comprobanteNombre) ? (
                    <div className="w-12 h-12 rounded-lg bg-rose-500/10 dark:bg-rose-500/20 border border-rose-500/20 dark:border-rose-500/30 flex flex-col items-center justify-center shrink-0 text-rose-500 dark:text-rose-400 shadow-sm">
                      <FileText className="w-5 h-5 mb-0.5" />
                      <span className="text-[9px] font-bold tracking-wider uppercase">PDF</span>
                    </div>
                  ) : isLazyReceipt(comprobanteUrl) ? (
                    <div className="w-12 h-12 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex flex-col items-center justify-center shrink-0 text-indigo-500">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-slate-200 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0 border border-slate-300 dark:border-slate-700">
                      <img 
                        src={comprobanteUrl} 
                        alt="Miniatura" 
                        className="w-full h-full object-cover" 
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[200px]" title={comprobanteNombre || 'Comprobante adjunto'}>
                      {comprobanteNombre || (isPdfReceipt(comprobanteUrl, comprobanteNombre) ? 'Documento PDF' : 'Comprobante adjunto')}
                    </p>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                      {isPdfReceipt(comprobanteUrl, comprobanteNombre) ? '✓ Documento PDF listo para guardar' : '✓ Imagen cargada y lista para guardar'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      let urlToAnalyze: string | undefined = comprobanteUrl;
                      if (isLazyReceipt(urlToAnalyze) && editTransaction?.id) {
                        urlToAnalyze = await loadTransactionReceipt(editTransaction.id, editTransaction.fechaContable);
                        if (urlToAnalyze) setComprobanteUrl(urlToAnalyze);
                      }
                      if (urlToAnalyze && !isLazyReceipt(urlToAnalyze)) {
                        analyzeReceiptWithVertexAI(urlToAnalyze);
                      }
                    }}
                    disabled={isAnalyzingVertex}
                    className="p-2 text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg transition-colors disabled:opacity-50"
                    title="Leer compras del comprobante con Vertex AI"
                  >
                    {isAnalyzingVertex ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReceiptPreview(true)}
                    className="p-2 text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg transition-colors"
                    title="Ver comprobante"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setComprobanteUrl(undefined);
                      setComprobanteNombre(undefined);
                      setReceiptError(null);
                      setVertexSuccessMsg(null);
                    }}
                    className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                    title="Eliminar comprobante"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Botón directo para Cámara en móvil */}
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex flex-col items-center justify-center p-3.5 border-2 border-dashed border-indigo-300 dark:border-indigo-800 rounded-xl hover:border-indigo-500 dark:hover:border-indigo-400 cursor-pointer bg-indigo-50/40 dark:bg-indigo-950/20 transition-colors text-center"
                >
                  <Camera className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mb-1" />
                  <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                    Tomar Foto con Cámara
                  </span>
                  <span className="text-[10px] text-indigo-600/80 dark:text-indigo-400 mt-0.5">
                    Compresión automática móvil
                  </span>
                </button>

                {/* Botón para Galería de Imágenes o PDF */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center p-3.5 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:border-indigo-500 dark:hover:border-indigo-400 cursor-pointer bg-slate-50/50 dark:bg-slate-950/20 transition-colors text-center"
                >
                  <Upload className="w-5 h-5 text-slate-500 dark:text-slate-400 mb-1" />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Subir Imagen o PDF
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5">
                    Galería, JPG, PNG o PDF
                  </span>
                </button>

                {/* Botón directo para Pegar Imagen desde el Portapapeles del sistema */}
                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  className="flex flex-col items-center justify-center p-3.5 border-2 border-dashed border-emerald-300 dark:border-emerald-800/80 rounded-xl hover:border-emerald-500 dark:hover:border-emerald-400 cursor-pointer bg-emerald-50/30 dark:bg-emerald-950/20 transition-colors text-center"
                >
                  <ClipboardPaste className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-1" />
                  <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    Pegar Portapapeles
                  </span>
                  <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400 mt-0.5">
                    Clic aquí o presiona Ctrl+V
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Form Actions */}
          <div className="pt-3 pb-[env(safe-area-inset-bottom,0px)] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-w-24 max-w-28 min-h-24 aspect-square p-3 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.98] transition-all inline-flex flex-col items-center justify-center text-center leading-tight"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isProcessingReceipt || isAnalyzingVertex}
              className="min-w-24 max-w-28 min-h-24 aspect-square p-3 text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-indigo-600 rounded-2xl hover:bg-slate-800 dark:hover:bg-indigo-500 active:scale-[0.98] shadow-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed inline-flex flex-col items-center justify-center gap-1.5 text-center leading-tight"
            >
              {(isProcessingReceipt || isAnalyzingVertex) && (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              )}
              <span>
                {isProcessingReceipt
                  ? 'Cargando foto...'
                  : isAnalyzingVertex
                    ? 'Leyendo con Vertex AI...'
                    : editTransaction
                      ? 'Guardar Cambios'
                      : 'Registrar'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Modal de vista previa del comprobante */}
      {showReceiptPreview && comprobanteUrl && (
        <ReceiptViewerModal
          isOpen={showReceiptPreview}
          onClose={() => setShowReceiptPreview(false)}
          imageUrl={comprobanteUrl}
          fileName={comprobanteNombre}
          title="Vista previa del comprobante"
          detail={detalle || 'Comprobante adjunto'}
          amount={monto ? formatCurrency(parseFloat(monto) || 0) : undefined}
          transactionId={editTransaction?.id}
          fechaContable={editTransaction?.fechaContable}
        />
      )}
    </div>
  );
};
