# The web version of the app and the administration site, served by Caddy. Built from the root of the monorepo:
# `docker build -f mobile/Dockerfile --build-arg API_URL=/api .`
# `Dockerfile.dockerignore`, next to this file, lists what the build may read.

#
# 🛠️ Builder
#
FROM node:26.15.1-alpine3.24 AS builder

# Node no longer bundles corepack, which installs the Yarn of `packageManager`.
RUN npm install --global corepack@0.36.0 && corepack enable

USER node

WORKDIR /usr/src/app

COPY --chown=node:node package.json yarn.lock .yarnrc.yml ./
COPY --chown=node:node .yarn/patches/ .yarn/patches/
# Yarn reads the manifest of every workspace, even those the app does not use.
COPY --chown=node:node admin/package.json admin/
COPY --chown=node:node backend/package.json backend/
COPY --chown=node:node drizzle-pg-dialect/package.json drizzle-pg-dialect/
COPY --chown=node:node drizzle-pg-extended/package.json drizzle-pg-extended/
COPY --chown=node:node eslint-plugin-drizzle-pg-dialect/package.json eslint-plugin-drizzle-pg-dialect/
COPY --chown=node:node eslint-plugin-drizzle-pg-extended/package.json eslint-plugin-drizzle-pg-extended/
COPY --chown=node:node design-system/package.json design-system/
COPY --chown=node:node mobile/package.json mobile/

RUN yarn workspaces focus @food/admin @food/mobile

COPY --chown=node:node design-system/ design-system/
COPY --chown=node:node admin/ admin/
COPY --chown=node:node mobile/ mobile/

RUN yarn workspace @food/admin build

# Address of the API, written in the files of the app: a full one, or a path on the domain that serves the app.
ARG API_URL
RUN EXPO_PUBLIC_API_URL="${API_URL:?}" EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1 \
  yarn workspace @food/mobile expo export --platform web

#
# 🚀 Server
#
FROM caddy:2.11.9-alpine

COPY --from=builder /usr/src/app/mobile/dist /srv
COPY --from=builder /usr/src/app/admin/dist /srv/admin
