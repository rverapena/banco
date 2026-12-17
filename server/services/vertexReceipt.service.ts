import { GoogleGenAI, Type } from '@google/genai';
import * as XLSX from 'xlsx';
import { GCP_PROJECT_ID } from '../config/bigquery';

const VERTEX_LOCATION = process.env.VERTEX_LOCATION || 'us-central1';
const VERTEX_MODEL = process.env.VERTEX_MODEL || 'gemini-2.5-flash';

const ai = new GoogleGenAI({
  vertexai: true,
  project: GCP_PROJECT_ID,
  location: VERTEX_LOCATION,
});

export interface ReceiptAnalysisResult {
  detalle: string;
}

export interface ExtractedStatementMovement {
  fecha: string; // YYYY-MM-DD
  descripcion: string;
  monto: number; // Siempre positivo en pesos chilenos
  tipo: 'ingreso' | 'egreso';
  numeroOperacion?: string;
  saldoLinea?: number | null;
}

export interface ExtractedStatementSummary {
  bancoDetectado?: string;
  numeroCuenta?: string;
  fechaDesde: string; // YYYY-MM-DD
  fechaHasta: string; // YYYY-MM-DD
  saldoInicial?: number | null;
  totalAbonos?: number | null;
  totalCargos?: number | null;
  saldoFinal?: number | null;
}

export interface BankStatementAnalysisResult {
  resumenCartola: ExtractedStatementSummary;
  movimientos: ExtractedStatementMovement[];
}

