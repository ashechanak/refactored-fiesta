import {models} from './lab-models.js';
import {bindNotebook} from './lab-notebook.js';
export function bindExperiment(box){
if(box){
 const select=box.querySelector('#experiment-name'),params=box.querySelector('#parameters'),canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d');
 const groups=new Map();
 for(const [key,m] of Object.entries(models)){
  if(!groups.has(m.category)){
   const group=document.createElement('optgroup');group.label=m.category;select.append(group);groups.set(m.category,group);
  }
  groups.get(m.category).append(new Option(m.title,key));
 }
 const initial=new URLSearchParams(location.search).get('model');
 select.value=Object.hasOwn(models,initial)?initial:'pendulum';
 function draw(){const m=models[select.value],inputs=[...params.querySelectorAll('input')];for(const input of inputs)input.nextSibling.textContent=input.value;const o=m.calc(...inputs.map(i=>Number(i.value)));
 box.querySelector('output').textContent=o.result;ctx.clearRect(0,0,650,225);ctx.strokeStyle='#d4af37';ctx.fillStyle='#d4af37';ctx.lineWidth=3;
 if(o.vector){ctx.strokeStyle='#72839a';ctx.beginPath();ctx.moveTo(325,0);ctx.lineTo(325,225);ctx.moveTo(0,112);ctx.lineTo(650,112);ctx.stroke();ctx.strokeStyle='#d4af37';const x=325+20*o.vector[0],y=112-20*o.vector[1];ctx.beginPath();ctx.moveTo(325,112);ctx.lineTo(x,y);ctx.stroke();ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();}
 else if(o.plot){const project=y=>112.5-y*22.5;ctx.strokeStyle='#72839a';ctx.beginPath();ctx.moveTo(325,0);ctx.lineTo(325,225);ctx.moveTo(0,112.5);ctx.lineTo(650,112.5);ctx.stroke();ctx.strokeStyle='#d4af37';ctx.beginPath();for(let px=0;px<=650;px++){const y=project(o.plot(px/65-5));if(px===0)ctx.moveTo(px,y);else ctx.lineTo(px,y);}ctx.stroke();if(o.second){ctx.strokeStyle='#77baff';ctx.beginPath();for(let px=0;px<=650;px++){const y=project(o.second(px/65-5));if(px===0)ctx.moveTo(px,y);else ctx.lineTo(px,y);}ctx.stroke();}}
 else if(o.bits){ctx.font='30px monospace';[...o.bits].forEach((v,i)=>ctx.fillText(v,65+i*70,115));}
 else if(o.wave){ctx.beginPath();for(let x=0;x<=650;x++){const y=112+62*Math.sin(x/650*10/o.wave*2*Math.PI);if(!x)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
 else if(o.bar!==undefined){ctx.fillRect(20,95,o.bar*610,34);}
 else {const x=325+o.x*172,y=14+o.y*172;ctx.beginPath();ctx.moveTo(325,14);ctx.lineTo(x,y);ctx.stroke();ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill();}}
 function reset(){const m=models[select.value];params.replaceChildren();for(const [name,min,max,value,step] of m.inputs){const label=document.createElement('label'),input=document.createElement('input');input.type='range';Object.assign(input,{min,max,step,value});label.append(name,input,document.createElement('span'));params.append(label);}
 for(const [id,key] of [['lab-title','title'],['lab-objective','objective'],['lab-model','formula'],['lab-application','application'],['lab-task','task'],['lab-answer','answer']])box.querySelector('#'+id).textContent=m[key];box.querySelector('details').open=false;draw();}
 params.addEventListener('input',draw);select.onchange=reset;box.querySelector('#reset-lab').onclick=reset;const full=box.querySelector('#fullscreen-lab');full.hidden=!document.fullscreenEnabled;full.onclick=()=>document.fullscreenElement?document.exitFullscreen():box.requestFullscreen();reset();
}

if(box)bindNotebook(box);
}
if(!document.querySelector('main[data-section]'))bindExperiment(document.querySelector('#experiment'));
