import React, { useState, useEffect, useMemo } from 'react';
import { X, Download, ZoomIn, ZoomOut, FileText, ExternalLink, Loader2 } from 'lucide-react';
import { isPdfReceipt, base64ToBlobUrl, isLazyReceipt } from '../../utils/fileUtils';
import { useFinance } from '../../context/FinanceContext';

interface ReceiptViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl?: string;
  fileName?: string;
  title?: string;
  detail?: string;
  amount?: string;
  transactionId?: string;
  fechaContable?: string;
}

export const ReceiptViewerModal: React.FC<ReceiptViewerModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  fileName,
  title = 'Comprobante de Movimiento',
  detail,
  amount,
  transactionId,
  fechaContable,
}) => {
  const { loadTransactionReceipt } = useFinance();
  const [zoom, setZoom] = useState(1);
  const [fetchedUrl, setFetchedUrl] = useState<string | undefined>(undefined);
  const [isLoadingReceipt, setIsLoadingReceipt] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setFetchedUrl(undefined);
      setIsLoadingReceipt(false);
      return;
    }

    if (isLazyReceipt(imageUrl) && transactionId) {
      let active = true;
      setIsLoadingReceipt(true);
      loadTransactionReceipt(transactionId, fechaContable)
        .then((realUrl) => {
          if (active && realUrl) {
            setFetchedUrl(realUrl);
          }
        })
        .finally(() => {
          if (active) setIsLoadingReceipt(false);
        });
      return () => {
        active = false;
      };
    } else {
      setFetchedUrl(undefined);
      setIsLoadingReceipt(false);
    }
  }, [isOpen, imageUrl, transactionId, fechaContable, loadTransactionReceipt]);

  const effectiveUrl = isLazyReceipt(imageUrl) ? fetchedUrl : imageUrl;
  const isPdf = isPdfReceipt(effectiveUrl, fileName);

  const blobUrl = useMemo(() => {
    if (!effectiveUrl) return null;
    if (effectiveUrl.startsWith('data:')) {
      return base64ToBlobUrl(effectiveUrl, isPdf ? 'application/pdf' : undefined);
    }
    return effectiveUrl;
  }, [effectiveUrl, isPdf]);

  // Limpiar Blob URL al desmontar o cambiar
  useEffect(() => {
    return () => {
      if (blobUrl && blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [blobUrl]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!effectiveUrl) return;
    const link = document.createElement('a');
    link.href = blobUrl || effectiveUrl;
    const defaultExt = isPdf ? 'pdf' : 'png';
    link.download = fileName || `comprobante-${Date.now()}.${defaultExt}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="relative flex flex-col w-full max-w-3xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0 mr-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 truncate">
              <FileText className="w-5 h-5 text-indigo-500 shrink-0" />
              <span className="truncate">{title}</span>
            </h3>
            {(detail || fileName) && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-md">
                {detail ? `${detail} ` : ''}{amount ? `· ${amount} ` : ''}{fileName ? `(${fileName})` : ''}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!isPdf && (
              <>
                <button
                  onClick={() => setZoom(z => Math.max(0.75, z - 0.25))}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Reducir zoom"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setZoom(z => Math.min(2.5, z + 0.25))}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Aumentar zoom"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </>
            )}
            {blobUrl && isPdf && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Abrir en pestaña nueva"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            {effectiveUrl && (
              <button
                onClick={handleDownload}
                className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Descargar comprobante"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100 dark:bg-slate-950/60 min-h-[360px]">
          {isLoadingReceipt ? (
            <div className="text-center py-12 text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2.5">
              <Loader2 className="w-8 h-8 text-indigo-600 dark:text-indigo-400 animate-spin" />
              <p className="text-xs font-semibold">Cargando comprobante digital...</p>
            </div>
          ) : effectiveUrl ? (
            isPdf ? (
              <div className="w-full h-[65vh] flex flex-col gap-2">
                <iframe
                  src={`${blobUrl || effectiveUrl}#view=FitH`}
                  title={fileName || title}
                  className="w-full flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white shadow-inner"
                />
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">
                    Si tu navegador/PWA no muestra la vista previa integrada, ábrelo o descárgalo directamente:
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {blobUrl && (
                      <a
                        href={blobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Abrir PDF
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Descargar
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div 
                className="transition-transform duration-150 origin-center max-w-full"
                style={{ transform: `scale(${zoom})` }}
              >
                <img
                  src={effectiveUrl}
                  alt="Comprobante digital"
                  className="max-h-[60vh] w-auto rounded-lg shadow-md border border-slate-200 dark:border-slate-800 object-contain mx-auto"
                  referrerPolicy="no-referrer"
                />
              </div>
            )
          ) : (
            <div className="text-center py-12 text-slate-400 dark:text-slate-500">
              <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No hay comprobante adjunto para este movimiento.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span>{isPdf ? 'Documento PDF' : `Zoom: ${Math.round(zoom * 100)}%`}</span>
            {fileName && (
              <span className="hidden sm:inline-block text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate max-w-[240px]">
                · {fileName}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
