# IdeaBoard v0.1.0
An original, responsive collaboration workspace. No third-party copyrighted interface or assets. Dependency-free ES modules; serves on static hosting including GitHub Pages.

## Run locally
```sh
python3 -m http.server 8000
# open http://localhost:8000
npm test
npm run check
```
The local demo runs without an account, with data stored in the browser. No demo data is written to a configured cloud project.

## Hosted Supabase project

The IdeaBoard project is provisioned in Singapore (`ap-southeast-1`). `config.js` points to the live project using a browser-safe publishable key. Database migrations `001_init.sql`, `002_access_hardening.sql` and `003_rls_performance.sql` have been applied. The rollback-only `tests/rls-smoke.sql` verifies privacy, moderation and freeze policies with synthetic fixtures.

For deployment, set the Supabase Auth Site URL and redirect allowlist to `https://chuatungkian.github.io/ideaboard/`, then test actual email signup/login and two-browser collaboration. Do not use real student information until authentication and production security have been reviewed.

## Connect a different Supabase project
1. Create a Supabase project. Run the three numbered SQL migrations in order in SQL Editor once on a clean project.
2. In `config.js`, add your project URL and **publishable or anon key** only. Never put a service-role key or database password in the frontend.
3. Enable email/password authentication; configure the correct site URL and confirmation redirect for your GitHub Pages deployment.
4. Run the app and sign up/sign in. Cloud data uses the Supabase REST API, scoped with row-level security. Changes are polled every five seconds. Sign in with a second account to verify private boards and public read/write behavior.
5. Deploy static files from the repository main branch/root in GitHub Pages settings.

Local and cloud data are separate; this release does not automatically migrate local data. Shared read/write boards are discoverable by all signed-in users with those permissions. Private boards are owner-only. Contributor display names are self-reported. Cloud provisioning, live database tests, and production security review remain necessary before using real student information.

## Implemented
Workspace dashboard, search, favourites, archive/restore, duplicate, title and settings, nine layout options (Map is a location list with map links, not an embedded map), draggable freeform cards, post CRUD, URL attachments, comments and hearts, private/read/write access, manual post approval, freeze, slideshow, CSV/JSON export, print/PDF via browser, simple contributor counts. Local mode is single-browser only. Supabase integration code and schema are included; the live project URL and browser-safe publishable key are configured; no secret credentials are included.

## Roadmap
- v0.2: Supabase realtime subscriptions, private invitation/membership roles, signed uploads, accounts and ownership transfer, audit logs, integration tests.
- v0.3: classroom response forms, blind submissions, breakout groups, custom fields, scheduling, moderation queues, polls.
- v0.4: multipage canvas, pen/shapes/connectors, undo/redo, layers, presentation. Interactive embedded map.
- v0.5: AI synthesis and feedback via a secured server endpoint, teacher analytics, accessibility and translation.
- v0.6: organisation tenancy, SSO, LMS, retention, backups.
- v0.7: learning games and live multiplayer, scoreboards.

## Appearance
Choose Navy, Maroon, White or Black from the header and use the moon/sun switch for dark or light mode. Preferences stay in this browser across visits. Dark mode adapts custom board/post colours without altering saved board data. Inter is bundled as local WOFF2 fonts under the SIL Open Font License (see fonts/OFL.txt).

Font size can be adjusted in 10% steps from 50% to 150%; the header and grid adapt to narrow screens and enlarged typography.
