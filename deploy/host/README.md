# Host setup on rmc-journal.30

Install once (already done on the server):

    cp deploy/host/rmc-*.service deploy/host/rmc-*.timer /etc/systemd/system/
    systemctl daemon-reload
    systemctl enable --now rmc-firewall.service rmc-backup.timer

- `rmc-firewall.service`: ports 3000 and 8000 accept new connections only from Traefik.
- `rmc-backup.timer`: runs `deploy/backup.sh` at 02:30 every night (14 kept).

Restore a database dump:

    cd /opt/rmc-journal/app/deploy
    docker compose stop api worker beat frontend
    docker compose exec -T postgres pg_restore -U rmc -d rmc --clean --if-exists < /opt/rmc-journal/backups/<file>.dump
    docker compose up -d
