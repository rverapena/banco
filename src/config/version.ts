declare const __BUILD_TIMESTAMP__: number | undefined;
declare const __BUILD_VERSION__: string | undefined;

/**
 * Versión dinámica construida a partir del cast del timestamp del evento de despliegue.
 * Formato: 3 decimales (ejemplo 1.001)
 */
export const EVENT_TIMESTAMP: number =
  typeof __BUILD_TIMESTAMP__ !== 'undefined' ? Number(__BUILD_TIMESTAMP__) : Date.now();

export const APP_VERSION: string =
  typeof __BUILD_VERSION__ !== 'undefined'
    ? __BUILD_VERSION__
    : `1.${String(EVENT_TIMESTAMP % 1000).padStart(3, '0')}`;

