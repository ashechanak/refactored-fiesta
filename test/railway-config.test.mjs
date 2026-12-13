import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import defineAcademy, { partial } from '../.railway/railway.ts';

test('Railway keeps the production source, variables, volume and single SQLite writer', async () => {
  const config = await defineAcademy();
  assert.equal(partial, 'refactored-fiesta');
  assert.equal(config.name, 'patient-reverence');
  assert.deepEqual(config.variables, { managed: false });
  const app = config.resources.find(r => r.address === 'service.refactored-fiesta');
  const disk = config.resources.find(r => r.address === 'volume.refactored-fiesta-volume');
  assert.equal(config.resources.length, 2);
  assert.equal(app.source.repo, 'ashechanak/refactored-fiesta');
  assert.equal(app.source.branch, 'master');
  assert.equal(app.variables, undefined);
  const mount = app.volumeAttachments[disk.name];
  assert.equal(mount.volume, disk.address);
  assert.equal(mount.mountPath, '/app/data');
  assert.equal(disk.config.region, 'iad');
  assert.deepEqual(app.deploy.multiRegionConfig, { iad: { numReplicas: 1 } });
});

test('Railway retains the Docker build, startup checks and failure policy', async () => {
  const config = await defineAcademy();
  const { build, deploy } = config.resources.find(r => r.type === 'service');
  assert.equal(build.builder, 'DOCKERFILE');
  assert.equal(build.dockerfilePath, 'Dockerfile');
  assert.equal(deploy.startCommand, 'node scripts/railway-start.mjs');
  assert.equal(deploy.healthcheckPath, '/health');
  assert.equal(deploy.healthcheckTimeout, 60);
  assert.equal(deploy.restartPolicyType, 'ON_FAILURE');
  assert.equal(deploy.restartPolicyMaxRetries, 3);
  for (const file of ['railway.toml', 'railway.json']) {
    assert.equal(existsSync(new URL('../' + file, import.meta.url)), false, file + ' would override service settings');
  }
});
