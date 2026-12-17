FROM node:24-slim
WORKDIR /app/reminder-server
COPY reminder-server/package.json reminder-server/package-lock.json ./
RUN npm ci --omit=dev
COPY reminder-server/ ./
ENV PORT=8080 BIND=0.0.0.0 DB_PATH=/data/karnama.sqlite
VOLUME ["/data"]
EXPOSE 8080
CMD ["node", "server.js"]
