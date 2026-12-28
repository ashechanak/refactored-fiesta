For the existing Aptilore instance start with [LAUNCH.md](LAUNCH.md). The following instructions also cover optional separate local installations.

# Deployment and service configuration

For a future public release use the [production deployment guide](deploy/PRODUCTION.md) and `compose.production.yaml`. The default Compose definition below is for local development. The live local service stays on loopback.

## Local Windows

Use the PowerShell commands in [README.md](README.md). The application binds to `127.0.0.1:3000` by default. To use a different port, set `VEDZORA_PORT` before starting Node. If you set `VEDZORA_ORIGIN`, match the exact browser origin including port.

Set `VEDZORA_DB` to an absolute file path for a persistent installation. The process needs write access to that directory for the SQLite database and its WAL files. Restrict access to the service operator. Use a protected volume when holding private records.

## Backup and restore

The snapshot command can read a running WAL database. Destination files must be new. Store operational backups in an access-controlled location.

```powershell
node scripts/backup.mjs backup data/vedzora.sqlite data/backups/first-snapshot.sqlite
node scripts/backup.mjs restore data/backups/first-snapshot.sqlite data/restored.sqlite
$env:VEDZORA_DB = 'data/restored.sqlite'
node server.mjs
```

Stop the previous app before starting the restored instance on the same port. Restore checks database integrity and foreign keys, preserves the source and clears restored login sessions.

## Optional Docker or WSL2

From this project folder with Docker Compose installed, run the following commands. The published port maps to host loopback and the named volume persists the database.

```sh
docker compose build
docker compose run --rm vedzora node scripts/bootstrap.mjs demo
docker compose up
```

The container definition targets Node 24 and runs under the node user. This workflow was not executed in the development environment. [Docker Node.js guide](https://docs.docker.com/guides/nodejs/develop/)

## Optional local AI briefing

Start an OpenAI-compatible server with an already installed local model. For native Windows Ollama the usual base URL is `http://127.0.0.1:11434/v1`. Set the model name to an identifier actually present on the machine. Choose a quantised model and context size that fit the available 12 GB VRAM and 16 GB system memory. No model was installed or benchmarked for this build.

```powershell
$env:VEDZORA_AI_BASE = 'http://127.0.0.1:11434/v1'
$env:VEDZORA_AI_MODEL = Read-Host 'Installed local model name'
$env:VEDZORA_AI_DAILY_LIMIT = '10'
node server.mjs
```

Set `VEDZORA_AI_KEY` only if the local provider requires a key. Open **Overview → Recent activity → Daily briefing** and select the draft language. Unconfigured servers return the database summary. Provider errors appear explicitly. The connector accepts loopback endpoints, including a provider in the same container network namespace. Remote cloud AI, OCR and document indexing are later integrations. [Ollama compatibility guide](https://docs.ollama.com/api/openai-compatibility)

## Payments and communication

**Fees & receipts → Record payment** records a confirmed offline collection. UPI and card selections identify the channel used. No gateway connection or charge runs. Online payments need a future test-mode provider, server-side signature verification, idempotent webhook handling and an owner-controlled activation setting. No payment keys are consumed in this release.

**Notifications → Publish notice** creates an in-app record. Email, SMS, WhatsApp and calendar OAuth have no configured transport or credential fields. Future delivery adapters need consent, opt-out handling, approved templates and delivery logging.

Production deployment requires a reviewed HTTPS boundary, authenticated administration, protected storage and a tested incident and recovery procedure. `VEDZORA_SECURE_COOKIE=1` enables Secure cookies and HSTS for an HTTPS installation. Review the limits in [SECURITY.md](SECURITY.md) before selecting hosting.

## Registration release gate

Do not merge or deploy migration 026 without explicit approval for the release and its table rebuilds. Recheck branch heads, service configuration, storage headroom, costs, backup and restore first. With writes paused, take a fresh independent encrypted backup and test restoration in isolation. Keep one writer. Verify record reconciliation, permissions, application tracking, sign-in and both HTTPS names before reopening writes.

If validation fails, preserve both states. With explicit recovery permission, restore the pre-release database to a separate target with the matching application at 812e9a4, validate and reconcile any later writes before switching. Never overwrite the only working copy or point older code at migrated data without qualification.
