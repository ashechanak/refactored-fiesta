import {expression,resistance} from './studio-math.js';
function jump(){
 const target=document.getElementById(location.hash.slice(1));
 if(target?.classList.contains('instrument')){target.open=true;target.scrollIntoView()}
}
addEventListener('hashchange',jump);jump();

const bank=[
 ['Physics','What does a volt measure?',['Power','Potential difference','Current'],1,'A volt is a joule of energy transferred per coulomb of charge.'],
 ['Physics','What is the acceleration of a 2 kg cart under a net 6 N force?',['3 m/s²','12 m/s²','8 m/s²'],0,'Divide net force by mass.'],
 ['Physics','The period of a 4 Hz wave is…',['4 s','2 s','0.25 s'],2,'The period in seconds equals 1 divided by frequency in hertz.'],
 ['Mathematics','What is the derivative of x²?',['x','2x','2'],1,'Bring the power down and reduce the exponent by one.'],
 ['Mathematics','A square has side 7 cm. What is its area?',['49 cm²','14 cm²','28 cm²'],0,'Multiply the side length by itself.'],
 ['Mathematics','A fair die is rolled. What is the chance of a multiple of three?',['1/6','1/2','1/3'],2,'Two faces, 3 and 6, qualify out of six.'],
 ['Astronomy','Which is the largest planet in our Solar System?',['Earth','Jupiter','Neptune'],1,'Jupiter has the largest diameter of the eight planets.'],
 ['Astronomy','A light-year measures…',['Time','Brightness','Distance'],2,'It is the distance light travels in vacuum in one year.'],
 ['Astronomy','Which is a rocky planet?',['Mars','Saturn','Uranus'],0,'Mars has a solid rocky surface.']
];
function activity(el){
 const out=el.querySelector('output'),problem=el.querySelector('.problem'),start=el.querySelector('button'),timer=el.querySelector('.timer');
 let questions,seconds,interval,score,index;
 function ask(){
  const [,title,options,answer,why]=questions[index];
  const prompt=document.createElement('p');prompt.textContent=title;
  problem.replaceChildren(prompt);out.textContent='';
  function check(choice){
   clearInterval(interval);
   if(timer)timer.textContent='';
   if(choice===answer)score++;
   for(const b of problem.querySelectorAll('button'))b.disabled=true;
   out.textContent=(choice===answer?'Correct! ':choice===-1?'Time’s up. ':'Try reviewing this idea. ')+options[answer]+'. '+why;
   if(++index===questions.length){
    if(start)out.textContent+=' Score '+score+' / '+questions.length;
   }else{
    const next=document.createElement('button');next.textContent='Next question';next.onclick=ask;problem.append(next);
   }
  }
  options.forEach((v,i)=>{const b=document.createElement('button');b.textContent=v;b.onclick=()=>check(i);problem.append(b)});
  if(seconds){
   let remaining=seconds;timer.textContent=remaining+' s';
   interval=setInterval(()=>{timer.textContent=--remaining+' s';if(!remaining)check(-1)},1000);
  }
 }
 function begin(){
  clearInterval(interval);score=index=0;
  if(timer)timer.textContent='';
  const [topic,time]=el.querySelectorAll('select');
  questions=topic?bank.filter(a=>a[0]===topic.value):[bank[Math.floor((Date.now()+19800000)/86400000)%bank.length]];
  seconds=Number(time?.value)||0;ask();
 }
 if(start)start.onclick=begin;else begin();
}
document.querySelectorAll('#quiz,#challenge').forEach(activity);
const cards=document.querySelector('#flashcards');
if(cards){
 let i=0,answer=false;
 const [flip,next]=cards.querySelectorAll('button');
 function show(){
  const [subject,q,choices,a,why]=bank[i];
  cards.querySelector('p').textContent=subject+' · '+(i+1)+' / '+bank.length;
  cards.querySelector('output').textContent=answer?choices[a]+'. '+why:q;
 }
 flip.onclick=()=>{answer=!answer;show()};
 next.onclick=()=>{i=(i+1)%bank.length;answer=false;show()};show();
}
for(const tool of document.querySelectorAll('#graphs,#calculator')){
 const [input,extent]=tool.querySelectorAll('input'),out=tool.querySelector('output'),ctx=tool.querySelector('canvas')?.getContext('2d');
 function plot(){
  ctx?.clearRect(0,0,640,360);
  try{
   const fn=expression(input.value,!!extent),y=fn(0);
   if(!ctx){
    if(!Number.isFinite(y))throw Error('Undefined or out of range.');
    out.textContent='= '+Number(y.toPrecision(12));return;
   }
   const k=extent.valueAsNumber;
   ctx.strokeStyle='#70889d';ctx.lineWidth=1;ctx.strokeRect(0,180,640,0);ctx.strokeRect(320,0,0,360);
   ctx.strokeStyle='#ffcc76';ctx.lineWidth=3;ctx.beginPath();
   let prev,visible=0;
   for(let x=0;x<=640;x++){
    const py=180-180*fn(k*(x-320)/320)/k;
    if(py>=0&&py<=360)visible++;
    if(!Number.isFinite(py)||Math.abs(py)>1e5){prev=undefined;continue}
    if(Math.abs(py-prev)<360)ctx.lineTo(x,py);else ctx.moveTo(x,py);
    prev=py;
   }
   ctx.stroke();
   out.textContent=`Axes −${k} to ${k} · f(0) = ${Number.isFinite(y)?Number(y.toPrecision(6)):'undefined'}. ${visible?'Sampled graph. Breaks may be approximate.':'No points in view.'}`;
  }catch(e){out.textContent=e.message}
 }
 tool.oninput=plot;plot();
}
const board=document.querySelector('#whiteboard');
if(board){
 const surface=board.querySelector('canvas'),pen=surface.getContext('2d'),[undo,clear,save]=board.querySelectorAll('button');
 const strokes=[];let active;
 function render(){
  pen.fillStyle='#fff';pen.fillRect(0,0,960,540);
  pen.lineWidth=4;pen.lineCap='round';pen.lineJoin='round';
  for(const {colour,path} of strokes){pen.strokeStyle=colour;pen.stroke(path)}
 }
 function xy(e){
  const rect=surface.getBoundingClientRect();
  return [(e.clientX-rect.left)*960/rect.width,(e.clientY-rect.top)*540/rect.height];
 }
 surface.onpointerdown=e=>{
  if(!e.isPrimary)return;
  surface.setPointerCapture(e.pointerId);
  active=new Path2D();active.moveTo(...xy(e));active.lineTo(...xy(e));
  strokes.push({path:active,colour:board.querySelector('input').value});render();
 };
 surface.onpointermove=e=>{if(active&&e.isPrimary){active.lineTo(...xy(e));render()}};
 surface.onlostpointercapture=()=>active=null;
 clear.onclick=()=>{strokes.length=0;render()};
 undo.onclick=()=>{strokes.pop();render()};
 save.onclick=()=>{const a=document.createElement('a');a.download='aptilore.png';a.href=surface.toDataURL();a.click()};
 render();
}
const circuit=document.querySelector('#circuits');
if(circuit){
 const [add,remove]=circuit.querySelectorAll('button'),box=circuit.querySelector('.resistors'),ctx=circuit.querySelector('canvas').getContext('2d');
 function refresh(){
  const [volts,...ohms]=Array.from(circuit.querySelectorAll('input'),input=>input.valueAsNumber);
  const series=circuit.querySelector('select').selectedIndex===0,r=resistance(ohms,series),n=ohms.length;
  remove.disabled=n===1;add.disabled=n===4;
  circuit.querySelector('output').textContent=`${volts} V · ${r.toFixed(2)} Ω equivalent · ${(volts*1000/r).toFixed(2)} mA total`;
  ctx.clearRect(0,0,640,270);ctx.strokeStyle='#ffd889';ctx.lineWidth=3;ctx.fillStyle='white';ctx.font='22px sans-serif';ctx.textAlign='center';
  ctx.strokeRect(40,45,560,190);ctx.clearRect(267,230,106,10);ctx.fillText(volts+' V',320,243);
  ohms.forEach((value,i)=>{
   const x=series?40+560*(i+.5)/n:320,y=series?45:45+i*48;
   if(!series)ctx.strokeRect(40,y,560,0);
   ctx.clearRect(x-55,y-17,110,34);ctx.strokeRect(x-55,y-17,110,34);ctx.fillText(value+' Ω',x,y+7);
  });
 }
 add.onclick=()=>{const el=document.createElement('label');el.textContent='R'+(box.children.length+1)+' (Ω)';el.insertAdjacentHTML('beforeend','<input type="range" min="10" max="500" step="10" value="100">');box.append(el);refresh()};
 remove.onclick=()=>{box.lastElementChild.remove();refresh()};
 circuit.oninput=refresh;add.click();add.click();
}
