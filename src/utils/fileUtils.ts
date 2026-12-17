/**
 * Utilidades para manejo, validación, compresión automática (cámara móvil) y visualización de comprobantes
 */

export const MAX_COMPROBANTE_SIZE_KB = 1024;
export const MAX_COMPROBANTE_SIZE_BYTES = MAX_COMPROBANTE_SIZE_KB * 1024; // 1 MB (1024 KB) para persistencia final
export const MAX_RAW_CAMERA_IMAGE_BYTES = 25 * 1024 * 1024; // Hasta 25 MB de entrada desde cámara móvil (se comprime automáticamente)
export const LAZY_RECEIPT_MARKER = '__LAZY_RECEIPT__';
export const isLazyReceipt = (url?: string): boolean => url === LAZY_RECEIPT_MARKER;

/**
 * Detecta si una URL o nombre de archivo corresponde a un PDF
 */
export const isPdfReceipt = (url?: string, fileName?: string): boolean => {
  if (url) {
    const lowerUrl = url.toLowerCase();
    if (
      lowerUrl.startsWith('data:application/pdf') ||
      lowerUrl.startsWith('data:application/x-pdf') ||
      lowerUrl.includes('application/pdf') ||
      /\.pdf($|[?#])/i.test(lowerUrl)
    ) {
      return true;
    }
  }
  if (fileName) {
    const lowerName = fileName.toLowerCase();
    if (lowerName.endsWith('.pdf')) {
      return true;
    }
  }
  return false;
};

/**
 * Detecta si un File corresponde a una imagen (incluyendo capturas directas de cámara móvil con MIME vacío o HEIC)
 */
export const isImageFile = (file: File): boolean => {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) return true;
  const name = (file.name || '').toLowerCase();
  if (/\.(jpg|jpeg|png|webp|gif|bmp|heic|heif)$/i.test(name)) return true;
  // En algunos navegadores móviles al tomar foto directa el file.type viene vacío si no es PDF
  if (!mime && !name.endsWith('.pdf')) return true;
  return false;
};

/**
 * Valida tipo y tamaño de archivo para comprobantes.
 * Nota: Las fotos tomadas con cámara móvil (que suelen pesar 3MB–12MB) son aceptadas hasta 25MB
 * porque se comprimen automáticamente en el cliente antes de guardarse.
 */
export const validateComprobanteFile = (file: File): { valid: boolean; error?: string } => {
  const isPdf = file.type === 'application/pdf' || (file.name || '').toLowerCase().endsWith('.pdf');
  const isImage = !isPdf && isImageFile(file);

  if (!isImage && !isPdf) {
    return {
      valid: false,
      error: 'Formato no permitido. Solo se permiten fotos/imágenes (JPG, PNG, WebP, HEIC) o archivos PDF.',
    };
  }

  if (isPdf && file.size > MAX_COMPROBANTE_SIZE_BYTES) {
    const currentKb = Math.round(file.size / 1024);
    return {
      valid: false,
      error: `El archivo PDF supera el tamaño máximo permitido de ${MAX_COMPROBANTE_SIZE_KB} KB (1MB). Peso actual: ${currentKb} KB.`,
    };
  }

  if (isImage && file.size > MAX_RAW_CAMERA_IMAGE_BYTES) {
    const currentMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `La imagen es demasiado grande (${currentMb} MB). El máximo permitido es 25 MB.`,
    };
  }

  return { valid: true };
};

/**
 * Lee un File como Data URL (Base64)
 */
export const readFileAsDataUrl = (file: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (typeof result === 'string' && result.length > 0) {
        resolve(result);
      } else {
        reject(new Error('No se pudo leer el contenido del archivo.'));
      }
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo desde el dispositivo.'));
    reader.readAsDataURL(file);
  });
};

/**
 * Estima el peso en bytes de un Data URL Base64
 */
const estimateDataUrlBytes = (dataUrl: string): number => {
  const base64Part = dataUrl.split(';base64,')[1] || '';
  return Math.ceil((base64Part.length * 3) / 4);
};

/**
 * Comprime y redimensiona una imagen (especialmente fotos tomadas directamente desde la cámara móvil)
 * para garantizar que cargue rápido, pese menos de 1024 KB y sea 100% compatible con BigQuery y Vertex AI.
 */
