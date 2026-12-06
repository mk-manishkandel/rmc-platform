# 00 — Project Decisions

The decisions agreed so far for the RMC Platform. Update this file when a decision changes.

## Scope

| Decision | Value |
|---|---|
| Owner | BIC Research Management Cell (RMC) |
| What it hosts | **One journal** now; **conferences** later (phase 5) |
| Journal structure | Journal → yearly **Volume** → any number of **Editions** (regular / special) |
| Review mode | Chosen **per edition**: double-blind, single-blind or open |
| Payments | None for the journal. Conference registration fees later |
| Build vs. adopt | Custom build (not OJS) |

## Technology

| Layer | Choice |
|---|---|
| Backend | Python, **Django 5** + **Django REST Framework**, OpenAPI via **drf-spectacular** |
| Auth | **django-allauth (headless)**: email/password, Google, ORCID; 2FA for editors and admins |
| Workflow | **django-fsm-2** state machine on submissions |
| Audit | **django-auditlog** + a domain timeline (`SubmissionEvent`) |
| Content & privacy | Admin-editable pages with version history; consent records per policy version; data export/deletion requests; automatic data retention. Targets Nepal's Individual Privacy Act 2075 and GDPR |
| Background jobs | **Celery + Redis**, **Celery Beat** for reminders and deadlines |
| Database | **PostgreSQL 16** |
| Files | Server disk (`/opt/rmc-journal/data/media`) through **django-storages**, so S3/Garage can be switched in later by configuration |
| PDFs | **WeasyPrint** (certificates, decision letters) |
| Frontend | **Next.js (App Router) + TypeScript**, Tailwind CSS, shadcn/ui, TanStack Query/Table, React Hook Form + Zod, generated OpenAPI client, Uppy chunked uploads, next-intl |
| Testing | pytest-django, Vitest, Playwright |

## Hosting

| Item | Value |
|---|---|
| Server | Proxmox LXC **108 `rmc-journal.30`**, IP **11.11.11.30**, Ubuntu 24.04, Docker |
| Reverse proxy | Existing **Traefik v3** on `traefik.5` (11.11.11.5), file `/etc/traefik/conf.d/rmc-bic-edu-np.yml` |
| Public domain | **https://rmc.bic.edu.np** (via Cloudflare) |
| Routing | `/api/*`, `/admin/*` → Django on `:8000`; everything else → Next.js on `:3000` |
| Firewall | Ports 3000/8000 reachable only from Traefik; SSH from the LAN only |
| Backups | Proxmox jobs: nightly to Storage3 and every 6 hours to PBS. Plus a nightly `pg_dump` inside the app |
| Uploads | Chunked (Traefik has a 60 s request timeout; Cloudflare has a 100 MB request limit) |

## URL plan

| Path | Purpose |
|---|---|
| `/` | RMC portal home |
| `/journal/...` | Journal public site |
| `/conferences/<slug>/...` | Conference sites (later) |
| `/dashboard/...` | Logged-in workspace (author, reviewer, editor, admin) |
| `/api/...` | REST API |
| `/admin/` | Django super-admin back office |
