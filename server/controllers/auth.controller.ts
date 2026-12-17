import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';

export class AuthController {
  public login(req: Request, res: Response, next: NextFunction): void {
    try {
      const { email, password } = req.body;
      const result = authService.login(email, password);
      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  public verify(req: Request, res: Response, next: NextFunction): void {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.split(' ')[1]
        : req.body?.token;

      if (!token) {
        res.status(401).json({ success: false, error: 'No se proporcionó token de autenticación' });
        return;
      }

      const result = authService.verifyToken(token);
      if (!result.valid) {
        res.status(401).json({ success: false, error: 'Token inválido o expirado' });
        return;
      }

      const userName = result.email.split('@')[0];
      const formattedName = userName.charAt(0).toUpperCase() + userName.slice(1);

      res.status(200).json({
        success: true,
        user: {
          email: result.email,
          name: formattedName,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  public logout(_req: Request, res: Response): void {
    res.status(200).json({
      success: true,
      message: 'Sesión cerrada correctamente',
    });
  }
}

export const authController = new AuthController();
