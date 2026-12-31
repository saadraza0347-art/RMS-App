# Production image for the RMS API (Cloud Run, Render, Railway, or any Docker host).
FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# Cloud Run sets PORT (8080). index.js reads it.
EXPOSE 8080
CMD ["node", "index.js"]
