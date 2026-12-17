#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
if [ ! -e .env ]; then
  key=$(openssl rand -hex 20)
  (set -C; printf 'ROAM_PASSWORD=%s\nSECURE_COOKIE=1\nROAM_PORT=8787\n' "$key" > .env)
  echo '密码已保存在 .env。请通过安全终端查看。'
fi
docker compose up -d --build
docker compose ps
