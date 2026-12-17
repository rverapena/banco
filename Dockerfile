# ==========================================
# Etapa 1: Build de la Aplicación
# ==========================================
FROM node:22-slim AS builder

WORKDIR /app

# Copiar manifiesto de dependencias
COPY package*.json ./
RUN npm ci

# Copiar código fuente
COPY . .

# Compilar frontend React (genera directorio dist/)
RUN npm run build

# ==========================================
# Etapa 2: Runtime de Producción
# ==========================================
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Instalar dependencias de producción (incluye tsx)
COPY package*.json ./
RUN npm ci --omit=dev

# Copiar frontend compilado desde la etapa de construcción
COPY --from=builder /app/dist ./dist

# Copiar backend y configuración de TypeScript
COPY server ./server
COPY tsconfig.json ./

# Exponer el puerto por defecto de Cloud Run (8080)
EXPOSE 8080

# Iniciar servidor Express full-stack sin overhead de npx en cold start
CMD ["node", "--import", "tsx", "server/index.ts"]
