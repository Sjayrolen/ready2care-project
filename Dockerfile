FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-alpine AS backend-builder
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm install
COPY backend/ ./
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app/backend

# Copy backend compiled output and its node_modules
COPY --from=backend-builder /app/backend/dist ./dist
COPY --from=backend-builder /app/backend/node_modules ./node_modules
COPY --from=backend-builder /app/backend/package.json ./package.json

# server.ts resolves __dirname/../public = /app/backend/dist/../public = /app/backend/public
# so frontend dist goes there
COPY --from=frontend-builder /app/frontend/dist ./public

# server.ts resolves __dirname/../data = /app/backend/dist/../data = /app/backend/data
RUN mkdir -p /app/backend/data

# Copy .env so SMTP credentials are available at runtime
COPY backend/.env .env

EXPOSE 8080
ENV PORT=8080
ENV NODE_ENV=production

CMD ["node", "dist/server.js"]
