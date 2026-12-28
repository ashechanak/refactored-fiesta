import {createServer, request} from 'node:http';
import {isIP} from 'node:net';

const site = 'aptilore.com';
const forward = ['accept','accept-language','cookie','origin','content-length','content-type',
  'if-none-match','if-modified-since','range','if-range','user-agent','sec-fetch-site','sec-fetch-mode','sec-fetch-dest'];
const hop = new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization',
  'te','trailer','transfer-encoding','upgrade','proxy-connection']);

function end(res, status) {
  if (res.headersSent) return res.destroy();
  res.writeHead(status, {'cache-control':'private, no-store','x-robots-tag':'noindex'});
  res.end();
}

// Only the fixed origin receives traffic. No incoming URL, cookie or header selects a destination.
export function gateway({hostname, port, active=false}) {
  return createServer({headersTimeout:10000,requestTimeout:30000}, (req,res)=>{
    if(!active || req.headers.host!==site) return end(res,404);
    if(!['GET','HEAD','POST','PATCH','DELETE','PUT','OPTIONS'].includes(req.method)) return end(res,405);
    if(!req.url.startsWith('/') || /^\/[\/\\]/.test(req.url)) return end(res,400);
    const headers={host:site,'x-forwarded-proto':'https'};
    for(const name of forward) if(req.headers[name]!==undefined) headers[name]=req.headers[name];
    const ip=String(req.headers['x-forwarded-for']||'').split(',').at(-1).trim();
    if(isIP(ip)) headers['x-forwarded-for']=ip;
    const upstream=request({hostname,port,family:4,method:req.method,path:req.url,headers,
      signal:AbortSignal.timeout(60000)}, response=>{
      const out={...response.headers};
      for (const key of hop) delete out[key];
      out['cache-control']='private, no-store';
      out['cdn-cache-control']='no-store';
      res.writeHead(response.statusCode,out);
      response.on('error',()=>res.destroy());
      response.pipe(res);
    });
    upstream.on('error',()=>end(res,502));
    res.on('close',()=>{if(!res.writableFinished) upstream.destroy()});
    req.on('error',()=>upstream.destroy());
    req.pipe(upstream);
  });
}

export {readiness} from './readiness.mjs';
