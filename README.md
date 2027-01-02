# ideate v1.8.2
An original, responsive collaboration workspace for classrooms and teams. Dependency-free ES modules; static hosting compatible (including GitHub Pages).

## Quick start
```sh
python3 -m http.server 8000
npm test
npm run check
```
Open http://localhost:8000. The demo uses local storage; it never uploads demo data. Cloud data is separate from local data.

## Hosted Supabase
The project is provisioned in Singapore (ap-southeast-1); config.js contains only its public project URL and browser-safe publishable key. Migrations 001–015 are applied to the hosted project.

Production configuration: email/password and mandatory email confirmation are enabled; anonymous sign-in is enabled. The production site is https://chuatungkian.github.io/ideate/, with source at https://github.com/chuatungkian/ideate. Account confirmation and password recovery requests explicitly return to the production site. GitHub Pages publishes main using the Publish ideate workflow. It deploys only the application files after automated tests pass. HTML, CSS and JavaScript module URLs include the release version so new deployments do not reuse older cached assets.

Before wider rollout:
1. Guests authenticate into an isolated account and join private boards using an invitation. Review anonymous-user retention and enable CAPTCHA/rate-limit protection before broad public use.
2. Keep confirmation enabled and configure a production SMTP provider if registration volume exceeds the built-in mail service limits.
3. Test real email confirmation, guest authentication, two browser sessions, Realtime delivery, storage uploads, and recording permissions on target devices. Use a secure HTTPS origin for microphone/camera. Do not use real student information before security and privacy review.

To move to another Supabase project, execute migrations 001–015 in order on a clean project, update config.js with the project URL and publishable key, and configure Auth as above. Never place the service-role key in the frontend.

## Collaboration and classroom tools
- Live Realtime subscriptions with five-second REST fallback. Notifications are in-app new-post notices and recent activity, not email/push.
- Owner, administrator, moderator, writer and reader access. Owners create/revoke invitation codes, assign role and optional breakout section, change memberships, and remove members. Invitation QR codes are generated locally; no external QR service. Codes expire (maximum 30 days); revoking a code stops new joins, not existing members. Remove the member separately. Signed-in shared read/write boards are discoverable; guest accounts require invitation codes.
- Board settings: blind submissions reveal approved posts once the contributor submits; submission-only boards restrict non-managers to their own posts; deadlines block participant writes; freeze blocks writes; scheduled posts are hidden from other participants until publication. Scheduled posts use database read-time visibility, not a job scheduler.
- Post editor supports bold/italic markup, line breaks, local text drafts, custom text fields, and single-choice polls. Drafts are device-local, not synced. Poll choices cannot be modified after votes exist.
- Private attachments via Supabase Storage (20 MB, allowlisted MIME types). Camera capture and browser microphone recording depend on device/browser permissions; file upload is the fallback. Signed media URLs expire after five minutes. Files uploaded before a failed post save may remain as orphaned objects; review storage retention periodically.
- Drag posts between Columns sections or reposition Freeform cards. Touch drag is supported for Freeform pointer handling; Columns uses native HTML drag-and-drop, best on desktop. The section selector is an alternative on touch.
- Board templates, private teacher feedback, moderation queue, post search with section/status/author filters, contributor counts and posts per display name, export to real Excel (.xlsx), CSV, JSON and print/PDF. Audit records cover board, post, membership and invitation changes; managers see audit records. Feedback is visible only to the author of the post and board managers. Analytics use visible data and are not attendance records.
- Eleven layouts including Whiteboard, Mind Map and interactive Map. Presentation and existing board management remain.
- Navy, Maroon, White and Black pastel schemes, light/dark mode, bundled Inter fonts (SIL OFL), responsive layouts, persistent 50–150% font sizing in 10% steps.

## Tests
- npm test (model, theme, interface, collaboration utilities, QR matrix, Excel ZIP)
- npm run check (JavaScript syntax)
- tests/rls-smoke.sql and tests/classroom-smoke.sql: rollback-only database fixtures; verified on the hosted database.
- Full-browser integration test could not launch in the build environment (Chromium executable missing); manual mobile/device and end-to-end checks remain outstanding. The automated interface regression uses a mocked DOM.
- Excel file validated with an independent workbook reader, QR matrix against an independent QR implementation.
- Actual live sign-in and cross-device end-to-end testing remain deployment acceptance steps.

## Phase 4 visual workspaces
- **Whiteboard**: pan and zoom over an effectively unbounded vector workspace (coordinates bounded server-side), draw with a pen, create notes/text/rectangles/ellipses/arrows, resize, move, duplicate, recolour and layer objects. Select two objects to make a linked connector.
- **Mind Map**: same vector tools, child nodes, directed links, automatic level arrangement, locally collapsible branches. Cycles are handled during arrangement. Undo/redo is local per user/board, up to 100 commands; conflicting remote edits prevent destructive undo. Arrange and add-child operations can involve multiple undo steps. Managers can edit objects; writers own their objects. Moderated boards restrict visual edits to managers so the drawing surface cannot bypass post approval. Existing board posts remain available on visual boards.
- **Map**: interactive pan/zoom, latitude/longitude entry, tap-to-place pins, custom marker colours and titles, map-linked post cards and geography exploration template. Map tile availability depends on OpenStreetMap's best-effort public service; attribution is visible, only visible tiles are requested and browser caching is used. For high-traffic deployments, use an appropriate hosted or self-hosted tile provider. Coordinates remain in Supabase. Selecting a state, province or county previews its available OpenStreetMap boundary with the pin. Once saved, select the post in the map list to show and fit its outline. Place searches use Photon and boundary lookups use OpenStreetMap through Overpass and the map data API; the map also supports offline country lookup, manually entered coordinates, and dropped pins.
- Saved visual objects use per-row ownership, the board's existing permission/deadline/freeze/section/visibility rules, audit events and Realtime; JSON backups include accessible visual objects. CSV/Excel include post coordinates.
- Create a board and choose Whiteboard, Mind Map or Map, or use Visual brainstorm, Concept map and Geography exploration templates.

## Remaining roadmap
Multi-page canvases, simultaneous live cursors, vector export, richer WYSIWYG editing and multiple media per post, cloud drafts, organisation tenancy/SSO/LMS, AI tools through secured backend, retention and backup tooling, expanded analytics and notification channels.

