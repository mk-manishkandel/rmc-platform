#!/usr/bin/env bash
# Pull the latest code, back up the database, rebuild and restart. Run on rmc-journal.30.
set -euo pipefail
cd "$(dirname "$0")"
REF="${1:-main}"

git -C .. fetch --quiet origin "$REF"
git -C .. checkout --quiet --detach FETCH_HEAD
echo "Deploying $(git -C .. log --oneline -1)"

if docker compose ps --status running postgres | grep -q postgres; then
  ts=$(date +%Y%m%d-%H%M%S)
  docker compose exec -T postgres pg_dump -U rmc -Fc rmc > "/opt/rmc-journal/backups/pre-deploy-$ts.dump"
  ls -1t /opt/rmc-journal/backups/pre-deploy-*.dump | tail -n +15 | xargs -r rm --
fi

docker compose build --pull
docker compose up -d postgres redis
docker compose run --rm api python manage.py migrate --noinput
docker compose up -d --remove-orphans
docker image prune -f >/dev/null
docker compose ps
