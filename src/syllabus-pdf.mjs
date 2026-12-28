// Only used when the publication has no original PDF. Never redraw uploaded PDFs.
import PDFDocument from 'pdfkit';
import {fileURLToPath} from 'node:url';
import {parentPort,workerData} from 'node:worker_threads';

const data=workerData;
const doc=new PDFDocument({size:'A4',autoFirstPage:false,margins:{top:80,left:48,right:48,bottom:68},info:{
  Title:data.subject+' syllabus',Author:'Aptilore',Subject:data.className
}});
const chunks=[];
doc.on('data',chunk=>chunks.push(chunk));
doc.once('end',()=>{
  const bytes=Uint8Array.from(Buffer.concat(chunks));
  parentPort.postMessage(bytes,[bytes.buffer]);
});

function font(family,subset,weight=400){
  return fileURLToPath(new URL('../node_modules/@fontsource/'+family+'/files/'+family+'-'+subset+'-'+weight+'-normal.woff',import.meta.url));
}
doc.registerFont('regular',font('noto-sans','latin'));
doc.registerFont('bold',font('noto-sans','latin',700));
doc.registerFont('bengali',font('noto-sans-bengali','bengali'));
doc.registerFont('hindi',font('noto-sans-devanagari','devanagari'));
doc.registerFont('greek',font('noto-sans','greek'));
doc.registerFont('extended',font('noto-sans','latin-ext'));
const ink='#132e47',green='#076c62',muted='#4a6476';
let page=0;
let active={face:'regular',size:11,color:ink};
function pageHeader(){
  page++;
  doc.rect(0,0,doc.page.width,6).fill(green);
  doc.font('bold').fontSize(17).fillColor(ink).text('Aptilore',48,29,{lineBreak:false});
  doc.font('regular').fontSize(9).fillColor(green).text('COURSE SYLLABUS',390,34,{width:157,align:'right',lineBreak:false});
  doc.moveTo(48,64).lineTo(547,64).strokeColor('#cadbdc').stroke();
  doc.moveTo(48,787).lineTo(547,787).stroke();
  doc.font('regular').fontSize(9).fillColor(muted).text('aptilore.com   /   Reading copy',48,800,{lineBreak:false});
  doc.text('Page '+page,487,800,{lineBreak:false});
  doc.font(active.face).fontSize(active.size).fillColor(active.color);
  doc.x=48;doc.y=80;
}
function run(text,size,color,bold=false){
  const parts=text.match(/[\u0980-\u09ff\u200c\u200d]+|[\u0900-\u097f\u200c\u200d]+|[\u0370-\u03ff]+|[\u0100-\u024f]+|[^\u0900-\u09ff\u200c\u200d\u0370-\u03ff\u0100-\u024f]+/gu)||[];
  for(const [index,part] of parts.entries()){
    const code=part.codePointAt(0);
    const face=code>=0x980&&code<=0x9ff?'bengali':code>=0x900&&code<=0x97f?'hindi':
      code>=0x370&&code<=0x3ff?'greek':code>=0x100&&code<=0x24f?'extended':bold?'bold':'regular';
    active={face,size,color};
    doc.font(face).fontSize(size).fillColor(color).text(part,{width:499,lineGap:4,continued:index<parts.length-1});
  }
}
doc.on('pageAdded',pageHeader);
doc.addPage({size:'A4',margins:{top:80,left:48,right:48,bottom:68}});
run(data.subject,22,ink,true);
run([data.className,data.board,data.session].filter(Boolean).join('   /   '),11,green,true);
doc.y+=14;
for(const line of data.content.replace(/\r\n?/g,'\n').split('\n')){
  if(!line.trim()){doc.y+=8;continue}
  if(doc.y>748)doc.addPage({size:'A4',margins:{top:80,left:48,right:48,bottom:68}});
  const heading=line.length<100 && /^(?:unit|module|chapter|part|section)\b/i.test(line);
  run(line,heading?13:11,heading?green:ink,heading);
  doc.y+=3;
}
doc.end();
