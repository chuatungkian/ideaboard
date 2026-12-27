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

## Connect Supabase
1. Create a Supabase project. Run `supabase/001_init.sql` in SQL Editor once on a clean project.
2. In `config.js`, add your project URL and **publishable or anon key** only. Never put a service-role key or database password in the frontend.
3. Enable email/password authentication; configure the correct site URL and confirmation redirect for your GitHub Pages deployment.
4. Run the app and sign up/sign in. Cloud data uses the Supabase REST API, scoped with row-level security. Changes are polled every five seconds. Sign in with a second account to verify private boards and public read/write behavior.
5. Deploy static files from the repository main branch/root in GitHub Pages settings.

Local and cloud data are separate; this release does not automatically migrate local data. Shared read/write boards are discoverable by all signed-in users with those permissions. Private boards are owner-only. Contributor display names are self-reported. Cloud provisioning, live database tests, and production security review remain necessary before using real student information.

## Implemented
Workspace dashboard, search, favourites, archive/restore, duplicate, title and settings, nine layout options (Map is a location list with map links, not an embedded map), draggable freeform cards, post CRUD, URL attachments, comments and hearts, private/read/write access, manual post approval, freeze, slideshow, CSV/JSON export, print/PDF via browser, simple contributor counts. Local mode is single-browser only. Supabase integration code and schema are included; live service credentials are not included.

## Roadmap
- v0.2: Supabase realtime subscriptions, private invitation/membership roles, signed uploads, accounts and ownership transfer, audit logs, integration tests.
- v0.3: classroom response forms, blind submissions, breakout groups, custom fields, scheduling, moderation queues, polls.
- v0.4: multipage canvas, pen/shapes/connectors, undo/redo, layers, presentation. Interactive embedded map.
- v0.5: AI synthesis and feedback via a secured server endpoint, teacher analytics, accessibility and translation.
- v0.6: organisation tenancy, SSO, LMS, retention, backups.
- v0.7: learning games and live multiplayer, scoreboards.
