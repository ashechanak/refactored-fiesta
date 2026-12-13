import {escapeText as e} from './public-sections.mjs';
import {lessons} from './free-material.mjs';
import {models} from '../public/lab-models.js';
import {chapters} from './academy-copy.mjs';
import {courseParams} from './syllabuses.mjs';
import {resourceTypes,toolNames} from '../public/academy-options.js';

function materials(pages,files){
 const practice=lessons.map(([grade,subject,title,notes,question,solution],i)=>({
  key:'lesson-'+i,title,subject,level:'Class '+grade,notes,question,solution,kind:'Practice worksheets',
  chapter:title,stamp:'2026-12-12',language:'English',format:'TXT',text:[title,notes,question,solution].join('\n\n'),rights:'VEDZORA Academy'
 }));
 const uploads=pages.filter(p=>['Knowledge Vault','Open Classroom'].includes(p.kind)).map(p=>{
   const x=p.extras||{},file=files[p.slug]||{};
   return {key:'page-'+p.slug,title:p.title,level:x.className,subject:x.subject,chapter:x.chapter,
    kind:x.resourceType||p.kind,session:x.session,board:x.board,difficulty:x.difficulty,language:x.language,
    format:x.format?.toUpperCase()||(x.image?'PNG':'TXT'),size:x.bytes||file.imageBytes,pages:x.pages,
    stamp:p.publish_at?.slice(0,10),notes:p.summary,text:[p.body,file.text].filter(Boolean).join('\n\n'),
    href:x.fileId?'/study-file/'+x.fileId:x.image?'/published-image/'+x.image:null,url:'/read/'+p.slug,rights:x.rights,source:x.source};
 });
 return [...uploads,...practice];
}
function options(items,key,label){
 const values=[...new Set(items.map(r=>r[key]).filter(Boolean))].sort();
 return `<label>${label}<select data-library-filter="${key==='level'?'class':key}"><option value="">All</option>${values.map(v=>`<option>${e(v)}</option>`).join('')}</select></label>`;
}
function card(r){
 const attrs=['level','subject','chapter','kind','session','board','difficulty','language','stamp'].map(key=>`data-${key==='level'?'class':key}="${e(r[key])}"`).join(' ');
 const meta=[r.level,r.subject,r.board,r.kind,r.session,r.language,r.difficulty].filter(Boolean);
 const file=[r.format,r.pages&&r.pages+' pp.',r.format&&(r.size||Buffer.byteLength(r.text))+' bytes',r.stamp].filter(Boolean);
 const preview=r.text.replace(/^## /gm,'').replaceAll('**','');
 const text=r.question?`<p><strong>Try it</strong> · ${e(r.question)}</p><details><summary>Check your answer</summary><p>${e(r.solution)}</p></details>`:`<p class="resource-text">${e(preview)}</p>`;
 return `<article class="story-card resource" id="${e(r.key)}" data-searchable ${attrs}>
  <small>${meta.map(e).join(' · ')}</small><h2>${e(r.title)}</h2><p>${e(r.notes)}</p>
  ${file.length?'<small>'+file.map(e).join(' · ')+'</small>':''}
  ${r.question?text:`<details><summary>Preview</summary>${text}${r.format==='PNG'?`<img loading="lazy" src="${e(r.href)}" alt="${e(r.title)}">`:''}</details>`}
  <div class="resource-actions">
   ${r.url?`<a href="${e(r.url)}">Open</a>`:''}
   ${r.question?`<button data-preview-lesson type="button">Preview</button>`:''}
   ${r.href?`<a download href="${e(r.href)}">Download ${e(r.format)}</a>`:r.format?`<button type="button" data-save-text>Download TXT</button>`:''}
   <button type="button" data-bookmark="${e(r.key)}" hidden>Bookmark</button>
  </div>${r.rights?'<small>'+e(r.rights)+'</small>':''}${r.source?' <a href="'+e(r.source)+'">Source</a>':''}
 </article>`;
}
export function searchLibrary(pages,courses,resources,sections=[],onlyFree=false,tools=toolNames){
 const items=materials(pages,resources);
 if(!onlyFree){
  for(const p of [...pages,...sections]){
   if(p.slug==='hero'||['Knowledge Vault','Open Classroom'].includes(p.kind))continue;
   const url=chapters.find(c=>c.slug===p.slug)?.path||'/read/'+p.slug;
   items.push({key:'page-'+p.slug,kind:p.kind,title:p.title,notes:p.summary,text:[p.body,p.extras?.tags,p.extras?.video?'Educational video':''].filter(Boolean).join('\n'),stamp:p.publish_at?.slice(0,10),subject:p.extras?.subject,level:p.extras?.className,url});
  }
  for(const [key,m] of Object.entries(models))items.push({key:'page-experiment-'+key,kind:'Virtual experiment',subject:m.category||'Science',title:m.title,notes:m.objective,text:[m.formula,m.task,m.application].filter(Boolean).join(' '),url:'/explore?model='+key+'#experiment'});
  for(const [i,c] of courses.entries())items.push({key:'page-course-'+(c.id||c.class_id+'-'+c.subject_id),kind:c.id&&!c.guide?'Programme':'Syllabus guide',subject:c.subject,level:c.class_name,title:c.name,notes:c.objectives,text:c.syllabus||c.class_name+' '+c.subject+' syllabus by board',url:'/syllabus?'+courseParams(c)});
  for(const [key,title,notes] of [['circuits','Electric circuits','Ohm’s law, voltage, current, resistance and parallel branches'],['formulas','Formula Explorer','Speed, force, resistance and kinetic energy'],['graphs','Graph Studio','Plot functions and compare curves'],['elements','Periodic table','Atomic numbers and chemical elements']]){
    if(!tools.includes(toolNames[{circuits:4,formulas:5,graphs:2,elements:6}[key]]))continue;
    items.push({key:'page-tool-'+key,title,notes,text:notes,kind:'Learning tool',url:'/studio#'+key});
  }
 }
 return `<main id="main" class="wrap reading wide ${onlyFree?'free-material':''}" data-index>
  <label class="search-lead">Search the ${onlyFree?'study collection':'academy library'}<input type="search" data-library-search autocomplete="off" list="topics" placeholder="What would you like to learn today?"></label>
  <datalist id="topics">${items.map(x=>'<option value="'+e(x.title)+'"></option>').join('')}</datalist>
  <div class="library-filters">${Object.entries({level:'Class',board:'Board',subject:'Subject',chapter:'Chapter',kind:'Resource type',session:'Academic session',difficulty:'Difficulty',language:'Language'}).map(([k,v])=>options(items,k,v)).join('')}
  <label>Sort<select id="sort-index"><option>Relevance</option><option>Recently added</option></select></label></div>
  <div class="resource-actions"><button type="button" data-clear>Reset filters</button><a data-signin href="/login/student">Sign in to bookmark</a><button data-saved hidden type="button" aria-pressed="false">Saved only</button><button data-recent hidden type="button">Save this search</button><span data-history></span></div>
  <p role="status" data-count></p><p hidden data-empty>Try a shorter phrase or clear a filter. <a href="/contact">Request a topic</a></p>
  <div class="editorial-grid" id="hits">${items.map(card).join('')}</div>
  ${onlyFree?`<details><summary>All resource categories</summary><ul>${resourceTypes.map(label=>'<li>'+e(label)+(items.some(r=>r.kind===label)?'':' · Coming soon')+'</li>').join('')}</ul></details>`:''}
  <div class="chapter-actions"><a href="/courses">Find a syllabus</a><a href="/explore">Discovery Lab</a><a href="${onlyFree?'/library':'/free-study-material'}">${onlyFree?'Search all pages':'Free study material'}</a></div>
  <script type="module" src="/library-search.js"></script></main>`;
}
