#!/usr/bin/env bash
# Pull the latest code, back up the database, rebuild and restart. Run on rmc-journal.30.
set -euo pipefail
cd "$(dirname "$0")"
REF="${1:-main}"

git -C .. fetch --quiet origin "$REF"
git -C .. checkout --quiet --detach FETCH_HEAD
echo "Deploying $(git -C .. log --oneline -1)"

# (Not `ps | grep -q`: with pipefail, grep exiting early made this check fail silently.)
if [ -n "$(docker compose ps --status running -q postgres)" ]; then
  bash ./backup.sh pre-deploy
fi

docker compose build --pull
docker compose up -d postgres redis
docker compose run --rm api python manage.py migrate --noinput
docker compose up -d --remove-orphans
docker image prune -f >/dev/null
docker compose ps
