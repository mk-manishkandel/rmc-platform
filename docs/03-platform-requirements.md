# 03 — Platform Requirements (Non-Functional)

Everything the platform needs beyond its screens and data: security, file handling, search-engine indexing, operations, and support. Each item has the phase it is delivered in.

## 1. Security

| Requirement | How | Phase |
|---|---|---|
| HTTPS everywhere | Cloudflare → Traefik; HSTS header | Done |
| Strong passwords | Minimum 10 characters, checked against common/breached password lists | 1 |
| Two-factor authentication | TOTP + recovery codes; **required** for editor and admin roles | 1 |
| Login protection | Traefik rate limit on `/api/auth` + per-account lockout after repeated failures | 1 |
| Bot protection | **Cloudflare Turnstile** (free, privacy-friendly CAPTCHA) on register, contact form, password reset | 1 |
| Sessions | Secure, HttpOnly, SameSite cookies; 2-week sessions for authors, 12 hours for editors/admins; "log out all devices" | 1 |
| CSRF & CORS | Same-origin only (frontend and API share `rmc.bic.edu.np`) | 1 |
| Content Security Policy | Strict CSP header; rich text sanitized on the server (no scripts in pages, letters or messages) | 1 |
| Permission checks | Every API endpoint checks role + edition + blind-review rules on the server; automated tests for each rule | 1 |
| File access | Files are never public URLs; each download is checked and served by the API (`X-Accel` style streaming) | 1 |
| Secrets | `.env` on the server only (never in Git); database and Redis passwords are random; Django `SECRET_KEY` rotated if leaked | 1 |
| Dependency updates | GitHub Dependabot + `pip-audit` / `npm audit` in CI | 1 |
| Audit log | Every change to submissions, decisions, roles and settings is recorded (who, what, when, before/after) | 1 |
| Security review | OWASP Top 10 checklist and a penetration test before v1.0 | 4 |

## 2. File handling

| Requirement | How | Phase |
|---|---|---|
| **Virus scanning** | **ClamAV** container scans every upload; files stay unavailable until clean; infected files are quarantined and the editor notified | 1 |
| Type checking | Detect real file type from content (not extension); allow-list per file kind | 1 |
| Size limits | Default 50 MB per file, 200 MB per submission (settings) | 1 |
| Chunked, resumable uploads | Uppy + tus protocol, so slow connections and the 60-second proxy limit are not a problem | 1 |
| **DOCX → PDF preview** | **Gotenberg** (LibreOffice in a container) converts Word/ODT files to PDF so reviewers and editors read them in the browser | 1 |
| Blind-review metadata stripping | Remove author/creator/company fields from DOCX and PDF properties; warn if author names appear in the text | 1 |
| Integrity | SHA-256 stored for every file; checked during backup verification | 1 |
| Storage location | `/opt/rmc-journal/data/media` (private) via Django's `FileSystemStorage`; django-storages planned so it can move to S3/Garage later | 1 |

## 3. Search engines, indexing and open-science standards

| Requirement | Why | Phase |
|---|---|---|
| Server-rendered public pages | Google and Google Scholar can read every article page | 2 |
| **Google Scholar**: NepJOL's pages are the indexed copy. Our article pages use a `canonical` link to NepJOL and **no** `citation_pdf_url`, so Scholar does not list duplicates | Avoid duplicate records | 2 |
| `sitemap.xml` + `robots.txt` | Search engines find all articles; dashboards and API are excluded | 2 |
| Open Graph / Twitter cards | Good previews when articles are shared on social media | 2 |
| Schema.org `ScholarlyArticle` JSON-LD | Rich results in search | 2 |
| RSS/Atom feeds | New articles and announcements | 2 |
| Citation export | APA, MLA, Chicago, BibTeX, RIS | 2 |
| **NepJOL harvest** (OAI-PMH client) | Import back issues and pick up DOIs of newly published articles | 1 |
| NepJOL upload package | Final PDFs + complete metadata for the managing editor to upload | 2 |
| Own OAI-PMH server / Crossref deposits | **Not needed**: NepJOL provides both. Only if a journal later leaves NepJOL | — |
| ORCID login + push works/reviews to ORCID | Researcher identity; reviewer credit | 3 |
| JATS XML export | Required by some indexers and archives | 3 |
| Stable URLs | Article URLs never change; old URLs redirect if a slug is edited | 2 |

## 4. Performance and reliability

