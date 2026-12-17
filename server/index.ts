import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import apiRoutes from './routes';
import { errorHandler } from './middlewares/errorHandler';
import { GCP_PROJECT_ID, BIGQUERY_DATASET } from './config/bigquery';

import path from 'path';
import fs from 'fs';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const HOST = '0.0.0.0';

// Middlewares
app.use(cors({
  origin: '*', // Permite llamadas desde el frontend de desarrollo (localhost:3000) o producción
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '15mb' })); // Soporte para imágenes de comprobantes en base64
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Logging simple de peticiones
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[HTTP] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Rutas de la API
app.use('/api', apiRoutes);

// Servir archivos estáticos del frontend compilado (dist/) en Cloud Run / Producción
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('sw.js')) {
        res.setHeader('Service-Worker-Allowed', '/');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    }
  }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Manejador 404 para rutas API no existentes
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    error: `Ruta de API no encontrada: ${req.method} ${req.originalUrl}`,
  });
});

// Manejador 404 general para rutas no existentes cuando dist no está disponible
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
});

// Middleware centralizado de errores
app.use(errorHandler);

// Arranque del servidor
app.listen(PORT, HOST, () => {
  console.log('================================================================');
  console.log(`🚀 GA_Finan Backend Modular Activo`);
  console.log(`📡 URL: http://${HOST}:${PORT}`);
  console.log(`📊 BigQuery Target: ${GCP_PROJECT_ID}.${BIGQUERY_DATASET}`);
  console.log(`🩺 Health check: http://${HOST}:${PORT}/api/health`);
  console.log('================================================================');
});

export default app;