### Responsive browser checks
GitHub Actions runs the interactive smoke suite at desktop (1440×900), tablet (768×1024) and mobile (390×844) viewports, including touch input, 50/100/150% font controls and first-pin visibility. Map tiles are stubbed in CI to avoid unnecessary requests; live map rendering is checked separately.


## Phase 5 — AI studio (bring your own key only)
Open **AI studio** from the dashboard. Create an encrypted vault with a passphrase (at least 10 characters), choose a provider, add your own key and enter a model ID or discover available models, then save. OpenAI, Google Gemini, Anthropic Claude, DeepSeek, Ollama (local endpoint, optional key), and custom OpenAI-compatible endpoints are supported through direct browser requests. OpenAI image-capable profiles can generate a single illustration, downloadable or explicitly attached to a cloud post. Providers may reject browser CORS, model IDs, keys or quotas; configure a trusted browser-compatible endpoint if needed. Ollama needs an explicitly allowed origin/local network access. No shared proxy, automatic fallback, central API keys or Supabase secret storage.

The server stores only a board AI opt-in flag, disabled by default, and content the administrator explicitly publishes using existing board/post APIs. Registered board owners/admins (and owners of local demo workspaces) can use board AI after enabling **Allow administrator AI tools** in Board settings; guests and other board roles cannot use board AI. Dashboard AI creates private board plans and concept maps. The encrypted account-scoped IndexedDB vault uses PBKDF2-SHA256 (600,000 iterations) and AES-GCM; it locks on close/sign-out or 15 minutes of inactivity. Keys are not synchronised across devices, included in backups, written to local/session storage, or sent to Supabase. Forgotten passphrase requires a local reset. Encryption protects at rest, not against compromised browser scripts/extensions or an unlocked session. OpenAI and Google recommend avoiding browser-exposed keys; use scoped, short-lived restricted keys and provider-side budget controls, or a user-controlled endpoint. Never enter an organisation-wide secret, service-role key or provider admin key.

AI tasks cover board plans, lesson design, inquiry questions, polls, differentiated tasks, concept maps, rewriting/translation, illustrations, thematic clustering, summaries, misconceptions, perspectives, qualitative sentiment, rubrics, formative feedback, learning progression, grouping strategies, meeting synthesis, action plans, SWOT and learning insights. All results are editable drafts. Board and mind-map plans are validated before creating new private boards; polls and posts open the ordinary review/publish dialog; private feedback is reviewed before sending. AI drafts are not final grades or student placement decisions. Local participation/word frequency analysis requires no model. Mind-map creation uses separate writes, so partial creation is possible on network failure.

Board context is opt-in: approved and already-published posts, limited to 60 responses/22,000 characters, plus up to three comments per response. Excludes attachments, user IDs, location, private feedback, custom fields and board metadata; common identifiers and known display names are redacted best-effort. The exact editable outbound prompt must be explicitly approved; free text may still contain personal information. Do not send confidential or identifying student information. Provider-side retention and processing policies apply. Provider output is untrusted text, with no tool execution or automatic publishing.

The encrypted local audit records attempted generation requests, model, task, status and provider-reported text token counts, not prompts, outputs or keys. Daily request limits and output caps are browser-local safeguards—not global or monetary hard limits, and not enforced by external providers. Model discovery is not counted. No real API calls are performed in CI: adapters are tested with synthetic responses and browser tests intercept mock requests. Full browser CORS compatibility and billing require the administrator's own restricted credentials.

Migration 007 adds the default-off board opt-in flag and relies on existing administrator RLS. No AI credentials or model data are stored in Supabase.


## Phase 6 — Organisation workspaces (6A–6G)

Sign in with a registered account and choose **Organisations** in the dashboard. Create an organisation, or join an existing one by invitation. Switch between personal and organisation workspaces from the sidebar. Each organisation has its own database-backed access boundary; boards cannot be reassigned across tenants. Existing personal boards keep their existing visibility and joining-code behavior.

| Area | Implemented |
| --- | --- |
| 6A Tenancy | RLS-gated organisations, membership, roles and isolation of boards, posts, visual objects, attachments, feedback and invitations |
| 6B Administration | Owner/admin/teacher/member/guest, expiring invitations, member expiry and suspension, department/team directory |
| 6C Classrooms | Class and breakout groups, enrol existing members, import roster names, assign boards to groups, participant-level submission tracking, reusable activity entries |
| 6D Workspaces | Personal/institutional switch, folders and collections, searchable directory, board assignment, ownership transfer within tenant, bulk archive/restore, metadata history |
| 6E Analytics | Visible member, board, activity, contribution and submission counts; class participation records; no central AI telemetry |
| 6F Knowledge | Resources, templates, activities, community entries, decision/action records, due dates and completion tracking |
| 6G Governance | External guest toggle, BYOK AI opt-in policy, retention review, audit logs, JSON export, archive/restore organisation and board settings |

Guest membership must be explicitly enabled. New organisations default to guests and AI disabled. Admins generate invitation codes; guests can join via **Join organisation** then a board code where appropriate. A board with an assigned group is available to enrolled members and its permitted board members; a private unassigned board still needs a board invitation. Owners and organisation administrators manage their institution's boards. Original personal boards can be duplicated within their current workspace; moving a board across tenant boundaries is not supported.

The roster import is a list of names, not automatic identity provisioning or email invitations. Analytics describe RLS-visible data, not an institution-wide privileged data warehouse. Retention is a review period, not automatic deletion. JSON exports omit invitation secrets and AI vault contents, include metadata and visible content (not binary attachments), and are not physical database backups. Restore supports archives and board settings history, plus transactional JSON recovery into a separate private organisation (maximum 2 MB, 100 boards and 2,000 posts/canvas objects each). The recovery recreates groups, folders, roster names, resources, boards, posts and canvas content with fresh identities, while preserving existing organisations; member accounts, access grants, binary attachments, comments, feedback, votes, reactions and historical audit records are not imported. It is not point-in-time restoration. Use the Supabase project backup tools for database disaster recovery.

