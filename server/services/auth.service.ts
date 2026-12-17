import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

interface AuthCredentials {
  password: string;
  defaultEmail?: string;
  description?: string;
  updatedAt?: string;
}

const CREDENTIALS_FILE = path.resolve(process.cwd(), 'server/config/auth.credentials.json');
const SECRET_KEY = process.env.AUTH_SECRET || 'ga-finan-super-secret-key-2026';

export class AuthService {
  private getCredentials(): AuthCredentials {
    try {
      if (!fs.existsSync(CREDENTIALS_FILE)) {
        const defaultCreds: AuthCredentials = {
          password: '11032027',
          defaultEmail: 'admin@gafinan.cl',
          description: 'Credenciales de acceso para GA_Finan.',
          updatedAt: new Date().toISOString(),
        };
        fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(defaultCreds, null, 2), 'utf-8');
        return defaultCreds;
      }
      const raw = fs.readFileSync(CREDENTIALS_FILE, 'utf-8');
      return JSON.parse(raw);
    } catch (err: any) {
      console.error('Error al leer credenciales:', err.message);
      return { password: '11032027', defaultEmail: 'admin@gafinan.cl' };
    }
  }

  public login(email: string, password: string): { token: string; user: { email: string; name: string } } {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPass = (password || '').trim();

    if (!cleanEmail) {
      throw new Error('El correo electrónico es requerido');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      throw new Error('El formato del correo electrónico no es válido');
    }

    if (!cleanPass) {
      throw new Error('La contraseña es requerida');
    }

    const creds = this.getCredentials();

    if (cleanPass !== creds.password) {
      throw new Error('Contraseña incorrecta');
    }

    // Generate signed token
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        email: cleanEmail,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
      })
    ).toString('base64url');

    const signature = crypto
      .createHmac('sha256', SECRET_KEY)
      .update(`${header}.${payload}`)
      .digest('base64url');

    const token = `${header}.${payload}.${signature}`;

    const userName = cleanEmail.split('@')[0];
    const formattedName = userName.charAt(0).toUpperCase() + userName.slice(1);

    return {
      token,
      user: {
        email: cleanEmail,
        name: formattedName,
      },
    };
  }

  public verifyToken(token: string): { email: string; valid: boolean } {
    try {
      if (!token) throw new Error('Token ausente');
      const parts = token.split('.');
      if (parts.length !== 3) throw new Error('Token malformado');

      const [header, payload, signature] = parts;
      const expectedSig = crypto
        .createHmac('sha256', SECRET_KEY)
        .update(`${header}.${payload}`)
        .digest('base64url');

      if (signature !== expectedSig) {
        throw new Error('Firma de token inválida');
      }

      const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
      if (decoded.exp && decoded.exp < Date.now()) {
        throw new Error('Sesión expirada');
      }

      return { email: decoded.email, valid: true };
    } catch (err: any) {
      return { email: '', valid: false };
    }
  }
}

export const authService = new AuthService();
