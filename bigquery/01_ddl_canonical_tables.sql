-- =============================================================================
-- PROYECTO: rvera-507123
-- DATASET: Finan
-- SCRIPT: 01_ddl_canonical_tables.sql
-- DESCRIPCIÓN: Definición DDL de las tablas canónicas en Google Cloud BigQuery.
-- PROYECTO GCP: `rvera-507123`
-- DATASET BQ: `Finan`
-- =============================================================================

-- 1. CREACIÓN DEL DATASET (Si no existe)
CREATE SCHEMA IF NOT EXISTS `rvera-507123.Finan`
OPTIONS (
  location = 'southamerica-west1',
  description = 'Dataset canónico Finan para el sistema de control financiero, cuentas corrientes, tarjetas y flujo mensual RVPBGT'
);

-- =============================================================================
-- TABLA 1: DIM_BANCOS_CUENTAS (Cuentas Bancarias y Cuentas Corrientes)
-- =============================================================================
CREATE TABLE IF NOT EXISTS `rvera-507123.Finan.dim_bancos_cuentas` (
  id_cuenta STRING NOT NULL OPTIONS(description="Identificador único alfanumérico de la cuenta (ej: acc-santander-cte)"),
  nombre_banco STRING NOT NULL OPTIONS(description="Nombre de la institución bancaria (ej: Banco Santander, Banco de Chile)"),
  nombre_cuenta STRING NOT NULL OPTIONS(description="Nombre descriptivo de la cuenta asignado por el usuario"),
  tipo_cuenta STRING NOT NULL OPTIONS(description="Tipo de cuenta: 'corriente', 'vista', 'ahorro'"),
  numero_cuenta STRING NOT NULL OPTIONS(description="Número de cuenta bancaria oficial"),
  moneda STRING NOT NULL DEFAULT 'CLP' OPTIONS(description="Código ISO de moneda (CLP, USD, EUR)"),
  saldo_inicial NUMERIC NOT NULL DEFAULT 0 OPTIONS(description="Saldo de apertura configurado"),
  color_hex STRING OPTIONS(description="Color distintivo en formato hexadecimal (ej: #E60000)"),
  icono STRING OPTIONS(description="Identificador del icono de interfaz"),
  es_favorita BOOL NOT NULL DEFAULT FALSE OPTIONS(description="Indicador de cuenta favorita para accesos rápidos"),
  productos_asociados ARRAY<STRING> OPTIONS(description="Productos adicionales contratados (Línea de sobregiro, chequera, PAC)"),
  cupo_sobregiro NUMERIC DEFAULT 0 OPTIONS(description="Límite autorizado de línea de sobregiro o crédito de emergencia"),
  esta_activa BOOL NOT NULL DEFAULT TRUE OPTIONS(description="Estado lógico de la cuenta"),
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP() OPTIONS(description="Timestamp de alta del registro"),
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP() OPTIONS(description="Timestamp de última modificación")
)
OPTIONS (
  description = "Dimensión canónica de cuentas bancarias y de cheques del titular"
);

-- =============================================================================
-- TABLA 2: DIM_TARJETAS_CREDITO (Tarjetas de Crédito y Cupos)
-- =============================================================================
CREATE TABLE IF NOT EXISTS `rvera-507123.Finan.dim_tarjetas_credito` (
  id_tarjeta STRING NOT NULL OPTIONS(description="Identificador único de la tarjeta de crédito (ej: cc-santander-visa)"),
  nombre_banco STRING NOT NULL OPTIONS(description="Banco o emisor de la tarjeta"),
  nombre_tarjeta STRING NOT NULL OPTIONS(description="Nombre comercial del plástico (ej: Visa Infinite Latam Pass)"),
  tipo_franquicia STRING NOT NULL OPTIONS(description="Franquicia: 'visa', 'mastercard', 'amex', 'otra'"),
  ultimos_cuatro_digitos STRING NOT NULL OPTIONS(description="Últimos 4 dígitos para identificación visual (ej: 8942)"),
  cupo_total NUMERIC NOT NULL OPTIONS(description="Límite o cupo total autorizado en la tarjeta"),
  dia_corte INT64 NOT NULL OPTIONS(description="Día del mes en que cierra la facturación (1 al 31)"),
  dia_pago INT64 NOT NULL OPTIONS(description="Día del mes límite para pago del estado de cuenta (1 al 31)"),
  color_hex STRING OPTIONS(description="Color distintivo para representación gráfica"),
  moneda STRING NOT NULL DEFAULT 'CLP' OPTIONS(description="Moneda del cupo"),
  es_favorita BOOL NOT NULL DEFAULT FALSE OPTIONS(description="Indicador de tarjeta favorita"),
  esta_activa BOOL NOT NULL DEFAULT TRUE OPTIONS(description="Estado lógico de la tarjeta"),
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP()
)
OPTIONS (
  description = "Dimensión canónica de tarjetas de crédito y parámetros de ciclo de facturación"
);

