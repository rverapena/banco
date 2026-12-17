import { Request, Response, NextFunction } from 'express';
import { categoriesService } from '../services/categories.service';

export class CategoriesController {
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const tipoFlujo = req.query.tipo_flujo as string | undefined;
      const categories = await categoriesService.getAll(tipoFlujo);
      return res.json({ success: true, count: categories.length, data: categories });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const category = await categoriesService.getById(id);
      if (!category) {
        return res.status(404).json({ success: false, error: 'Categoría no encontrada' });
      }
      return res.json({ success: true, data: category });
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const newCategory = await categoriesService.create(req.body);
      return res.status(201).json({ success: true, data: newCategory });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await categoriesService.update(id, req.body);
      return res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async addSubcategory(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { name } = req.body;
      if (!name) {
        return res.status(400).json({ success: false, error: 'Nombre de subcategoría requerido' });
      }
      const updated = await categoriesService.addSubcategory(id, name);
      return res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async removeSubcategory(req: Request, res: Response, next: NextFunction) {
    try {
      const { id, subName } = req.params;
      const updated = await categoriesService.removeSubcategory(id, decodeURIComponent(subName));
      return res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await categoriesService.delete(id);
      return res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
}

export const categoriesController = new CategoriesController();
