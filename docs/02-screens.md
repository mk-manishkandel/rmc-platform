# 02 — Screen List

Every screen in the RMC Platform, grouped by who uses it. The **Phase** column matches the delivery plan:

| Phase | Scope |
|---|---|
| 1 | MVP: submission → review → decision |
| 2 | Production + public journal site |
| 3 | Integrations |
| 4 | Analytics and polish |
| 5 | Conferences |

All logged-in screens live under `/dashboard`. A person with several roles sees a **role switcher** (Author / Reviewer / Editor / Admin) in the sidebar, and each view only shows what that role allows.

---

## 1. Public site (no login)

| Route | Screen | Purpose | Phase |
|---|---|---|---|
| `/` | RMC portal home | RMC intro, journal card, open calls for papers, latest articles, upcoming conferences | 2 |
| `/journal` | Journal home | Aims & scope, current edition, latest articles, ISSN, open calls | 2 |
| `/journal/about` | About | Aims & scope, policies, publication ethics, open access & license | 2 |
| `/journal/editorial-board` | Editorial board | Board members by position | 2 |
| `/journal/author-guidelines` | Author guidelines | Formatting, templates download, article types | 1 |
| `/journal/reviewer-guidelines` | Reviewer guidelines | | 2 |
| `/journal/call-for-papers` | Open calls | All editions currently accepting submissions | 1 |
| `/journal/call-for-papers/<edition>` | Call for papers detail | Theme, guest editors, deadlines (countdown), sections, **Submit** button | 1 |
| `/journal/archive` | Archive | Volumes → editions, filter by year | 2 |
| `/journal/vol-<n>/<edition>` | Edition table of contents | Cover, editorial, articles by section | 2 |
| `/journal/articles/<slug>` | Article page | Title, authors + ORCID, abstract, keywords, PDF, citation export (APA/BibTeX/RIS), license, DOI, Google Scholar meta tags | 2 |
| `/journal/search` | Search | Full-text search over published articles | 2 |
| `/contact` | Contact | RMC contact details, editorial office email, contact form (with spam protection) | 2 |
| `/faq` | FAQ | Common questions for authors and reviewers | 2 |
| `/certificates/verify/<code>` | Certificate verification | Confirms a certificate is genuine | 4 |
| `/review/respond/<token>` | Reviewer invitation response | One-click accept/decline from email (login required to then review) | 1 |
| `/conferences/...` | Conference sites | Program, registration, proceedings | 5 |

## 1a. Policy & legal pages (public)

Every page below is **editable by admins** from `/dashboard/admin/pages` (no code change needed). Each page shows its version and a "Last updated" date, and old versions are kept. Platform-wide pages live at the root; journal policies live under `/journal/policies/` so a future conference can have its own.

**Platform-wide (RMC)**

| Route | Page | What it covers | Phase |
|---|---|---|---|
| `/privacy` | **Privacy Policy** | What personal data is collected (account, submissions, reviews, logs), why, legal basis, who can see it (editors, reviewers under blind rules), retention periods, storage location (BIC servers in Nepal, Cloudflare in transit), user rights (access, correction, export, deletion), contact for privacy requests. Written to meet Nepal's Individual Privacy Act 2075 (2018) and GDPR for international authors and reviewers | 1 |
| `/terms` | **Terms of Use** | Account rules, acceptable use, author warranties (original work, rights to submit), reviewer confidentiality, limitation of liability, governing law (Nepal) | 1 |
| `/cookies` | Cookie Policy | Only essential cookies (login session, CSRF, language). Analytics would be cookie-free self-hosted, so **no cookie banner** is needed | 1 |
| `/accessibility` | Accessibility Statement | WCAG 2.1 AA target, known limitations, how to report issues | 4 |

**Journal policies** (required for DOAJ indexing and recommended by COPE)

