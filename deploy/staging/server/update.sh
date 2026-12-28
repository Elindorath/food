#!/bin/sh
# Run by a timer on the server: starts the images last published, if they have changed.
set -eu
cd "$(dirname "$0")/.."

docker compose pull --quiet

images=$(docker compose config --images | sort -u | xargs docker image inspect --format '{{.Id}}')

if [ "$images" = "$(cat .deployed 2> /dev/null || true)" ]; then
  exit 0
fi

docker compose up --detach --no-build --remove-orphans
echo "$images" > .deployed
# The disk is small: the images replaced go.
docker image prune --force
