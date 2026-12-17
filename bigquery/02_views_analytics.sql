-- =============================================================================
-- PROYECTO: rvera-507123
-- DATASET: Finan
-- SCRIPT: 02_views_analytics.sql
-- DESCRIPCIÓN: Vistas canónicas de analítica y conciliación para Google Cloud BigQuery.
-- PROYECTO GCP: `rvera-507123`
-- DATASET BQ: `Finan`
-- =============================================================================

-- =============================================================================
-- VISTA 1: VW_SALDOS_CUENTAS_CONSOLIDADO (Por Fecha Contable de Cartola)
-- Replica exactamente la lógica del motor financiero de la aplicación web:
-- Saldo = Saldo Inicial + Ingresos - Egresos + Transferencias Recibidas - Transferencias Emitidas
-- =============================================================================
CREATE OR REPLACE VIEW `rvera-507123.Finan.vw_saldos_cuentas_consolidado` AS
WITH movimientos_cuentas AS (
  SELECT
    id_cuenta_origen AS id_cuenta,
    EXTRACT(YEAR FROM fecha_contable) AS anio,
    EXTRACT(MONTH FROM fecha_contable) AS mes,
    FORMAT_DATE('%Y-%m', fecha_contable) AS periodo_mes,
    
    -- Ingresos directos a la cuenta
    SUM(CASE WHEN tipo_movimiento = 'ingreso' AND estado = 'vigente' THEN monto ELSE 0 END) AS ingresos_mes,
    
    -- Egresos directos (débitos, cheques, pagos desde la cuenta)
    SUM(CASE WHEN tipo_movimiento IN ('egreso', 'credito_pago') AND estado = 'vigente' THEN monto ELSE 0 END) AS egresos_mes,
    
    -- Transferencias salientes
    SUM(CASE WHEN tipo_movimiento = 'transferencia' AND estado = 'vigente' THEN monto ELSE 0 END) AS transferencias_salientes
  FROM `rvera-507123.Finan.fact_transacciones`
  WHERE id_cuenta_origen IS NOT NULL
  GROUP BY id_cuenta, anio, mes, periodo_mes
),
transferencias_entrantes AS (
  SELECT
    id_cuenta_destino AS id_cuenta,
    FORMAT_DATE('%Y-%m', fecha_contable) AS periodo_mes,
    SUM(CASE WHEN tipo_movimiento = 'transferencia' AND estado = 'vigente' THEN monto ELSE 0 END) AS transferencias_entrantes
  FROM `rvera-507123.Finan.fact_transacciones`
  WHERE id_cuenta_destino IS NOT NULL
  GROUP BY id_cuenta, periodo_mes
)
SELECT
  c.id_cuenta,
  c.nombre_banco,
  c.nombre_cuenta,
  c.numero_cuenta,
  c.tipo_cuenta,
  c.moneda,
  c.saldo_inicial,
  c.cupo_sobregiro,
  COALESCE(m.periodo_mes, FORMAT_DATE('%Y-%m', CURRENT_DATE())) AS periodo_mes,
  COALESCE(m.ingresos_mes, 0) + COALESCE(t.transferencias_entrantes, 0) AS total_abonos_mes,
  COALESCE(m.egresos_mes, 0) + COALESCE(m.transferencias_salientes, 0) AS total_cargos_mes,
  (COALESCE(m.ingresos_mes, 0) + COALESCE(t.transferencias_entrantes, 0)) - 
  (COALESCE(m.egresos_mes, 0) + COALESCE(m.transferencias_salientes, 0)) AS flujo_neto_mes,
  
  -- Saldo Líquido acumulado a la fecha
  c.saldo_inicial + (
    COALESCE(m.ingresos_mes, 0) + COALESCE(t.transferencias_entrantes, 0)
  ) - (
    COALESCE(m.egresos_mes, 0) + COALESCE(m.transferencias_salientes, 0)
  ) AS saldo_calculado
FROM `rvera-507123.Finan.dim_bancos_cuentas` c
LEFT JOIN movimientos_cuentas m ON c.id_cuenta = m.id_cuenta
LEFT JOIN transferencias_entrantes t ON c.id_cuenta = t.id_cuenta AND m.periodo_mes = t.periodo_mes;


-- =============================================================================
-- VISTA 2: VW_RESUMEN_TARJETAS_CREDITO
-- Calcula el cupo utilizado, disponible y porcentaje de utilización de cada tarjeta
-- =============================================================================
CREATE OR REPLACE VIEW `rvera-507123.Finan.vw_resumen_tarjetas_credito` AS
WITH compras_tarjetas AS (
  SELECT
    id_tarjeta_credito AS id_tarjeta,
    SUM(CASE WHEN tipo_movimiento = 'credito_compra' AND estado = 'vigente' THEN monto ELSE 0 END) AS total_compras,
    SUM(CASE WHEN tipo_movimiento = 'credito_pago' AND estado = 'vigente' THEN monto ELSE 0 END) AS total_pagos,
    COUNT(1) AS total_operaciones
  FROM `rvera-507123.Finan.fact_transacciones`
  WHERE id_tarjeta_credito IS NOT NULL
  GROUP BY id_tarjeta
)
SELECT
  tc.id_tarjeta,
  tc.nombre_banco,
  tc.nombre_tarjeta,
  tc.tipo_franquicia,
  tc.ultimos_cuatro_digitos,
  tc.cupo_total,
  tc.dia_corte,
  tc.dia_pago,
  tc.color_hex,
  
  -- Cupo consumido neto
  GREATEST(0, COALESCE(ct.total_compras, 0) - COALESCE(ct.total_pagos, 0)) AS cupo_usado,
  
  -- Cupo disponible
  GREATEST(0, tc.cupo_total - GREATEST(0, COALESCE(ct.total_compras, 0) - COALESCE(ct.total_pagos, 0))) AS cupo_disponible,
  
  -- Porcentaje de endeudamiento sobre cupo
  CASE 
    WHEN tc.cupo_total > 0 THEN 
      ROUND((GREATEST(0, COALESCE(ct.total_compras, 0) - COALESCE(ct.total_pagos, 0)) / tc.cupo_total) * 100, 2)
    ELSE 0 
  END AS porcentaje_uso,
  
  -- Nivel de alerta
  CASE 
    WHEN tc.cupo_total > 0 AND (GREATEST(0, COALESCE(ct.total_compras, 0) - COALESCE(ct.total_pagos, 0)) / tc.cupo_total) >= 0.75 THEN 'CRITICO'
    WHEN tc.cupo_total > 0 AND (GREATEST(0, COALESCE(ct.total_compras, 0) - COALESCE(ct.total_pagos, 0)) / tc.cupo_total) >= 0.45 THEN 'MEDIO'
    ELSE 'NORMAL'
  END AS nivel_alerta
