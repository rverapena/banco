export const BCENTRAL_DAILY_URL =
  'https://si3.bcentral.cl/indicadoressiete/secure/indicadoresdiarios.aspx';

export interface UfIndicatorResult {
  date: string; // YYYY-MM-DD
  ufValue: number;
  rawText: string;
  sourceUrl: string;
  fromCache: boolean;
}

interface CacheEntry {
  ufValue: number;
  rawText: string;
  cachedAt: number;
}

const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 horas
const MAX_CACHE_ENTRIES = 500;
const FETCH_TIMEOUT_MS = 10000;

const MONTH_MAP: Record<string, number> = {
  ene: 1,
  jan: 1,
  feb: 2,
  mar: 3,
  abr: 4,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dic: 12,
  dec: 12,
};

function parseTxtDateToIso(txtDate: string | undefined): string | null {
  if (!txtDate) return null;
  // Ejemplos: "30 Nov 2026", "01 Ene. 2026", "30-11-2026"
  const trimmed = txtDate.trim();
  const dashMatch = trimmed.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dashMatch) {
    const dd = dashMatch[1].padStart(2, '0');
    const mm = dashMatch[2].padStart(2, '0');
    return `${dashMatch[3]}-${mm}-${dd}`;
  }

  const parts = trimmed.replace(/\./g, '').split(/\s+/);
  if (parts.length === 3) {
    const dayNum = parseInt(parts[0], 10);
    const monthNum = MONTH_MAP[parts[1].toLowerCase()];
    const yearNum = parseInt(parts[2], 10);
    if (dayNum >= 1 && dayNum <= 31 && monthNum && yearNum >= 1970) {
      return `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    }
  }
  return null;
}

function extractUfRawText(html: string): string | null {
  const match = html.match(/id="lblValor1_1"[^>]*>([^<]*)</i);
  if (!match) return null;
  return match[1].replace(/&nbsp;/gi, '').trim();
}

function parseChileanDecimal(raw: string): number | null {
  if (!raw || raw.toUpperCase() === 'ND') return null;
  const normalized = raw.replace(/\./g, '').replace(',', '.').trim();
  const num = Number(normalized);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function formatDateDisplay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}-${m}-${y}`;
}

export class IndicatorsService {
  private ufCache = new Map<string, CacheEntry>();

  async getUfByDate(dateIso: string): Promise<UfIndicatorResult> {
    const cleanDate = (dateIso || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      const err: any = new Error('Formato de fecha inválido. Se esperaba YYYY-MM-DD.');
      err.statusCode = 400;
      throw err;
    }

    const [yearStr, monthStr, dayStr] = cleanDate.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const day = parseInt(dayStr, 10);

    // Verificar caché en memoria
    const cached = this.ufCache.get(cleanDate);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      return {
        date: cleanDate,
        ufValue: cached.ufValue,
        rawText: cached.rawText,
        sourceUrl: BCENTRAL_DAILY_URL,
        fromCache: true,
      };
    }

    const commonHeaders: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (compatible; GA_Finan/1.0)',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'es-CL,es;q=0.9',
    };

    let initialRes: Response;
    try {
      initialRes = await fetch(BCENTRAL_DAILY_URL, {
        headers: commonHeaders,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch (fetchErr: any) {
      const err: any = new Error('No fue posible conectar con el portal del Banco Central de Chile.');
      err.statusCode = 502;
      throw err;
    }

    if (!initialRes.ok) {
      const err: any = new Error(`El portal del Banco Central respondió HTTP ${initialRes.status}.`);
      err.statusCode = 502;
      throw err;
    }

    const initialHtml = await initialRes.text();
    const initialTxtDate = initialHtml.match(/id="txtDate"[^>]*value="([^"]+)"/i)?.[1];
    const initialIsoDate = parseTxtDateToIso(initialTxtDate);

    // También guardar en caché la fecha por defecto que ya vino en el GET inicial
    if (initialIsoDate) {
      const initialRaw = extractUfRawText(initialHtml);
      const initialVal = initialRaw ? parseChileanDecimal(initialRaw) : null;
      if (initialRaw && initialVal) {
        this.saveToCache(initialIsoDate, initialVal, initialRaw);
      }
    }

    // Si la fecha solicitada es justamente la que ya entregó el GET inicial, evitamos el POST
    if (initialIsoDate === cleanDate) {
      const entry = this.ufCache.get(cleanDate);
      if (entry) {
        return {
          date: cleanDate,
          ufValue: entry.ufValue,
          rawText: entry.rawText,
          sourceUrl: BCENTRAL_DAILY_URL,
          fromCache: false,
        };
      }
    }

    // Realizar POST ASP.NET WebForms hacia el control calendario para la fecha contable específica
    const setCookies = (initialRes.headers as any).getSetCookie?.() as string[] | undefined;
    const cookieHeader = Array.isArray(setCookies)
      ? setCookies.map(c => c.split(';')[0]).join('; ')
      : initialRes.headers.get('set-cookie')?.split(';')[0] || '';

    const viewState = initialHtml.match(/id="__VIEWSTATE"[^>]*value="([^"]*)"/i)?.[1] ?? '';
    const viewStateGen = initialHtml.match(/id="__VIEWSTATEGENERATOR"[^>]*value="([^"]*)"/i)?.[1] ?? '';
    const eventValidation = initialHtml.match(/id="__EVENTVALIDATION"[^>]*value="([^"]*)"/i)?.[1] ?? '';

    const postParams = new URLSearchParams({
      __EVENTTARGET: 'calendario',
      __EVENTARGUMENT: '',
      __VIEWSTATE: viewState,
      __VIEWSTATEGENERATOR: viewStateGen,
      __EVENTVALIDATION: eventValidation,
      h_calendario: `${year}.${month}.${day};${year}.${month}.1`,
      sd_calendario: `${year}.${month}.${day}`,
      txtDate: `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`,
    });

    let postRes: Response;
    try {
      postRes = await fetch(BCENTRAL_DAILY_URL, {
        method: 'POST',
        headers: {
          ...commonHeaders,
          'Content-Type': 'application/x-www-form-urlencoded',
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
        body: postParams.toString(),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch {
      const err: any = new Error('Tiempo de espera agotado al consultar la fecha en Banco Central.');
      err.statusCode = 502;
      throw err;
    }

    if (!postRes.ok) {
      const err: any = new Error(`Error al consultar fecha en Banco Central (HTTP ${postRes.status}).`);
      err.statusCode = 502;
      throw err;
    }

    const postHtml = await postRes.text();
    const rawText = extractUfRawText(postHtml);
    const ufValue = rawText ? parseChileanDecimal(rawText) : null;

    if (!rawText || !ufValue) {
      const err: any = new Error(
        `El Banco Central no dispone de valor UF publicado para la fecha contable ${formatDateDisplay(cleanDate)}.`
      );
      err.statusCode = 404;
      throw err;
    }

    this.saveToCache(cleanDate, ufValue, rawText);

    return {
      date: cleanDate,
      ufValue,
      rawText,
      sourceUrl: BCENTRAL_DAILY_URL,
      fromCache: false,
    };
  }

  private saveToCache(dateIso: string, ufValue: number, rawText: string) {
    if (this.ufCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.ufCache.keys().next().value;
      if (oldestKey) this.ufCache.delete(oldestKey);
    }
    this.ufCache.set(dateIso, {
      ufValue,
      rawText,
      cachedAt: Date.now(),
    });
  }
}

export const indicatorsService = new IndicatorsService();
