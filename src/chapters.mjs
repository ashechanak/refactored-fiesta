import {chapters} from './academy-copy.mjs';
import {formattedBody} from '../public/reading-format.js';
import {escapeText as e,article} from './public-sections.mjs';

const icons=[
 'M3 5Q8 3 12 7Q16 3 21 5V19Q16 17 12 21Q8 17 3 19ZM12 7V21',
 'M12 2L21 6V12Q19 19 12 22Q5 19 3 12V6ZM8 11L11 14L16 9',
 'M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z',
 'M10 3A7 7 0 1 1 9.99 3M15 15L22 22M7 10H13M10 7V13',
 'M12 2A10 10 0 1 0 12.01 2M12 6V12L16 14',
 'M9 18C9 13 5 14 5 9A7 7 0 0 1 19 9C19 14 15 13 15 18ZM10 22H14',
 'M12 21C8 17 2 13 2 8C2 2 9 2 12 7C15 2 22 2 22 8Q22 13 12 21Z',
 'M9 6A3 3 0 1 0 9.01 6M15 6A3 3 0 1 1 14.99 6M2 20Q6 10 12 20Q18 10 22 20',
 'M8 2H16M10 2V9L4 19Q3 22 6 22H18Q21 22 20 19L14 9V2M7 15H17',
 'M12 12C4 0 -2 21 7 17Q9 16 12 12C20 0 26 21 17 17Q15 16 12 12'
];
function emblem(dawn){
 return `<svg class="orrery" viewBox="0 0 440 270" aria-hidden="true" fill="none" stroke="currentColor">
  <defs><radialGradient id="aura"><stop stop-color="#ffe9a1" stop-opacity=".8"/><stop offset="1" stop-color="#ffbb56" stop-opacity="0"/></radialGradient></defs>
  <g opacity=".42">${Array.from({length:48},(_,i)=>`<path transform="rotate(${i*7.5} 220 137)" d="M220 18v${i%4?5:12}"/>`).join('')}</g>
  <circle cx="220" cy="137" r="106" opacity=".6"/><circle cx="220" cy="137" r="82" stroke-dasharray="2 6"/>
  <g class="solar"><circle cx="220" cy="137" r="99" fill="url(#aura)" stroke="none"/><circle cx="220" cy="137" r="36" fill="#ffd895"/></g>
  ${dawn?'<path d="M0 158L68 135L132 150L177 143L258 147L323 136L388 153L440 151V270H0" fill="#08182b" stroke="none"/><path d="M0 158H440M66 169H365M129 180H312M185 191H255" opacity=".5"/><text x="220" y="239" fill="#ffdf9e" text-anchor="middle" stroke="none" style="font:34px Georgia;letter-spacing:7px">VEDZORA</text>':
   [-32,23,74].map((deg,i)=>`<g transform="rotate(${deg} 220 137)"><ellipse cx="220" cy="137" rx="${i===2?119:183}" ry="49" stroke-opacity=".67"/><circle cx="${i===2?339:403}" cy="137" r="5" fill="currentColor"/></g>`).join('')}
 </svg>`;
}
const link=(path,label)=>`<a href="${e(path)}">${e(label)} <span aria-hidden="true">↗</span></a>`;
export function pageHead(item,page){
 const section=chapters.indexOf(item)<7?'About': ['faq','admissions','book-a-demo','courses'].includes(item.slug)?'Academics':['studio','universe','explore'].includes(item.slug)?'Explore':'Resources';
 const title=page?.title||item.label;
 return `<section class="page-crest ${item.slug==='meaning'?'dawn':''}" aria-labelledby="crest-title"><div class="wrap"><div>
   <nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>${section}</span> / <span aria-current="page">${e(page?.extras?.navLabel||item.label)}</span></nav>
   <h1 id="crest-title">${e(title)}</h1>${page?.summary?'<p>'+e(page.summary)+'</p>':''}</div>${emblem(item.slug==='meaning')}
 </div></section>`;
}

