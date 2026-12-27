# IdeaBoard v0.3.2
An original, responsive collaboration workspace for classrooms and teams. Dependency-free ES modules; static hosting compatible (including GitHub Pages).

## Quick start
```sh
python3 -m http.server 8000
npm test
npm run check
```
Open http://localhost:8000. The demo uses local storage; it never uploads demo data. Cloud data is separate from local data.

## Hosted Supabase
The project is provisioned in Singapore (ap-southeast-1); config.js contains only its public project URL and browser-safe publishable key. Migrations 001–005 are applied to the hosted project.

Production configuration: email/password and mandatory email confirmation are enabled; anonymous sign-in is enabled. The site URL and exact redirect allowlist entry are https://chuatungkian.github.io/ideaboard/. GitHub Pages uses main / (root). HTML, CSS and JavaScript module URLs include the release version so new deployments do not reuse older cached assets.

Before wider rollout:
1. Guests authenticate into an isolated account and join private boards using an invitation. Review anonymous-user retention and enable CAPTCHA/rate-limit protection before broad public use.
2. Keep confirmation enabled and configure a production SMTP provider if registration volume exceeds the built-in mail service limits.
3. Test real email confirmation, guest authentication, two browser sessions, Realtime delivery, storage uploads, and recording permissions on target devices. Use a secure HTTPS origin for microphone/camera. Do not use real student information before security and privacy review.

To move to another Supabase project, execute migrations 001–005 in order on a clean project, update config.js with the project URL and publishable key, and configure Auth as above. Never place the service-role key in the frontend.

## Collaboration and classroom tools
- Live Realtime subscriptions with five-second REST fallback. Notifications are in-app new-post notices and recent activity, not email/push.
- Owner, administrator, moderator, writer and reader access. Owners create/revoke invitation codes, assign role and optional breakout section, change memberships, and remove members. Invitation QR codes are generated locally; no external QR service. Codes expire (maximum 30 days); revoking a code stops new joins, not existing members. Remove the member separately. Signed-in shared read/write boards are discoverable; guest accounts require invitation codes.
- Board settings: blind submissions reveal approved posts once the contributor submits; submission-only boards restrict non-managers to their own posts; deadlines block participant writes; freeze blocks writes; scheduled posts are hidden from other participants until publication. Scheduled posts use database read-time visibility, not a job scheduler.
- Post editor supports bold/italic markup, line breaks, local text drafts, custom text fields, and single-choice polls. Drafts are device-local, not synced. Poll choices cannot be modified after votes exist.
- Private attachments via Supabase Storage (20 MB, allowlisted MIME types). Camera capture and browser microphone recording depend on device/browser permissions; file upload is the fallback. Signed media URLs expire after five minutes. Files uploaded before a failed post save may remain as orphaned objects; review storage retention periodically.
- Drag posts between Columns sections or reposition Freeform cards. Touch drag is supported for Freeform pointer handling; Columns uses native HTML drag-and-drop, best on desktop. The section selector is an alternative on touch.
- Board templates, private teacher feedback, moderation queue, post search with section/status/author filters, contributor counts and posts per display name, export to real Excel (.xlsx), CSV, JSON and print/PDF. Audit records cover board, post, membership and invitation changes; managers see audit records. Feedback is visible only to the author of the post and board managers. Analytics use visible data and are not attendance records.
- Nine layouts: Map is a location collection with map links, not an embedded map. Presentation and existing board management remain.
- Navy, Maroon, White and Black pastel schemes, light/dark mode, bundled Inter fonts (SIL OFL), responsive layouts, persistent 50–150% font sizing in 10% steps.

## Tests
- npm test (model, theme, interface, collaboration utilities, QR matrix, Excel ZIP)
- npm run check (JavaScript syntax)
- tests/rls-smoke.sql and tests/classroom-smoke.sql: rollback-only database fixtures; verified on the hosted database.
- Full-browser integration test could not launch in the build environment (Chromium executable missing); manual mobile/device and end-to-end checks remain outstanding. The automated interface regression uses a mocked DOM.
- Excel file validated with an independent workbook reader, QR matrix against an independent QR implementation.
- Actual live sign-in and cross-device end-to-end testing remain deployment acceptance steps.

## Remaining roadmap
Live multiplayer canvas with shapes/connectors, undo/redo, embedded map, richer WYSIWYG editing and multiple media per post, cloud drafts, organisation tenancy/SSO/LMS, AI tools through secured backend, retention and backup tooling, expanded analytics and notification channels.