BYOK remains browser-only: administrator keys reside in encrypted IndexedDB, no central key or provider relay; organisation permission is checked in addition to board AI opt-in before a provider request. AI usage is not collected.

Migrations 008 and 009 must be applied before serving v0.6.0. Run `npm test`, `npm run check`, and `tests/organisation-smoke.sql` via the Supabase SQL editor (rollback-only synthetic identities/tenants). Browser checks include desktop/mobile mocked organisation REST flows; actual tenant isolation is tested independently at the database level.

### v0.6.1 — Interface refinements

The application wordmark is now styled **ideasBoard**, with an oversized lowercase i and a sun accent. The dashboard heading reads “Your ideas visible”. The sidebar can be collapsed from the header on desktop and mobile and remembers its state in this browser. Spacing has been standardised across dashboard actions, tiles, board cards, toolbars, post controls and the organisation and AI panels. This release makes no database or AI vault format changes.

### v0.6.2 — Compact institutional navigation

The header combines the ideasBoard wordmark, signed-in workspace switching, a connection indicator, Join menu, appearance settings, notifications and account menu. Colour scheme, dark mode and font sizing are available in Appearance settings. Join board and Join organisation share one menu. The sidebar arrow is now within the navigation itself; desktop collapse leaves a slim 48px rail and mobile collapse hides the horizontal navigation items. The setting persists in the browser. No backend or AI vault changes are required.

### v0.6.3 — Blank boards and sharing
New boards start without columns or custom fields; templates still populate intentionally. Administrators can remove sections while retaining all posts and visual objects in the unsectioned canvas, except sections with scoped members or active invitations. Custom field removal hides the definition and retains historical answers. Apply migration 010 before deploying; new board invitation codes use eight unambiguous uppercase alphanumeric characters; legacy 32-character codes remain valid. Organisation invitation codes are unchanged.

Uploaded image and video posts show lazy-loaded inline media using short-lived, access-controlled storage URLs. The original attachment open/download action remains available if a browser cannot preview a format.

Organisation governance exports now offer CSV and XLSX. Use the selected format in organisation recovery; older JSON backups are accepted. Spreadsheet backups contain readable record titles and content plus intact recovery columns (do not edit them). They restore the same private content as legacy JSON, not accounts, permissions, or media.

### v0.6.4 — Sidebar icon rail
Collapsed navigation keeps personal and organisation workspaces, organisation management, board filters, roadmap and AI studio accessible subject to their existing permissions. The same buttons retain labels for screen readers and use titles for tooltips. On small screens the collapsed rail becomes a horizontally scrollable icon row.

### v0.6.5 — Visual template gallery
The template dialog shows a horizontally scrollable, keyboard-selectable gallery of eight visual layout previews. Columns show the real section names and counts; Whiteboard, Mind Map and Map previews illustrate their corresponding workspaces. Example preview content is not inserted into new boards.

Dashboard board tiles display up to two recent published posts, prioritising pinned posts, using the existing visibility rules and breakout scope. Empty or publication-restricted previews show a neutral empty state.

### v0.6.6 — Board deletion and generated display names
Board owners and organisation administrators can permanently delete a board from its dashboard management menu or settings after explicit confirmation. Existing Supabase RLS and foreign-key cascades remove board records; uploaded file objects may remain in private storage but cannot be accessed via the removed board. Local mode mirrors the record cascade. New posts default to randomized lowercase space–fruit names; regenerate or edit them freely. Resumed drafts and existing posts retain their chosen name.

Navigation, action controls and canvas tools use a consistent scalable line-icon family with accessible labels and current-theme colours.

### v0.7.0 — Phase 7A + 7D: board productivity and rich content

Apply migrations `011_phase7_content.sql` and `012_phase7_legacy_media_guard.sql` after 010. Existing posts and legacy attachments are retained. Board Tools and Collaborate menus reduce toolbar clutter; layout and settings remain directly accessible. Board settings support an optional HTTPS cover image and a two-colour gradient. Post cards support size, border, colour, tags, equations and code. Column settings rename and reorder sections; width and collapse are preferences local to each account/device. Scoped members and active joining codes must be reassigned before renaming. Select editable posts for move, colour, archive, restore or permanent deletion. Undo/redo covers reversible supported edits, not deletions, creation, attachment changes, or atomic renames; conflicting remote changes are checked before replay. Quick posting uses board permissions and moderation. Touch drag uses the handle on editable column posts.

Rich text is sanitized with an HTML allowlist on rendering; text remains available for search and export. New posts support up to ten private attachments (20 MB each), with the original single attachment retained as a legacy fallback. PDF preview depends on native browser support; other documents download. URL cards show the destination hostname/path without fetching external metadata; YouTube playback requires an explicit click. Basic LaTeX notation renders as MathML (not a full TeX engine); code highlighting is lightweight. Crop and drawing tools save an inline PNG with a size limit. Local reusable text blocks are scoped to the account and workspace. CSV/XLSX post import uses the first worksheet, previews up to ten rows, accepts a maximum of 250 posts, and retains normal write permissions. Audio transcription is available to AI-enabled board administrators using their existing OpenAI BYOK vault, an explicitly selected audio transcription model and explicit consent. No audio or API key is sent to Supabase by transcription; provider billing and browser connectivity apply. Existing provider selections for other AI features are unchanged.

`npm run check`, `npm test`, `tests/phase7-smoke.sql` (rollback-only database fixtures), and `tests/phase7-browser-smoke.cjs` cover syntax, feature logic, data isolation, and desktop/mobile interaction.

**v0.7.1:** Hardened both attachment representations and limited section undo to reorder operations so undo cannot remove a newly populated section.

**v0.7.2:** Collaborate and Tools dropdowns are viewport-aware: they stay within the screen, flip above the trigger if necessary, wrap long labels, and scroll internally on short screens. Escape closes the open dropdown.

**v0.7.3:** Board creation and settings now offer a horizontal layout gallery, with eleven distinct illustrated layout previews, a selected-state checkmark, touch scrolling, keyboard radio selection, and previous/next controls. The preview is illustrative only: new boards still start empty, and the in-board layout switch continues to work as before.

**v0.7.4:** The board toolbar's layout control now opens the same horizontal layout preview gallery, with the current layout selected and an explicit Apply layout action. Administrator and frozen-board restrictions remain in force; changing layouts preserves content. The logo's white outline sun is now located within the orange tile, while the wordmark retains a larger lowercase i.

