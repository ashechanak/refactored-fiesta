export async function bindNotebook(box){
  let session;
  try{session=await (await fetch('/api/session',{cache:'no-store'})).json();}catch{return;}
  if(session.user?.role!=='student')return;
  const panel=document.createElement('section');
  panel.className='lab-card lab-notebook';
  panel.innerHTML='<h2>Predict → Try → Explain</h2><label>What do you predict?<textarea name="prediction" maxlength="1200"></textarea></label><button type="button" data-lock>Record prediction</button><label>Explain what you observed<textarea name="explanation" maxlength="2000" disabled></textarea></label><button type="button" data-save disabled>Save to Learning Passport</button> <a href="/portal#passport">Open Learning Passport</a><p role="status" aria-live="polite"></p>';
  if(box.closest('main[data-section]'))panel.querySelector('a').href='#passport';
  box.append(panel);
  const pick=box.querySelector('#experiment-name'),params=box.querySelector('#parameters'),predict=panel.querySelector('[name=prediction]'),explain=panel.querySelector('[name=explanation]'),lock=panel.querySelector('[data-lock]'),save=panel.querySelector('[data-save]'),status=panel.querySelector('[role=status]');
  const values=()=>[...params.querySelectorAll('input')].map(el=>Number(el.value));
  let start,request,busy=false;
  function reset(){
    start=null;request=null;predict.disabled=false;explain.disabled=true;lock.disabled=false;save.disabled=true;
    predict.value='';explain.value='';status.textContent='';
  }
  function update(){
    const changed=start&&values().some((v,i)=>v!==start[i]);
    explain.disabled=!changed||busy;save.disabled=!changed||busy||!explain.value.trim();
  }
  pick.addEventListener('change',reset);
  box.querySelector('#reset-lab').addEventListener('click',reset);
  lock.onclick=()=>{
    if(!predict.value.trim()){status.textContent='Write a prediction first.';predict.focus();return;}
    start=values();request=crypto.randomUUID();predict.disabled=true;lock.disabled=true;status.textContent='Now change a slider above, observe the result, then explain what happened.';
    params.querySelector('input')?.focus();update();
  };
  params.addEventListener('input',update);explain.addEventListener('input',update);
  save.onclick=async()=>{
    if(save.disabled)return;
    busy=true;update();
    const ref=request;
    try{
      const res=await fetch('/api/lab-reflections',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:ref,model:pick.value,initial:start,final:values(),prediction:predict.value.trim(),explanation:explain.value.trim()})});
      if(!res.ok)throw Error((await res.json()).error||'Unable to save.');
      if(ref===request){reset();status.textContent='Reflection saved to your Learning Passport.';}
    }catch(e){if(ref===request)status.textContent=e.message;}
    finally{busy=false;update();}
  };
}
