# Built from the root of the monorepo: `docker build -f backend/Dockerfile .`
# `Dockerfile.dockerignore`, next to this file, lists what the build may read.

#
# 🧑‍💻 Development
#
FROM node:26.15.1-alpine3.24 AS dev

# Node no longer bundles corepack, which installs the Yarn of `packageManager`.
RUN npm install --global corepack@0.36.0 && corepack enable

USER node

WORKDIR /usr/src/app

ENV NODE_ENV=development

COPY --chown=node:node package.json yarn.lock .yarnrc.yml ./
# Yarn reads the manifest of every workspace, even those the backend does not use.
COPY --chown=node:node admin/package.json admin/
COPY --chown=node:node backend/package.json backend/
COPY --chown=node:node drizzle-pg-dialect/package.json drizzle-pg-dialect/
COPY --chown=node:node drizzle-pg-extended/package.json drizzle-pg-extended/
COPY --chown=node:node eslint-plugin-drizzle-pg-dialect/package.json eslint-plugin-drizzle-pg-dialect/
COPY --chown=node:node eslint-plugin-drizzle-pg-extended/package.json eslint-plugin-drizzle-pg-extended/
COPY --chown=node:node design-system/package.json design-system/
COPY --chown=node:node mobile/package.json mobile/

# The dependencies of the backend and of the workspaces it depends on.
RUN yarn workspaces focus @food/backend

#
# 🛠️ Production builder
#
FROM node:26.15.1-alpine3.24 AS builder

# Node no longer bundles corepack, which installs the Yarn of `packageManager`.
RUN npm install --global corepack@0.36.0 && corepack enable

USER node

WORKDIR /usr/src/app

ENV NODE_ENV=production

COPY --chown=node:node --from=dev /usr/src/app ./
COPY --chown=node:node backend/ backend/
COPY --chown=node:node drizzle-pg-dialect/ drizzle-pg-dialect/
COPY --chown=node:node drizzle-pg-extended/ drizzle-pg-extended/

RUN yarn workspace @food/backend build

#
# 🗃️ Migrations and seed, run before the server starts
#
FROM builder AS migrator

WORKDIR /usr/src/app/backend

CMD ["sh", "-c", "yarn db:migrate && yarn db:seed"]

#
# ✂️ What the server needs
#
FROM builder AS pruner

RUN yarn workspaces focus --production @food/backend \
  && yarn cache clean --all \
  && rm -rf admin backend/.drizzle backend/assets backend/drizzle.config.ts backend/src design-system eslint-plugin-drizzle-pg-dialect eslint-plugin-drizzle-pg-extended mobile

#
# 🚀 Production server
#
FROM node:26.15.1-alpine3.24 AS production

USER node

WORKDIR /usr/src/app

ENV NODE_ENV=production

# `drizzle-pg-dialect` and `drizzle-pg-extended` are loaded from their TypeScript sources: Node strips their types.
COPY --chown=node:node --from=pruner /usr/src/app ./

WORKDIR /usr/src/app/backend

CMD ["node", "dist/main.js"]
