// Run manually with @resvg/resvg-js 2.6.2 installed in a separate artwork directory.
// The ready-to-serve assets are tracked and require no runtime renderer.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const { Resvg } = createRequire(resolve(process.argv[2] || '.', 'package.json'))('@resvg/resvg-js');
const svg=(width,height,content)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${content}</svg>`;
const mark = `<rect width="96" height="96" rx="24" fill="#0a2139"/>
<path d="M15 74 43 21Q48 12 53 21L81 74H68L48 35 28 74Z" fill="#fcfcf8"/>
<path d="M13 75Q32 48 78 49Q46 53 32 75Z" fill="#58dfcc"/>
<path d="M73 12Q74 23 85 25Q74 26 73 38Q71 26 61 25Q71 23 73 12" fill="#ffc978"/>`;
const save=(name,s)=>writeFileSync(new URL('../public/'+name,import.meta.url),s);
const png=(name,source,width)=>save(name,new Resvg(source,{fitTo:{mode:'width',value:width}}).render().asPng());
const icon=svg(96,96,mark);
save('icon.svg',icon);
for(const size of [192,512]) png('icon-'+size+'.png',icon,size);
const word=(ink)=>`<text x="116" y="74" fill="${ink}" font-size="76" font-weight="bold" font-family="Georgia" letter-spacing="-3">Aptilore</text>`;
for (const [theme,ink] of [['light','#0a2139'],['dark','#fcfcf8']]) save('logo-'+theme+'.svg',svg(442,102,mark+word(ink)));
const orbits=[0,35,70,105,140].map((angle,i)=>`<g transform="translate(1090 310) rotate(${angle})"><ellipse rx="380" ry="150" stroke="#67decb" stroke-width="2" opacity="0.48" fill="none"/><circle cx="-380" r="${i%2?10:6}" fill="#ffcf85"/></g>`).join('');
const share=svg(1200,630,`<rect width="1200" height="630" fill="#0a2139"/>${orbits}
<circle cx="1090" cy="310" r="65" fill="#ffcf85"/>
<g transform="translate(60 172) scale(1.47)">${mark}${word('#fcfcf8')}</g>
<text x="91" y="388" font-size="37" font-family="Segoe UI" fill="#fcfcf8">Science and mathematics</text>
<text x="94" y="465" font-size="22" font-family="Segoe UI" letter-spacing="4" fill="#68dece">APTILORE.COM</text>`);
png('share.png',share,1200);
