const root=document.querySelector('[data-index]');
const find=q=>root.querySelector(q);
const input=find('[data-library-search]'),results=find('#hits'),count=find('[data-count]'),saved=find('[data-saved]');
const filters=[...root.querySelectorAll('[data-library-filter]')];
const words=x=>x.toLocaleLowerCase().normalize('NFKC').replace(/['’]/g,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const index=new Map();
const cards=[...results.children].map((row,i)=>{
 const h=row.querySelector('h2');
 const text=[h.textContent,...Array.from(row.querySelectorAll('p'),p=>p.textContent),...Object.values(row.dataset)].join(' ');
 for(const token of new Set(words(text))){
  if(!index.has(token))index.set(token,[]);
  index.get(token).push(i);
 }
 return {row,i,h,title:h.textContent,highlight:''};
});
function near(a,b){
 if(a===b)return true;
 if(a.length<4||Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)[a,b]=[b,a];
 let i=0;while(i<a.length&&a[i]===b[i])i++;
 return a.length===b.length?a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2):a.slice(i)===b.slice(i+1);
}
function paint({h,title},terms){
 h.textContent='';
 let pos=0;
 for(const m of title.matchAll(/[\p{L}\p{N}’']+/gu)){
  if(!terms.some(t=>words(m[0]).some(w=>w.startsWith(t)||near(t,w))))continue;
  h.append(title.slice(pos,m.index));
  const mark=document.createElement('mark');mark.textContent=m[0];h.append(mark);pos=m.index+m[0].length;
 }
 h.append(title.slice(pos));
}
let history=[],bookmarks=new Set();
function search(){
 const terms=words(input.value.slice(0,120)).slice(0,12);
 const scores=terms.map(t=>{
  const values=new Uint8Array(cards.length);
  for(const [word,ids] of index){
   const score=word===t||t.length>=3&&word.startsWith(t)?3:near(t,word)?1:0;
   if(score)for(const i of ids)values[i]=Math.max(values[i],score);
  }
  return values;
 });
 const highlight=terms.join(' ');
 let n=0;
 for(const item of cards){
  const {row,title}=item;
  const matches=scores.map(s=>s[item.i]);
  item.score=matches.reduce((a,b)=>a+b,0)+terms.filter(t=>title.toLowerCase().includes(t)).length*3;
  row.hidden=matches.includes(0)||filters.some(f=>f.value&&row.dataset[f.dataset.libraryFilter]!==f.value)||(saved.getAttribute('aria-pressed')==='true'&&!bookmarks.has(row.id));
  if(!row.hidden){n++;if(item.highlight!==highlight){paint(item,terms);item.highlight=highlight}}
 }
 const byDate=find('#sort-index').value==='Recently added';
 const ordered=[...cards].sort((a,b)=>(byDate?b.row.dataset.stamp.localeCompare(a.row.dataset.stamp):b.score-a.score)||a.i-b.i);
 if(ordered.some((item,i)=>results.children[i]!==item.row))results.replaceChildren(...ordered.map(item=>item.row));
 count.textContent=n+' '+(n===1?'result':'results');
 find('[data-empty]').hidden=!!n;
 let suggested=ordered.filter(x=>x.score&&x.row.hidden).slice(0,3);
 if(!n)count.textContent+=' · Try '+(suggested.length?suggested:cards.slice(0,3)).map(x=>x.title).join(' · ');
}
async function sync(payload){
 const r=await fetch('/api/library-activity',payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{});
 if(!r.ok)throw Error('Sign in to use your saved library.');
 const data=await r.json();
 bookmarks=new Set(data.filter(x=>x.kind==='bookmark').map(x=>x.item));
 history=data.filter(x=>x.kind==='search');
 for(const btn of root.querySelectorAll('[data-bookmark]')){
  btn.hidden=false;btn.textContent=bookmarks.has(btn.dataset.bookmark)?'Remove bookmark':'Bookmark';
 }
 saved.hidden=false;find('[data-signin]').hidden=true;find('[data-recent]').hidden=false;
 const tray=find('[data-history]');tray.replaceChildren();
 for(const x of history){
  for(const del of [false,true]){
   const b=document.createElement('button');b.type='button';b.textContent=del?'×':x.item;
   if(del)b.setAttribute('aria-label','Forget '+x.item);
   b.onclick=()=>del?persist({kind:'search',item:x.item,remove:true}):(input.value=x.item,search());
   tray.append(b);
  }
 }
 if(payload)search();
}
const persist=b=>sync(b).catch(err=>count.textContent=err.message);
root.addEventListener('click',event=>{
 const b=event.target.closest('button');if(!b)return;
 const row=b.closest('.resource');
 if(b.matches('[data-clear]')){input.value='';filters.forEach(f=>f.value='');saved.setAttribute('aria-pressed','false');search()}
 if(b.matches('[data-saved]')){saved.setAttribute('aria-pressed',String(saved.getAttribute('aria-pressed')!=='true'));search()}
 if(b.matches('[data-bookmark]'))persist({kind:'bookmark',item:row.id,remove:bookmarks.has(row.id)});
 if(b.matches('[data-recent]')&&input.value.trim())persist({kind:'search',item:input.value.trim()});
 if(b.matches('[data-preview-lesson]')){
  const dialog=document.createElement('dialog'),close=document.createElement('button');
  dialog.className='worksheet-preview';dialog.setAttribute('aria-label','Practice worksheet');
  for(const node of row.querySelectorAll(':scope>h2,:scope>p,:scope>details')){
   const copy=node.cloneNode(true);
   if(copy.tagName==='DETAILS')copy.open=false;
   dialog.append(copy);
  }
  close.textContent='Close preview';close.onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();dialog.append(close);root.append(dialog);dialog.showModal();
 }
 if(b.matches('[data-save-text]')){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([[...row.querySelectorAll('h2,p')].map(x=>x.textContent).join('\n\n')],{type:'text/plain;charset=utf-8'}));
  a.download=row.id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
});
input.addEventListener('input',search);root.addEventListener('change',search);
search();
fetch('/api/session').then(r=>r.json()).then(s=>{if(s.user)return sync()}).catch(()=>{});
