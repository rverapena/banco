-- =============================================================================
-- PROYECTO: RVPBGT Finanzas Personales & Gestión Contable
-- SCRIPT: 04_procedures_and_merge.sql
-- DESCRIPCIÓN: Procedimientos almacenados para ingesta idempotente (MERGE)
--              y cálculo de cierre mensual en BigQuery.
-- =============================================================================

-- =============================================================================
-- PROCEDIMIENTO 1: SP_UPSERT_TRANSACCION
-- Ingesta idempotente de una transacción individual (Streaming o Batch)
-- =============================================================================
CREATE OR REPLACE PROCEDURE `rvera-507123.Finan.sp_upsert_transaccion`(
  IN p_id_transaccion STRING,
  IN p_tipo_movimiento STRING,
  IN p_id_cuenta_origen STRING,
  IN p_id_cuenta_destino STRING,
  IN p_id_tarjeta_credito STRING,
  IN p_monto NUMERIC,
  IN p_id_imputacion STRING,
  IN p_nombre_categoria STRING,
  IN p_nombre_subcategoria STRING,
  IN p_fecha_registro DATE,
  IN p_hora_registro TIME,
  IN p_fecha_contable DATE,
  IN p_detalle STRING,
  IN p_comprobante_url STRING,
  IN p_comprobante_nombre STRING,
  IN p_estado STRING,
  IN p_cuota_actual INT64,
  IN p_cuotas_totales INT64
)
BEGIN
  MERGE INTO `rvera-507123.Finan.fact_transacciones` AS target
  USING (
    SELECT
      p_id_transaccion AS id_transaccion,
      p_tipo_movimiento AS tipo_movimiento,
      p_id_cuenta_origen AS id_cuenta_origen,
      p_id_cuenta_destino AS id_cuenta_destino,
      p_id_tarjeta_credito AS id_tarjeta_credito,
      p_monto AS monto,
      p_id_imputacion AS id_imputacion,
      p_nombre_categoria AS nombre_categoria,
      p_nombre_subcategoria AS nombre_subcategoria,
      p_fecha_registro AS fecha_registro,
      p_hora_registro AS hora_registro,
      p_fecha_contable AS fecha_contable,
      p_detalle AS detalle,
      p_comprobante_url AS comprobante_url,
      p_comprobante_nombre AS comprobante_nombre,
      COALESCE(p_estado, 'vigente') AS estado,
      p_cuota_actual AS cuota_actual,
      p_cuotas_totales AS cuotas_totales
  ) AS source
  ON target.id_transaccion = source.id_transaccion
     AND target.fecha_contable = source.fecha_contable  -- Optimiza poda de particiones en BigQuery
  WHEN MATCHED THEN
    UPDATE SET
      tipo_movimiento = source.tipo_movimiento,
      id_cuenta_origen = source.id_cuenta_origen,
      id_cuenta_destino = source.id_cuenta_destino,
      id_tarjeta_credito = source.id_tarjeta_credito,
      monto = source.monto,
      id_imputacion = source.id_imputacion,
      nombre_categoria = source.nombre_categoria,
      nombre_subcategoria = source.nombre_subcategoria,
      fecha_registro = source.fecha_registro,
      hora_registro = source.hora_registro,
      detalle = source.detalle,
      comprobante_url = source.comprobante_url,
      comprobante_nombre = source.comprobante_nombre,
      estado = source.estado,
      cuota_actual = source.cuota_actual,
      cuotas_totales = source.cuotas_totales,
      fecha_actualizacion_registro = CURRENT_TIMESTAMP()
  WHEN NOT MATCHED THEN
    INSERT (
      id_transaccion, tipo_movimiento, id_cuenta_origen, id_cuenta_destino,
      id_tarjeta_credito, monto, id_imputacion, nombre_categoria,
      nombre_subcategoria, fecha_registro, hora_registro, fecha_contable,
      detalle, comprobante_url, comprobante_nombre, estado, cuota_actual,
      cuotas_totales, fecha_creacion_registro, fecha_actualizacion_registro
    )
    VALUES (
      source.id_transaccion, source.tipo_movimiento, source.id_cuenta_origen,
      source.id_cuenta_destino, source.id_tarjeta_credito, source.monto,
      source.id_imputacion, source.nombre_categoria, source.nombre_subcategoria,
      source.fecha_registro, source.hora_registro, source.fecha_contable,
      source.detalle, source.comprobante_url, source.comprobante_nombre,
      source.estado, source.cuota_actual, source.cuotas_totales,
      CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()
    );
END;

