import {kinds} from './editorial.mjs';
import {cards,escapeText as e} from './public-sections.mjs';
export const collectionPath=k=>'/collection/'+k.toLowerCase().replaceAll(' ','-');
export const collectionKind=path=>kinds.find(k=>collectionPath(k)===path);
function calendar(pages,month){
 const today=new Date(),valid=/^(20\d\d)-(0[1-9]|1[0-2])$/.test(month||'');
 const first=new Date((valid?month:today.toISOString().slice(0,7))+'-01T12:00:00Z');
 const prefix=first.toISOString().slice(0,7),prev=new Date(first),next=new Date(first);
 prev.setUTCMonth(prev.getUTCMonth()-1);next.setUTCMonth(next.getUTCMonth()+1);
 const dates=new Map();
 for(const p of pages){const d=p.extras?.eventDate;if(!d?.startsWith(prefix))continue;if(!dates.has(d))dates.set(d,[]);dates.get(d).push(p);}
 const days=(+next-+first)/86400000,offset=(first.getUTCDay()+6)%7,cells=Array.from({length:offset},()=>'<td></td>');
 for(let d=1;d<=days;d++){
  const date=prefix+'-'+String(d).padStart(2,'0');
  cells.push('<td><time datetime="'+date+'">'+d+'</time>'+(dates.get(date)||[]).map(p=>'<a href="/read/'+p.slug+'">'+e(p.title)+'</a>').join('')+'</td>');
 }
 while(cells.length%7)cells.push('<td></td>');
 const weeks=[];for(let i=0;i<cells.length;i+=7)weeks.push('<tr>'+cells.slice(i,i+7).join('')+'</tr>');
 return '<nav aria-label="Calendar month"><a href="?month='+prev.toISOString().slice(0,7)+'">Previous month</a> · <a href="?month='+next.toISOString().slice(0,7)+'">Next month</a></nav><table class="event-calendar"><caption>'+first.toLocaleDateString('en',{month:'long',year:'numeric',timeZone:'UTC'})+'</caption><thead><tr>'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>'<th scope="col">'+d+'</th>').join('')+'</tr></thead><tbody>'+weeks.join('')+'</tbody></table>';
}
export function collection(kind,pages,month){
 const items=pages.filter(p=>p.kind===kind&&p.slug!=='hero');
 const dated=['Bulletin','Wall of Excellence','Curiosity Journal','Curiosity of the Day','Future Horizons'].includes(kind);
 if(dated)items.sort((a,b)=>(b.extras?.eventDate||b.publish_at||'').localeCompare(a.extras?.eventDate||a.publish_at||''));
 return '<main class="wrap reading wide" id="main"><a href="/library">Academy library</a><h1>'+e(kind)+'</h1>'+(kind==='Bulletin'?calendar(items,month):'')+'<label>Search this collection <input type="search" data-library-search></label>'+cards(items)+'<p data-search-empty hidden>No matching pages.</p></main>';
}
