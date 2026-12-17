# Repositorio de Scripts Canónicos para Google Cloud BigQuery
## Proyecto Financiero RVPBGT
### Proyecto GCP: `rvera-507123` | Dataset BigQuery: `Finan`

Este directorio contiene la suite completa de scripts DDL, vistas analíticas, procedimientos almacenados y datos canónicos configurados para persistir y explotar la información del sistema en **Google Cloud BigQuery** bajo el proyecto **`rvera-507123`** y dataset **`Finan`**.

---

## 1. Arquitectura del Modelo Canónico

El modelo está diseñado bajo un esquema en estrella (*Star Schema*) altamente optimizado para consultas de agregación temporal, conciliación bancaria y reportería ejecutiva:

```
                  +--------------------------------------+
                  |   rvera-507123.Finan.dim_bancos_cuentas  |
                  +--------------------------------------+
                                     |
                                     | (id_cuenta_origen / id_cuenta_destino)
                                     v
+------------------------------------+   +---------------------------------------+   +-----------------------------------+
| rvera-507123.Finan.dim_tarjetas_credito |-->|    rvera-507123.Finan.fact_transacciones    |<--|    rvera-507123.Finan.dim_categorias   |
+------------------------------------+   +---------------------------------------+   +-----------------------------------+
                                                     ^
                                                     | (id_imputacion)
                                       +-----------------------------------------+
                                       | rvera-507123.Finan.dim_tipos_imputacion |
                                       +-----------------------------------------+
```

### Tablas Canónicas

| Tabla | Tipo | Descripción | Estrategia de Partición y Cluster |
|---|---|---|---|
| `dim_bancos_cuentas` | Dimensión | Cuentas corrientes, vista y ahorro, saldos iniciales y líneas de sobregiro | Estándar |
| `dim_tarjetas_credito` | Dimensión | Tarjetas de crédito, límites/cupos, días de corte y pago | Estándar |
| `dim_categorias` | Dimensión | Categorías y subcategorías presupuestarias con favoritos | Estándar |
| `dim_tipos_imputacion` | Dimensión | Medios de pago e imputación bancaria (Débito, TEF, PAC, etc.) | Estándar |
| `fact_transacciones` | Hechos | Movimientos financieros, montos, cuotas y fechas duales | **Partición:** `fecha_contable` <br/>**Cluster:** `tipo_movimiento, id_cuenta_origen, nombre_categoria` |
| `fact_saldos_mensuales_snapshot` | Hechos (Snapshot) | Cierres mensuales consolidados | **Partición:** Mensual por `periodo_mes` |

---

## 2. Estructura de Archivos

1. **`01_ddl_canonical_tables.sql`**: Creación del dataset `rvera-507123.Finan` y tablas DDL con tipos `NUMERIC`, `DATE`, `TIME`, `TIMESTAMP`, particionamiento y clustering.
2. **`02_views_analytics.sql`**: Vistas de negocio:
   - `vw_saldos_cuentas_consolidado`: Saldos líquidos calculados por cuenta bancaria según fecha contable de cartola.
   - `vw_resumen_tarjetas_credito`: Cupos usados, disponibles, porcentajes de deuda y alertas de riesgo.
   - `vw_flujo_caja_mensual`: Flujo neto, ingresos, egresos y clasificación de superávit/déficit.
   - `vw_gastos_por_categoria`: Desglose analítico mensual por categoría y subcategoría.
   - `vw_auditoria_descalce_fechas`: Detección de operaciones cruzadas entre fecha de compra y fecha de cartola.
3. **`03_seed_data.sql`**: Carga de datos iniciales en `rvera-507123.Finan` (cuentas, tarjetas, categorías y transacciones).
4. **`04_procedures_and_merge.sql`**: Procedimientos almacenados para ingesta idempotente (`MERGE`) y materialización de snapshots mensuales.
5. **`05_schemas_json/`**: Esquemas en formato JSON para automatización con `bq mk` o pipelines de CI/CD.

---

## 3. Guía de Ejecución Rápida

### Opción A: Desde BigQuery Studio (Consola de Google Cloud)
1. Inicia sesión en [Google Cloud Console BigQuery](https://console.cloud.google.com/bigquery?project=rvera-507123).
2. Asegúrate de tener seleccionado el proyecto **`rvera-507123`**.
3. Abre una pestaña de consulta SQL (*Query Editor*).
4. Ejecuta los scripts en orden secuencial:
   - Ejecutar `01_ddl_canonical_tables.sql`
   - Ejecutar `02_views_analytics.sql`
   - Ejecutar `03_seed_data.sql`
   - Ejecutar `04_procedures_and_merge.sql`

### Opción B: Mediante Cloud Shell o Google Cloud SDK (`gcloud` / `bq`)
Ejecuta los siguientes comandos en tu terminal autenticado:

```bash
# 1. Configurar proyecto y región por defecto (Santiago de Chile: southamerica-west1)
export PROJECT_ID="rvera-507123"
export LOCATION="southamerica-west1"

# 2. Crear Dataset Finan (si no existe)
bq --location=$LOCATION mk --dataset $PROJECT_ID:Finan

# 3. Ejecutar los scripts SQL secuenciales
bq query --project_id=$PROJECT_ID --use_legacy_sql=false < bigquery/01_ddl_canonical_tables.sql
bq query --project_id=$PROJECT_ID --use_legacy_sql=false < bigquery/02_views_analytics.sql
bq query --project_id=$PROJECT_ID --use_legacy_sql=false < bigquery/03_seed_data.sql
bq query --project_id=$PROJECT_ID --use_legacy_sql=false < bigquery/04_procedures_and_merge.sql
```

---

## 4. Ingesta Continua (Idempotencia con MERGE)

Para enviar datos desde una Cloud Function, Cloud Run o backend Node.js sin riesgo de duplicidad, invoca el procedimiento almacenado canónico:

```sql
CALL `rvera-507123.Finan.sp_upsert_transaccion`(
  'tx-unique-id-123',
  'egreso',
  'acc-santander-cte',
  NULL,
  NULL,
  45990,
  'tarjeta_debito',
  'Alimentación & Bebidas',
  'Supermercado',
  DATE '2026-10-12',
  TIME '14:35:00',
  DATE '2026-10-12',
  'Compra semanal supermercado',
  NULL,
  NULL,
  'vigente',
  NULL,
  NULL
);
```

---

## 5. Carga de Transacciones Masivas por Lotes (`bq load`)

Para cargar el archivo `.jsonl` generado desde la aplicación web:

```bash
bq load \
  --project_id=rvera-507123 \
  --location=southamerica-west1 \
  --source_format=NEWLINE_DELIMITED_JSON \
  Finan.fact_transacciones \
  fact_transacciones.jsonl \
  bigquery/05_schemas_json/fact_transacciones.json
```