| Route | Page | What it covers | Phase |
|---|---|---|---|
| `/journal/policies/peer-review` | Peer Review Policy | Review model per edition (double-/single-blind/open), number of reviewers, timelines, editor decision process, guest editor handling | 1 |
| `/journal/policies/publication-ethics` | Publication Ethics & Malpractice Statement | Duties of authors, reviewers and editors (COPE-based), research misconduct handling | 1 |
| `/journal/policies/open-access` | Open Access Policy | Free to read, no reader or author fees (APC: none) | 2 |
| `/journal/policies/copyright-licensing` | Copyright & Licensing | Authors keep copyright, CC BY 4.0 license, reuse rights | 1 |
| `/journal/policies/plagiarism` | Plagiarism & Similarity Policy | Similarity check on every submission, thresholds, actions taken | 1 |
| `/journal/policies/ai-use` | Use of AI Tools | Disclosure rules for authors, AI not allowed as an author, reviewers must not upload manuscripts to AI tools | 1 |
| `/journal/policies/conflicts-of-interest` | Conflict of Interest Policy | Declarations required from authors, reviewers and editors; editors' own submissions | 1 |
| `/journal/policies/data-sharing` | Data Availability Policy | Data availability statements, repositories | 2 |
| `/journal/policies/corrections-retractions` | Corrections, Retractions & Withdrawals | Errata, expressions of concern, retraction process | 2 |
| `/journal/policies/complaints-appeals` | Complaints & Appeals | How authors appeal a decision, how complaints are handled, timelines | 2 |
| `/journal/policies/archiving` | Archiving & Digital Preservation | Backup and preservation of published content (later: LOCKSS/PKP PN, Internet Archive) | 3 |
| `/journal/policies/indexing` | Indexing & Abstracting | Where the journal is indexed (Google Scholar, DOAJ, NepJOL, …) | 3 |
| `/journal/policies/fees` | Article Processing Charges | Statement that there are no submission or publication fees | 2 |

**Where people agree to policies**

- **Registration:** checkbox for Terms of Use + Privacy Policy. The accepted version is recorded.
- **Submission wizard (step 5):** author confirms the publication ethics, copyright/license and AI-use policies.
- **Accepting a review invitation:** reviewer confirms confidentiality and the conflict-of-interest policy.
- **Policy update:** if the Terms or Privacy Policy change in a significant way, users are asked to accept the new version at their next login.

**Footer (every public page):** About · Editorial Board · Policies · Privacy · Terms · Cookies · Accessibility · Contact · ISSN.

## 2. Authentication & account

| Route | Screen | Purpose | Phase |
|---|---|---|---|
| `/login` | Log in | Email/password, Google, ORCID | 1 |
| `/register` | Register | Name, email, affiliation, country, password; terms consent | 1 |
| `/verify-email` | Email verification | | 1 |
| `/forgot-password`, `/reset-password` | Password reset | | 1 |
| `/dashboard/profile` | Profile | Name, title, affiliation, ORCID link, photo, bio, expertise keywords, timezone | 1 |
| `/dashboard/profile/security` | Security | Change password, 2FA (required for editors/admins), active sessions | 1 |
| `/dashboard/profile/privacy` | Privacy & data | Download my data (JSON/ZIP), request account deletion, see which policy versions I accepted and when, email preferences (non-essential emails), reviewer availability toggle | 1 |
| `/dashboard/notifications` | Notifications | In-app notification list | 1 |

## 3. Author

