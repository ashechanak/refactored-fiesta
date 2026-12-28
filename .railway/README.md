# Aptilore production on Railway

The service `refactored-fiesta` in `patient-reverence` deploys the GitHub branch `ashechanak/refactored-fiesta@master`. Railway builds the Dockerfile and starts `scripts/railway-start.mjs`. The startup script verifies the volume and backs up SQLite before pending migrations.

## Deploy application code

Check the [release gates](../LAUNCH.md) and the owner’s spending limit first. Push a tested change to `master`. Railway's GitHub integration deploys the application. After deployment, check the commit on the active service, the volume mount in startup logs and the [health endpoint](https://refactored-fiesta-production-74e294ab.up.railway.app/health).

## Change infrastructure

The TypeScript file describes the academy service and its existing volume. Its named partial keeps future unrelated services out of scope. Production variables stay in Railway. The official Railway SDK is a development dependency.

1. Use Node 24.15 or newer in the 24.x line, install dependencies with `npm ci`, and sign in with the Railway CLI. The migration used CLI 5.79.0.
2. Run `railway status` and confirm the project, service and production environment. Verify the latest backup and the mount at `/app/data`.
3. Edit `.railway/railway.ts`, run `node --test` and commit the reviewed file locally.
4. Preview the exact changes from the repository root.

```sh
railway config plan --environment production --verbose --out railway-plan.json
```

5. Review the plan. Preserve the single writer, the existing volume and mount, the GitHub source and the public domain. Investigate any unexpected removal, replacement, resize or variable change before proceeding.
6. Apply the reviewed plan with `railway config apply --plan railway-plan.json`. If it is stale, generate a new plan and review it again.
7. Run `railway config plan --environment production --detailed-exit-code` to check for drift. An exit code of 0 means the configuration matches. Push the matching commit and verify the resulting deployment.

Pushing application code does not apply infrastructure edits. The CLI handles infrastructure changes separately. Do not reintroduce a root `railway.toml` or `railway.json`.

## Recovery

For a configuration regression, restore the last known good TypeScript settings and review a new plan before applying. For an application regression, roll back to a compatible build while preserving the volume. Verify schema compatibility first. A database restore requires independent review of newer admissions, payments and other writes.

[Railway configuration reference](https://docs.railway.com/infrastructure-as-code)
