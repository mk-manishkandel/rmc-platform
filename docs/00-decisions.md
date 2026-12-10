# 00 — Project Decisions

The decisions agreed so far for the RMC Platform. Update this file when a decision changes.

## Scope

| Decision | Value |
|---|---|
| Owner | BIC Research Management Cell (RMC) |
| What it hosts | **One journal: BIC Journal of Management (BIC JoM)**, already live with 3 volumes. Built to add **more journals** later without changes. **Conferences** (archive and registration) are live |
| Publishing model | **NepJOL stays the publisher of record** (option A). The RMC platform runs calls for papers, submission, peer review, decisions and production. Final articles are uploaded to NepJOL, which hosts the official PDF and issues the DOI (`10.3126/...`) free of charge |
| Journal website | Each journal gets its own pages on `rmc.bic.edu.np` showing all issues and articles. "Read PDF" and DOI links go to NepJOL |
| Past issues | Imported automatically from NepJOL's public metadata feed (OAI-PMH) and kept in sync; issues not on NepJOL are imported from PDF/CSV |
| Not needed | Own Crossref membership, own DOI deposits, own OAI-PMH server (NepJOL provides these) |
| Journal structure | Each journal → yearly **Volume** → any number of **Editions** (regular / special). Journals can also accept rolling submissions |
| Review mode | Chosen **per edition**: double-blind, single-blind or open |
| Payments | None for the journal. Conference registration records fees and payment methods |
| Build vs. adopt | Custom build (not OJS) |

## Technology

What the code uses today. Items marked *planned* were chosen but are not in the code yet.

| Layer | Choice |
|---|---|
| Backend | Python, **Django 5** + **Django REST Framework**, OpenAPI via **drf-spectacular** (schema and docs are staff-only outside DEBUG) |
| Admin | **django-unfold** |
| Auth | **django-allauth (headless)**: email/password, Google, ORCID; 2FA (allauth MFA) |
| Workflow | Submission status changes go through `apps/submissions/services.py`, each logged as a `SubmissionEvent`. `django-fsm-2` is a dependency but no model uses it yet |
| Audit | **django-auditlog** + a domain timeline (`SubmissionEvent`) |
| Content & privacy | *Planned:* admin-editable pages with version history; consent records per policy version; data export/deletion requests; automatic data retention. Targets Nepal's Individual Privacy Act 2075 and GDPR |
| Background jobs | **Celery + Redis**, **Celery Beat** for reminders and deadlines |
| Database | **PostgreSQL 16** |
| Files | Server disk (`/opt/rmc-journal/data/media`) through Django's `FileSystemStorage`. *Planned:* django-storages, so S3/Garage can be switched in by configuration |
| PDFs | Conference badges: SVG → PDF with **CairoSVG**, merged with **pypdf**, QR codes with **qrcode**. *Planned:* WeasyPrint for certificates and decision letters |
| Frontend | **Next.js 16 (App Router) + React 19 + TypeScript**, Tailwind CSS 4, a small hand-written API client (`src/lib/`), pdf.js and docx-preview for viewing files. *Planned:* TanStack Query/Table, React Hook Form + Zod, generated OpenAPI client, Uppy chunked uploads, next-intl |
| Testing | **pytest-django** (backend). *Planned:* Vitest, Playwright |
| CI | GitHub Actions: ruff, migration check, pytest, ESLint, `tsc`, Next build, pip-audit + npm audit, Docker builds |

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
| `/journals` | List of all RMC journals |
| `/journals/<journal>/...` | Each journal's public site (e.g. `/journals/bic-jom/`) |
| `/conferences/<slug>/...` | Conference sites (later) |
| `/dashboard/...` | Logged-in workspace (author, reviewer, editor, admin) |
| `/api/...` | REST API |
| `/admin/` | Django super-admin back office |

## Journals

| Journal | Short name | ISSN | Published on | Since | Current submission method |
|---|---|---|---|---|---|
| BIC Journal of Management | BIC JoM (`bic-jom`) | 2976-1174 | **Vol. 1 (2024):** 7 article PDFs on the college website (`bostoncollege.edu.np/wp-content/uploads/2024/09/…`), no DOIs. **Vols. 2–3 (2025–2026):** NepJOL `nepjol.info/index.php/bicjom`, DOIs `10.3126/bicjom…` | 2024 | Email to the research department |

### BIC JoM import plan

| Volume | Source | Method |
|---|---|---|
| Vol. 1 (2024), 7 articles | College website PDFs | Spreadsheet of metadata (title, authors, abstract, keywords, pages) + the 7 PDFs → admin import. Our site hosts these PDFs, since they are not on NepJOL |
| Vol. 2 (2025), Vol. 3 (2026) | NepJOL | Automatic harvest of NepJOL's metadata feed; PDF and DOI links point to NepJOL |

The old Vol. 1 PDF links on the college website should **keep working** (people may have cited them). Either leave the files in place, or have the website admin add redirects to the new article pages.

Optional: ask NepJOL whether they accept Vol. 1 as a back issue. If they do, Vol. 1 articles would also get DOIs and NepJOL indexing, and they would then be synced like Vols. 2–3.
