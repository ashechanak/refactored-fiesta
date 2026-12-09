if('serviceWorker' in navigator){
  navigator.serviceWorker.register('/sw.js').then(registration=>{
    function update(){
      if(!registration.waiting||!navigator.serviceWorker.controller||document.querySelector('[data-app-update]'))return;
      const banner=document.createElement('aside'),message=document.createElement('span'),apply=document.createElement('button'),dismiss=document.createElement('button');
      banner.dataset.appUpdate='';banner.className='app-update';banner.setAttribute('role','status');message.textContent='An academy update is ready. Save your work first.';
      apply.textContent='Reload with update';dismiss.textContent='Later';apply.onclick=()=>{navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});registration.waiting?.postMessage('activate-update');};dismiss.onclick=()=>banner.remove();
      banner.append(message,apply,dismiss);document.body.append(banner);
    }
    update();registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed')update();});});
  }).catch(()=>{});
}
