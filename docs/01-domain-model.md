# 01 — Domain Model (Database Schema)

This is the data model for the RMC Platform. It is written so the **journal** can be built now and **conferences** can be added later without restructuring.

The two central ideas:

- A **Venue** is something that publishes: the journal, or a conference series.
- An **Edition** is one round of publishing in a venue: a journal issue (regular or special), or one year's conference.

Submissions, peer review, decisions and certificates all hang off an Edition, so the same engine serves both venue types.

---

## 1. Overview diagram

```mermaid
erDiagram
    VENUE ||--o{ VOLUME : has
    VENUE ||--o{ EDITION : has
    VOLUME ||--o{ EDITION : groups
    EDITION ||--o{ SECTION : has
    EDITION ||--o{ SUBMISSION : receives
    VENUE ||--o{ SUBMISSION : receives_rolling
    VENUE ||--o{ SECTION : has_permanent
    SUBMISSION ||--o{ APPEAL : may_have
    ARTICLE ||--o{ ARTICLE_NOTICE : corrected_by
    VENUE ||--o{ ROLE_ASSIGNMENT : grants
    EDITION ||--o{ ROLE_ASSIGNMENT : grants
    USER ||--o{ ROLE_ASSIGNMENT : holds
    USER ||--o{ SUBMISSION : submits
    SUBMISSION ||--o{ SUBMISSION_AUTHOR : lists
    SUBMISSION ||--o{ SUBMISSION_FILE : has
    SUBMISSION ||--o{ REVIEW_ROUND : goes_through
    REVIEW_ROUND ||--o{ REVIEW_ASSIGNMENT : has
    USER ||--o{ REVIEW_ASSIGNMENT : reviews
    REVIEW_ASSIGNMENT ||--o| REVIEW : produces
    REVIEW_ROUND ||--o{ DECISION : ends_with
    SUBMISSION ||--o{ SUBMISSION_EVENT : logs
    SUBMISSION ||--o| ARTICLE : becomes
    EDITION ||--o{ ARTICLE : publishes
    USER ||--o{ CERTIFICATE : earns
    PAGE ||--o{ PAGE_REVISION : versions
    USER ||--o{ CONSENT_RECORD : accepts
    PAGE_REVISION ||--o{ CONSENT_RECORD : accepted_as
    USER ||--o{ PRIVACY_REQUEST : files
```

---

## 2. Django apps and models

Apps: `accounts`, `venues`, `submissions`, `screening`, `review`, `decisions`, `production`, `publishing`, `notifications`, `certificates`, `pages`; later `conferences`.

All models get `id` (BigAutoField), `created_at` and `updated_at` unless noted. Fields marked *(later)* are for conferences and are not built in the journal phases.

### 2.1 `accounts`

**User** (custom user model; email is the login)

| Field | Type | Notes |
|---|---|---|
| email | email, unique | Login identifier |
| given_name, family_name | char | Shown in publications; family name optional for single-name users |
| title | char, optional | Dr., Prof., … |
| affiliation | char | Institution |
| department | char, optional | |
| country | char(2) | ISO code |
| orcid_id | char, unique, optional | Verified through ORCID login |
| bio | text, optional | |
| photo | image, optional | |
| expertise | M2M → `Keyword` | Used to suggest reviewers |
| timezone | char | Default `Asia/Kathmandu` |
| language | char | Default `en` |
| is_reviewer_available | bool | Reviewer opt-out |
| email_verified_at | datetime, optional | |
| email_bounced_at | datetime, optional | Set when mail to this address hard-bounces |
| status | enum: `active`, `invited`, `deactivated`, `anonymized` | `invited` = created by an editor (e.g. reviewer invitation), not yet activated |
| merged_into | FK → self, optional | When two accounts of the same person are merged |
| is_staff, is_superuser, is_active | bool | Django defaults |

**UserEmail**: extra verified email addresses for one person (people change institutions). Any of them can be used to log in and to match co-author or reviewer invitations, which avoids duplicate accounts. Admins can **merge duplicate accounts**: submissions, reviews and roles move to the kept account.

**Two-factor authentication**: TOTP app plus one-time recovery codes. Required for every editor and admin role; optional for authors and reviewers.