**v0.7.5:** Restored the original orange sun as the dot of the enlarged lowercase i and retained the white outline sun inside the orange tile. Explicit equal grid tracks keep orange, green, red and blue tiles square regardless of the sun icon's intrinsic size.

**v0.7.6:** Rich-text formatting now appears in a compact, horizontally scrollable icon toolbar within the same bordered editor field. All formatting and content-block actions remain available, with accessible labels and active-state indication; the selection is retained when using formatting controls.

**v0.7.7:** The rich editor adds font family, font size, text colour, highlight colour/removal and alignment with responsive compact controls. Allowed formatting styles persist through the sanitized HTML representation. Link insertion and reusable block save/insert use inline panels instead of native prompts; saved blocks are browser-local and workspace/account-scoped. Modal scrolling is inset within the rounded dialog shell.

**v0.7.8:** Inline hyperlinks are visibly blue and underlined in the rich-text editor and published cards. Link colours are contrast-checked against card backgrounds in light and dark modes, and keyboard focus/hover states are visible.

**v0.7.9:** Board actions default to a compact icon toolbar with accessible names, grouped menus, and an expand/collapse control that remembers the user's preference. Existing editor hyperlinks can be clicked to edit their destination or text, or removed while retaining their text. Hovering a hyperlink in a post or editor opens a viewport-aware link peek; external page content loads only on explicit request in a restricted iframe (some sites disallow embedding).

**v0.7.10:** Whiteboard notes now have independent headers and body text (with backwards-compatible rendering of legacy notes), visible selected-object controls above the canvas, and a direct Delete note action. Select a connector to change its line/arrow colour, or set the colour before connecting objects. Canvas undo/redo and the existing object permissions remain in effect.

**v0.7.11:** Edit whiteboard titles and bodies directly on the selected note using the pencil, double-click, or Enter. The contextual rail sits beside the note and contains edit/save/cancel, colour and delete controls, plus other note actions. It follows canvas pan/zoom and flips at the edge. Save with the checkmark or Ctrl/Cmd+Enter; Escape cancels editing.

**v0.7.12:** Every editable canvas object has a contextual floating toolbar, including text, shapes, mind nodes, freehand strokes, arrows and connectors. Connector/line style supports colour, thickness, solid/dashed/dotted lines, arrowhead end placement and filled/open/diamond markers. The Boards back-navigation row is sticky with the global header on all board layouts. Styling is stored in the existing object payload; older objects retain their defaults.

**v0.7.13:** Grid cards support desktop drag-and-drop and touch handles, with arrow-key movement on the handle and persisted position/undo. Board administrators can click the board title to rename it inline. The dashboard remembers list/grid view and supports selecting one or more deletable boards, selecting all visible boards, and explicitly confirming permanent deletion. Board selection is scoped to the current visible workspace/filter; pinned posts remain grouped at the top.

**v0.7.14:** Quick posts include an editable display name, initially generated from the same space/fruit name pool as the full editor. Regenerate or enter a custom name; title, body and display name are retained when opening the full editor. Local board creation and sharing explain that an unsigned-in workspace is stored in the current browser profile and is not uploaded on sign-in. An anonymous cloud guest can join permitted boards but cannot create cloud boards.

### Local board transfer (0.7.15)
Sign in to a registered account and choose **Upload local boards** from the personal workspace dashboard or account menu. Select individual boards or all available boards. The transfer makes a private cloud copy by default; opt in to keep the original Read/Write visibility if desired. All board and post settings, rich text, external links, post order, poll choices/votes, comments, reactions, feedback and canvas objects (including connectors) are retained. Existing local copies remain unchanged; re-uploading the same source to the same account is idempotent, not a sync or overwrite. Local aliases remain as display names; the signed-in account owns the copied records. Invitations, drafts, device preferences and API keys are not transferred. Local mode does not support cloud file uploads; unexpected cloud-file references are rejected rather than silently lost. Each board is atomic, with an 8 MB payload limit. Apply `supabase/013_local_board_transfer.sql` before deploying. The SQL smoke test uses synthetic users and rolls back every fixture.

The classroom browser suite checks custom fields, draft restoration, scheduled posts, moderation approval, poll voting, comments, reactions, search, filters, activity, analytics, spreadsheet downloads and board freeze at desktop and mobile widths. Cloud permissions are covered separately by rollback-only SQL fixtures.

### v0.7.16
Preserve keyboard focus on canvas objects across SVG redraws (including responsive resizes); regression coverage checks keyboard editing after undo/redo.

## Phase 8A–D and 8F (v0.8.0)
- Live presence, pseudonymous participant indicators, typing/editing activity, board/section-scoped whiteboard cursor positions, presenter viewport following, and optimistic post version conflict checks. Presence is heartbeat/poll based (roughly three seconds), not character-by-character CRDT editing. Presence never transmits editor text or a hidden post identifier.
- Classroom control centre: start/pause/resume/end/reset, synchronised deadline, reveal control with existing blind/moderation/breakout restrictions, multi-stage labels, random participant/post selection, owner-controlled random group assignment, participation counts and private rubric scores.
- Post interactions: emoji, up/down rank, stars, bookmarks, follow, anonymous single/multiple-choice polling, result bars, one-level threaded replies and follow/mention in-app notices. Legacy likes and single-choice polls remain available. Private vote identities remain inaccessible to other participants; aggregates are access-scoped.
- Live presentation: post/section/word-cloud views, device-local notes, opt-in presenter follow, laser/annotation overlay, print current view, text-only PowerPoint export (up to 100 posts + title slide).
- Installable PWA caches only static assets. Explicitly opt in to offline access for private personal boards. Cached content is readable on this browser; sign-out clears it (asks before discarding unsynced edits). New and edited text posts queue for reconnect, with optimistic conflict detection. Organisation/shared boards, cloud file changes, other mutations and API keys do not enter the offline cache queue. Files retry temporary failures with the same object path; byte-range/resumable upload is not implemented. Mobile file/hardware support and installed app share targets depend on the browser. Notifications require permission and work while the app is running, not background server push. Select/pan mode supports two-touch pinch.
Apply 014 and 015 before serving v0.8.0; 015 preserves threaded replies and interaction preferences during local-to-cloud transfer. Tests use synthetic accounts and mock external providers.

