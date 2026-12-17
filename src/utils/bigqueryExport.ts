import { BankAccount, CreditCard, Category, ImputationConfig, Transaction } from '../types/finance';

/**
 * Genera sentencias SQL INSERT de BigQuery con los datos actuales de la aplicación.
 */
export function generateBigQueryExportSql(data: {
  accounts: BankAccount[];
  creditCards: CreditCard[];
  categories: Category[];
  imputationTypes: ImputationConfig[];
  transactions: Transaction[];
  datasetName?: string;
}): string {
  const dataset = data.datasetName || 'rvera-507123.Finan';
  const lines: string[] = [];

  lines.push(`-- =============================================================================`);
  lines.push(`-- EXPORTACIÓN COMPLETA A GOOGLE CLOUD BIGQUERY`);
  lines.push(`-- Proyecto: rvera-507123`);
  lines.push(`-- Dataset: \`${dataset}\``);
  lines.push(`-- Generado: ${new Date().toISOString()}`);
  lines.push(`-- =============================================================================\n`);

  // 1. Cuentas
  if (data.accounts.length > 0) {
    lines.push(`-- 1. CUENTAS BANCARIAS (dim_bancos_cuentas)`);
    lines.push(`INSERT INTO \`${dataset}.dim_bancos_cuentas\` (`);
    lines.push(`  id_cuenta, nombre_banco, nombre_cuenta, tipo_cuenta, numero_cuenta, moneda,`);
    lines.push(`  saldo_inicial, color_hex, icono, es_favorita, productos_asociados, cupo_sobregiro, esta_activa`);
    lines.push(`) VALUES`);
    const accRows = data.accounts.map(a => {
      const prods = (a.associatedProducts || []).map(p => `'${p.replace(/'/g, "''")}'`).join(', ');
      return `  ('${a.id}', '${a.bankName.replace(/'/g, "''")}', '${a.accountName.replace(/'/g, "''")}', '${a.accountType}', '${a.accountNumber}', '${a.currency || 'CLP'}', ${a.initialBalance}, '${a.color}', '${a.icon || 'Building2'}', ${a.isFavorite ? 'TRUE' : 'FALSE'}, [${prods}], ${a.overdraftLimit || 0}, TRUE)`;
    }).join(',\n');
    lines.push(accRows + `;\n`);
  }

  // 2. Tarjetas
  if (data.creditCards.length > 0) {
    lines.push(`-- 2. TARJETAS DE CRÉDITO (dim_tarjetas_credito)`);
    lines.push(`INSERT INTO \`${dataset}.dim_tarjetas_credito\` (`);
    lines.push(`  id_tarjeta, nombre_banco, nombre_tarjeta, tipo_franquicia, ultimos_cuatro_digitos,`);
    lines.push(`  cupo_total, dia_corte, dia_pago, color_hex, moneda, es_favorita, esta_activa`);
    lines.push(`) VALUES`);
    const cardRows = data.creditCards.map(c => {
      return `  ('${c.id}', '${c.bankName.replace(/'/g, "''")}', '${c.cardName.replace(/'/g, "''")}', '${c.cardType}', '${c.lastFourDigits}', ${c.totalLimit}, ${c.cutoffDay}, ${c.paymentDay}, '${c.color}', '${c.currency || 'CLP'}', ${c.isFavorite ? 'TRUE' : 'FALSE'}, TRUE)`;
    }).join(',\n');
    lines.push(cardRows + `;\n`);
  }

  // 3. Tipos de Imputación
  if (data.imputationTypes.length > 0) {
    lines.push(`-- 3. TIPOS DE IMPUTACIÓN (dim_tipos_imputacion)`);
    lines.push(`INSERT INTO \`${dataset}.dim_tipos_imputacion\` (`);
    lines.push(`  id_imputacion, nombre_imputacion, tipo_flujo, icono, descripcion, es_favorita`);
    lines.push(`) VALUES`);
    const impRows = data.imputationTypes.map(i => {
      const desc = i.description ? `'${i.description.replace(/'/g, "''")}'` : `'Imputación bancaria ${i.name.replace(/'/g, "''")}'`;
      const icon = i.icon ? `'${i.icon}'` : `'Tag'`;
      return `  ('${i.id}', '${i.name.replace(/'/g, "''")}', '${i.type}', ${icon}, ${desc}, ${i.isFavorite ? 'TRUE' : 'FALSE'})`;
    }).join(',\n');
    lines.push(impRows + `;\n`);
  }

  // 4. Categorías
  if (data.categories.length > 0) {
    lines.push(`-- 4. CATEGORÍAS (dim_categorias)`);
    lines.push(`INSERT INTO \`${dataset}.dim_categorias\` (`);
    lines.push(`  id_categoria, nombre_categoria, tipo_flujo, icono, color_hex, es_favorita,`);
    lines.push(`  subcategorias, subcategorias_favoritas`);
    lines.push(`) VALUES`);
    const catRows = data.categories.map(c => {
      const subcats = (c.subcategories || []).map(s => `'${s.replace(/'/g, "''")}'`).join(', ');
      const favSubcats = (c.favoriteSubcategories || []).map(s => `'${s.replace(/'/g, "''")}'`).join(', ');
      return `  ('${c.id}', '${c.name.replace(/'/g, "''")}', '${c.type}', '${c.icon}', '${c.color}', ${c.isFavorite ? 'TRUE' : 'FALSE'}, [${subcats}], [${favSubcats}])`;
    }).join(',\n');
    lines.push(catRows + `;\n`);
  }

  // 5. Transacciones
  if (data.transactions.length > 0) {
    lines.push(`-- 5. TRANSACCIONES (fact_transacciones)`);
    lines.push(`INSERT INTO \`${dataset}.fact_transacciones\` (`);
    lines.push(`  id_transaccion, tipo_movimiento, id_cuenta_origen, id_cuenta_destino, id_tarjeta_credito,`);
    lines.push(`  monto, id_imputacion, nombre_categoria, nombre_subcategoria, fecha_registro, hora_registro,`);
    lines.push(`  fecha_contable, detalle, comprobante_url, comprobante_nombre, estado, cuota_actual, cuotas_totales`);
    lines.push(`) VALUES`);
    const txRows = data.transactions.map(tx => {
      const accOrigin = tx.accountId ? `'${tx.accountId}'` : 'NULL';
      const accDest = tx.destinationAccountId ? `'${tx.destinationAccountId}'` : 'NULL';
      const card = tx.creditCardId ? `'${tx.creditCardId}'` : 'NULL';
      const imp = tx.tipoImputacion ? `'${tx.tipoImputacion}'` : 'NULL';
      const subcat = tx.subcategoria ? `'${tx.subcategoria.replace(/'/g, "''")}'` : 'NULL';
      const hora = tx.horaRegistro ? `TIME '${tx.horaRegistro}:00'` : 'NULL';
      const compUrl = tx.comprobanteUrl ? `'${tx.comprobanteUrl.slice(0, 100).replace(/'/g, "''")}...'` : 'NULL';
      const compNom = tx.comprobanteNombre ? `'${tx.comprobanteNombre.replace(/'/g, "''")}'` : 'NULL';
      const cActual = tx.cuotas ? tx.cuotas.actual : 'NULL';
      const cTotal = tx.cuotas ? tx.cuotas.total : 'NULL';

      return `  ('${tx.id}', '${tx.movementType}', ${accOrigin}, ${accDest}, ${card}, ${tx.monto}, ${imp}, '${tx.categoria.replace(/'/g, "''")}', ${subcat}, DATE '${tx.fechaRegistro}', ${hora}, DATE '${tx.fechaContable}', '${tx.detalle.replace(/'/g, "''")}', ${compUrl}, ${compNom}, '${tx.estado}', ${cActual}, ${cTotal})`;
    }).join(',\n');
    lines.push(txRows + `;\n`);
  }

  return lines.join('\n');
}

