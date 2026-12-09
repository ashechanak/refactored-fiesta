const lab=document.querySelector('#orbit-lab');
const [planet,scale]=lab.querySelectorAll('select');
function draw() {
  const canvas=lab.querySelector('canvas'), ctx=canvas.getContext('2d');
  const selected=planet.selectedOptions[0];
  lab.querySelector('output').textContent=planet.value+' · '+selected.dataset.kind+' · '+selected.dataset.au+' AU';
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle='#65788f';ctx.beginPath();ctx.moveTo(18,60);ctx.lineTo(632,60);ctx.stroke();
  for(const option of planet.options) {
    const distance=Number(option.dataset.au);
    const fraction=scale.value==='linear'?distance/30.07:Math.log1p(distance)/Math.log1p(30.07);
    const x=18+614*fraction;
    ctx.fillStyle=option.selected?'#ffcf63':'#b7c4d7';
    ctx.beginPath();ctx.arc(x,60,option.selected?9:3,0,Math.PI*2);ctx.fill();
    if(option.selected){ctx.font='16px sans-serif';ctx.textAlign=x>560?'right':'left';ctx.fillText(option.value,x,32);}
  }
}
const motion=document.querySelector('#orbit-motion'),epoch=motion.querySelector('input'),scope=motion.querySelector('select');
function move(){
 const canvas=motion.querySelector('canvas'),ctx=canvas.getContext('2d'),days=Number(epoch.value),count=Number(scope.value);
 ctx.clearRect(0,0,650,290);ctx.fillStyle='#f5c66e';ctx.beginPath();ctx.arc(325,145,7,0,Math.PI*2);ctx.fill();
 const descriptions=[];
 for(const [i,p] of [...planet.options].slice(0,count).entries()){
   const period=365.25*Number(p.dataset.au)**1.5,r=16+(i+1)*112/count,angle=2*Math.PI*days/period;
   ctx.strokeStyle='#455775';ctx.beginPath();ctx.arc(325,145,r,0,Math.PI*2);ctx.stroke();
   const x=325+r*Math.cos(angle),y=145-r*Math.sin(angle);
   ctx.fillStyle=p.selected?'#ffcf63':'#b1c9dc';ctx.beginPath();ctx.arc(x,y,p.selected?6:3,0,Math.PI*2);ctx.fill();
   if(p.selected){ctx.font='14px sans-serif';ctx.textAlign='left';ctx.fillText(p.value,x+8,y-6);}
   descriptions.push(p.value+' '+(days/period).toFixed(2));
 }
 motion.querySelector('output').textContent='Day '+days+' · Orbits completed (fractional): '+descriptions.join(', ');
}
motion.addEventListener('input',move);lab.addEventListener('change',move);move();
lab.addEventListener('change',draw);
draw();