## v0.9.0 — Phase 9G, 9A and 9D
- Infrastructure: coalesced realtime refresh, slower fallback while connected, stale-session guards, six-MiB TUS chunks with offset recovery for files over 6 MiB (20 MiB file limit remains), upload progress, large-card paint optimisation. Shared live text is an opt-in plain-text document using append-only replicated growable array operations with deterministic convergence and scoped access; it does not replace the rich post editor. It polls while open and unsent operations remain in memory until synced; it is not an offline editor.
- Learning centre (board Collaborate menu): section-scoped assessments, single-question quizzes (choice, short answer, matching/ordering with manually authored mixed choices), exit tickets, journals, reflections, self/peer assessment, immutable response revisions, weighted rubrics, teacher-only private marking, response comparison, personal portfolio across accessible boards, device-scoped reusable feedback bank. Duplicate activities to reuse their rubric. Grading is human-led, not auto-grading. Cloud learning records require connectivity and are excluded from the offline snapshot and previous local-to-cloud transfer/organisation backup format.
- Whiteboard Canvas tools: minimap, grid snapping, layers (show/hide, lock/unlock as an editing convenience), multi-selection, group/ungroup and grouped movement, alignment, flowchart/frame/table/image-URL stencils, simple closed-shape recognition, curved/elbow connectors, atomic cloud batch modifications, bounded private object version history (50 snapshots per object), SVG/PNG export and print-to-PDF. External images are excluded from SVG/PNG exports; PDF uses browser print. Existing object undo/redo is per object, including group batch changes.
- Remaining engineering work: background server push, production capacity/load testing at 40/100/500 simultaneous connections, persistent offline CRDT recovery, general rich-text coediting, true viewport virtualization, cross-device physical tests, full-media export, reusable component catalog, page-wide history, native PDF and document embedding, and integration of learning/shared-text records into backup and transfer formats.
- SQL migrations 016, 017, 018. Run tests/phase9-smoke.sql and tests/shared-text-smoke.sql against an authorised test project (synthetic fixtures roll back).

## Phase 9H — scalability (0.9.2)

Migration 019 consolidates workspace reads and adds board-scoped row deltas, a combined presence heartbeat, batched interactions and commit-ordered incremental shared text. All exposed RPCs respect existing row-level policies. The app adapts polling to board activity, limits Realtime subscriptions to small boards, backs off errors, and exposes session-local connection diagnostics. Existing BYOK storage and backup formats remain unchanged.

Run `node tests/phase9h-load.mjs` for the deterministic 100-user request-count simulation (not a live capacity benchmark). It models one board over 60 seconds, excludes Auth and storage, and assumes one page per legacy workspace table; shared-document writes are conservatively counted separately from polling. Live capacity depends on database compute, row count, actual latency, quotas and authentication limits.

The application is rebranded ideasBoard. Browser storage keys, backup format IDs and the Supabase media bucket retain their original identifiers for compatibility.

Migration 020 corrects the SQL whole-row alias collision with the x coordinate in posts and visual objects. The live guest tests verified joining a private invited board, creating a post, reloading a guest session, and signing out. Run tests/phase9h-delta-identity-smoke.sql against the migrated database to check both affected row types.

## Phase 10 — Studio workspace (0.10.0)

- Shared visual design with theme-aware navigation, pastel column markers, consistent spacing and card hierarchy.
- Compact board toolbar and persistent navigation; Focus mode hides surrounding chrome without changing board contents. Exit using the same button.
- Settings and activity side panels, full-screen mobile submission editor, reduced-motion and keyboard-focus styling.
- Existing layout/template previews, responsive sidebar rail, cloud/local data, roles and BYOK AI are unchanged. No database migration required.

### Phase 10.1 — Recently viewed and mobile navigation

Recent boards shows the last 30 viewed boards per account and workspace on this device, excluding archived or inaccessible boards. Only IDs are stored locally. At 700px and below, dashboard navigation is a horizontally scrollable bottom dock; the collapse control preserves icon-only access to every destination. Desktop and board navigation are unchanged.

### Phase 10.2 — About and getting started

The information button next to the appearance gear opens a responsive, accessible popup with creator contact information, a platform overview, core features, quick-start steps and local/cloud privacy guidance. Available without signing in and inside any board.

