# Verification

The Windows development run used Node.js 24.22.3 and SQLite. The core and HTTP suites run against isolated databases. Browser checks create a fresh fictional institute and a temporary browser profile on every run.

| Check | Verified result |
| --- | --- |
| `node --test` | 34 tests passed, 0 failed, 0 skipped. |
| Public syllabus | Verified native topics, class and board filtering, board switching on mobile, registration with the selected course, and educator publication for a named state board. Tests cover a fresh academy with no batches, unavailable courses, session mismatch, tenant isolation, editing and withdrawal. |
| Cloud startup | Tested persistent storage configuration, private owner creation, rollback for fictional credentials, startup after removing bootstrap credentials, and the health probe's limited host access. Live hosting and a remote restore still require an authorised cloud account. |
| Authentication and access | Session expiry, logout, hashed token storage, restricted staff routes, parent-child receipt isolation, faculty roster scope, request-origin checks and private cache headers passed. |
| Academic operations | Verified 47 demo class–subject combinations, required school and parent details on both admissions forms, rejection of missing or mismatched batches, and transfer of the school name to the approved student profile. Capacity rollback, transfers, timetable conflicts and audited attendance also passed. |
| Finance | Exact paise, discount limits, repeated generation, partial payment, idempotency, advance application, full reversal and reallocation passed. |
| Files and recovery | Parsed workbook ZIP directory, CRCs, worksheets, numeric and multilingual text cells, CSV escaping, calendar UTC conversion, snapshot and clean restore passed. |
| Optional AI | Deterministic database result, role check, permitted aggregate payload, request cap and token accounting passed with an injected provider response. |
| Browser verification | Chrome Headless Shell rendered the login and all owner workspaces. The checks submitted an admission and a payment, opened a roster and receipt, generated a PDF, switched to mobile navigation and signed into a two-child parent account. |
| Visual inspection | Examined the 1440 × 950 desktop dashboard, 390 × 844 mobile dashboard and rendered A4 receipt. |

The public-site and academic tests check application consent and duplicate privacy, wrong-portal rejection, staff deactivation, scoped publishing and grading, parent isolation, answer-key privacy, final score immutability, exam expiry and maintenance file contents. The browser smoke test submitted a public application, found it in Admissions, published an exam, completed it as a student and verified the result as the linked parent. On the homepage it verified automatic studio changes, pause and resume, forward and backward navigation, interactive diagrams in all five subjects, mobile layout and reduced-motion behavior.

## Reproduce

Caddy 2.11.9 parsed the supplied production Caddyfile. A separate loopback test used Caddy’s internal certificate authority, trusted only by the test client. It verified HTTPS access to the public homepage, the owner login behind the reverse proxy, Secure cookies, HSTS and an authenticated session. To repeat with Caddy installed, set `CADDY_PATH` to its executable and run `node scripts/proxy-smoke.mjs`. Docker execution, public DNS and public certificate issuance remain unverified.

```powershell
node --test
node scripts/browser-smoke.mjs
```

Set `CHROME_PATH` to an installed Chrome or Chrome Headless Shell executable if needed. Ordinary local test runs use the browser’s default process sandbox. The managed test environment required a disposable single-process headless shell inside the existing OS sandbox, with only loopback test data. The application runtime has no browser binary dependency. [Chrome Headless Shell](https://developer.chrome.com/docs/automation-and-testing/headless-chrome-shell)

Tests use the Node test runner. Optional screenshots and a generated test receipt are saved under `work/`. Automated tests do not exercise a remote payment gateway, an actual model, email delivery, OCR or offline edit reconciliation. These are outside the verified release scope. [Node.js test runner](https://nodejs.org/docs/latest-v24.x/api/test.html)
