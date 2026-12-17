import { Request, Response, NextFunction } from 'express';
import { transactionsService } from '../services/transactions.service';
import { vertexReceiptService } from '../services/vertexReceipt.service';
import { MovementType, TransactionStatus } from '../types/entities';

export class TransactionsController {
  async analyzeReceipt(req: Request, res: Response, next: NextFunction) {
    try {
      const { imageBase64, mimeType } = req.body || {};
      if (!imageBase64) {
        return res.status(400).json({
          success: false,
          error: 'Se requiere la imagen del comprobante (imageBase64) para analizar con Vertex AI.',
        });
      }
      const result = await vertexReceiptService.analyzeReceiptForDetail(imageBase64, mimeType);
      return res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async analyzeStatement(req: Request, res: Response, next: NextFunction) {
    try {
      const { fileBase64, mimeType, fileName, bankName, accountNumber } = req.body || {};
      if (!fileBase64) {
        return res.status(400).json({
          success: false,
          error: 'Se requiere el archivo de la cartola bancaria (fileBase64) para analizar con Vertex AI.',
        });
      }
      const result = await vertexReceiptService.analyzeBankStatement({
        fileBase64,
        mimeType,
        fileName,
        bankName,
        accountNumber,
      });
      return res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        startDate,
        endDate,
        dateField,
        tipoMovimiento,
        accountId,
        creditCardId,
        categoria,
        estado,
        search,
        limit,
        offset,
        sortOrder,
      } = req.query;

      const result = await transactionsService.getAll({
        startDate: startDate as string,
        endDate: endDate as string,
        dateField: dateField as 'fecha_contable' | 'fecha_registro',
        tipoMovimiento: tipoMovimiento as MovementType,
        accountId: accountId as string,
        creditCardId: creditCardId as string,
        categoria: categoria as string,
        estado: estado as TransactionStatus,
        search: search as string,
        limit: limit ? parseInt(limit as string, 10) : 50,
        offset: offset ? parseInt(offset as string, 10) : 0,
        sortOrder: sortOrder as any,
      });

      return res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const fechaContable = req.query.fechaContable as string | undefined;
      const tx = await transactionsService.getById(id, fechaContable);
      if (!tx) {
        return res.status(404).json({ success: false, error: 'Transacción no encontrada' });
      }
      return res.json({ success: true, data: tx });
    } catch (err) {
      next(err);
    }
  }

  async upsert(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await transactionsService.upsert(req.body);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  async toggleStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const fechaContable = req.query.fechaContable as string | undefined;
      const updated = await transactionsService.toggleStatus(id, fechaContable);
      return res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const fechaContable = (req.query.fechaContable as string) || (req.body?.fecha_contable as string);
      const result = await transactionsService.delete(id, fechaContable);
      return res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
}

export const transactionsController = new TransactionsController();
