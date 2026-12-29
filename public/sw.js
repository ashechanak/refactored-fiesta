const version = 'aptilore-shell-v18';
const shell = ['/studios.js','/journey.js','/discovery.js','/lab-models.js','/lab-extension.js','/lab-notebook.js','/desk.js','/desk.css','/study.js','/student-profile.js','/academics.js','/registration.js','/publication.js','/academy-options.js','/family.js','/reading-format.js','/pwa.js','/offline.html','/academy.css','/editor.js','/projects.js','/classroom.js','/passport.js','/portal', '/app.js', '/views.js', '/ui.js', '/admission-form.js', '/styles.css','/learning.js','/learning.css', '/icon.svg', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest'];
self.addEventListener('message',event=>{if(event.data==='activate-update')event.waitUntil(self.skipWaiting());});
self.addEventListener('install', event => event.waitUntil(caches.open(version).then(cache => cache.addAll(shell))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => /^(?:vedzora|aptilore)-shell-/.test(key) && key !== version).map(key => caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if(event.request.mode==='navigate' && !shell.includes(url.pathname) && !url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')));
    return;
  }
  if(!shell.includes(url.pathname))return;
  event.respondWith(fetch(event.request).catch(() => caches.match(url.pathname)));
});
