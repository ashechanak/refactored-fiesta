import {check,whole} from './validation.mjs';
import {audit} from './core.mjs';
const labels={identity:'Academy profile',courses:'Course directory',method:'Teaching methodology',studio:'Interactive Learning Studio',faculty:'Meet our educators',explore:'Discovery Lab and Universe Explorer',community:'Community and resources',admissions:'Admissions guide',contact:'Contact',portals:'Portal directory'};
export const defaultLayout=Object.keys(labels).map((key,i)=>({key,label:labels[key],position:10*(i+1),visible:true}));
export function layout(s,tenant){
  const record=s.one('SELECT revision,blocks FROM website_layout WHERE tenant=?',tenant);
  const existing=new Map((record?JSON.parse(record.blocks):[]).map(r=>[r.key,r]));
  return {revision:record?.revision||0,blocks:defaultLayout.map(r=>({...r,...existing.get(r.key)})).sort((a,b)=>a.position-b.position)};
}
export function changeLayout(s,a,b){
  check(['owner','administrator'].includes(a.role),'Editorial access required.',403);
  check(Array.isArray(b.blocks)&&b.blocks.length===defaultLayout.length,'Include every homepage section.');
  const keys=new Set();
  const blocks=b.blocks.map(r=>{
    check(r&&Object.hasOwn(labels,r.key)&&!keys.has(r.key)&&typeof r.visible==='boolean','Invalid homepage section.');
    keys.add(r.key);return {key:r.key,position:whole(r.position,'Display order',0,9999),visible:r.visible};
  });
  return s.transaction(()=>{
    const revision=layout(s,a.tenant).revision;
    check(revision===b.revision,'The homepage layout has changed. Reopen the editor.',409);
    s.run('INSERT INTO website_layout VALUES(?,?,?) ON CONFLICT(tenant) DO UPDATE SET revision=excluded.revision,blocks=excluded.blocks',a.tenant,revision+1,JSON.stringify(blocks));
    audit(s,a,'updated','website','home-layout','Homepage layout',{revision:revision+1});return {ok:true};
  });
}
