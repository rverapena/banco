import { Request, Response, NextFunction } from 'express';
import { fuelService } from '../services/fuel.service';

export class FuelController {
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const { vehiculo, startDate, endDate } = req.query;
      const result = await fuelService.getAll({
        vehiculo: vehiculo as string,
        startDate: startDate as string,
        endDate: endDate as string,
      });
      return res.json({ success: true, count: result.total, data: result.data });
    } catch (err) {
      next(err);
    }
  }

  async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await fuelService.getSummary();
      return res.json({ success: true, data: summary });
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const { vehiculo, fecha, hora, kilometraje, litros } = req.body;
      if (!vehiculo || !String(vehiculo).trim()) {
        return res.status(400).json({ success: false, error: 'El identificador o patente del vehículo es obligatorio.' });
      }
      if (!fecha) {
        return res.status(400).json({ success: false, error: 'La fecha de carga es obligatoria.' });
      }
      if (kilometraje === undefined || kilometraje === null || isNaN(Number(kilometraje)) || Number(kilometraje) < 0) {
        return res.status(400).json({ success: false, error: 'El kilometraje debe ser un número entero válido mayor o igual a 0.' });
      }
      if (litros !== undefined && litros !== null && (isNaN(Number(litros)) || Number(litros) < 0)) {
        return res.status(400).json({ success: false, error: 'La cantidad de litros debe ser un número mayor o igual a 0.' });
      }

      const item = await fuelService.create({
        vehiculo,
        fecha,
        hora,
        kilometraje: Number(kilometraje),
        litros: Number(litros || 0),
      });
      return res.status(201).json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { vehiculo, fecha, hora, kilometraje, litros } = req.body;
      if (vehiculo !== undefined && !String(vehiculo).trim()) {
        return res.status(400).json({ success: false, error: 'El identificador o patente del vehículo no puede estar vacío.' });
      }
      if (kilometraje !== undefined && (isNaN(Number(kilometraje)) || Number(kilometraje) < 0)) {
        return res.status(400).json({ success: false, error: 'El kilometraje debe ser un número entero válido.' });
      }
      if (litros !== undefined && (isNaN(Number(litros)) || Number(litros) < 0)) {
        return res.status(400).json({ success: false, error: 'La cantidad de litros debe ser mayor o igual a 0.' });
      }

      const updated = await fuelService.update(id, {
        vehiculo,
        fecha,
        hora,
        kilometraje: kilometraje !== undefined ? Number(kilometraje) : undefined,
        litros: litros !== undefined ? Number(litros) : undefined,
      });
      return res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await fuelService.delete(id);
      return res.json({ success: true, message: 'Registro de combustible eliminado con éxito' });
    } catch (err) {
      next(err);
    }
  }
}

export const fuelController = new FuelController();
