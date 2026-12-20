# Pinned base image (tag + digest) so rebuilds are reproducible and a base
# update is a deliberate, reviewable change. To update: pick the new 24.x
# LTS patch tag, get its digest from Docker Hub
# (https://hub.docker.com/v2/repositories/library/node/tags/<tag> -> "digest"),
# update both parts below, rebuild, and verify /ready + tests before deploy.
ARG BASE_REGISTRY=docker.arvancloud.ir/library
FROM ${BASE_REGISTRY}/node:24.24.0-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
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
