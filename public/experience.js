const track=document.querySelector('#track');
if(track){
 track.onsubmit=async event=>{
  event.preventDefault();const button=track.querySelector('button'),out=track.querySelector('[role=status]');
  button.disabled=true;out.textContent='Checking…';
  try{
   const response=await fetch(track.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reference:track.elements.reference.value})});
   const result=await response.json();out.textContent=response.ok?[result.status,result.consultation?.replace('T',' ')].filter(Boolean).join(' · '):result.error;
  }catch{out.textContent='Unable to reach the academy. Please retry.'}finally{button.disabled=false}
 };
}
const demo=document.querySelector('#enquiry-form [name=grade]')?.form;
if(demo){
 const params=new URLSearchParams(location.search);
 if(params.has('grade'))demo.elements.grade.value=params.get('grade');
 if(params.has('subject'))demo.elements.subject.value=params.get('subject').slice(0,100);
}
for(const nav of document.querySelectorAll('.nav-group')){
 nav.addEventListener('keydown',event=>{
   if(event.key==='Escape'){nav.open=false;nav.querySelector('summary').focus();event.stopPropagation()}
   if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();nav.open=true;
    const links=[...nav.querySelectorAll('a')],i=links.indexOf(document.activeElement);
    links[(i+(event.key==='ArrowDown'?1:i===-1?0:-1)+links.length)%links.length]?.focus();
   }
 });
 nav.addEventListener('focusout',e=>{if(e.relatedTarget&&!nav.contains(e.relatedTarget))nav.open=false});
}
if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&'IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('entered');observer.unobserve(entry.target)}});
 for(const li of document.querySelectorAll('.story-track li'))observer.observe(li);
}
if(location.pathname==='/universe')import('./sky.js');