-- =============================================================================
-- TABLA 3: DIM_CATEGORIAS (Categorías y Subcategorías Presupuestarias)
-- =============================================================================
CREATE TABLE IF NOT EXISTS `rvera-507123.Finan.dim_categorias` (
  id_categoria STRING NOT NULL OPTIONS(description="Identificador único de categoría (ej: cat-alimentacion)"),
  nombre_categoria STRING NOT NULL OPTIONS(description="Nombre de la categoría principal"),
  tipo_flujo STRING NOT NULL OPTIONS(description="Naturaleza de la categoría: 'ingreso', 'egreso', 'ambos'"),
  icono STRING OPTIONS(description="Identificador del icono asignado"),
  color_hex STRING OPTIONS(description="Color temático de la categoría"),
  es_favorita BOOL NOT NULL DEFAULT FALSE OPTIONS(description="Indicador de categoría favorita"),
  subcategorias ARRAY<STRING> OPTIONS(description="Lista de subcategorías habilitadas"),
  subcategorias_favoritas ARRAY<STRING> OPTIONS(description="Lista de subcategorías marcadas como favoritas"),
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP()
)
OPTIONS (
  description = "Dimensión canónica de categorías y subcategorías de ingresos y egresos"
);

-- =============================================================================
-- TABLA 4: DIM_TIPOS_IMPUTACION (Medios de Imputación Bancaria)
-- =============================================================================
CREATE TABLE IF NOT EXISTS `rvera-507123.Finan.dim_tipos_imputacion` (
  id_imputacion STRING NOT NULL OPTIONS(description="Identificador del medio de imputación (ej: tarjeta_debito, pac, transferencia)"),
  nombre_imputacion STRING NOT NULL OPTIONS(description="Nombre legible del medio (ej: Tarjeta de Débito, PAC/PAT)"),
  tipo_flujo STRING NOT NULL OPTIONS(description="Aplica a: 'ingreso', 'egreso', 'ambos'"),
  icono STRING OPTIONS(description="Icono representativo"),
  descripcion STRING OPTIONS(description="Descripción del mecanismo de imputación"),
  es_favorita BOOL NOT NULL DEFAULT FALSE OPTIONS(description="Favorito para acceso rápido"),
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP()
)
OPTIONS (
  description = "Dimensión de tipos de imputación bancaria para conciliación de cartola"
);