| Route | Screen | Purpose | Phase |
|---|---|---|---|
| `/dashboard` | Author home | My submissions with status chips, actions needed (revision due, proof to approve), open calls | 1 |
| `/dashboard/submit` | Choose edition | Pick an open edition and section | 1 |
| `/dashboard/submissions/<id>/edit` | **Submission wizard** | Steps: 1) Edition, section & article type → 2) Title, abstract, keywords → 3) Authors (add/reorder, corresponding author, ORCID) → 4) Files (manuscript, anonymized copy if double-blind, supplementary) → 5) Declarations (conflict of interest, funding, ethics, data availability, license) → 6) Review & submit. Autosaves as a draft. | 1 |
| `/dashboard/submissions/<id>` | Submission detail (author view) | Status timeline, files, decision letters, reviewer comments (anonymized), messages with the editor, withdraw | 1 |
| `/dashboard/submissions/<id>/revise` | Submit revision | Upload revised manuscript + response to reviewers (point-by-point) | 1 |
| `/dashboard/submissions/<id>/proof` | Proof approval | View proof PDF, approve or list corrections | 2 |
| `/dashboard/certificates` | My certificates | Download author/reviewer certificates | 4 |

## 4. Reviewer

| Route | Screen | Purpose | Phase |
|---|---|---|---|
| `/dashboard/reviews` | Review assignments | Invitations (accept/decline), in progress with due dates, completed | 1 |
| `/dashboard/reviews/<id>` | Invitation detail | Title, abstract, due date, conflict-of-interest confirmation, accept/decline with reason | 1 |
| `/dashboard/reviews/<id>/review` | **Review workspace** | Manuscript viewer (anonymized when blind) beside the review form: scored questions, recommendation, comments to author, confidential comments to editor, attachment upload. Autosaves; submit locks it. | 1 |
| `/dashboard/reviews/history` | Review history | Past reviews, certificates | 4 |

## 5. Editor (Editor-in-Chief, Managing, Guest, Section editors)

Each editor sees only the editions and sections their role covers.

| Route | Screen | Purpose | Phase |
|---|---|---|---|
| `/dashboard/editorial` | Editorial dashboard | Counters by status, overdue reviews, decisions waiting, submissions needing reviewers, recent activity | 1 |
| `/dashboard/editorial/submissions` | **Submission queue** | Table with filters (edition, section, status, editor, date), search, bulk assign editor, export CSV | 1 |
| `/dashboard/editorial/submissions/<id>` | **Submission workspace** | Tabs below | 1 |
| ↳ Overview | | Metadata, authors, files (versioned), status, handling editor, timeline | 1 |
| ↳ Screening | | Checklist, similarity % and report upload, pass / return to author / desk reject | 1 |
| ↳ Reviewers | | Suggested reviewers (matching keywords, workload, conflicts flagged), search pool, invite new by email, assignment status, send reminder, extend due date, cancel | 1 |
| ↳ Reviews | | Side-by-side reviews per round, scores, recommendations, rate review quality | 1 |
| ↳ Decision | | Choose decision → letter generated from template (editable, includes reviewer comments) → send, or save as recommendation for the EIC | 1 |
| ↳ Messages | | Threads with author, with each reviewer, and editorial-only notes | 1 |
| ↳ Production | | Assign copyeditor/layout, upload proof, send to author, upload final galley, schedule into edition | 2 |
| ↳ History | | Full audit timeline | 1 |
| `/dashboard/editorial/recommendations` | Pending recommendations (EIC) | Confirm or change decisions recommended by guest/section editors | 1 |
| `/dashboard/editorial/reviewers` | Reviewer pool | All reviewers, expertise, active load, average turnaround, quality rating, add/invite new reviewer | 1 |
| `/dashboard/editorial/editions/<id>/toc` | Edition table of contents builder | Order articles, assign pages/article numbers, editorial note, publish edition | 2 |

## 6. Admin (RMC)