| Target | Value |
|---|---|
| Public page load (article page) | < 1.5 s on a typical Nepal 4G connection; pages cached by Next.js and Cloudflare |
| Dashboard actions | < 500 ms API response for 95% of requests |
| Availability | 99.5% monthly (excluding announced maintenance) |
| Capacity planned for | 2,000 users, 500 submissions/year, 50 concurrent editors/reviewers, public traffic spikes on publication day (cached) |
| Background jobs | Emails, PDF conversion, virus scans and reminders never block the user; failed jobs retry automatically |

Containers on `rmc-journal.30`, with expected memory:

| Container | Approx. RAM |
|---|---|
| frontend (Next.js) | 300 MB |
| api (Django + Gunicorn) | 600 MB |
| worker (Celery) | 400 MB |
| beat (scheduler) | 100 MB |
| postgres | 500 MB |
| redis | 100 MB |
| clamav | 1.3 GB |
| gotenberg | 400 MB |
| **Total** | **≈ 3.7 GB of the 6 GB allocated** |

## 5. Operations

| Requirement | How | Phase |
|---|---|---|
| Environments | **Local development** (Docker Compose on a laptop), **staging** (`rmc-staging.bic.edu.np`, password-protected), **production** | 1 |
| CI/CD | GitHub Actions: lint, type-check, tests, build images → deploy to staging automatically → production on approval (tagged release) | 1 |
| Database migrations | Applied automatically on deploy; backup taken first | 1 |
| Rollback | Previous image tag kept; one command to roll back | 1 |
| Health checks | `/api/health` (database, Redis, storage, worker) for Docker and uptime monitoring | 1 |
| Error tracking | **GlitchTip** (self-hosted, Sentry-compatible), or Sentry free tier | 1 |
| Uptime monitoring | Uptime Kuma (alerts by email/Telegram/Viber) | 1 |
| Logs | Structured JSON logs, rotated, kept 30 days | 1 |
| Backups | Proxmox (nightly + every 6 h) **plus** nightly `pg_dump` and media sync; **one copy off-site** (outside the server room); restore test every month | 1 |
| Maintenance mode | Admin switch shows a maintenance page to the public while staff can still log in | 1 |
| Site-wide banner | Admin can show a notice (e.g. "Deadline extended", "Planned maintenance Saturday") | 1 |
| Email deliverability | SPF, DKIM, DMARC for the sender domain; bounce handling | 1 |

## 6. Usability, accessibility and language

| Requirement | Phase |
|---|---|
| Fully responsive: authors and reviewers can work from a phone; editors are optimized for desktop | 1 |
| WCAG 2.1 AA: keyboard navigation, screen-reader labels, colour contrast | 1 (checked in 4) |
| Browser support: latest Chrome, Edge, Firefox, Safari; Android and iOS browsers | 1 |
| Interface language: English; built for adding **Nepali** later (next-intl) | 1 / 4 |
| Dates shown in the user's time zone, with Nepal time on deadlines | 1 |
| Friendly error pages: 404, 403 (no access), 500, maintenance | 1 |
| Help text and links to guidelines on every complex form | 1 |
| Light theme; dark theme optional | 4 |

## 7. Data migration and launch

| Item | Phase |
|---|---|
| **Import past issues** of BIC JoM (Vols. 1–3): automatically from NepJOL's feed; from CSV + PDFs for anything not on NepJOL (e.g. BIC JoM Vol. 1) | 1 |
| **Switch-over**: the college website's journal pages (e.g. `bostoncollege.edu.np/bic-jom/`) link to `rmc.bic.edu.np/journals/...`; the "submit by email" instruction is replaced by the platform link; papers already received by email are entered by the managing editor | 2 |
| Seed data: journal settings, article types, default review form, email templates, policy page drafts | 1 |
| Pilot: run one edition with a small group of editors and reviewers on staging before public launch | 1 |

## 8. Documentation and training

| Item | Audience | Phase |
|---|---|---|
| **User guides** (short, with screenshots): Author guide, Reviewer guide, Editor guide, Admin guide | Users | 2 |
| In-app help links and first-login tours for editors and reviewers | Users | 4 |
| Developer README: local setup, architecture, coding conventions | Developers | 1 |
| Operations runbook: deploy, roll back, restore a backup, rotate secrets, renew integrations | IT team | 1 |
| Training session for RMC staff and editors before the first edition | RMC | 2 |
