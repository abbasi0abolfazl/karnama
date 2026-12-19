FROM node:24-slim
WORKDIR /app/reminder-server
COPY reminder-server/package.json reminder-server/package-lock.json ./
RUN npm ci --omit=dev
COPY reminder-server/server.js ./
COPY reminder-server/src ./src
COPY reminder-server/migrations ./migrations
RUN mkdir -p /data && chown -R node:node /app /data
USER node
ENV PORT=8080 BIND=0.0.0.0 DB_PATH=/data/karnama.sqlite
VOLUME ["/data"]
EXPOSE 8080
CMD ["node", "server.js"]
