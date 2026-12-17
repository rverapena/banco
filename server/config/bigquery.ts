import { BigQuery } from '@google-cloud/bigquery';
import dotenv from 'dotenv';

dotenv.config();

export const GCP_PROJECT_ID = process.env.GCP_PROJECT_ID || 'rvera-507123';
export const BIGQUERY_DATASET = process.env.BIGQUERY_DATASET || 'Finan';
export const BIGQUERY_LOCATION = process.env.BIGQUERY_LOCATION || 'southamerica-west1';

const bigqueryOptions: any = {
  projectId: GCP_PROJECT_ID,
  location: BIGQUERY_LOCATION,
};

if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  bigqueryOptions.keyFilename = process.env.GOOGLE_APPLICATION_CREDENTIALS;
}

export const bqClient = new BigQuery(bigqueryOptions);

/**
 * Retorna la ruta cualificada para sentencias SQL estándar de BigQuery.
 * Ejemplo: `rvera-507123.Finan.dim_bancos_cuentas`
 */
export function getTablePath(tableName: string): string {
  return `\`${GCP_PROJECT_ID}.${BIGQUERY_DATASET}.${tableName}\``;
}

/**
 * Ejecutor centralizado y parametrizado de consultas SQL para BigQuery.
 */
export async function queryBigQuery<T = any>(
  sql: string,
  params?: Record<string, any>,
  types?: Record<string, any>
): Promise<T[]> {
  try {
    const resolvedTypes: Record<string, any> = { ...types };
    if (params) {
      for (const [key, val] of Object.entries(params)) {
        if (Array.isArray(val) && (!types || !types[key])) {
          resolvedTypes[key] = ['STRING'];
        } else if ((val === null || val === undefined) && (!types || !types[key])) {
          resolvedTypes[key] = 'STRING';
        }
      }
    }

    const options: any = {
      query: sql,
      location: BIGQUERY_LOCATION,
      params: params || {},
    };

    if (Object.keys(resolvedTypes).length > 0) {
      options.types = resolvedTypes;
    }

    const [rows] = await bqClient.query(options);
    return rows as T[];
  } catch (error: any) {
    console.error(`[BigQuery Error] Error al ejecutar consulta:\nSQL: ${sql}\nParams: ${JSON.stringify(params)}`, error);
    throw error;
  }
}
