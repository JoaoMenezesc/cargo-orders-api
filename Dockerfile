# syntax=docker/dockerfile:1

# ---- build: installs everything, generates the Prisma client and compiles ----
FROM node:24-alpine AS build
WORKDIR /app

# prisma generate (run by postinstall) does not connect to the database,
# but prisma.config.ts requires the variable to exist.
ARG DATABASE_URL=postgresql://build:build@localhost:5432/build

COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

# ---- runtime: production dependencies and the compiled code only ----
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
# The Prisma CLI and TypeScript are dev dependencies and also optional peers of
# @prisma/client, so npm only leaves them out with both --omit flags.
# --ignore-scripts: the Prisma client is already compiled into dist.
RUN npm ci --omit=dev --omit=optional --ignore-scripts && npm cache clean --force

COPY --from=build /app/dist ./dist

USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
