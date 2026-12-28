import {readiness} from './readiness.mjs';
const env=process.env;
if(env.RAILWAY_SERVICE_NAME!=='aptilore-gateway' || env.RAILWAY_VOLUME_MOUNT_PATH ||
   Object.keys(env).some(k=>/^(DATABASE_URL|PGPASSWORD|VEDZORA_|SMTP_|OPENAI_)/.test(k))) {
  throw Error('Expected isolated, disk-free gateway');
}
if(!await readiness({hostname:'refactored-fiesta.railway.internal',port:3000}))
  throw Error('Internal readiness check failed');
console.log('Internal GET /health verified. Preflight complete. Forwarding disabled. Exiting.');