### v0.10.3: board interaction refinements
English country atlas uses simplified public-domain Natural Earth 1:50m administrative country outlines and representative label coordinates ([terms](https://www.naturalearthdata.com/about/terms-of-use/)). Country lookup works offline; manual coordinates and an optional OpenStreetMap street layer (local-language labels) remain available. Table rows are posts; column definitions and custom cell text use existing board/post presentation JSON, with legacy post content preserved. Live document tiles link to existing access-controlled shared documents. Writable boards have a floating add-post button.

### Version 1.0 — Phase 12 (A, B, D, E, F, G, H)
- Live documents retain the text CRDT; selected-character marks render in a formatted preview, anchored review comments and replacement suggestions sync via access-controlled events, and expiring participant cursors are shown. Manual and owner-generated automatic text checkpoints, Word and browser print/PDF export.
- Table layout supports formula expressions with bounded safe grammar, TSV paste into existing cells, cell formatting, horizontal merge/split, column width, view sort/filter, bar charts, XLSX export. References use displayed canonical row order before table view sort/filter; reordering rows/columns can change references. No arbitrary JavaScript or network formulas.
- Canvas adds distribution and scoped transient laser pointers alongside existing grouping, layers, snapping and connector routing.
- Workspace folders, search across accessible boards/posts and document titles, reusable board structures (device-local), linked boards and personal dashboard.
- BYOK multi-board preview uses explicit administrator selection and existing per-board AI permission checks; provider calls still require exact preview approval.
- Recycle bin retains sharing settings; permanent deletion remains explicit. Automatic board-setting history is server-backed (title, description, layout, colour); automatic content backups are local-board-only and bounded by browser storage. Content backups restore as a private copy and exclude cloud files, collaboration history, sharing, comments and AI keys. This is not a database disaster-recovery service.
- Keyboard table navigation (Alt+arrows), skip link, focus indicators, reduced-motion preference and responsive controls.
- Apply migrations 021 and 022 before using cloud collaboration metadata. No central AI keys or service-role keys are added.

## ideasBoard 1.1.0 — Phase 13 (A, D, E, F)

Open a board and choose **Tools → Project planner**, **Connected knowledge**, or **Forms & surveys**. These features use additive migration `supabase/024_phase13_projects_knowledge_forms.sql`; existing board data and locally stored BYOK keys are unchanged.

- **Live documents:** editable formatted text, document headings and outline, comments and suggestions, checkpoints, DOCX text import, page presets, embedded tables/HTTPS images/equation text/linked post previews. Plain-text editing remains available. Blocks are separate from the text flow; DOCX import currently imports paragraph text, not original formatting, images, or equations. Embedded posts require current access and external images load only on demand.
- **Project planner:** Kanban, backlog, sprint assignment and story points, milestone dates, dependency checks, RACI display-name labels, due-date calendar, retrospective notes and sprint burndown. Burndown uses current sprint scope and task completion dates, not an immutable history of sprint scope changes.
- **Connected knowledge:** directed post links with backlinks, interactive focus graph, accessible document and board links, post snippets and related posts by shared tags. Results are bounded to the first 50 accessible workspace boards and 1,000 posts.
- **Forms and surveys:** question ordering, branching, choice, multi-choice, Likert, ranking, number and text responses; deadline, publish/draft controls, anonymous submission without account ID in response records, summary and CSV export. Results use the first 1,000 responses. Anonymous responses still require a permitted session; infrastructure logs are not anonymised by this feature.
- New tools support browser-local boards separately; these new local records are not part of the existing local board transfer/backup workflow. Cloud tools require a connection. Existing board access and BYOK provider selection remain unchanged.

Tests: `npm test`, `npm run check`, and rollback-only `tests/phase13-smoke.sql` for SQL policies and validation.

## v1.2.0 — Phase 14: zero-training UX

The original board layouts, collaboration, and BYOK AI features remain available. No new Supabase tables or privileges are needed: interface preferences (mode, pinned actions, dismissed hint) are device-local per account and workspace. Existing Supabase RLS, invitations, media uploads and scoped presence remain the security boundary.

- Dashboard: task-oriented entry points, recent/shared boards, pinned commands and a dismissible getting-started hint.
- Universal command search (Ctrl/Cmd+K or magnifier): find actions, matching board names or search accessible workspace content (posts and cloud document titles).
- Contextual layout shortcuts and grouped Tools menus. Simple mode hides secondary rails; Standard retains everyday tools; Power starts expanded and reveals all composer sections. Change mode in Appearance settings.
- Composer: essential writing fields first; attachment, poll and other options grouped; original rich formatting, custom fields, drafts and recording retained. Signed-in online users can paste image files into the editor and preview selected file images/videos before publishing. Files themselves are not autosaved in drafts. Existing upload limits apply.
- Template gallery: purpose filters, visual previews, blank-board option and optional sample post. Writing, survey and spreadsheet templates start as existing board layouts, not automatically populated live documents/forms.
- Sharing: access labels, clearer joining code field, scoped participant avatars and following an explicitly sharing participant. View following uses existing live presentation/whiteboard sharing, not automatic mirroring of arbitrary private views.
- Mobile quick action bar and responsive sections, keyboard focus visibility, reduced-motion support, existing font sizing, themes and colour settings.

Tests: `npm test`, `npm run check`, desktop/mobile browser smoke `tests/phase14-browser-smoke.cjs` in GitHub Actions. No backend migration required for this UI-only release.

### v1.2.1: Cross-board posts
From a post's options, choose Link to post, Copy to board, Move to board, Live mirror, Copy post URL or Connection map. Links and maps use Connected knowledge with the selected post focused. Cloud mirrors reference the canonical post (no duplicated content), require read access to both endpoints, and invalidate through destination-scoped Realtime events with a five-second refresh fallback. They appear in the Live mirrored posts section of all board layouts; edits are made at the original post, and removing a mirror does not delete it. Mirrors are limited to 200 visible references per board query and do not support offline cloud viewing. Local mirrors update in the same browser, including other tabs.

Copy creates independent text, formatting, link, location, tags and poll choices; it omits uploaded files, board-specific answers and interaction records. Move keeps the original ID and associated records, requires managers of both boards in the same workspace, a published post, explicit consent, and no board-bound uploaded files. Direct post URLs resolve the stable ID (including after a move); cloud links require existing access; local links require the same browser profile. Apply `supabase/025_cross_board_posts.sql` before deployment.

### v1.2.2: Connected knowledge UX
- Action-first connection list, type and direction labels, compact contextual actions and shared-tag suggestions.
- Add connection opens a searchable Post / Board / Live document picker with destination-board filter, selected content preview and optional relationship label.
- Native post cards and table rows have direct Connect shortcuts and connection/live-mirror count badges; counts use existing RLS-filtered records, with a bounded 200-post query and short in-memory cache.
- Full-screen, focus-centred map shows visible incoming/outgoing connections and mirrors. Pan, zoom, fit, drag nodes, filter directions, select a node to preview/open it, or show connectable items and draw a connector from the focus post to a candidate. Selecting the candidate and choosing Connect is the keyboard/touch alternative. Positions are temporary, not a shared workspace layout. The graph caps displayed links at 32 and connectable candidates at 12; search narrows candidates.
- Existing knowledge links and live mirrors are unchanged; the list refreshes periodically while open. No database migration is needed. Cloud knowledge queries remain scoped to up to 50 accessible boards and 1,000 posts; document picker uses existing accessible live documents.

### v1.2.3: Linked previews and post focus
Connected knowledge links now show inline, clickable previews of accessible posts and boards (up to three per post), including board layout, description and up to two recent published post snippets where available. Incoming post backlinks are included. Cloud previews use the existing row-level security checks and refresh periodically; no new database migration is required. Double-click a post or use its expand icon to open a centred, larger card over the dimmed board. Close with Escape, the close button, or a click outside the card. Editing and link actions remain available.

### v1.2.4: In-place linked post peek
Click a linked post card or named connection chip to open a larger read-only view on the same board. The sticky Back to original post control restores the source post's focused view; Open on its board is available for full editing and interaction. Connection chips show up to three accessible destination titles with ellipsis and full accessible labels. The separate Manage connections control opens the full list. Supabase permissions remain unchanged.

### v1.2.5: In-place board previews and compact interactions
Linked board chips and preview cards open a large, read-only viewer over the current board, retaining all accessible non-archived posts and the board layout (including table, map and isolated whiteboard/mind-map views). The Back to original post action stays in the header. Live mirror content and document titles are shown where available; use Open full board for editing, collaboration and document access. Existing enhanced interactions are now grouped into one icon button in the standard post footer, with the reaction/rank/rating summary and bookmark indicator; legacy likes and comments remain independent.

### v1.3.0: Phase 16 — content-first post cards

- 16A: single-line post metadata and grouped selection, drag, edit, focus and options controls.
- 16B: named linked items with expandable preview cards; full previews in post focus. Existing in-place linked-board/post navigation remains unchanged.
- 16C: unified compact footer for legacy likes, comment counts and enhanced reactions, rating, ranking, bookmarking and following.
- 16D: dedicated threaded comments panel; read access follows the post, while commenting/replying requires write permission.
- 16E: grouped post actions for editing, connections, review, feedback/rubric and management. Existing role checks and backend authorization remain.
- 16F: per-account/workspace local compact, comfortable and expanded density controls (Tools → Post display); Read more opens full post focus.
- No new database objects or migrations: existing comment, post, reaction, feedback and connection APIs are reused. BYOK integration is unchanged.

### v1.4.0 — Phase 17 knowledge, collaboration and decisions

- **17A:** Discover knowledge across accessible boards, posts, comment text, attachment filenames and document titles; relevance ranking, shared topics, duplicate/related-idea suggestions, saved searches, recently viewed items and backlinks. Optional AI discovery opens the existing BYOK reviewed-prompt workflow (no automatic provider calls or central key).
- **17B:** Cloud text version history and local history; compare and restore text only; post annotations and suggestions with private review, atomic stale-version rejection, and explicit live collaborative drafts using the existing shared-document CRDT. A draft is a separately shared document in the same section; publishing replaces plain-text body only after user review.
- **17D:** Workspace graph for accessible boards, posts and documents, RLS-filtered links, topic filtering, neighbourhood expansion, previews, draggable nodes and local saved positions. Visible graph capped at 70 nodes; search index at 4,000 posts/comments and 1,500 document titles per workspace.
- **17E:** Section-scoped Decision studio; dot and nominal group voting (five votes/person), consensus, weighted matrix (2:1 value/feasibility), impact–effort matrix, SWOT, thinking hats, affinity and decision-register prompts. Ballots are participant-visible, not anonymous; register supports outcome, rationale, owner and follow-up; manager can close voting.
- Migration `026_phase17_knowledge_collaboration_decisions.sql` adds four RLS-protected tables and a transactional suggestion acceptance function. Existing boards, posts, AI keys and permissions are not migrated or reset.
- Known limits: document/attachment search indexes titles and filenames, not binary file contents or document bodies. BYOK discovery is reviewed AI-assisted analysis, not an embeddings index. Live drafts use existing document presence and sync; published posts are not concurrently edited in-place. Decision scaffolds support shared participant contributions and regrouping by category, not a separate drag-and-drop clustering canvas. Migration 027 adds section-scoped contributions.

### v1.4.1 — Phase 17C, 17G and 17I
- **My dashboard:** personal tasks, notes and reminders; project planner tasks matching your creator ID or explicit assignee label; bookmarks/follows, review queue, in-app mentions and replies, monthly deadline calendar, activity and a weekly summary. Widget order and visibility are per workspace/device. Use My dashboard in the sidebar or board Tools.
- **Workshop studio:** board Tools → Workshop studio. Managers create/edit a sequence when creating a session (planning, classroom or retreat presets), start/pause/resume/advance/finish, reveal blind stage responses, mark readiness and questions, view a word cloud, choose a responding participant, reuse the sequence, and export visible entries. Participants open the active workshop themselves; cloud screens refresh approximately every four seconds. Decision studio, presentation and breakout tools remain independent and accessible from the session; a vote stage does not automatically create a ballot.
- **Accessibility:** Appearance → Accessibility settings provides high contrast, reduced movement and larger target options. Keyboard focus states and responsive dashboard/session layouts are included. This is not an audited WCAG certification.
- Supabase migration 028 adds personal records, explicit post mentions, workshop sessions and entries with user- and section-scoped RLS. Blind entries are withheld from other participants until the facilitator reveals the stage. The facilitator can see actual contributor identities; this is not anonymous voting. Workshop timers use server deadlines; the UI countdown uses the device clock. Facilitator notes, widget layout, reply read markers and display preferences remain on this browser. In-app inbox only (no push/email reminders); local boards remain browser-local, cloud productivity requires a connection. No BYOK integration or existing board workflow is replaced.
- Run `npm run check && npm test`; desktop/mobile browser scenarios are in `tests/phase18-browser-smoke.cjs`, database RLS smoke in `tests/phase18-smoke.sql`.

### v1.4.2 — Dashboard tile consistency
The four quick actions now share equal dimensions and wrap into a responsive grid. Board thumbnails, two-line title/description slots and card heights are consistent across the grid; list mode stays unchanged. The hero copy, artwork, navigation and onboarding remain available for a separate compact-header redesign.

### v1.4.3 — Compact workspace homepage
Replaced the large welcome hero with a slim slogan and two equal-sized Create board / Templates actions. Join remains in the global header; Recent is in workspace navigation; getting-started instructions remain in About. On phones the dashboard uses a fixed five-item dock (Boards, Recent, Favourites, Dashboard, More); More opens the remaining workspace, archive, discovery, recovery, and AI tools. The desktop collapsible sidebar and board-level navigation are unchanged. No schema or AI changes.

### v1.4.4 — Popup control polish
Horizontal template category and preview scrollers reserve space for overlay scrollbars so the scrollbar stays below buttons/cards. The personal dashboard uses equal-sized primary action tiles (two columns on phones, four on wider screens), and consistent controls within widgets. No backend changes.

### v1.4.5 — Password recovery and expanded toolbar
- Cloud sign-in now offers **Forgot password?**. Request a reset email, open the recovery link, choose and confirm a new password, then sign in normally. Recovery credentials are removed from the URL and kept only in memory, separate from the workspace session. The Supabase email provider and allowed redirect must be configured for actual mail delivery.
- Expanded board actions use equal-width buttons within groups and full-width two-column rows on narrow viewports. Search, filters, and collapse remain available, and compact mode is unchanged.
- No database migration is required. Auth recovery and responsive layout have automated tests; actual email delivery requires a real mailbox test.

### v1.4.6 — Contemporary backgrounds
- Hybrid glass and contour lines is the default (20% intensity). In the top-right gear, select any of six styles: Plain, Architectural lines, Frosted glass, Contour lines, Connected ideas, or Hybrid glass and contours. Adjust the live intensity slider from 0–100%.
- Preferences are stored in this browser alongside the colour scheme, dark mode and font scaling. Existing preferences are preserved, and custom board colours and gradient settings remain intact, including linked-board previews.
- Static CSS gradients and light glass treatments are used rather than downloaded artwork. High-contrast mode suppresses decorative patterns, while print removes background decoration. Cards, editors, and visual/map workspaces retain their legibility and controls.

### v1.4.7 — Artisan Glass
- New default Artisan Glass at 20% intensity; five other artistic styles: Ethereal Silk, Abstract Watercolour, Contemporary Calligraphy, Fluid Marble and Modern Abstract Painting. All six classic styles are still selectable.
- The artwork is generated from seeded vector curves, naturally tapered, variable-width strokes and translucent gradient washes. No remote artwork or animation loop is used. Pick Ocean, Lavender, Jade, Rose, Champagne or Monochrome; adjust intensity and stroke weight separately; regenerate the composition to choose another variation.
- Appearance settings and the composition seed are stored locally. A previously saved classic background remains selected until the user switches to an artistic style; unset preferences default to Artisan Glass. Custom board gradients, high contrast, dark mode and printing remain supported.

### v1.4.8 — ideas
- Production site and repository are now https://chuatungkian.github.io/ideas/ and https://github.com/chuatungkian/ideas. Supabase Site URL and exact redirect allowlist include the new URL; prior URLs were removed after verifying the old sites return HTTP 404.
- Board, post, invitation and QR links use the canonical production base. Legacy app URLs embedded in content are normalised when opened in ideas; old external bookmarks may need manual replacement.
- Local storage keys, IndexedDB / encryption labels, backup format identifiers, storage buckets, realtime topics and Supabase project reference remain unchanged. No database migration is required. Existing data on the same GitHub Pages origin is preserved; installed PWAs may need reinstalling at the new URL.

### v1.5.0 — Phase 18A–I: board-first UX

Pinned and searchable boards, purpose-filtered interactive template previews, compact workspace modes, richer composer attachment actions, contextual post menus, per-board design studio and presets, grouped invitation tools and read-only participant previews. Existing BYOK and collaboration services are retained. Board design is stored in the existing boards.presentation JSONB; no SQL migration is needed.

### v1.6.0 — Phase 19B, 19A, 19C, 19E, 19F

Independent personal/shared views of the same posts (Kanban, calendar, Gantt, table, gallery, grouped mind map); safe event-driven workflows; BYOK analysis presets with locally resolved source references; weighted, impact–effort, SWOT, PESTLE, risk and Delphi analyses and a decision-to-task register; project portfolio, critical dependency path estimate, workload, deadline checks and repeat-task action using the existing project records. Cloud automation uses migration 029. Rules do not bypass moderation, RLS or frozen boards, or automatically move content across different boards. Personal views are browser-local and reminders/recurrence are in-app rather than background email or cron automation.


### v1.7.0 — 19G Knowledge Hub and 19H Interactive Publishing

- **Knowledge Hub** is available under workspace Resources and board Tools. Search across accessible boards, posts, documents, decision records and project tasks. Create personal collections or team collections shared through a board and organise source references by Discussion, Decision, Implementation and Outcome. Source access applies separately to every reference. Open the original record to review its current state.
- **BYOK semantic search** opens the existing AI Studio with the search question. Choose opted-in boards and review the exact outbound prompt before sending it. The result includes references to source posts in the reviewed context.
- **Publishing Studio** is available to board owners under Tools. Select up to 40 approved, published posts and preview a report, site, portfolio or slide deck. Choose a theme and contents navigation. Decks can also be downloaded as standalone HTML presentations.
- **Public snapshots** copy the selected titles and plain text at publication. **Live views** show current text only to signed-in viewers with access to the source posts. Links and embeds use the same access rules. Unpublishing disables both. Local boards support preview and deck download; sharing requires a cloud board. Text is included without private attachments, comments, or feedback.
- Apply `030_phase19_knowledge_hub.sql` and then `031_phase19_publishing.sql`. The additive migrations create collection and publication records with row-level security. `tests/knowledge-publishing-smoke.sql` verifies access and rolls its fixtures back.

### v1.7.3 — ideate

The app, downloads, installable web app and repository documentation use the ideate name. Board, invitation and publication links continue to use the production address. Browser data and existing Supabase records use their established identifiers so they remain accessible after the rebrand.

### v1.7.4 — Production URL

New board links, invitations, publication links and sign-in callbacks use /ideate/. Links to the former site are normalised when opened from inside ideate. The installable app keeps its original manifest identity.

### v1.8.0 — Everyday usability

Board invitations carry the code through sign-in and email confirmation. After joining, the board offers posting when the membership permits it. The mobile composer keeps Publish in view and retains the draft and successfully uploaded files while retrying an upload. Board view, filters and scroll position are remembered as you navigate. Sharing explains the audience and access before copying, and common post moves and archive changes offer immediate Undo.

### v1.8.1 — Spreadsheet selection and layout polish

Spreadsheet rows support post selection and the existing bulk actions. Search fields line up with the right edge, landing-page buttons are sized consistently, and the default light palette is slightly brighter.

### v1.8.2 — Spreadsheet row actions

Spreadsheet row actions stay on a single line. Wide spreadsheets scroll horizontally within the board.
