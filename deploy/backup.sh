#!/usr/bin/env bash
# Dump the database and archive uploaded files into /opt/rmc-journal/backups.
#   bash backup.sh            nightly backup (keeps 14)
#   bash backup.sh pre-deploy before a deploy (keeps 10)
# Proxmox also copies this whole container to PBS every 6 hours, so these files go off-host.
set -euo pipefail
# Dumps hold the whole database: only root may read them, whatever the shell's umask.
umask 077
cd "$(dirname "$0")"
KIND="${1:-nightly}"
KEEP=$([ "$KIND" = nightly ] && echo 14 || echo 10)
DIR=/opt/rmc-journal/backups
ts=$(date +%Y%m%d-%H%M%S)
mkdir -p "$DIR"
chmod 700 "$DIR"

tmp="$DIR/.$KIND-$ts.dump"
docker compose exec -T postgres pg_dump -U rmc -Fc rmc > "$tmp"
# A dump that pg_restore cannot list is useless: fail loudly instead of keeping it.
docker compose exec -T postgres pg_restore --list < "$tmp" > /dev/null
mv "$tmp" "$DIR/$KIND-$ts.dump"
tar -C /opt/rmc-journal/data -czf "$DIR/$KIND-$ts-media.tar.gz" media

ls -1t "$DIR/$KIND"-*.dump | tail -n +$((KEEP + 1)) | xargs -r rm --
ls -1t "$DIR/$KIND"-*-media.tar.gz | tail -n +$((KEEP + 1)) | xargs -r rm --
echo "Backed up to $DIR/$KIND-$ts.dump and media archive"
