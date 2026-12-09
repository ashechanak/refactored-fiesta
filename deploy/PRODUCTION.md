# Hosting VEDZORA Academy

One Node 24 container serves the public website, admissions, staff administration and family portals. SQLite uses a persistent volume. Railway provides the public HTTPS endpoint on Railway deployments. The self-hosted Compose deployment uses Caddy. Academy branches share the application and enrolled students can belong to several batches.

## Hosting decision

Use an existing, authorised Linux host with persistent storage and Docker Compose, or approve a provider, region, monthly budget, domain and independent backup destination before provisioning. This package does not create a cloud account or purchase services. A Node server and a durable writable disk are required by this release. Sites' static or Worker deployment would require a database and runtime port.

A possible small-institute starting point is a DigitalOcean Basic VM with one vCPU, 2 GiB RAM and 50 GiB disk, listed at US$12 per month when checked. Domain registration, taxes, off-host backups and any excess usage are separate. This is an estimate for launch planning. Benchmark actual peak exam traffic before setting the live capacity. [VM pricing](https://www.digitalocean.com/pricing/droplets)

## Railway deployment of the complete academy

The existing service uses the repository root and the `master` branch. Railway builds the Dockerfile when a new commit arrives. For a local build, run `npm ci --omit=dev --ignore-scripts` and `node --run build`. The build packages the runtime and locked document readers, checks JavaScript syntax and imports, and applies migrations to an empty database. The Docker image starts the Railway launcher automatically in a Railway environment. The healthcheck path is `/health`.

1. Open the connected service in the production environment. Verify the GitHub source and branch. Attach one persistent volume at `/app/data`. SQLite lives at `/app/data/academy/vedzora.sqlite` and the application applies its migrations on startup.
2. Generate the service's public HTTPS domain. Railway supplies the public hostname, volume mount path and listening port. If a custom domain replaces the Railway hostname, set `VEDZORA_ORIGIN` to its exact HTTPS origin.
3. Set `VEDZORA_OWNER_EMAIL` and `VEDZORA_OWNER_PASSWORD` privately in the service. Set `VEDZORA_OWNER_NAME` if desired. For a root-owned Railway volume, set `RAILWAY_RUN_UID=0`. The launcher prepares the private data directory, then drops to the image's unprivileged node user before opening SQLite or the listener.
4. Push to the connected branch and follow **Deployments → Build logs** and **Deploy logs**. Verify `/health`, open a class syllabus and sign in through **Educator login** with the email and password in the service variables. Save the credentials in the owner's password manager before removing the bootstrap password variable. A restart reuses the existing owner and database. Applications can arrive before the first batch. Configure real sessions and batches when you are ready to approve applications and enrol students.
5. Daily database snapshots and monthly reports live below the persistent volume's `academy/backups` directory. Monitor the capacity of the volume. Configure an approved independent backup destination and verify a restoration before collecting live student information.

The Railway health probe can reach `/health` on its own hostname. Academy and account requests use the configured public hostname. [Volume permissions](https://docs.railway.com/volumes/reference) and [health probes](https://docs.railway.com/deployments/healthchecks).

### Recover an existing owner account

An authorised hosting administrator can set `VEDZORA_OWNER_EMAIL` to the existing owner's sign-in address and `VEDZORA_OWNER_PASSWORD` to a private password of 12–128 characters. Set `VEDZORA_OWNER_RESET_ID` to a fresh UUID and deploy. Startup records the request once, hashes the new password and revokes that owner's sessions in one database transaction. Verify sign-in, save the credentials privately and remove the reset ID. Ordinary restarts preserve credentials. The active owner email must already match the database record.

## First deployment on a Linux host with Caddy

1. Set up operating-system updates, approved SSH keys, host disk encryption or provider-managed encryption, and a firewall. Allow HTTP and HTTPS to Caddy. Limit SSH to administrator access.
2. Point the selected hostname's A record to the server. Add an AAAA record only if the server serves IPv6. Verify DNS from outside the host.
3. Extract the source archive into a private application directory. The example uses Bash. Set `ACADEMY_DOMAIN` to the fully qualified hostname without a URL scheme.

```bash
read -rp 'Academy hostname: ' ACADEMY_DOMAIN
export ACADEMY_DOMAIN
docker compose -f compose.production.yaml config --quiet
docker compose -f compose.production.yaml build
```

4. Bootstrap the empty volume once. Enter a private owner email, a name and a unique password of 12–128 characters. The command passes the password through standard input. It stays out of shell history and the compose file.

```bash
read -rp 'Owner name: ' VEDZORA_OWNER_NAME
read -rp 'Owner email: ' VEDZORA_OWNER_EMAIL
read -rsp 'Private owner password: ' academy_password
echo
export VEDZORA_OWNER_NAME VEDZORA_OWNER_EMAIL
printf '%s' "$academy_password" | docker compose -f compose.production.yaml run --rm -T --no-deps \
  -e VEDZORA_OWNER_NAME -e VEDZORA_OWNER_EMAIL -e VEDZORA_OWNER_PASSWORD_STDIN=1 \
  academy node scripts/bootstrap.mjs owner
unset academy_password
docker compose -f compose.production.yaml up -d
docker compose -f compose.production.yaml ps
```

5. Open the hostname over HTTPS. Select **Educator login** and sign in with the private owner credentials. Configure the institute profile, classes, boards, sessions, rooms, courses and staff accounts. Check the course names and monthly fees before creating active batches. Active, unexpired batches are published in the course directory.
6. Check the public homepage, public application, role-specific login and logout, entitled learning materials, exam scoring, private family results, receipt PDF, report archives and a database restoration on the selected hosting stack. Use an isolated staging database for fictional verification.

Caddy requests and renews publicly trusted certificates when the domain resolves to the host and its validation ports are reachable. The proxy preserves the public host header. Configure another upstream proxy only after reviewing client-IP forwarding and login throttling. [Automatic HTTPS](https://caddyserver.com/docs/automatic-https), [Reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

## Backups and reporting

With `VEDZORA_BACKUP_DIR` configured, the service checks at startup and every 15 minutes. It takes one SQLite snapshot per institute-local calendar day, retains 30 calendar days, and writes the previous month's financial summary on its first run after month end. A successful snapshot appears atomically. If a run fails, stderr records the error and the next interval retries. Report downloads are available to owner, administrator and accountant in Reports. Reports represent the ledger at generation time. Months missed during extended shutdown require an explicit report export.

The production Compose file mounts a separate backups volume. An independent, encrypted off-host copy and failure alerts are required for recovery from total host loss. Grant an authorised backup agent read-only access to the snapshot directory, test its retention and restore, and provision the destination only with the owner's approval. A daily schedule permits up to a day of data loss under host failure. Pick a shorter recovery objective or a managed database if operations require it.

Restore into a **new** database path using `node scripts/backup.mjs restore SOURCE NEW_DESTINATION` with the backup and data volumes mounted. Select the restored path through `VEDZORA_DB` and restart the app. Verify staff logins, balances, assignments and results before switching traffic. Keep the old database until the restored installation is confirmed.

## Scope and release checks

This single-host architecture serialises database writes. Benchmark simultaneous exam saves, fee posting and reports with expected enrolment and storage size. Horizontal scaling to independent application replicas requires a shared database migration, such as PostgreSQL. A future mobile client can reuse the scoped JSON domain services, with a mobile-specific authentication flow. The current browser uses same-origin session cookies.

Automated domain, HTTP and browser checks ran on Windows. Public DNS, certificate issuance, container startup, host security review, independent backup delivery and live-load acceptance require the selected deployment environment. Configure identity recovery, verified guardian consent, retention, breach response and monitoring before handling real children's records.
