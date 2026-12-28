import {request} from 'node:http';
export function readiness({hostname,port}) {
  return new Promise(resolve=>{
    const check=request({hostname,port,family:4,method:'GET',path:'/health',headers:{host:'aptilore.com'},
      signal:AbortSignal.timeout(15000)},r=>{
      let data='';
      r.on('data',part=>{if(data.length<256)data+=part});
      r.on('error',()=>resolve(false));
      r.on('end',()=>{
        try {resolve(r.statusCode===200 && JSON.parse(data).ok===true)}
        catch {resolve(false)}
      });
    });
    check.on('error',()=>resolve(false));
    check.end();
  });
}