FROM `rvera-507123.Finan.dim_tarjetas_credito` tc
LEFT JOIN compras_tarjetas ct ON tc.id_tarjeta = ct.id_tarjeta;


-- =============================================================================
-- VISTA 3: VW_FLUJO_CAJA_MENSUAL (Ingresos vs Egresos y Resultado Operacional)
-- =============================================================================
CREATE OR REPLACE VIEW `rvera-507123.Finan.vw_flujo_caja_mensual` AS
SELECT
  FORMAT_DATE('%Y-%m', fecha_contable) AS periodo_mes,
  EXTRACT(YEAR FROM fecha_contable) AS anio,
  EXTRACT(MONTH FROM fecha_contable) AS mes,
  
  -- Ingresos totales liquidados en cartola
  SUM(CASE WHEN tipo_movimiento = 'ingreso' AND estado = 'vigente' THEN monto ELSE 0 END) AS total_ingresos,
  
  -- Egresos directos y compras de crédito pagadas
  SUM(CASE WHEN tipo_movimiento IN ('egreso', 'credito_pago') AND estado = 'vigente' THEN monto ELSE 0 END) AS total_egresos_reales,
  
  -- Compras con tarjeta de crédito efectuadas
  SUM(CASE WHEN tipo_movimiento = 'credito_compra' AND estado = 'vigente' THEN monto ELSE 0 END) AS total_compras_credito,
  
  -- Flujo neto de liquidez en cartola bancaria
  SUM(CASE WHEN tipo_movimiento = 'ingreso' AND estado = 'vigente' THEN monto ELSE 0 END) -
  SUM(CASE WHEN tipo_movimiento IN ('egreso', 'credito_pago') AND estado = 'vigente' THEN monto ELSE 0 END) AS resultado_neto_liquido,
  
  -- Clasificación contable
  CASE 
    WHEN (
      SUM(CASE WHEN tipo_movimiento = 'ingreso' AND estado = 'vigente' THEN monto ELSE 0 END) -
      SUM(CASE WHEN tipo_movimiento IN ('egreso', 'credito_pago') AND estado = 'vigente' THEN monto ELSE 0 END)
    ) >= 0 THEN 'SUPERAVIT'
    ELSE 'DEFICIT'
  END AS condicion_resultado,
  
  COUNT(1) AS cantidad_transacciones
FROM `rvera-507123.Finan.fact_transacciones`
GROUP BY periodo_mes, anio, mes
ORDER BY periodo_mes DESC;


-- =============================================================================
-- VISTA 4: VW_GASTOS_POR_CATEGORIA (Matriz de Desglose Presupuestario)
-- =============================================================================
CREATE OR REPLACE VIEW `rvera-507123.Finan.vw_gastos_por_categoria` AS
SELECT
  FORMAT_DATE('%Y-%m', fecha_contable) AS periodo_mes,
  tipo_movimiento,
  nombre_categoria,
  COALESCE(nombre_subcategoria, 'Sin subcategoría') AS nombre_subcategoria,
  SUM(monto) AS total_monto,
  COUNT(1) AS cantidad_movimientos,
  ROUND(AVG(monto), 2) AS ticket_promedio
FROM `rvera-507123.Finan.fact_transacciones`
WHERE estado = 'vigente'
GROUP BY periodo_mes, tipo_movimiento, nombre_categoria, nombre_subcategoria;


-- =============================================================================
-- VISTA 5: VW_AUDITORIA_DESCALCE_FECHAS (Diferencia Fecha Registro vs Contable)
-- Permite identificar operaciones efectuadas a fin de mes cuya liquidación
-- en la cartola bancaria ocurrió en el mes siguiente (conciliación bancaria).
-- =============================================================================
CREATE OR REPLACE VIEW `rvera-507123.Finan.vw_auditoria_descalce_fechas` AS
SELECT
  id_transaccion,
  tipo_movimiento,
  detalle,
  monto,
  fecha_registro,
  fecha_contable,
  DATE_DIFF(fecha_contable, fecha_registro, DAY) AS dias_diferencia_cartola,
  FORMAT_DATE('%Y-%m', fecha_registro) AS periodo_registro,
  FORMAT_DATE('%Y-%m', fecha_contable) AS periodo_contable,
  CASE 
    WHEN FORMAT_DATE('%Y-%m', fecha_registro) != FORMAT_DATE('%Y-%m', fecha_contable) THEN TRUE
    ELSE FALSE
  END AS cruza_mes_calendario
FROM `rvera-507123.Finan.fact_transacciones`
WHERE fecha_registro != fecha_contable;