**Keyword**: `name` (unique, case-insensitive), `slug`. Shared by user expertise and submission keywords.

### 2.2 `venues`

**Venue**

| Field | Type | Notes |
|---|---|---|
| kind | enum: `journal`, `conference` | |
| name | char | "Journal of …" |
| short_name | char | Acronym, used in reference codes |
| slug | slug, unique | URL segment (`journal`, `icxx`) |
| description, aims_and_scope | rich text | |
| issn_print, issn_online | char, optional | Journal only |
| publishing_host | enum: `nepjol`, `self` | `nepjol` for the current journals: final articles are published on NepJOL |
| nepjol_path | char, optional | Journal path on NepJOL, e.g. `bicjom` (→ `nepjol.info/index.php/bicjom`) |
| oai_endpoint | URL, optional | Metadata feed to harvest, e.g. `https://www.nepjol.info/index.php/bicjom/oai` |
| doi_prefix | char, optional | `10.3126` for NepJOL journals (NepJOL's prefix); own prefix only if `self` |
| brand_color | char | Each journal has its own colour on its pages |
| publisher | char | Default "BIC Research Management Cell" |
| logo, favicon | image, optional | |
| default_license | enum | Default CC BY 4.0 |
| contact_email | email | |
| accepts_rolling_submissions | bool | Journal: accept papers all year without choosing an edition (default true) |
| require_eic_confirmation | bool | Guest/section editor decisions need Editor-in-Chief confirmation (default true) |
| appeal_window_days | int | Default 30 |
| settings | JSON | Feature toggles, author guidelines, etc. |
| is_active | bool | |

**Volume** (journal only)

| Field | Type | Notes |
|---|---|---|
| venue | FK → Venue | |
| number | int | Unique per venue |
| year | int | Unique per venue |
| title | char, optional | |

**Edition**: an issue, special edition, or conference year.

| Field | Type | Notes |
|---|---|---|
| venue | FK → Venue | |
| volume | FK → Volume, optional | Required for journal editions |
| kind | enum: `regular`, `special`, `conference` | |
| number | int, optional | Issue number within the volume |
| title | char | "Special Edition: AI in Education" |
| slug | slug | Unique per venue |
| theme | char, optional | |
| description | rich text | Shown on the Call for Papers page |
| cover_image | image, optional | |
| review_mode | enum: `double_blind`, `single_blind`, `open` | Default `double_blind` |
| reviewers_per_submission | int | Default 2 |
| review_due_days | int | Default 21 |
| cfp_opens_at, cfp_closes_at | datetime | Submissions are accepted only between these |
| target_publish_date | date, optional | |
| published_at | datetime, optional | |
| status | enum, see 3.1 | |
| copied_from | FK → Edition, optional | Set when created from "copy last year's edition" |
| settings | JSON | Guidelines, word limits, required declarations |
| *(later)* event_starts_on, event_ends_on, venue_location, is_online | | Conference fields |

Constraint: an edition accepts submissions only when `status = cfp_open` and the current time is between `cfp_opens_at` and `cfp_closes_at`.

**Deadlines and time zones:** all times are stored in UTC. A deadline entered by an admin as a date means **23:59 Nepal time** (Asia/Kathmandu) on that day. It is shown to every user in their own time zone with a countdown ("closes in 3 days, 5 hours"). Admins can extend a deadline; everyone with a draft for that edition is notified.

**Section**: a journal section or a conference track.

| Field | Type | Notes |
|---|---|---|
| venue | FK → Venue | |
| edition | FK → Edition, optional | Empty = a permanent journal section, used by rolling submissions and regular issues. Set = a section/track for one edition only |
| title | char | "Computer Science", "Track A: AI" |
| description | text, optional | |
| order | int | |
| is_open | bool | |

**ArticleType**: per venue. Fields: `venue`, `name` (Research Article, Review Article, Short Communication, Case Study, Editorial, Book Review, Erratum, *(later)* Abstract, Poster), `word_limit`, `requires_full_text`, `is_peer_reviewed` (false for editorials, book reviews and errata, which editors add directly), `author_can_submit` (false for editorial content), `is_active`.

**RoleAssignment**: who can do what, where.

| Field | Type | Notes |
|---|---|---|
| user | FK → User | |
| venue | FK → Venue | |
| edition | FK → Edition, optional | Empty = role applies to the whole venue |
| section | FK → Section, optional | For section editors |
| role | enum, see below | |
| is_active | bool | |
| starts_on, ends_on | date, optional | Editorial board terms |

Roles:

| Role | Scope | Typical use |
|---|---|---|
| `admin` | venue | RMC staff: settings, editions, users |
| `editor_in_chief` | venue | Final decisions, assigns editors |
| `managing_editor` | venue | Day-to-day operations, screening |
| `guest_editor` | edition | Runs one special edition, recommends decisions |
| `section_editor` | edition + section | Handles one section/track |
| `reviewer_board` | venue | Standing reviewer pool (ad-hoc reviewers need no role) |
| `copyeditor` | venue or edition | Production |
| `layout_editor` | venue or edition | Typesetting, galleys |
| `observer` | venue | Read-only access to reports and statistics (e.g. RMC head, principal); sees no reviewer identities or confidential comments |

"Author" is **not** a role. A user is an author of a submission when they submitted it or appear in its author list. Django superusers can access everything.

Unique: (`user`, `venue`, `edition`, `section`, `role`).

**Support access:** an admin can "view as" a user to help with a problem. It is read-only, recorded in the audit log, and shown to the user in their account history.

**EditorialBoardMember**: public board listing, separate from permissions. Fields: `venue`, `user` (optional), `name`, `position` ("Associate Editor"), `affiliation`, `order`, `is_visible`.

### 2.3 `submissions`

**Submission**

| Field | Type | Notes |
|---|---|---|
| venue | FK → Venue | Always set |
| edition | FK → Edition, optional | Set when submitted to a call (special edition). **Empty for rolling submissions** to the journal: the editor assigns the edition when scheduling the article for publication |
| section | FK → Section, optional | |
| article_type | FK → ArticleType | |
| reference_code | char, unique | e.g. `BICJOM-2027-0042` (journal short name, year, sequence) |
| previous_submission | FK → self, optional | Links a new submission to an earlier rejected one ("resubmission") |
| suggested_reviewers | JSON, optional | Author's suggestions: name, email, affiliation, reason |
| opposed_reviewers | JSON, optional | People the author asks to exclude, with reason (editor-only) |
| references | text | Reference list (sent to NepJOL with the final files) |
| title | char(500) | |
| abstract | text | |
| keywords | M2M → Keyword | |
| language | char | Default `en` |
| submitter | FK → User | |
| handling_editor | FK → User, optional | Editor in charge |
| status | FSM enum, see 3.2 | |
| current_round | int | Default 0 (no review yet) |
| cover_letter | text, optional | |
| funding_statement | text, optional | |
| conflict_of_interest | text | Required declaration |
| ethics_statement | text, optional | |
| data_availability | text, optional | |
| license_agreed_at | datetime | Set when the author accepts the license |
| submitted_at, accepted_at, rejected_at, published_at | datetime, optional | Milestones for reports |
| withdrawn_reason | text, optional | |
| revised_at | datetime, optional | Last revision received (printed on the article as "Received / Revised / Accepted") |

Indexes: (`venue`, `status`), (`edition`, `status`), (`handling_editor`, `status`), (`submitter`).

Rules:
- An editor can **move** a submission to another edition or section (e.g. a special-edition paper that fits better in a regular issue). The move is logged.
- Duplicate check on submit: same file hash or very similar title from the same author → warning to the editor.
- After acceptance, an author's withdrawal request needs editor approval.

**Funding**: structured funding data (sent to NepJOL with the final metadata). Fields: `submission`, `funder_name`, `funder_id` (Crossref Funder Registry, optional), `award_number`.

**AuthorshipChangeRequest**: adding, removing or reordering authors after submission requires a reason and editor approval. Fields: `submission`, `requested_by`, `proposed_authors` (JSON), `reason`, `status` (`pending`, `approved`, `rejected`), `decided_by`. All co-authors are emailed about the change.

Co-authors listed on a submission receive an email notice ("You have been listed as a co-author…"), so nobody is added without knowing.

**SubmissionAuthor**: the published author list (may include people without accounts).

| Field | Type | Notes |
|---|---|---|
| submission | FK | |
| user | FK → User, optional | Linked when the co-author has an account |
| order | int | Byline order |
| given_name, family_name, email | | |
| affiliation, country | | |
| orcid_id | char, optional | |
| is_corresponding | bool | At least one per submission |
| contribution | text, optional | CRediT roles |

**SubmissionFile**

| Field | Type | Notes |
|---|---|---|
| submission | FK | |
| round | int | Which review round the file belongs to (0 = original) |
| kind | enum | `manuscript`, `anonymized_manuscript`, `supplementary`, `cover_letter`, `response_to_reviewers`, `copyright_form`, `ethics_approval`, `similarity_report`, `review_attachment`, `copyedited`, `proof`, `galley_pdf`, `galley_html` |
| file | file | Private storage path; never served directly |
| original_name | char | |
| size_bytes | bigint | |
| sha256 | char(64) | Integrity and duplicate detection |
| mime_type | char | |
| uploaded_by | FK → User | |
| visible_to_reviewers | bool | Editor-controlled; only anonymized files are shown in blind review |
| visible_to_authors | bool | |
| replaced_by | FK → self, optional | Keeps version history |
| scan_status | enum: `pending`, `clean`, `infected`, `error` | Virus scan result; files are unavailable until `clean` |
| preview_pdf | file, optional | PDF made automatically from DOCX/ODT so reviewers can read in the browser |
| metadata_stripped | bool | Author names removed from document properties (for blind review) |

Upload rules:
- The file type is checked from the file's content, not just its extension.
- Allowed types: PDF, DOCX, ODT, LaTeX/ZIP, images, CSV/XLSX for data.
- Maximum size per file is a setting (default 50 MB).
- For double-blind editions, the system strips author names from DOCX/PDF document properties, and warns the editor if the author's name still appears in the text.

**SubmissionEvent**: the human-readable timeline shown on each submission.

| Field | Type | Notes |
|---|---|---|
| submission | FK | |
| actor | FK → User, optional | Empty for system actions |
| event | char | `submitted`, `screening_passed`, `reviewer_invited`, `decision_sent`, … |
| from_status, to_status | char, optional | For state changes |
| data | JSON | Details |
| visibility | enum: `editors`, `editors_and_authors` | Authors never see reviewer identities |

### 2.4 `screening`

**ScreeningCheck**: one per screening pass.

| Field | Type | Notes |
|---|---|---|
| submission | FK | |
| checked_by | FK → User | |
| checklist | JSON | Formatting, scope, anonymization, declarations |
| similarity_percent | decimal, optional | From the plagiarism tool |
| similarity_report | FK → SubmissionFile, optional | |
| outcome | enum: `passed`, `returned_to_author`, `desk_rejected` | |
| notes_to_author | text, optional | |
| internal_notes | text, optional | |

### 2.5 `review`

**ReviewForm** and **ReviewQuestion**

| ReviewForm | |
|---|---|
| venue | FK |
| edition | FK, optional (edition-specific override) |
| name | char |
| is_default | bool |

| ReviewQuestion | |
|---|---|
| form | FK |
| order | int |
| label, help_text | text |
| kind | enum: `scale_1_5`, `yes_no`, `choice`, `text` |
| choices | JSON, optional |
| is_required | bool |
| visible_to_author | bool (scores can be kept editor-only) |

**ReviewRound**: `submission`, `number`, `opened_at`, `closed_at`. Unique (`submission`, `number`).

**ReviewAssignment**

| Field | Type | Notes |
|---|---|---|
| round | FK → ReviewRound | |
| reviewer | FK → User | |
| invited_by | FK → User | |
| status | enum | `invited`, `accepted`, `declined`, `cancelled`, `completed` (overdue is calculated from `due_at`) |
| invited_at, responded_at, due_at, completed_at | datetime | |
| response_token | char, unique | For one-click accept/decline from email |
| decline_reason | text, optional | |
| conflict_declared | bool | Reviewer confirms there is no conflict of interest |
| reminders_sent | int | |
| last_reminder_at | datetime, optional | |
| editor_rating | int 1–5, optional | Review quality, private |

Unique: (`round`, `reviewer`). Validation: the reviewer cannot be an author of the submission, and cannot be the handling editor. Reviewers the author opposed are flagged.

Inviting someone without an account: the editor enters name and email. The system creates an **invited (inactive) account**, and the reviewer sets a password when they accept. Nobody needs to register first.

The editor sees a reviewer's **current load** (active assignments) and history (average days, decline rate) before inviting.

**Review**

| Field | Type | Notes |
|---|---|---|
| assignment | 1:1 → ReviewAssignment | |
| recommendation | enum: `accept`, `minor_revision`, `major_revision`, `reject` | |
| answers | JSON | Keyed by question id |
| comments_to_author | text | |
| comments_to_editor | text, optional | Confidential |
| attachment | FK → SubmissionFile, optional | Annotated manuscript |
| submitted_at | datetime | |

### 2.6 `decisions`

**Decision**

| Field | Type | Notes |
|---|---|---|
| submission | FK | |
| round | FK → ReviewRound, optional | Empty for desk decisions |
| kind | enum | `accept`, `minor_revision`, `major_revision`, `reject`, `desk_reject` |
| is_recommendation | bool | True when a guest/section editor recommends and the editor-in-chief still has to confirm |
| decided_by | FK → User | |
| letter_subject, letter_body | text | Generated from a template, editable before sending |
| revision_due_at | datetime, optional | |
| sent_at | datetime, optional | |
| confirmed_by | FK → User, optional | |

Revision deadline: the author is reminded 7 days and 1 day before `revision_due_at`. When it passes, the editor is notified and can extend it or mark the submission withdrawn.

**Appeal**: an author's appeal against a rejection (matches the Complaints & Appeals policy).

| Field | Type | Notes |
|---|---|---|
| submission | FK | |
| decision | FK → Decision | The decision being appealed |
| submitted_by | FK → User | |
| reason | text | |
| attachment | FK → SubmissionFile, optional | |
| status | enum: `received`, `under_consideration`, `upheld`, `overturned` | `overturned` reopens the submission (e.g. new review round) |
| handled_by | FK → User | Editor-in-Chief, or a different editor than the one who decided |
| outcome_letter | text | |
| decided_at | datetime, optional | |

An appeal is allowed once per decision, within 30 days (a venue setting).

### 2.7 `production`

**ProductionTask**

| Field | Type | Notes |
|---|---|---|
| submission | FK | |
| kind | enum: `copyedit`, `layout`, `author_proof` | |
| assignee | FK → User | The author for `author_proof` |
| status | enum: `pending`, `in_progress`, `done` | |
| due_at, completed_at | datetime | |
| notes | text | |
| result_file | FK → SubmissionFile, optional | |

### 2.8 `publishing`

**Article**: a published submission.

| Field | Type | Notes |
|---|---|---|
| submission | 1:1 → Submission, optional | Empty for imported back-issue articles (see 2.8a) |
| edition | FK → Edition | |
| section | FK → Section, optional | |
| slug | slug | URL |
| doi | char, unique, optional | |
| first_page, last_page | int, optional | |
| article_number | char, optional | e.g. `e2027004` |
| published_at | datetime | |
| license | enum | |
| galley_pdf | FK → SubmissionFile, optional | Internal final PDF; public PDF link goes to NepJOL |
| view_count, download_count | int | Updated in the background; bots and repeat clicks filtered (COUNTER-style) |
| status | enum: `published`, `corrected`, `retracted` | |
| received_at, revised_at, accepted_at | date | Printed on the article |
| references | text | Snapshot of the reference list |
| version | int | Increases when a corrected file replaces the PDF; old versions remain downloadable |

The author list and metadata are **snapshotted** when the article is published, so later profile edits don't change the published record.

**Not every article comes from peer review.** `ArticleType.is_peer_reviewed = false` covers editorials, guest editor introductions, book reviews and errata. Editors add these directly in the table-of-contents builder, and they skip review.

**ArticleNotice**: corrections, expressions of concern and retractions, linked both ways and shown on the article page.

| Field | Type | Notes |
|---|---|---|
| article | FK → Article | The article being corrected/retracted |
| kind | enum: `correction`, `expression_of_concern`, `retraction` | |
| notice_article | FK → Article, optional | The published notice itself (it gets its own DOI) |
| body | text | |
| published_at | datetime | |

Retracted articles stay online with a clear "RETRACTED" watermark and banner. They are never deleted (COPE guidance).

**EditionPDF** *(optional, phase 2)*: a full-issue PDF with cover, table of contents and all articles, generated when an edition is published.

**Announcement**: news on the journal or portal home page (new call for papers, deadline extension, edition published). Fields: `venue` (optional), `title`, `body`, `publish_at`, `expires_at`, `is_pinned`.

**AlertSubscription** *(phase 4)*: readers opt in to "new edition published" and "new call for papers" emails. Requires a double opt-in, and every email has an unsubscribe link.

**DOIDeposit** *(only if a journal ever moves to `publishing_host = self`)*: log of each Crossref deposit. Not built for now: NepJOL registers DOIs.

### 2.8a NepJOL integration (publishing host)

How an accepted paper gets published:

```mermaid
flowchart LR
    A[Accepted on RMC platform] --> B[Copyedit + layout + author proof]
    B --> C[Edition finalised on RMC platform]
    C --> D[NepJOL upload package generated]
    D --> E[Managing editor uploads to NepJOL]
    E --> F[NepJOL publishes + issues DOI]
    F --> G[RMC platform harvests NepJOL feed]
    G --> H[Article matched: DOI + NepJOL link saved, status = published]
```

**NepjolPackage**: the export for one edition.

| Field | Type | Notes |
|---|---|---|
| edition | FK → Edition | |
| generated_by | FK → User | |
| zip_file | file | Final PDFs named in order + `metadata.csv`/`metadata.xlsx` (title, abstract, keywords, authors with affiliations/emails/ORCID, pages, references, funding, license) + cover image + table of contents |
| status | enum: `generated`, `uploaded_to_nepjol`, `published_on_nepjol` | Updated by the managing editor, then automatically by the sync |
| uploaded_at, published_at | datetime, optional | |

**HarvestRun**: each sync with NepJOL's OAI-PMH feed.

| Field | Type | Notes |
|---|---|---|
| venue | FK → Venue | |
| started_at, finished_at | datetime | |
| records_seen, created, updated, matched | int | |
| status | enum: `success`, `partial`, `failed` | |
| log | text | |

Sync rules:
- Runs nightly (Celery Beat) and on demand from the admin screen.
- A harvested record is **matched** to a platform submission by DOI, then by title + first author. A match fills in the DOI and NepJOL URL and marks the submission `published`.
- Records with no match (all back issues) create **imported articles** (`Article.source = nepjol_import`) with no submission behind them.
- The sync only reads public metadata. It never logs in to NepJOL or changes anything there.

Fields added to **Article** for NepJOL:

| Field | Type | Notes |
|---|---|---|
| source | enum: `platform`, `nepjol_import`, `manual_import` | Where the record came from |
| submission | 1:1 → Submission, **optional** | Empty for imported back-issue articles |
| nepjol_url | URL | Article page on NepJOL (official copy) |
| nepjol_pdf_url | URL, optional | Direct PDF link on NepJOL |
| oai_identifier | char, unique, optional | e.g. `oai:ojs.nepjol.info:article/100439` |
| doi | char | From NepJOL (`10.3126/bicjom.v2i1.84323`) |

`galley_pdf` becomes optional: the platform keeps the final PDF internally (for the archive and the NepJOL package), but public "Read PDF" buttons point to NepJOL.

### 2.9 `notifications`

**EmailTemplate**: `key` (e.g. `review.invitation`), `venue` (optional), `edition` (optional), `language`, `subject`, `body` (Django template syntax), `is_active`. Lookup order: edition → venue → built-in default.

**EmailLog**: `to_email`, `template_key`, `subject`, `submission` (optional), `status` (`queued`, `sent`, `failed`, `bounced`), `error`, `sent_at`.

Email rules:
- Workflow emails (decisions, invitations) always send.
- Non-essential emails (alerts, digests) respect the user's preferences and include an unsubscribe link.
- Addresses that hard-bounce are flagged on the user profile, so editors know a reviewer did not get the invitation.
- Users can choose **instant** emails or a **daily digest** for non-urgent notifications.

**NotificationPreference**: `user`, `event_key`, `channel` (`email`, `in_app`), `frequency` (`instant`, `daily_digest`, `off`). Essential workflow emails cannot be turned off.

**Notification** (in-app): `user`, `verb`, `target` (generic relation), `url`, `read_at`.

**MessageThread** and **Message**: per-submission discussions. Each thread has a `kind`:
- `author_editor`
- `reviewer_editor`
- `editorial` (editors only)

The kind sets who can see it. Fields: `submission`, `kind`, `participants` (M2M); and for messages: `thread`, `sender`, `body`, `attachment`, `created_at`.

### 2.10 `certificates`

**Certificate**

| Field | Type | Notes |
|---|---|---|
| user | FK | |
| kind | enum: `reviewer`, `author`, `editor`, *(later)* `participant`, `presenter` | |
| edition | FK | |
| submission | FK, optional | |
| verification_code | char, unique | Printed with a QR code; public verification page |
| pdf | file | |
| issued_at | datetime | |

### 2.11 `pages`: content, policies and privacy

**Page**: editable public pages (About, FAQ, Contact, all policies).

| Field | Type | Notes |
|---|---|---|
| venue | FK → Venue, optional | Empty = platform-wide (`/privacy`); set = journal policy (`/journals/<journal>/policies/...`) |
| slug | slug | Unique per venue |
| title | char | |
| kind | enum: `content`, `policy`, `legal` | `legal` = Terms / Privacy / Cookies (consent tracked) |
| current_revision | FK → PageRevision | The published version |
| show_in_footer, show_in_menu | bool | |
| order | int | |
| is_published | bool | |

**PageRevision**: every saved version, never deleted.

| Field | Type | Notes |
|---|---|---|
| page | FK | |
| version | char | e.g. `1.0`, `1.1`, `2.0` |
| body | rich text (sanitized HTML) | |
| summary_of_changes | text | Shown to users when re-acceptance is needed |
| requires_reacceptance | bool | For `legal` pages: users must accept again at next login |
| edited_by | FK → User | |
| published_at | datetime, optional | |

**ConsentRecord**: proof of what each person agreed to.

| Field | Type | Notes |
|---|---|---|
| user | FK → User | |
| page_revision | FK → PageRevision | Exact version accepted |
| context | enum: `registration`, `submission`, `review_acceptance`, `policy_update` | |
| submission | FK, optional | For per-submission declarations |
| accepted_at | datetime | |
| ip_address | inet, optional | Kept for a limited time, then cleared |
| user_agent | char, optional | |

**PrivacyRequest**

| Field | Type | Notes |
|---|---|---|
| user | FK → User | |
| kind | enum: `export`, `deletion`, `correction` | |
| status | enum: `received`, `in_progress`, `completed`, `rejected` | |
| details | text | |
| handled_by | FK → User, optional | |
| due_at | datetime | Default 30 days after receipt |
| completed_at | datetime, optional | |
| export_file | file, optional | Download link expires after 7 days |

Deletion rules:
- A deleted account is **anonymized**. Name, email and profile are cleared, and the account can't log in.
- **Published articles keep their author byline**, because it is part of the scholarly record and is snapshotted on the Article. Unpublished drafts are deleted.
- Reviews remain attached to the decision record under an anonymous reviewer label.

**Data retention** (automatic Celery jobs):

| Data | Kept for |
|---|---|
| Unsubmitted drafts with no activity | 12 months, then deleted after an email warning |
| Rejected / withdrawn submission files | 3 years after the decision, then files deleted (metadata kept for statistics) |
| IP addresses in consent and audit logs | 12 months |
| Email logs | 24 months |
| Published articles and their records | Permanently |

### 2.12 Conferences *(phase 5, reserved)*

`Registration`, `RegistrationType` (student/faculty/international fees), `Payment` (eSewa/Khalti/Fonepay/bank receipt), `Session`, `ScheduleSlot`, `Presentation`, `Attendance`. These link to `Edition` (kind `conference`) and `Submission`.

---

## 3. Workflows (state machines)

### 3.1 Edition status

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> cfp_open : publish call for papers
    cfp_open --> cfp_closed : cfp_closes_at reached (automatic)
    cfp_closed --> cfp_open : extend deadline
    cfp_closed --> in_production : all accepted papers in production
    in_production --> published : publish edition
    published --> archived
```

### 3.2 Submission status

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> submitted : author submits
    submitted --> screening : editor starts check
    screening --> returned_to_author : formatting issues
    returned_to_author --> submitted : author resubmits
    screening --> desk_rejected
    screening --> under_review : passes screening
    under_review --> revision_requested : minor / major revision
    revision_requested --> under_review : author submits revision (new round)
    under_review --> accepted
    under_review --> rejected
    accepted --> copyediting
    copyediting --> proofing : layout done, proof sent
    proofing --> ready : author approves proof
    ready --> sent_to_nepjol : NepJOL package uploaded
    sent_to_nepjol --> published : found in NepJOL feed (DOI saved)
    draft --> withdrawn
    submitted --> withdrawn
    under_review --> withdrawn
    revision_requested --> withdrawn
    accepted --> withdrawn : editor approves author request
    rejected --> under_review : appeal overturned (new round)
    desk_rejected --> screening : appeal overturned
```

Rules for transitions (status changes go through `apps/submissions/services.py`; django-fsm-2 is not used yet):
- Only the submitter can submit, resubmit or withdraw.
- Screening and decisions require an editor role for that edition.
- A guest or section editor's decision is saved as a **recommendation**. The editor-in-chief confirms it before the letter is sent. This can be switched off per venue.
- Every transition writes a `SubmissionEvent` and queues the matching email.

### 3.3 Review assignment

`invited` → `accepted` | `declined` | `cancelled`; `accepted` → `completed` | `cancelled`.
Reminders (Celery Beat): invitation not answered after 3 days; review due in 3 days; review overdue every 3 days.

---

## 4. Visibility and anonymity rules

| What | Author | Reviewer (double-blind) | Reviewer (single-blind) | Reviewer (open) | Editor |
|---|---|---|---|---|---|
| Author names & affiliations | ✅ | ❌ | ✅ | ✅ | ✅ |
| Original manuscript | ✅ | ❌ (anonymized copy only) | ✅ | ✅ | ✅ |
| Reviewer identity | ❌ | other reviewers hidden | other reviewers hidden | ✅ | ✅ |
| Comments to author | ✅ (after decision) | own only | own only | ✅ | ✅ |
| Confidential comments to editor | ❌ | own only | own only | own only | ✅ |
| Review scores | only questions marked `visible_to_author` | own only | own only | own only | ✅ |

These rules live in one place in the backend (`permissions` module + API serializers), never in the frontend alone.

Conflict-of-interest guards:
- An editor who is an author of a submission cannot handle it or see its reviews.
- A reviewer cannot be an author, the handling editor, or from the same affiliation (warning only).

---

## 5. Reference codes and numbering

- Submission: `{VENUE_SHORT}-{YEAR}-{SEQ:04}` → `BICJOM-2027-0042`. The sequence restarts each year per journal.
- Certificate: random 10-character code, e.g. `C7K2-9XQ4-M8`.
- Edition URL: `/journals/<journal>/vol-5/special-ai-in-education`.
- Submission codes use each journal's short name: `BICJOM-2027-0042`.
- Article URL on our site: `/journals/<journal>/articles/<slug>`, kept stable. The **DOI resolves to NepJOL**, which is the official copy.

## 6. "Copy last year's special edition"

Creating an edition from an existing one copies:
- settings, review mode and guidelines
- sections
- review form
- email template overrides
- role assignments (optional checkbox)

It shifts all dates by one year and sets status to `draft`. It does **not** copy submissions.
