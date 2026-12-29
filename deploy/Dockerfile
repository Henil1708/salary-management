FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
COPY browser-test/package.json browser-test/
# No install scripts: better-sqlite3 brings a ready file for Linux, so no compiler is needed.
RUN npm ci --omit=dev --ignore-scripts -w server

COPY server/src server/src
COPY server/scripts server/scripts

# Not root. The folders for the data must belong to this user, number 1000.
USER node
ENV HOST=0.0.0.0 DATABASE_PATH=/data/salary.db
CMD ["node", "server/src/main.ts"]
