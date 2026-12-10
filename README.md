# RMC Platform

Research platform for the **BIC Research Management Cell**: journal publishing (yearly volumes, regular and special editions), conferences with registration and badges, and a list of papers BIC students and faculty published elsewhere.

- **Live:** https://rmc.bic.edu.np
- **Backend:** Django 5 (REST API), PostgreSQL, Celery + Redis
- **Frontend:** Next.js 16 (App Router) + React 19, TypeScript, Tailwind CSS 4
- **Hosting:** Docker Compose on `rmc-journal.30` (11.11.11.30), behind Traefik + Cloudflare

## Status

Live. Built so far:

- **Journals:** journal, issue, article, archive and search pages; past issues harvested from NepJOL (OAI-PMH)
- **Submissions:** author submission and editorial status workflow with a timeline; manuscripts served only after a permission check
- **Conferences:** public archive, registration with fee categories and payment methods, PDF badges with QR codes
- **Publications:** papers published elsewhere, listed after RMC approval, with ORCID import
- **Accounts and admin:** email, Google and ORCID login with 2FA; Unfold admin with login lockout and a permission grid

Not built yet: reviewer invitations and review reports, and the items marked *planned* in [00 — Project decisions](docs/00-decisions.md#technology). The full screen plan is in [02 — Screen list](docs/02-screens.md).

## Development

```bash
# Backend (settings will not load without these two variables)
cd backend && uv sync
DEBUG=1 SECRET_KEY=dev-only uv run pytest
DEBUG=1 SECRET_KEY=dev-only uv run python manage.py runserver

# Frontend
cd frontend && npm ci && npm run dev
```

Deploy: run `deploy/deploy.sh` on the server. It backs up the database, rebuilds, migrates and restarts. Host setup is in [deploy/host/README.md](deploy/host/README.md).

## Documentation

- [00 — Project decisions](docs/00-decisions.md): scope, stack, hosting, URLs
- [01 — Domain model](docs/01-domain-model.md): database schema, workflows, anonymity rules
- [02 — Screen list](docs/02-screens.md): every screen by role, with delivery phase
- [03 — Platform requirements](docs/03-platform-requirements.md): security, files, indexing, operations, training
