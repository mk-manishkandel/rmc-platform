# RMC Platform

Research platform for the **BIC Research Management Cell** — journal publishing (yearly volumes, regular and special editions) and, later, conference management.

- **Live:** https://rmc.bic.edu.np
- **Backend:** Django 5 (REST API), PostgreSQL, Celery + Redis
- **Frontend:** Next.js (App Router) + TypeScript, Tailwind CSS, shadcn/ui
- **Hosting:** Docker Compose on `rmc-journal.30` (11.11.11.30), behind Traefik + Cloudflare

Status: planning and scaffolding.

## Documentation

- [00 — Project decisions](docs/00-decisions.md): scope, stack, hosting, URLs
- [01 — Domain model](docs/01-domain-model.md): database schema, workflows, anonymity rules
- [02 — Screen list](docs/02-screens.md): every screen by role, with delivery phase
- [03 — Platform requirements](docs/03-platform-requirements.md): security, files, indexing, operations, training
