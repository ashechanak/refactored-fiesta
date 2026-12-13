import { defineRailway, github, project, service, volume } from "railway/iac";

// Leave any future services outside this repository's scope.
export const partial = "refactored-fiesta";

export default defineRailway(() => {
  const data = volume("refactored-fiesta-volume", {
    region: "iad",
    sizeMB: 500,
    allowOnlineResize: true,
    alerts: { usage: { "80": {}, "95": {}, "100": {} } },
  });

  const academy = service("refactored-fiesta", {
    source: github("ashechanak/refactored-fiesta", {
      branch: "master",
      checkSuites: false,
    }),
    build: {
      buildEnvironment: "V3",
      builder: "DOCKERFILE",
      dockerfilePath: "Dockerfile",
    },
    deploy: {
      startCommand: "node scripts/railway-start.mjs",
      healthcheckPath: "/health",
      healthcheckTimeout: 60,
      restartPolicyType: "ON_FAILURE",
      restartPolicyMaxRetries: 3,
    },
    // SQLite requires a single writer on the existing persistent volume.
    replicas: { iad: 1 },
    volumeMounts: { "/app/data": data },
  });

  return project("patient-reverence", {
    variables: { managed: false },
    resources: [academy, data],
  });
});