/**
 * Genera archivo JSON Newline-Delimited (JSONL) para el comando `bq load`
 */
export function generateBigQueryTransactionsJsonl(transactions: Transaction[]): string {
  return transactions.map(tx => {
    return JSON.stringify({
      id_transaccion: tx.id,
      tipo_movimiento: tx.movementType,
      id_cuenta_origen: tx.accountId || null,
      id_cuenta_destino: tx.destinationAccountId || null,
      id_tarjeta_credito: tx.creditCardId || null,
      monto: tx.monto,
      id_imputacion: tx.tipoImputacion || null,
      nombre_categoria: tx.categoria,
      nombre_subcategoria: tx.subcategoria || null,
      fecha_registro: tx.fechaRegistro,
      hora_registro: tx.horaRegistro ? `${tx.horaRegistro}:00` : null,
      fecha_contable: tx.fechaContable,
      detalle: tx.detalle,
      comprobante_url: tx.comprobanteUrl || null,
      comprobante_nombre: tx.comprobanteNombre || null,
      estado: tx.estado,
      cuota_actual: tx.cuotas?.actual || null,
      cuotas_totales: tx.cuotas?.total || null,
      fecha_creacion_registro: tx.createdAt || new Date().toISOString(),
      fecha_actualizacion_registro: new Date().toISOString()
    });
  }).join('\n');
}