export class VertexReceiptService {
  /**
   * Analiza una imagen o PDF de comprobante/boleta mediante Google Cloud Vertex AI (Gemini)
   * y devuelve un texto descriptivo de las compras realizadas listo para el campo Detalle Libre.
   */
  async analyzeReceiptForDetail(dataUrlOrBase64: string, fallbackMimeType = 'image/jpeg'): Promise<ReceiptAnalysisResult> {
    if (!dataUrlOrBase64 || typeof dataUrlOrBase64 !== 'string') {
      throw new Error('No se recibió una imagen o documento válido para analizar.');
    }

    const { mimeType, base64Data } = this.extractMimeAndBase64(dataUrlOrBase64, fallbackMimeType);

    if (!base64Data) {
      throw new Error('El contenido del comprobante está vacío.');
    }

    const prompt = [
      'Eres un asistente contable experto en lectura de boletas, facturas, vouchers de tarjetas y comprobantes de pago o transferencia en Chile.',
      'Lee cuidadosamente la imagen del comprobante adjunto y redacta un texto conciso en español para el campo "Detalle Libre (Descripción)" del movimiento financiero.',
      'Instrucciones obligatorias:',
      '1. Incluye el nombre del comercio/tienda/emisor si aparece y el detalle de los productos, artículos o servicios comprados (con sus cantidades o descripción breve si son legibles).',
      '2. Si aparece número de boleta, factura u operación, inclúyelo brevemente (ej. "Boleta N° 12345").',
      '3. Si es un comprobante de transferencia o pago de servicio, indica destinatario/concepto y glosa.',
      '4. Responde ÚNICAMENTE con el texto plano final listo para pegar en el campo Detalle Libre (máximo 2 a 3 líneas, sin formato Markdown, sin asteriscos, sin comillas iniciales ni saludos).'
    ].join('\n');

    const response = await ai.models.generateContent({
      model: VERTEX_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: prompt,
            },
          ],
        },
      ],
    });

    const extractedText = (response.text || '')
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/\*\*/g, '')
      .trim();

    if (!extractedText) {
      throw new Error('Vertex AI no pudo extraer texto legible desde la imagen.');
    }

    return {
      detalle: extractedText,
    };
  }

  /**
   * Analiza una cartola bancaria en formato MS Excel (.xlsx / .xls), CSV, PDF o Imagen
   * mediante Google Cloud Vertex AI (Gemini) y devuelve el resumen de saldos, el rango de fechas
   * detectado y la lista estructurada de movimientos bancarios.
   */
  async analyzeBankStatement(params: {
    fileBase64: string;
    mimeType?: string;
    fileName?: string;
    bankName?: string;
    accountNumber?: string;
  }): Promise<BankStatementAnalysisResult> {
    const { fileBase64, mimeType: rawMime, fileName = '', bankName = '', accountNumber = '' } = params;

    if (!fileBase64 || typeof fileBase64 !== 'string') {
      throw new Error('No se recibió el archivo de la cartola bancaria para analizar.');
    }

    const { mimeType, base64Data } = this.extractMimeAndBase64(
      fileBase64,
      rawMime || 'application/octet-stream'
    );

    if (!base64Data) {
      throw new Error('El contenido del archivo de la cartola está vacío.');
    }

    const lowerName = fileName.toLowerCase();
    const isExcel =
      lowerName.endsWith('.xlsx') ||
      lowerName.endsWith('.xls') ||
      mimeType.includes('spreadsheetml') ||
      mimeType.includes('ms-excel') ||
      mimeType.includes('excel');

    const isCsvOrText =
      lowerName.endsWith('.csv') ||
      lowerName.endsWith('.txt') ||
      mimeType === 'text/csv' ||
      mimeType === 'text/plain';

    const contextHint = [
      bankName ? `Banco esperado de la cuenta: ${bankName}.` : '',
      accountNumber ? `Número de cuenta esperado: ${accountNumber}.` : '',
      fileName ? `Nombre del archivo subido: ${fileName}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const promptInstructions = [
      'Eres un auditor contable experto en conciliación bancaria de bancos chilenos (Banco de Chile, BCI, Santander, BancoEstado, Itaú, Scotiabank, BICE, Falabella, Security, Consorcio, etc.).',
      contextHint,
      'Tu tarea es leer íntegramente la cartola bancaria adjunta y extraer TODOS los movimientos y los saldos reportados.',
      '',
      'REGLAS CRÍTICAS DE EXTRACCIÓN:',
      '1. FECHAS ("YYYY-MM-DD"): Convierte todas las fechas al formato ISO YYYY-MM-DD.',
      '   - En Chile las cartolas suelen venir en formato DD/MM/YYYY, DD-MM-YYYY o DD/MM (sin año explícito en cada fila, pero con el año en el encabezado de la cartola o nombre del archivo). Si falta el año en la fila, infiérelo del período del encabezado de la cartola o usa el año en curso.',
      '2. RANGO DE REVISIÓN (fechaDesde y fechaHasta):',
      '   - Determina el alcance real de fechas de la cartola.',
      '   - Si el encabezado de la cartola indica un período explícito (ej. "Desde 01/10/2026 Hasta 31/10/2026"), usa esas fechas. De lo contrario, usa la fecha menor (mínima) y la fecha mayor (máxima) entre todos los movimientos extraídos.',
      '3. MONTOS ENTEROS EN CLP:',
      '   - En Chile el punto "." suele ser separador de miles (ej. "$ 1.542.282" o "4.091.691" -> 1542282 y 4091691).',
      '   - Devuelve todos los montos de movimientos como números enteros positivos (sin signo negativo; el sentido lo define el campo "tipo").',
      '4.CLASIFICACIÓN DE TIPO ("ingreso" vs "egreso"):',
      '   - "egreso": Cargos, giros, compras con tarjeta de débito/Redcompra, transferencias emitidas ("Traspaso a...", "TEF a..."), pagos de cuentas/PAC/PAT, pago de tarjeta de crédito, comisiones, impuestos o cheques cobrados (columna Cargos / Cheques / Giros o montos con signo negativo).',
      '   - "ingreso": Abonos, depósitos, transferencias recibidas ("Traspaso de...", "TEF de..."), pago de remuneraciones/sueldo, devoluciones o intereses ganados (columna Abonos / Depósitos o montos positivos de entrada).',
      '5. SALDOS DEL RESUMEN:',
      '   - Extrae saldoInicial, totalAbonos, totalCargos y saldoFinal (o Saldo Disponible / Saldo Contable final reportado en la cartola). Si alguno no aparece explícitamente pero cada fila tiene columna "Saldo", el saldoFinal es el saldo de la fila más reciente cronológicamente.',
      '6. NO OMITAS NINGÚN MOVIMIENTO: Extrae absolutamente todas las filas de movimientos de la cartola, sin resumir ni truncar.'
    ].join('\n');

    const parts: any[] = [];

    if (isExcel) {
      const spreadsheetText = this.convertExcelBase64ToText(base64Data);
      parts.push({
        text: `${promptInstructions}\n\nCONTENIDO EXTRAÍDO DEL ARCHIVO EXCEL DE LA CARTOLA BANCARIA:\n${spreadsheetText}`,
      });
    } else if (isCsvOrText) {
      const textContent = Buffer.from(base64Data, 'base64').toString('utf-8');
      parts.push({
        text: `${promptInstructions}\n\nCONTENIDO DEL ARCHIVO CSV/TXT DE LA CARTOLA BANCARIA:\n${textContent}`,
      });
    } else {
      // PDF o Imagen multimodal
      parts.push({
        inlineData: {
          mimeType: mimeType === 'application/octet-stream' ? 'application/pdf' : mimeType,
          data: base64Data,
        },
      });
      parts.push({
        text: promptInstructions,
      });
    }

    const response = await ai.models.generateContent({
      model: VERTEX_MODEL,
      contents: [
        {
          role: 'user',
          parts,
        },
      ],
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            resumenCartola: {
              type: Type.OBJECT,
              properties: {
                bancoDetectado: { type: Type.STRING, nullable: true },
                numeroCuenta: { type: Type.STRING, nullable: true },
                fechaDesde: { type: Type.STRING, description: 'Fecha inicio de la cartola en formato YYYY-MM-DD' },
                fechaHasta: { type: Type.STRING, description: 'Fecha fin de la cartola en formato YYYY-MM-DD' },
                saldoInicial: { type: Type.NUMBER, nullable: true },
                totalAbonos: { type: Type.NUMBER, nullable: true },
                totalCargos: { type: Type.NUMBER, nullable: true },
                saldoFinal: { type: Type.NUMBER, nullable: true },
              },
              required: ['fechaDesde', 'fechaHasta'],
            },
            movimientos: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  fecha: { type: Type.STRING, description: 'Fecha del movimiento en formato YYYY-MM-DD' },
                  descripcion: { type: Type.STRING, description: 'Glosa o detalle del movimiento en la cartola' },
                  monto: { type: Type.NUMBER, description: 'Monto entero positivo del movimiento en CLP' },
                  tipo: { type: Type.STRING, enum: ['ingreso', 'egreso'] },
                  numeroOperacion: { type: Type.STRING, nullable: true },
                  saldoLinea: { type: Type.NUMBER, nullable: true },
                },
                required: ['fecha', 'descripcion', 'monto', 'tipo'],
              },
            },
          },
          required: ['resumenCartola', 'movimientos'],
        },
      },
    });

    const rawText = (response.text || '').trim();
    if (!rawText) {
      throw new Error('Vertex AI no devolvió resultados al analizar la cartola bancaria.');
    }

    let parsed: BankStatementAnalysisResult;
    try {
      const cleanJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
      parsed = JSON.parse(cleanJson);
    } catch (err) {
      console.error('[VertexReceiptService] Error parseando JSON de cartola:', rawText.slice(0, 400));
      throw new Error('No se pudo estructurar la respuesta de Vertex AI para la cartola subida.');
    }

    // Normalizar movimientos y fechas
    const normalizedMovements: ExtractedStatementMovement[] = (parsed.movimientos || [])
      .filter(m => m && Number(m.monto) > 0)
      .map((m): ExtractedStatementMovement => ({
        fecha: this.normalizeIsoDate(m.fecha),
        descripcion: String(m.descripcion || 'Movimiento Cartola').trim(),
        monto: Math.round(Math.abs(Number(m.monto) || 0)),
        tipo: m.tipo === 'ingreso' ? 'ingreso' : 'egreso',
        numeroOperacion: m.numeroOperacion ? String(m.numeroOperacion).trim() : undefined,
        saldoLinea:
          m.saldoLinea !== undefined && m.saldoLinea !== null && !Number.isNaN(Number(m.saldoLinea))
            ? Math.round(Number(m.saldoLinea))
            : null,
      }))
      .filter(m => /^\d{4}-\d{2}-\d{2}$/.test(m.fecha));

    // Calcular rango real garantizado considerando tanto encabezado como fechas de los movimientos
    const validDates = normalizedMovements.map(m => m.fecha).sort();
    const rawDesde = this.normalizeIsoDate(parsed.resumenCartola?.fechaDesde);
    const rawHasta = this.normalizeIsoDate(parsed.resumenCartola?.fechaHasta);

    const minMovDate = validDates[0] || '';
    const maxMovDate = validDates[validDates.length - 1] || '';

    let fechaDesde = /^\d{4}-\d{2}-\d{2}$/.test(rawDesde) ? rawDesde : minMovDate;
    let fechaHasta = /^\d{4}-\d{2}-\d{2}$/.test(rawHasta) ? rawHasta : maxMovDate;

    // Si hay movimientos fuera del encabezado reportado, expandir el rango para cubrir todos los movimientos de la cartola
    if (minMovDate && (!fechaDesde || minMovDate < fechaDesde)) {
      fechaDesde = minMovDate;
    }
    if (maxMovDate && (!fechaHasta || maxMovDate > fechaHasta)) {
      fechaHasta = maxMovDate;
    }

    const sumIngresos = normalizedMovements
      .filter(m => m.tipo === 'ingreso')
      .reduce((acc, m) => acc + m.monto, 0);
    const sumEgresos = normalizedMovements
      .filter(m => m.tipo === 'egreso')
      .reduce((acc, m) => acc + m.monto, 0);

    const resumen: ExtractedStatementSummary = {
      bancoDetectado: parsed.resumenCartola?.bancoDetectado || bankName || undefined,
      numeroCuenta: parsed.resumenCartola?.numeroCuenta || accountNumber || undefined,
      fechaDesde,
      fechaHasta,
      saldoInicial:
        parsed.resumenCartola?.saldoInicial !== undefined && parsed.resumenCartola?.saldoInicial !== null
          ? Math.round(Number(parsed.resumenCartola.saldoInicial))
          : null,
      totalAbonos:
        parsed.resumenCartola?.totalAbonos !== undefined && parsed.resumenCartola?.totalAbonos !== null
          ? Math.round(Math.abs(Number(parsed.resumenCartola.totalAbonos)))
          : sumIngresos,
      totalCargos:
        parsed.resumenCartola?.totalCargos !== undefined && parsed.resumenCartola?.totalCargos !== null
          ? Math.round(Math.abs(Number(parsed.resumenCartola.totalCargos)))
          : sumEgresos,
      saldoFinal:
        parsed.resumenCartola?.saldoFinal !== undefined && parsed.resumenCartola?.saldoFinal !== null
          ? Math.round(Number(parsed.resumenCartola.saldoFinal))
          : null,
    };

    return {
      resumenCartola: resumen,
      movimientos: normalizedMovements,
    };
  }

  private extractMimeAndBase64(dataUrlOrBase64: string, fallbackMimeType: string): { mimeType: string; base64Data: string } {
    let mimeType = fallbackMimeType;
    let base64Data = dataUrlOrBase64.trim();

    const dataUrlMatch = base64Data.match(/^data:([^;]+);base64,(.+)$/s);
    if (dataUrlMatch) {
      mimeType = dataUrlMatch[1] || fallbackMimeType;
      base64Data = dataUrlMatch[2];
    } else if (base64Data.includes(';base64,')) {
      const parts = base64Data.split(';base64,');
      mimeType = parts[0].replace(/^data:/i, '') || fallbackMimeType;
      base64Data = parts[1];
    }

    base64Data = base64Data.replace(/\s+/g, '');
    return { mimeType, base64Data };
  }

  /**
   * Lee un archivo Excel (.xlsx / .xls) desde Base64 y convierte todas sus hojas a texto tabular estructurado
   */
  private convertExcelBase64ToText(base64Data: string): string {
    try {
      const buffer = Buffer.from(base64Data, 'base64');
      const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true, raw: false });
      const sections: string[] = [];

      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json<any[]>(sheet, {
          header: 1,
          defval: '',
          blankrows: false,
        });
        if (!rows || rows.length === 0) continue;

        const formattedRows = rows
          .map((row, idx) => {
            const cells = (Array.isArray(row) ? row : []).map(cell => {
              if (cell instanceof Date) {
                return cell.toISOString().split('T')[0];
              }
              return String(cell ?? '').replace(/\r?\n/g, ' ').trim();
            });
            // Omitir filas completamente vacías
            if (cells.every(c => c === '')) return '';
            return `Fila ${idx + 1}: ${cells.join(' | ')}`;
          })
          .filter(Boolean);

        if (formattedRows.length > 0) {
          sections.push(`=== HOJA EXCEL: "${sheetName}" ===\n${formattedRows.join('\n')}`);
        }
      }

      if (sections.length === 0) {
        throw new Error('El archivo Excel no contiene hojas o filas con datos legibles.');
      }

      return sections.join('\n\n');
    } catch (err: any) {
      throw new Error(`Error al leer el archivo Excel (.xlsx/.xls): ${err?.message || 'Formato inválido'}`);
    }
  }

  private normalizeIsoDate(dateStr?: string | null): string {
    if (!dateStr) return '';
    const clean = String(dateStr).trim().split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      return clean;
    }
    // Soporte fallback si viniera DD-MM-YYYY o DD/MM/YYYY
    const dmy = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmy) {
      const [, d, m, y] = dmy;
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
    return clean;
  }
}

export const vertexReceiptService = new VertexReceiptService();
