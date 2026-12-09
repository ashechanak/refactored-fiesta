# Security and privacy

Use the demo seed exclusively for fictional records. The shared demonstration password is published in the demo UI. The separate owner bootstrap creates an institute with a privately supplied password.

Local authentication uses per-user random salts, scrypt password hashing and constant-time comparison. Random session tokens are stored by SHA-256 digest. Sessions expire after eight hours. Logout invalidates the server record. Login attempts are rate-limited per connecting address. Cookies are HttpOnly and SameSite=Strict, with Secure available for HTTPS.

Mutation routes check allowed host, exact request origin, method, JSON content type, body size and authenticated role. SQL values are parameterised. Data-driven HTML is escaped. A content security policy limits scripts to the app origin. The service worker only caches a fixed list of public shell files. The app saves theme preference in local storage.

Family queries begin with authorised student links. Receipt lookups repeat the access check even when an ID is supplied directly. Faculty queries require an assignment. Financial and audit records have immutable database triggers. The local process owns the database. Files, backups and the host account still need operating-system access control and protected storage.

The owner AI adapter sends four aggregate figures and a date to a configured loopback endpoint. It accepts no user-supplied URLs or document text. The owner sees the source figures beside draft output. A persistent daily request budget bounds use. No payment credentials, notification providers or external model accounts are configured.

## Production privacy review

The public website projects active course, fee and institute contact information. Public forms create pending applications and never assign roles. The public submission endpoint validates origin and consent, rate-limits submissions and gives the same acknowledgement for recognised duplicates. The production startup mode rejects demo data, requires an active owner, a canonical HTTPS origin, Secure cookies and persistent backup configuration. A separately enforced role entry prevents signing in through the wrong portal.

The server checks the batch relationship when publishing, reading, submitting or grading. A family member can read only linked students’ grades. Exam answers and provisional scores remain hidden during an attempt. Server timestamps govern expiry and final submissions. Deactivating an account invalidates all of its sessions. Automated backups are sensitive copies and require storage protection and an independent off-host recovery plan.

Before using real children's records, review purpose-specific notices, verifiable parental consent, guardian authority, access and correction requests, erasure and retention, processors, incident response and deployment safeguards with qualified local counsel. The in-app consent checkbox records an operator assertion. Identity verification and consent evidence storage remain outstanding. Review the applicable commencement dates and corrigendum published by MeitY. [Digital Personal Data Protection Rules and enforcement timeline](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025686cadad39.pdf)
