# Architecture

Aptilore runs as a single Node.js process with an HTTP layer, a transactional SQLite store and a browser application. The service binds to loopback by default. The browser sends JSON to same-origin endpoints and renders data per authenticated role.

- `server.mjs` serves the allowlisted browser assets and API and handles session, permission and request checks.
- `src/core.mjs` contains the reference data, admissions, timetable, attendance, fee and scoped-read logic.
- `migrations/` defines versioned schema, views, constraints and immutable ledger triggers.
- `src/auth.mjs` owns identity, password hashing and session storage. `src/seed.mjs` creates fictional records on demand.
- `src/exports.mjs` writes spreadsheet, CSV and calendar formats. Browser print styles handle PDF.
- `public/` contains the design system, browser logic and installable shell.
- `src/read.mjs` builds directory, dashboard, fee and family projections. `src/reports.mjs` maps those projections to authorised registers.
- `src/briefing.mjs` reads aggregate operational totals and optionally calls a loopback chat-completions endpoint. Usage reservations commit before inference.
- `src/backup.mjs` uses SQLite's online backup API and validates the source before copying or restoring.
- `src/website.mjs` renders the public course and admission pages. JSON registration writes to the same admissions queue used by staff. Anonymous queries return the public catalogue and contact details.
- `src/learning.mjs` enforces teaching assignments, batch enrolment, student identity and parent links for text materials, assignments and graded examinations. Timers and answer keys stay server-side.
- `src/operations.mjs` checks production configuration and handles daily backups and monthly reports. The production Compose topology places Caddy in front of a single application writer using persistent data and backup volumes.

The local edition uses Node 24, SQLite and standard browser APIs. A single-process store avoids a database service dependency on Windows. A PostgreSQL deployment with database row policies and an identity provider is a later architectural milestone.

Runtime references. [Node.js SQLite](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html), [SQLite foreign keys](https://sqlite.org/foreignkeys.html)
