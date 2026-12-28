import {check, str} from './validation.mjs';

const networks = {
  facebook: ['Facebook', ['facebook.com','www.facebook.com','m.facebook.com','fb.com']],
  whatsapp: ['WhatsApp', ['wa.me','whatsapp.com','www.whatsapp.com','chat.whatsapp.com','api.whatsapp.com']],
  instagram: ['Instagram', ['instagram.com','www.instagram.com']],
  youtube: ['YouTube', ['youtube.com','www.youtube.com','m.youtube.com']],
};

function validLink(network, value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || url.username || url.password ||
        !networks[network][1].includes(url.hostname) || url.pathname === '/' ||
        /[\\\s]/.test(value) || /^\/(?:l\.php|redirect|login|logout|accounts|oauth|share\.php)(?:\/|$)/i.test(url.pathname)) return false;
    return url.href;
  } catch { return false; }
}

export function profileLinks(input, current) {
  return Object.entries(networks).map(([network,[label]]) => {
    const key = network+'Url';
    if (!Object.hasOwn(input,key)) return current[network+'_url'];
    const value = str(input[key],label+' link',{optional:true,max:512});
    if (!value) return '';
    const verified = validLink(network,value);
    check(verified,'Enter the HTTPS link to your '+label+' page.');
    return verified;
  });
}

const marks = {
  facebook: '<path fill="currentColor" d="M14 22v-9h3l.5-3.5H14V7.3c0-1.2.4-1.8 1.9-1.8H18V2.3c-.7-.1-1.9-.3-3.2-.3C11.5 2 10 4 10 7v2.5H7V13h3v9z"/>',
  instagram: '<g fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/></g><circle fill="currentColor" cx="17.5" cy="6.5" r="1.25"/>',
  youtube: '<path fill="currentColor" fill-rule="evenodd" d="M3 5.7Q12 4 21 5.7C23 6 23 18 21 18.3Q12 20 3 18.3C1 18 1 6 3 5.7ZM10 8.5v7l6-3.5z"/>',
  whatsapp: '<path fill="none" stroke="currentColor" stroke-width="1.8" d="M3 21l1.2-4.4A9.2 9.2 0 1 1 7.5 20z"/><path fill="currentColor" d="M8 7q-2 2 0 5c2.4 3.4 6.8 6 9 3l.2-1-3-1.5-1.2 1.2q-2-.8-3-3L11 9 9.7 6.8z"/>',
  google: '<path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36z"/>',
};

export const mark = key => '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22">'+marks[key]+'</svg>';

export function socialLinks(institute,escape) {
  const links = Object.entries(networks).map(([key,[label]]) => {
    const href = validLink(key,institute[key+'_url']);
    return href && !/vedzora/i.test(href) ? '<a class="social-link" href="'+escape(href)+'" target="_blank" rel="noopener noreferrer">'+mark(key)+label+'</a>' : '';
  }).join('');
  return links ? '<div class="academy-social" role="group" aria-label="Connect with the academy">'+links+'</div>' : '';
}