-- =============================================================================
-- TABLA 5: FACT_TRANSACCIONES (Hechos de Movimientos Financieros)
-- PARTICIONADA POR FECHA CONTABLE (Optimización de costo y análisis de cartola)
-- CLUSTERIZADA POR TIPO DE MOVIMIENTO, CUENTA Y CATEGORÍA
-- =============================================================================
CREATE TABLE IF NOT EXISTS `rvera-507123.Finan.fact_transacciones` (
  id_transaccion STRING NOT NULL OPTIONS(description="UUID o identificador único del movimiento"),
  tipo_movimiento STRING NOT NULL OPTIONS(description="Tipo: 'ingreso', 'egreso', 'transferencia', 'credito_compra', 'credito_pago'"),
  id_cuenta_origen STRING OPTIONS(description="FK hacia dim_bancos_cuentas (cuenta debitada o acreditada)"),
  id_cuenta_destino STRING OPTIONS(description="FK hacia dim_bancos_cuentas (cuenta receptora en transferencias entre propias cuentas)"),
  id_tarjeta_credito STRING OPTIONS(description="FK hacia dim_tarjetas_credito (tarjeta de crédito afectada si aplica)"),
  monto NUMERIC NOT NULL OPTIONS(description="Monto monetario de la operación (siempre positivo en CLP/moneda base)"),
  id_imputacion STRING OPTIONS(description="FK hacia dim_tipos_imputacion"),
  nombre_categoria STRING NOT NULL OPTIONS(description="Nombre canónico de la categoría imputada"),
  nombre_subcategoria STRING OPTIONS(description="Subcategoría específica del movimiento"),
  fecha_registro DATE NOT NULL OPTIONS(description="Fecha real de la compra u operación (YYYY-MM-DD)"),
  hora_registro TIME OPTIONS(description="Hora exacta del registro u operación (HH:MM:SS)"),
  fecha_contable DATE NOT NULL OPTIONS(description="Fecha en que el movimiento se liquida en cartola bancaria (YYYY-MM-DD)"),
  detalle STRING NOT NULL OPTIONS(description="Glosa o descripción libre del movimiento"),
  comprobante_url STRING OPTIONS(description="URL o URI en Cloud Storage del comprobante digitalizado"),
  comprobante_nombre STRING OPTIONS(description="Nombre original del archivo de comprobante"),
  estado STRING NOT NULL DEFAULT 'vigente' OPTIONS(description="Estado del registro: 'vigente' o 'borrador'"),
  cuota_actual INT64 OPTIONS(description="Número de cuota actual en compras a crédito en cuotas"),
  cuotas_totales INT64 OPTIONS(description="Cantidad total de cuotas pactadas"),
  fecha_creacion_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP() OPTIONS(description="Timestamp de inserción en el sistema"),
  fecha_actualizacion_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP() OPTIONS(description="Timestamp de última modificación")
)
PARTITION BY fecha_contable
CLUSTER BY tipo_movimiento, id_cuenta_origen, nombre_categoria
OPTIONS (
  description = "Tabla de hechos de transacciones financieras particionada por fecha contable y clusterizada para consultas de alta velocidad",
  require_partition_filter = FALSE
);

-- =============================================================================
-- TABLA 6: FACT_SALDOS_MENSUALES_SNAPSHOT (Histórico de Cierres de Mes)
-- =============================================================================
CREATE TABLE IF NOT EXISTS `rvera-507123.Finan.fact_saldos_mensuales_snapshot` (
  id_snapshot STRING NOT NULL,
  periodo_mes STRING NOT NULL OPTIONS(description="Mes de análisis en formato YYYY-MM (ej: 2026-10)"),
  id_cuenta STRING NOT NULL OPTIONS(description="FK hacia dim_bancos_cuentas"),
  criterio_fecha STRING NOT NULL OPTIONS(description="'contable' o 'registro'"),
  saldo_inicio_mes NUMERIC NOT NULL,
  total_ingresos_mes NUMERIC NOT NULL,
  total_egresos_mes NUMERIC NOT NULL,
  total_transferencias_netas NUMERIC NOT NULL,
  saldo_cierre_mes NUMERIC NOT NULL,
  flujo_neto_mes NUMERIC NOT NULL,
  fecha_generacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP()
)
PARTITION BY PARSE_DATE('%Y-%m', periodo_mes)
CLUSTER BY id_cuenta, criterio_fecha
OPTIONS (
  description = "Snapshot mensual de saldos consolidados por cuenta bancaria y criterio de fecha"
);

-- =============================================================================
-- TABLA 7: FACT_PRESUPUESTOS_MENSUALES (Presupuestos por Subcategoría de Costo)
-- =============================================================================
CREATE TABLE IF NOT EXISTS `rvera-507123.Finan.fact_presupuestos_mensuales` (
  periodo_mes DATE NOT NULL OPTIONS(description="Primer día del mes presupuestado, ej: 2026-10-01"),
  categoria STRING NOT NULL OPTIONS(description="Nombre o ID de la categoría principal"),
  subcategoria STRING NOT NULL OPTIONS(description="Nombre de la subcategoría desanidada"),
  version INT64 NOT NULL OPTIONS(description="Versión del presupuesto en el mes (1 = Inicial, 2 = Ajuste, etc.)"),
  monto_presupuesto NUMERIC NOT NULL OPTIONS(description="Monto asignado a la subcategoría en el período"),
  es_version_activa BOOL NOT NULL OPTIONS(description="Flag para filtrar rápidamente la versión vigente del mes"),
  fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP() OPTIONS(description="Auditoría de creación/modificación")
)
PARTITION BY DATE_TRUNC(periodo_mes, MONTH)
CLUSTER BY categoria, subcategoria
OPTIONS (
  description = "Tabla histórica de presupuestos mensuales por categoría y subcategoría"
);