| Route | Screen | Purpose | Phase |
|---|---|---|---|
| `/dashboard/admin` | Admin home | Platform overview, quick links | 1 |
| `/dashboard/admin/journal` | Journal settings | Name, ISSN, logo, aims & scope, policies, license, contact, author/reviewer guidelines | 1 |
| `/dashboard/admin/volumes` | Volumes | Create the yearly volume | 1 |
| `/dashboard/admin/editions` | Editions list | All editions with status and submission counts | 1 |
| `/dashboard/admin/editions/new` | **Create edition** | Start blank or **copy a previous edition**; kind, title, theme, review mode, dates, sections, guest editors | 1 |
| `/dashboard/admin/editions/<id>` | Edition settings | Details, sections, review form, deadlines, open/close CFP, edition email overrides | 1 |
| `/dashboard/admin/people` | Users & roles | Search users, assign/remove roles per venue/edition/section, deactivate | 1 |
| `/dashboard/admin/editorial-board` | Editorial board (public listing) | | 2 |
| `/dashboard/admin/article-types` | Article types | | 1 |
| `/dashboard/admin/review-forms` | Review forms | Build forms with scored and text questions | 1 |
| `/dashboard/admin/email-templates` | Email templates | Edit subject/body with placeholders, preview, send test | 1 |
| `/dashboard/admin/pages` | **Pages & policies** | Edit any public/policy page (rich text), preview, publish, version history with restore; mark a change as "requires re-acceptance" for Terms/Privacy | 1 |
| `/dashboard/admin/navigation` | Menus & footer | Order public menu and footer links | 2 |
| `/dashboard/admin/privacy-requests` | Privacy requests | Data export and deletion requests: review, approve, complete within the legal deadline. Deletion anonymizes the person on published work instead of removing the article | 1 |
| `/dashboard/admin/email-log` | Email log | Delivery status, resend failed | 4 |
| `/dashboard/admin/reports` | Reports | Submissions per edition, acceptance rate, time to first decision, review turnaround, reviewer performance, author countries; CSV/PDF export | 4 |
| `/dashboard/admin/certificates` | Certificates | Templates, bulk issue for an edition | 4 |
| `/dashboard/admin/integrations` | Integrations | ORCID, Crossref DOI, similarity check, SMTP status | 3 |
| `/admin/` | Django back office | Superuser-only raw data access | 1 |

## 7. Production (Copyeditor / Layout editor)

| Route | Screen | Purpose | Phase |
|---|---|---|---|
| `/dashboard/production` | Production queue | Assigned tasks with due dates | 2 |
| `/dashboard/production/<task>` | Task workspace | Download files, upload copyedited file / proof / galley, notes, mark done | 2 |

## 8. Shared building blocks (design system)

These are built once in `frontend/components` and reused everywhere:

- App shell: sidebar with role switcher, top bar with notifications, breadcrumbs
- Data table: filters, sorting, pagination, column visibility, CSV export
- Status badge and status timeline
- File uploader: chunked, resumable, progress, type/size validation
- PDF viewer
- Rich text editor (letters, templates, messages)
- Multi-step form (wizard) with autosave
- Person picker: search users and invite by email
- Date/deadline display in the viewer's timezone, with a countdown
- Empty states, loading skeletons, error boundaries, toasts, confirm dialogs

## 9. Email notifications (templates)

| Key | Sent to | When |
|---|---|---|
| `account.verify_email` | User | Registration |
| `submission.received` | Author, corresponding author | Submitted |
| `submission.new_for_editor` | Handling / managing editor | Submitted |
| `screening.returned` | Author | Returned to author |
| `decision.desk_reject` | Author | Desk rejected |
| `review.invitation` | Reviewer | Invited |
| `review.invitation_reminder` | Reviewer | No reply after 3 days |
| `review.accepted` / `review.declined` | Editor | Reviewer responds |
| `review.due_soon` / `review.overdue` | Reviewer | 3 days before due / every 3 days after |
| `review.completed` | Editor | Review submitted |
| `review.thank_you` | Reviewer | After the decision (with certificate link) |
| `decision.recommendation_pending` | Editor-in-Chief | Guest/section editor recommends |
| `decision.letter` | Author | Decision sent |
| `revision.due_soon` | Author | Before the revision deadline |
| `revision.received` | Editor | Revision submitted |
| `production.proof_ready` | Author | Proof sent |
| `article.published` | Authors | Published |
| `edition.cfp_closing` | Authors with drafts | 7 days and 1 day before the CFP closes |
