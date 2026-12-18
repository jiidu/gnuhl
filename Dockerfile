# GnuHL game server
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js LICENSE NOTICE ADDITIONAL-TERMS.md ./
COPY public ./public
ENV GNUHL_CONFIG=/data/server.config.json
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "server.js"]