-- =============================================================================
-- PROCEDIMIENTO 2: SP_UPSERT_CUENTA_BANCARIA
-- =============================================================================
CREATE OR REPLACE PROCEDURE `rvera-507123.Finan.sp_upsert_cuenta_bancaria`(
  IN p_id_cuenta STRING,
  IN p_nombre_banco STRING,
  IN p_nombre_cuenta STRING,
  IN p_tipo_cuenta STRING,
  IN p_numero_cuenta STRING,
  IN p_moneda STRING,
  IN p_saldo_inicial NUMERIC,
  IN p_color_hex STRING,
  IN p_icono STRING,
  IN p_es_favorita BOOL,
  IN p_productos_asociados ARRAY<STRING>,
  IN p_cupo_sobregiro NUMERIC
)
BEGIN
  MERGE INTO `rvera-507123.Finan.dim_bancos_cuentas` AS target
  USING (
    SELECT
      p_id_cuenta AS id_cuenta,
      p_nombre_banco AS nombre_banco,
      p_nombre_cuenta AS nombre_cuenta,
      p_tipo_cuenta AS tipo_cuenta,
      p_numero_cuenta AS numero_cuenta,
      COALESCE(p_moneda, 'CLP') AS moneda,
      COALESCE(p_saldo_inicial, 0) AS saldo_inicial,
      p_color_hex AS color_hex,
      p_icono AS icono,
      COALESCE(p_es_favorita, FALSE) AS es_favorita,
      p_productos_asociados AS productos_asociados,
      COALESCE(p_cupo_sobregiro, 0) AS cupo_sobregiro
  ) AS source
  ON target.id_cuenta = source.id_cuenta
  WHEN MATCHED THEN
    UPDATE SET
      nombre_banco = source.nombre_banco,
      nombre_cuenta = source.nombre_cuenta,
      tipo_cuenta = source.tipo_cuenta,
      numero_cuenta = source.numero_cuenta,
      moneda = source.moneda,
      saldo_inicial = source.saldo_inicial,
      color_hex = source.color_hex,
      icono = source.icono,
      es_favorita = source.es_favorita,
      productos_asociados = source.productos_asociados,
      cupo_sobregiro = source.cupo_sobregiro,
      fecha_actualizacion = CURRENT_TIMESTAMP()
  WHEN NOT MATCHED THEN
    INSERT (
      id_cuenta, nombre_banco, nombre_cuenta, tipo_cuenta, numero_cuenta,
      moneda, saldo_inicial, color_hex, icono, es_favorita, productos_asociados,
      cupo_sobregiro, esta_activa, fecha_creacion, fecha_actualizacion
    )
    VALUES (
      source.id_cuenta, source.nombre_banco, source.nombre_cuenta, source.tipo_cuenta,
      source.numero_cuenta, source.moneda, source.saldo_inicial, source.color_hex,
      source.icono, source.es_favorita, source.productos_asociados, source.cupo_sobregiro,
      TRUE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()
    );
END;

-- =============================================================================
-- PROCEDIMIENTO 3: SP_CALCULAR_SNAPSHOT_MENSUAL
-- Materializa el balance de cierre para todas las cuentas en un mes específico
-- =============================================================================
CREATE OR REPLACE PROCEDURE `rvera-507123.Finan.sp_calcular_snapshot_mensual`(
  IN p_periodo_mes STRING  -- Formato 'YYYY-MM'
)
BEGIN
  -- Elimina snapshot previo del mismo periodo para evitar duplicados
  DELETE FROM `rvera-507123.Finan.fact_saldos_mensuales_snapshot`
  WHERE periodo_mes = p_periodo_mes;

  -- Inserta snapshot consolidado por fecha contable
  INSERT INTO `rvera-507123.Finan.fact_saldos_mensuales_snapshot` (
    id_snapshot, periodo_mes, id_cuenta, criterio_fecha, saldo_inicio_mes,
    total_ingresos_mes, total_egresos_mes, total_transferencias_netas,
    saldo_cierre_mes, flujo_neto_mes, fecha_generacion
  )
  SELECT
    GENERATE_UUID() AS id_snapshot,
    p_periodo_mes AS periodo_mes,
    s.id_cuenta,
    'contable' AS criterio_fecha,
    s.saldo_inicial AS saldo_inicio_mes,
    s.total_abonos_mes AS total_ingresos_mes,
    s.total_cargos_mes AS total_egresos_mes,
    0 AS total_transferencias_netas,
    s.saldo_calculado AS saldo_cierre_mes,
    s.flujo_neto_mes,
    CURRENT_TIMESTAMP() AS fecha_generacion
  FROM `rvera-507123.Finan.vw_saldos_cuentas_consolidado` s
  WHERE s.periodo_mes = p_periodo_mes;
END;
