import { queryBigQuery, getTablePath } from '../config/bigquery';
import { CategoryEntity } from '../types/entities';
import crypto from 'crypto';

const TABLE = getTablePath('dim_categorias');

export class CategoriesService {
  private mapToDto(row: any): any {
    if (!row) return null;
    return {
      id: row.id_categoria,
      name: row.nombre_categoria,
      type: row.tipo_flujo,
      icon: row.icono || 'Tag',
      color: row.color_hex || '#6366F1',
      isFavorite: Boolean(row.es_favorita),
      subcategories: row.subcategorias || [],
      favoriteSubcategories: row.subcategorias_favoritas || [],
      // Snake_case support
      id_categoria: row.id_categoria,
      nombre_categoria: row.nombre_categoria,
      tipo_flujo: row.tipo_flujo,
      icono: row.icono,
      color_hex: row.color_hex,
      es_favorita: Boolean(row.es_favorita),
      subcategorias: row.subcategorias || [],
      subcategorias_favoritas: row.subcategorias_favoritas || [],
    };
  }

  async getAll(tipoFlujo?: string): Promise<any[]> {
    let whereClause = 'WHERE TRUE';
    const params: Record<string, any> = {};

    if (tipoFlujo && tipoFlujo !== 'todos') {
      whereClause = 'WHERE tipo_flujo = @tipoFlujo OR tipo_flujo = "ambos"';
      params.tipoFlujo = tipoFlujo;
    }

    const sql = `
      SELECT 
        id_categoria,
        nombre_categoria,
        tipo_flujo,
        icono,
        color_hex,
        es_favorita,
        subcategorias,
        subcategorias_favoritas,
        CAST(fecha_creacion AS STRING) AS fecha_creacion,
        CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
      FROM ${TABLE}
      ${whereClause}
      ORDER BY es_favorita DESC, nombre_categoria ASC
    `;
    const rows = await queryBigQuery<CategoryEntity>(sql, params);
    return rows.map(r => this.mapToDto(r));
  }

  async getById(id: string): Promise<any | null> {
    const sql = `
      SELECT 
        id_categoria,
        nombre_categoria,
        tipo_flujo,
        icono,
        color_hex,
        es_favorita,
        subcategorias,
        subcategorias_favoritas,
        CAST(fecha_creacion AS STRING) AS fecha_creacion,
        CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
      FROM ${TABLE}
      WHERE id_categoria = @id
      LIMIT 1
    `;
    const rows = await queryBigQuery<CategoryEntity>(sql, { id });
    return this.mapToDto(rows[0]);
  }

  async create(data: any): Promise<any> {
    const id = data.id_categoria || data.id || `cat-${crypto.randomUUID()}`;
    const nombreCategoria = data.nombre_categoria || data.name;
    const tipoFlujo = data.tipo_flujo || data.type || 'egreso';
    const icono = data.icono || data.icon || 'Tag';
    const colorHex = data.color_hex || data.color || '#4F46E5';
    const esFavorita = Boolean(data.es_favorita ?? data.isFavorite ?? false);
    const subcategorias = data.subcategorias || data.subcategories || [];
    const subcategoriasFavoritas = data.subcategorias_favoritas || data.favoriteSubcategories || [];

    const sql = `
      INSERT INTO ${TABLE} (
        id_categoria, nombre_categoria, tipo_flujo, icono, color_hex,
        es_favorita, subcategorias, subcategorias_favoritas,
        fecha_creacion, fecha_actualizacion
      ) VALUES (
        @id, @nombre_categoria, @tipo_flujo, @icono, @color_hex,
        @es_favorita, @subcategorias, @subcategorias_favoritas,
        CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()
      )
    `;

    await queryBigQuery(sql, {
      id,
      nombre_categoria: nombreCategoria,
      tipo_flujo: tipoFlujo,
      icono,
      color_hex: colorHex,
      es_favorita: esFavorita,
      subcategorias,
      subcategorias_favoritas: subcategoriasFavoritas,
    });

    const created = await this.getById(id);
    if (!created) throw new Error('Error al verificar categoría creada en BigQuery.');
    return created;
  }

  async update(id: string, data: any): Promise<any> {
    const existing = await this.getById(id);
    if (!existing) throw new Error(`Categoría no encontrada: ${id}`);

    const updates: string[] = ['fecha_actualizacion = CURRENT_TIMESTAMP()'];
    const params: Record<string, any> = { id };

    const nombreCategoria = data.nombre_categoria ?? data.name;
    if (nombreCategoria !== undefined) {
      updates.push('nombre_categoria = @nombre_categoria');
      params.nombre_categoria = nombreCategoria;
    }
    const tipoFlujo = data.tipo_flujo ?? data.type;
    if (tipoFlujo !== undefined) {
      updates.push('tipo_flujo = @tipo_flujo');
      params.tipo_flujo = tipoFlujo;
    }
    const icono = data.icono ?? data.icon;
    if (icono !== undefined) {
      updates.push('icono = @icono');
      params.icono = icono;
    }
    const colorHex = data.color_hex ?? data.color;
    if (colorHex !== undefined) {
      updates.push('color_hex = @color_hex');
      params.color_hex = colorHex;
    }
    const esFavorita = data.es_favorita ?? data.isFavorite;
    if (esFavorita !== undefined) {
      updates.push('es_favorita = @es_favorita');
      params.es_favorita = Boolean(esFavorita);
    }
    const subcategorias = data.subcategorias ?? data.subcategories;
    if (subcategorias !== undefined) {
      updates.push('subcategorias = @subcategorias');
      params.subcategorias = subcategorias;
    }
    const subcategoriasFavoritas = data.subcategorias_favoritas ?? data.favoriteSubcategories;
    if (subcategoriasFavoritas !== undefined) {
      updates.push('subcategorias_favoritas = @subcategorias_favoritas');
      params.subcategorias_favoritas = subcategoriasFavoritas;
    }

    const sql = `
      UPDATE ${TABLE}
      SET ${updates.join(', ')}
      WHERE id_categoria = @id
    `;

    await queryBigQuery(sql, params);
    const updated = await this.getById(id);
    return updated!;
  }

  async addSubcategory(catId: string, subcategoryName: string): Promise<CategoryEntity> {
    const cat = await this.getById(catId);
    if (!cat) throw new Error(`Categoría no encontrada: ${catId}`);

    const currentSubs = cat.subcategorias || [];
    if (currentSubs.includes(subcategoryName)) {
      return cat;
    }

    const newSubs = [...currentSubs, subcategoryName];
    return this.update(catId, { subcategorias: newSubs });
  }

  async removeSubcategory(catId: string, subcategoryName: string): Promise<CategoryEntity> {
    const cat = await this.getById(catId);
    if (!cat) throw new Error(`Categoría no encontrada: ${catId}`);

    const newSubs = (cat.subcategorias || []).filter((s: string) => s !== subcategoryName);
    const newFavSubs = (cat.subcategorias_favoritas || []).filter((s: string) => s !== subcategoryName);
    return this.update(catId, { subcategorias: newSubs, subcategorias_favoritas: newFavSubs });
  }

  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    const existing = await this.getById(id);
    if (!existing) throw new Error(`Categoría no encontrada para eliminar: ${id}`);

    const sql = `DELETE FROM ${TABLE} WHERE id_categoria = @id`;
    await queryBigQuery(sql, { id });
    return { id, deleted: true };
  }
}

export const categoriesService = new CategoriesService();
