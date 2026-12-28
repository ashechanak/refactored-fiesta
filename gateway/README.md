# Aptilore hosting preflight

This branch is isolated from master. Never use the repository root as the gateway build context. Select only /gateway with its own Dockerfile. No volume, public domain, application credentials, or restart policy. The deployed check needs no variables or secrets. Set automatic restarts to Never.

The build exercises the candidate code against loopback fixtures. Only start.mjs and readiness.mjs are installed in the final image. The deployed process checks the response from the private app health endpoint once, reports success or failure without any records, and exits. No listener or forwarding code is installed. A completed deployment is expected.

The full local suite also exercises the actual application with an in-memory fictional database. The forwarding prototype is for local tests only. Review Railway's acceptable use policy with the provider before any public deployment. Build a dedicated Aptilore web frontend serving its own portal and assets if approved. Do not publish a standalone proxy, make domain changes, or detach the database.
