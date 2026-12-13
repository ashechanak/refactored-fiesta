const root=document.querySelector('#observatory'),[visit,compare]=root.querySelectorAll('select');
const [orbit,discs]=root.querySelectorAll('canvas'),[yaw,pitch]=root.querySelectorAll('input');
const [back,next,larger,smaller,reset]=root.querySelectorAll('button');
const colours=['#cbbba3','#ffd48b','#69c4ff','#ef8962','#dabd9a','#f4d891','#81dddb','#668bf9'];
const worlds=Array.from(visit.options,(o,i)=>({name:o.value,colour:colours[i],au:Number(o.dataset.au),r:Number(o.dataset.radius),kind:o.dataset.kind}));
let zoom=1,drag;
const rad=Math.PI/180;
function dot(ctx,x,y,r,colour){
 ctx.fillStyle=colour;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function paint(){
 const ctx=orbit.getContext('2d');
 const tilt=pitch.valueAsNumber*rad,turn=yaw.valueAsNumber*rad;
 // Rotate the model plane in 3D, then apply perspective.
 function project(radius,theta){
  const x=radius*Math.cos(theta+turn),d=radius*Math.sin(theta+turn),depth=d*Math.sin(tilt);
  const scale=zoom*650/(650-depth);
  return [400+x*scale,200+d*Math.cos(tilt)*scale,depth];
 }
 ctx.clearRect(0,0,800,400);
 const points=worlds.map((w,i)=>{
  const radius=35+20*i;
  ctx.beginPath();ctx.strokeStyle=i===visit.selectedIndex?'#f0c475':'#36516b';ctx.lineWidth=1.6;
  // Projecting a circular orbit gives an ellipse offset towards the camera.
  const k=radius*Math.sin(tilt)/650,denominator=1-k*k;
  const rx=zoom*radius/Math.sqrt(denominator),ry=zoom*radius*Math.cos(tilt)/denominator;
  ctx.ellipse(400,200+k*ry,rx,ry,0,0,Math.PI*2);
  ctx.stroke();
  const [x,y,z]=project(radius,i*2.4);
  return {x,y,z,colour:w.colour,name:i===visit.selectedIndex?w.name:''};
 });
 points.push({x:400,y:200,z:0,colour:'#ffcf79',sun:true});
 for(const p of points.sort((a,b)=>a.z-b.z)){
  dot(ctx,p.x,p.y,p.sun?14:p.name?10:5,p.colour);
  if(p.name){ctx.font='bold 22px sans-serif';ctx.fillStyle='#ffde91';ctx.fillText(p.name,Math.max(10,Math.min(675,p.x+14)),Math.max(26,Math.min(380,p.y-10)))}
 }
}
function update(){
 const a=worlds[visit.selectedIndex],b=worlds[compare.selectedIndex],delta=Math.abs(a.au-b.au);
 const ctx=discs.getContext('2d');ctx.clearRect(0,0,800,240);ctx.font='21px sans-serif';ctx.textAlign='center';
 [a,b].forEach((w,i)=>{
  const x=200+400*i;dot(ctx,x,107,92*w.r/Math.max(a.r,b.r),w.colour);
  ctx.fillStyle='white';ctx.fillText(w.name+' · '+w.r.toLocaleString('en-IN')+' km',x,228);
 });
 root.querySelector('output').textContent=`${a.name} · ${a.kind} · ${a.au} AU. Difference in orbital radii from ${b.name} · ${delta.toFixed(3)} AU (about ${(delta*149.6).toFixed(1)} million km). ${a.name} has ${(a.r/b.r).toFixed(3)} times the mean radius of ${b.name}.`;
 paint();
}
function scale(f){
 const previous=zoom;
 zoom=Math.max(.6,Math.min(3,zoom*f));
 paint();
 if(previous!==zoom&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  orbit.animate([{transform:'scale('+(previous/zoom)+')'},{transform:'scale(1)'}],{duration:240,easing:'ease-out'});
 }
}
orbit.onpointerdown=e=>{orbit.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw.valueAsNumber,pitch.valueAsNumber]};
orbit.onlostpointercapture=()=>drag=null;
orbit.onpointermove=e=>{if(drag){yaw.value=drag[2]+(e.clientX-drag[0])*.65;pitch.value=drag[3]+(e.clientY-drag[1])*.5;paint()}};
function travel(dir){visit.selectedIndex=(visit.selectedIndex+dir+8)%8;scale(1/zoom);update()}
back.onclick=()=>travel(-1);next.onclick=()=>travel(1);larger.onclick=()=>scale(1.25);smaller.onclick=()=>scale(.8);
reset.onclick=()=>{yaw.value=0;pitch.value=40;scale(1/zoom);update()};
root.oninput=update;visit.selectedIndex=2;compare.selectedIndex=4;update();
const catalogue=[
 ...worlds.map(w=>[w.name,w.kind+' · Mean radius '+w.r+' km. Orbital semimajor axis '+w.au+' AU.']),
 ['The Sun and stars','The Sun is our nearest star. Fusion in its core releases energy.'],
 ['Earth’s Moon and natural satellites','Gravity keeps the Moon in orbit around Earth. Europa is one of the moons of Jupiter.'],
 ['Dwarf planets · Pluto and Ceres','These rounded worlds orbit the Sun and share their orbital neighbourhoods with other objects.'],
 ['Asteroids and comets','Many asteroids are rocky. An icy comet can develop a glowing coma and tails as it approaches the Sun.'],
 ['Stars and constellations','A constellation marks a region of the sky. Its familiar stars can lie at very different distances from us.'],
 ['Nebulae','Interstellar gas and dust form clouds. Some are stellar nurseries, others are remnants of dying stars.'],
 ['Neutron stars','A massive star’s collapsing core can leave a very dense remnant. A rotating neutron star can be seen as a pulsar.'],
 ['Black holes','Inside an event horizon, even light cannot escape. Astronomers study the effects on nearby matter and light.'],
 ['Exoplanets','Planets orbiting other stars can reveal themselves through repeated dips in starlight as they pass in front of their stars.'],
 ['The Milky Way and other galaxies','Our Solar System belongs to the Milky Way, a barred spiral galaxy. Andromeda is another spiral in our Local Group.'],
 ['Galaxy clusters','Gravity holds groups of galaxies, very hot gas and dark matter together in massive clusters.'],
 ['The observable universe','Light takes time to travel. There is a limit to how far away we can see in a universe of finite age that is expanding.']
];
const atlas=document.querySelector('#atlas'),search=atlas.querySelector('input'),hits=atlas.querySelector('div');
function filter(){
 hits.replaceChildren();
 for(const [title,description] of catalogue){
  if(!(title+' '+description).toLowerCase().includes(search.value.trim().toLowerCase()))continue;
  const el=document.createElement('details'),header=document.createElement('summary'),p=document.createElement('p');
  header.textContent=title;p.textContent=description;el.append(header,p);el.open=!!search.value;hits.append(el);
 }
 if(!hits.childElementCount)hits.textContent='No match. Try a planet name or galaxy.';
}
search.oninput=filter;filter();
const sky=document.querySelector('#night-sky'),pattern=sky.querySelector('select');
const maps=[
 [[275,44,495,60,437,151,400,159,363,168,275,44,363,168,307,254,506,261,437,151],'Orion · Three aligned stars mark the belt between the shoulders and feet.'],
 [[127,104,262,225,393,96,551,204,657,58],'Cassiopeia · Look for a zigzag like a W or M as the sky turns.'],
 [[130,48,227,79,295,143,391,157,556,130,654,247,448,256,391,157],'The Big Dipper · A curved handle meets a bowl of four stars in Ursa Major.']
];
function sketch(){
 const ctx=sky.querySelector('canvas').getContext('2d'),[coords,tip]=maps[pattern.selectedIndex];
 ctx.clearRect(0,0,800,300);ctx.beginPath();ctx.strokeStyle='#7b9cab';ctx.lineWidth=2;
 for(let i=0;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1]);
 ctx.stroke();
 for(let i=0;i<coords.length;i+=2)dot(ctx,coords[i],coords[i+1],6,'#ffeabf');
 sky.querySelector('output').textContent=tip;
}
pattern.onchange=sketch;sketch();