function structured(slug,body){
 const blocks=body.split(/^## /m);
 return blocks.map((part,i)=>{
   if(!i)return formattedBody(part);
   const [title,...rest]=part.split('\n'),content=rest.join('\n').trim();
   if(/^Closing |Brand motto/.test(title))return '<blockquote>'+formattedBody(content)+'</blockquote>';
   const heading='<h2>'+e(title)+'</h2>';
   if(['about','admissions'].includes(slug)&&/^\d+\. |^\*\*Step /.test(content)){
    const steps=content.split(/\n(?=\d+\. |\*\*Step )/).map(x=>x.trim().replace(/^(\d+\. |[*]{2}Step \d+ — )/,'').split(/ — |\*\*\s*\n/));
    return heading+'<ol class="story-track">'+steps.map(([k,...v])=>`<li><strong>${e(k)}</strong><p>${e(v.join(' '))}</p></li>`).join('')+'</ol>';
   }
   if((slug==='vision'||slug==='methodology')&&content.startsWith('**')){
    const cards=content.split(/\n(?=\*\*)/).map(x=>x.slice(2).split('**'));
    return heading+`<div class="${slug==='vision'?'value-deck':'journey-deck'}">`+cards.map(([k,...v],j)=>
      `<details ${slug==='methodology'?'name="journey"':''} ${j===0?'open':''}><summary>${slug==='vision'?`<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linejoin="round"><path d="${icons[j%icons.length]}"/></svg>`:`<b>${e(k[0])}</b>`}${e(k)}</summary>${formattedBody(v.join('**'))}</details>`).join('')+'</div>';
   }
   return '<section class="chapter-part">'+heading+formattedBody(content)+'</section>';
 }).join('');
}
export function academyArticle(page,language,pages){
 const x=page.extras||{};
 // Reuse the editorial renderer for photos, revisions, translations and verified profile fields.
 const base=article(page,language,pages);
 if(language!=='en'&&x[language+'Title']&&x[language+'Body'])return base;
 const item=chapters.find(p=>p.slug===page.slug);
 if(!item)return base;
 const details=base.split('</div>').slice(1).join('</div>').replace(/<\/main>$/,'');
 const photo=x.image?`<img class="editor-image" loading="lazy" src="/published-image/${e(x.image)}" alt="${e(x.alt)}">`:'';
 const languages=base.match(/<nav class="language-links"[\s\S]*?<\/nav>/)?.[0]||'';
 return `<main id="main" class="chapter ${e(page.slug)}">${pageHead(item,page)}<div class="wrap chapter-grid"><article>${languages}${photo}${structured(page.slug,page.body)}${details}
   <div class="chapter-actions">${link('/courses','Explore Our Academic Programmes')}${page.slug!=='methodology'&&pages.some(p=>p.slug==='methodology')?link('/read/methodology','Discover Our Teaching Philosophy'):''}${link('/book-a-demo',page.slug==='advantage'?'Experience the VEDZORA Difference — Book a Demo Class':'Book a Demo Class')}</div></article>
   <aside><h2>About the academy</h2>${chapters.slice(0,7).filter(c=>c.slug!==page.slug&&pages.some(p=>p.slug===c.slug)).map(c=>link(c.path,c.label)).join('')}</aside>
 </div></main>`;
}

export function faqPage(pages){
 const items=pages.filter(p=>p.kind==='FAQ');
 return `<main id="main" class="wrap reading wide"><div class="library-filters"><label>Search questions<input type="search" data-library-search></label><label>Topic<select data-library-filter="kind"><option value="">All topics</option>${[...new Set(items.map(p=>p.summary))].map(k=>'<option>'+e(k)+'</option>').join('')}</select></label></div>
 <div class="questions">${items.map(q=>`<details id="${e(q.slug)}" data-searchable data-kind="${e(q.summary)}"><summary>${e(q.title)}</summary>${formattedBody(q.body)}</details>`).join('')}</div>
 <p data-search-empty hidden role="status">Try a different keyword or choose all topics.</p><div class="chapter-actions">${link('/courses','Explore programmes')}${link('/book-a-demo','Book a demo')}${link('/contact','Ask a question')}</div></main>`;
}
export function enhance(document,path,pages){
 const item=chapters.slice(7).find(c=>c.path===path);
 if(!item)return document;
 const page=pages.find(p=>p.slug===item.slug&&p.kind==='Section');
 const intro=page?structured(item.slug,page.body):'';
 const links={admissions:[['#registration','Start application'],['#track','Track an application']],courses:[['#courses','Find your class']],'book-a-demo':[['#enquiry-form','Request a demo']],explore:[['#experiment','Try an experiment']],universe:[['#observatory','Visit the observatory']]};
 const quick=links[item.slug]?.map(args=>link(...args)).join('');
 const added=`${pageHead(item,page)}${quick?`<div class="wrap quick-links">${quick}</div>`:''}${intro?`<div class="wrap chapter-intro ${item.slug}">${intro}</div>`:''}`;
 return document.replace(/<h1>(.*?)<\/h1>/,'<h2>$1</h2>').replace(/<main([^>]*)>/,(_,attrs)=>'<main id="main">'+added+'<div'+attrs.replace(' id="main"','')+'>').replace('</main>','</div></main>');
}
