import { randomUUID } from 'node:crypto';
import { dashboard } from './read.mjs';
import { localDate } from './core.mjs';
import { check, choice, HttpError } from './validation.mjs';

export async function briefing(store, actor, input, config = process.env, request = fetch) {
  check(actor.role === 'owner', 'Owner access is required.', 403);
  const language = choice(input.language || 'English', ['English','Bengali','Hindi'], 'Language');
  const day = localDate(store, actor);
  const { metrics } = dashboard(store, actor, day.slice(0,7));
  const facts = {
    date: day, classes_today: metrics.classes, applications_to_review: metrics.pending,
    month_receipts_inr: metrics.collected / 100, month_invoice_balance_inr: metrics.outstanding / 100,
  };
  if (!config.VEDZORA_AI_BASE || !config.VEDZORA_AI_MODEL) return { source: 'database', facts };
  const base = new URL(config.VEDZORA_AI_BASE);
  check(['127.0.0.1','localhost','[::1]'].includes(base.hostname) && ['http:','https:'].includes(base.protocol) && !base.username && !base.password,
    'Configure a loopback AI provider on the server.', 503);
  const limit = Number(config.VEDZORA_AI_DAILY_LIMIT || 10);
  check(Number.isSafeInteger(limit) && limit >= 0 && limit <= 500, 'Check the daily AI limit on the server.', 503);
  const id = randomUUID();
  store.transaction(() => {
    const used = store.one('SELECT COUNT(*) n FROM ai_usage WHERE tenant=? AND day=?',actor.tenant,day).n;
    check(used < limit, 'Daily briefing request limit reached.', 429);
    store.run("INSERT INTO ai_usage(tenant,id,actor_id,day,model,state) VALUES (?,?,?,?,?,'started')", actor.tenant,id,actor.id,day,config.VEDZORA_AI_MODEL);
  });
  try {
    const response = await request(base.href.replace(/\/$/,'') + '/chat/completions', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(45000),
      headers:{'Content-Type':'application/json',...(config.VEDZORA_AI_KEY ? {Authorization:'Bearer '+config.VEDZORA_AI_KEY} : {})},
      body:JSON.stringify({model:config.VEDZORA_AI_MODEL,temperature:0.2,max_tokens:220,stream:false,
        messages:[{role:'system',content:`In ${language}, summarise only the supplied coaching institute figures in up to three short sentences. Use INR for money. Do not infer causes, people, predictions or missing facts.`},
          {role:'user',content:JSON.stringify(facts)}]}),
    });
    if (!response.ok) throw new Error('Provider unavailable');
    const result = await response.json();
    const summary = result.choices?.[0]?.message?.content;
    if (typeof summary !== 'string' || !summary.trim() || summary.length>8000) throw new Error('Unexpected provider response');
    const tokenCount = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
    store.run("UPDATE ai_usage SET state='complete',prompt_tokens=?,completion_tokens=? WHERE tenant=? AND id=?",
      tokenCount(result.usage?.prompt_tokens),tokenCount(result.usage?.completion_tokens),actor.tenant,id);
    return { source:'local-model',summary,model:config.VEDZORA_AI_MODEL,facts };
  } catch {
    store.run("UPDATE ai_usage SET state='failed' WHERE tenant=? AND id=?",actor.tenant,id);
    throw new HttpError(503,'The local model could not generate a briefing. Check the configured provider and model.');
  }
}
