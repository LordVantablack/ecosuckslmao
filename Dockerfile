# For testing on your own computer. The real app is hosted on Cloudflare, not from this image.
FROM node:22-slim
# The slim image has no list of trusted certificates, which sending notifications needs.
COPY --from=alpine:3 /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY --chown=node:node . .
RUN npm run build:try && mkdir -p .wrangler
ENV WRANGLER_SEND_METRICS=false
EXPOSE 8787
CMD ["node", "docker/start.mjs"]
