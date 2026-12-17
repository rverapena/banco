-- =============================================================================
-- PROYECTO: rvera-507123
-- DATASET: Finan
-- SCRIPT: 03_seed_data.sql
-- DESCRIPCIÓN: Carga canónica de catálogos maestros y taxonomía del sistema.
-- PROYECTO GCP: `rvera-507123`
-- DATASET BQ: `Finan`
-- =============================================================================

-- =============================================================================
-- 1. CUENTAS BANCARIAS (dim_bancos_cuentas)
-- NOTA: Las cuentas bancarias se registran y sincronizan dinámicamente desde la interfaz web o mediante el proceso de carga.
-- =============================================================================

-- =============================================================================
-- 2. TARJETAS DE CRÉDITO (dim_tarjetas_credito)
-- NOTA: Las tarjetas de crédito se registran y sincronizan dinámicamente desde la interfaz web o mediante el proceso de carga.
-- =============================================================================

-- =============================================================================
-- 3. CARGA DE TIPOS DE IMPUTACIÓN (dim_tipos_imputacion)
-- =============================================================================
TRUNCATE TABLE `rvera-507123.Finan.dim_tipos_imputacion`;

INSERT INTO `rvera-507123.Finan.dim_tipos_imputacion` (
  id_imputacion, nombre_imputacion, tipo_flujo, icono, descripcion, es_favorita,
  fecha_creacion, fecha_actualizacion
) VALUES
('transferencia_recibida', 'Transferencia Electrónica Recibida', 'ingreso', 'ArrowDownLeft', 'Abonos y transferencias entrantes de terceros o clientes', TRUE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('abono_sueldo', 'Abono Remuneración / Sueldo', 'ingreso', 'Briefcase', 'Depósito mensual de salario o remuneraciones', TRUE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('deposito_efectivo', 'Depósito en Efectivo por Caja/Cajero', 'ingreso', 'Banknote', 'Abono presencial en sucursal o cajero automático', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('deposito_cheque', 'Depósito con Cheque', 'ingreso', 'FileText', 'Abono mediante documento cheque en custodia o cámara', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('reembolso', 'Reembolso / Devolución', 'ingreso', 'RotateCcw', 'Devolución de compras o reembolsos de seguros médicos', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('intereses_inversion', 'Rentas / Intereses de Inversión', 'ingreso', 'TrendingUp', 'Ganancias de depósitos a plazo, fondos mutuos o dividendos', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('otro_ingreso', 'Otro Abono Bancario', 'ingreso', 'Plus', 'Otros abonos o ingresos en cuenta', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),

('tarjeta_debito', 'Tarjeta de Débito', 'egreso', 'CreditCard', 'Compras y pagos con tarjeta de débito presencial o Redcompra', TRUE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('transferencia_emitida', 'Transferencia Electrónica Emitida', 'egreso', 'ArrowUpRight', 'Transferencias interbancarias hacia terceros o cuentas externas', TRUE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('cargo_cuenta_corriente', 'Cargo Automático Cta. Cte. (PAC / PAT)', 'egreso', 'Repeat', 'Cobros bancarios por PAC, dividendos o pagos automáticos', TRUE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('pago_servicios', 'Pago de Servicios / Cuentas', 'egreso', 'FileText', 'Pago de servicios básicos y suministros (luz, agua, gas, telco)', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('giro_cajero', 'Giro / Retiro en Cajero Automático', 'egreso', 'Banknote', 'Retiros de efectivo en cajeros automáticos (ATM)', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('comision_banco', 'Comisión / Cargo de Mantención', 'egreso', 'Building2', 'Comisiones de mantención mensual de cuenta corriente o cheques', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('cheque_cobrado', 'Cheque Cobrado', 'egreso', 'FileText', 'Cheques girados y cobrados por ventanilla bancaria', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('otro_egreso', 'Otro Cargo', 'egreso', 'ArrowUpRight', 'Otros cobros varios debitados en la cartola', FALSE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()),
('tarjeta_credito', 'Tarjeta de Crédito', 'egreso', 'CreditCard', 'Consumos y compras con línea de tarjeta de crédito', TRUE, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP());

-- =============================================================================
-- 4. CARGA DE CATEGORÍAS (dim_categorias)
-- =============================================================================
TRUNCATE TABLE `rvera-507123.Finan.dim_categorias`;

INSERT INTO `rvera-507123.Finan.dim_categorias` (
  id_categoria, nombre_categoria, tipo_flujo, icono, color_hex, es_favorita,
  subcategorias, subcategorias_favoritas, fecha_creacion, fecha_actualizacion
) VALUES
(
  'cat-sueldo',
  'Sueldo & Honorarios',
  'ingreso',
  'Briefcase',
  '#10B981',
  TRUE,
  ['Empleador Principal', 'Honorarios Freelance', 'Bonos & Gratificaciones'],
  ['Empleador Principal'],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
),
(
  'cat-inversiones',
  'Inversiones & Rentas',
  'ingreso',
  'TrendingUp',
  '#059669',
  FALSE,
  ['Depósitos a Plazo', 'Dividendos Acciones', 'Arriendo de Inmuebles'],
  [],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
),
(
  'cat-otros-ingresos',
  'Otros Ingresos',
  'ingreso',
  'PiggyBank',
  '#34D399',
  FALSE,
  ['Reembolso Gastos Médicos', 'Devolución Impuestos', 'Venta Usados'],
  [],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
),
(
  'cat-vivienda',
  'Vivienda & Servicios',
  'egreso',
  'Home',
  '#6366F1',
  TRUE,
  ['Dividendo Hipotecario', 'Gastos Comunes', 'Luz & Electricidad', 'Agua Potable', 'Gas Natural', 'Internet & Telefonía'],
  ['Dividendo Hipotecario', 'Gastos Comunes'],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
),
(
  'cat-alimentacion',
  'Alimentación & Bebidas',
  'egreso',
  'ShoppingCart',
  '#F59E0B',
  TRUE,
  ['Supermercado', 'Feria & Frutería', 'Restaurantes', 'Cafetería & Delivery'],
  ['Supermercado', 'Restaurantes'],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
),
(
  'cat-transporte',
  'Transporte & Movilidad',
  'egreso',
  'Car',
  '#EF4444',
  TRUE,
  ['Combustible Gasolina', 'TAG / Peajes Autopista', 'Mantenimiento & Taller', 'Estacionamiento', 'Uber / Taxi'],
  ['Combustible Gasolina'],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
),
(
  'cat-salud',
  'Salud & Bienestar',
  'egreso',
  'HeartPulse',
  '#EC4899',
  FALSE,
  ['Farmacia & Medicamentos', 'Consultas Médicas', 'Isapre / Fonasa Adicional', 'Gimnasio & Deporte'],
  [],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
),
(
  'cat-educacion',
  'Educación & Cursos',
  'egreso',
  'GraduationCap',
  '#8B5CF6',
  FALSE,
  ['Mensualidad Colegio/Universidad', 'Cursos Online & Certificaciones', 'Libros & Materiales'],
  [],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
),
(
  'cat-ocio',
  'Ocio & Suscripciones',
  'egreso',
  'Film',
  '#06B6D4',
  FALSE,
  ['Suscripciones Streaming (Netflix, Spotify)', 'Salidas & Entretención', 'Viajes & Vacaciones'],
  [],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
),
(
  'cat-financiero',
  'Costos Bancarios & Seguros',
  'egreso',
  'ShieldAlert',
  '#64748B',
  FALSE,
  ['Comisión Mantención Cuenta', 'Seguro de Desgravamen', 'Intereses Crédito'],
  [],
  CURRENT_TIMESTAMP(),
  CURRENT_TIMESTAMP()
);

-- =============================================================================
-- 5. TRANSACCIONES (fact_transacciones)
-- NOTA: Las transacciones se cargan en tiempo real a través del procedimiento sp_upsert_transaccion,
-- por lotes bq load o mediante la exportación SQL generada desde la aplicación.
-- =============================================================================
