#!/usr/bin/env bash
# Ships this checkout to the shared box and rebuilds Noor's containers. Server .env files are never sent or touched.
set -euo pipefail

[ -f .env.deploy ] && . ./.env.deploy
HOST=${NOOR_HOST:?put NOOR_HOST=root@your-server in .env.deploy}
DIR=/srv/noor

rsync -az --delete \
  --exclude .git --exclude node_modules --exclude .next \
  --exclude '.env*' --exclude .claude \
  ./ "$HOST:$DIR/"

ssh "$HOST" "set -e
  cd $DIR
  docker compose up -d --build
  docker image prune -f
  sleep 3
  docker compose exec -T api node -e \"fetch('http://localhost:3001/v1/health').then(r => r.text()).then(console.log)\""