export const compressImageFile = async (
  file: File,
  maxDimension = 1600
): Promise<{ dataUrl: string; fileName: string; mimeType: string }> => {
  const rawName = (file.name || '').trim() || `camara_${Date.now()}.jpg`;
  const normalizedJpgName = rawName.replace(/\.(png|webp|heic|heif|bmp|jpeg|jpg)$/i, '') + '.jpg';

  // Intentar decodificar mediante createImageBitmap o HTMLImageElement con ObjectURL
  let width = 0;
  let height = 0;
  let drawSource: CanvasImageSource | null = null;
  let objectUrlToRevoke: string | null = null;
  let bitmapToClose: ImageBitmap | null = null;

  try {
    if (typeof createImageBitmap === 'function') {
      try {
        bitmapToClose = await createImageBitmap(file);
        width = bitmapToClose.width;
        height = bitmapToClose.height;
        drawSource = bitmapToClose;
      } catch {
        // Fallback a HTMLImageElement si createImageBitmap falla en algún navegador móvil
      }
    }

    if (!drawSource) {
      objectUrlToRevoke = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const imageEl = new Image();
        imageEl.onload = () => resolve(imageEl);
        imageEl.onerror = () => reject(new Error('No se pudo decodificar la imagen capturada.'));
        imageEl.src = objectUrlToRevoke!;
      });
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      drawSource = img;
    }

    // Si la imagen ya es pequeña (< 650 KB) y es JPEG/PNG/WebP estándar y dimensiones moderadas, podemos usarla directo
    const isStandardWebImage = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type || '');
    if (
      isStandardWebImage &&
      file.size <= 650 * 1024 &&
      width > 0 &&
      height > 0 &&
      Math.max(width, height) <= maxDimension
    ) {
      const directDataUrl = await readFileAsDataUrl(file);
      if (estimateDataUrlBytes(directDataUrl) <= MAX_COMPROBANTE_SIZE_BYTES) {
        return {
          dataUrl: directDataUrl,
          fileName: rawName,
          mimeType: file.type || 'image/jpeg',
        };
      }
    }

    // Calcular dimensiones escaladas manteniendo proporción
    let targetW = width || 1200;
    let targetH = height || 1600;
    if (targetW > maxDimension || targetH > maxDimension) {
      if (targetW >= targetH) {
        targetH = Math.round((targetH * maxDimension) / targetW);
        targetW = maxDimension;
      } else {
        targetW = Math.round((targetW * maxDimension) / targetH);
        targetH = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el procesador gráfico para comprimir la foto.');
    }

    // Fondo blanco para transparencias al convertir a JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(drawSource, 0, 0, targetW, targetH);

    // Probar calidades decrecientes hasta asegurar < 900 KB
    const qualities = [0.82, 0.72, 0.60, 0.48];
    let finalDataUrl = '';
    for (const q of qualities) {
      finalDataUrl = canvas.toDataURL('image/jpeg', q);
      if (estimateDataUrlBytes(finalDataUrl) <= 900 * 1024) {
        break;
      }
    }

    // Si aún supera el límite (ej. resolución extrema), reducir dimensiones a 1100px
    if (estimateDataUrlBytes(finalDataUrl) > MAX_COMPROBANTE_SIZE_BYTES) {
      const smallerW = Math.round(targetW * 0.7);
      const smallerH = Math.round(targetH * 0.7);
      canvas.width = smallerW;
      canvas.height = smallerH;
      const ctx2 = canvas.getContext('2d');
      if (ctx2) {
        ctx2.fillStyle = '#FFFFFF';
        ctx2.fillRect(0, 0, smallerW, smallerH);
        ctx2.drawImage(drawSource, 0, 0, smallerW, smallerH);
        finalDataUrl = canvas.toDataURL('image/jpeg', 0.65);
      }
    }

    return {
      dataUrl: finalDataUrl,
      fileName: normalizedJpgName,
      mimeType: 'image/jpeg',
    };
  } catch (err) {
    // Fallback final: si el archivo pesa menos de 1024 KB, leer directo con FileReader
    if (file.size <= MAX_COMPROBANTE_SIZE_BYTES) {
      const fallbackDataUrl = await readFileAsDataUrl(file);
      return {
        dataUrl: fallbackDataUrl,
        fileName: rawName,
        mimeType: file.type || 'image/jpeg',
      };
    }
    throw err;
  } finally {
    if (bitmapToClose && typeof bitmapToClose.close === 'function') {
      try {
        bitmapToClose.close();
      } catch {}
    }
    if (objectUrlToRevoke) {
      try {
        URL.revokeObjectURL(objectUrlToRevoke);
      } catch {}
    }
  }
};

/**
 * Procesa cualquier archivo de comprobante (Foto de cámara móvil, imagen de galería o PDF)
 * devolviendo su Data URL optimizado y listo para persistir.
 */
export const processComprobanteFile = async (
  file: File
): Promise<{ dataUrl: string; fileName: string; mimeType: string }> => {
  const validation = validateComprobanteFile(file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Archivo de comprobante no válido.');
  }

  const isPdf = file.type === 'application/pdf' || (file.name || '').toLowerCase().endsWith('.pdf');
  if (isPdf) {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl,
      fileName: file.name || `documento_${Date.now()}.pdf`,
      mimeType: 'application/pdf',
    };
  }

  return compressImageFile(file);
};

/**
 * Convierte un Data URL (base64) a un Blob URL seguro para visualización en iframes u objects
 */
export const base64ToBlobUrl = (dataUrl: string, forceMimeType?: string): string => {
  try {
    const parts = dataUrl.split(';base64,');
    if (parts.length < 2) return dataUrl;
    const rawType = parts[0].replace('data:', '').trim();
    const contentType = forceMimeType || (rawType === 'application/x-pdf' || rawType === 'application/octet-stream' ? 'application/pdf' : rawType) || 'application/pdf';
    const byteCharacters = atob(parts[1]);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: contentType });
    return URL.createObjectURL(blob);
  } catch (err) {
    console.error('Error al generar Blob URL:', err);
    return dataUrl;
  }
};
