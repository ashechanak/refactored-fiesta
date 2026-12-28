function escape(value){return value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);}
function inline(value){return escape(value).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/_([^_\n]+)_/g,'<em>$1</em>');}
export function formattedBody(value){
 const blocks=[];let bullets=[];
 const flush=()=>{if(bullets.length){blocks.push('<ul>'+bullets.join('')+'</ul>');bullets=[];}};
 for(const raw of String(value||'').split(/\r?\n/)){
   const line=raw.trim();
   if(line.startsWith('- ')){bullets.push('<li>'+inline(line.slice(2))+'</li>');continue;}
   flush();if(!line)continue;
   if(line.startsWith('## '))blocks.push('<h2>'+inline(line.slice(3))+'</h2>');
   else blocks.push('<p>'+inline(line)+'</p>');
 }
 flush();return blocks.join('');
}
