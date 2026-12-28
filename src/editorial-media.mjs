import {deflateSync,crc32} from 'node:zlib';
import {randomUUID} from 'node:crypto';
import {check} from './validation.mjs';
export async function uploadImage(s,a,req,url){
 check(['owner','administrator'].includes(a.role),'Editor access required.',403);
 const width=Number(url.searchParams.get('width')),height=Number(url.searchParams.get('height'));
 check([width,height].every(n=>Number.isInteger(n)&&n>0&&n<=1024),'Invalid image size.');
 const png=await readPng(req,width,height);
 const used=s.one('SELECT COALESCE(SUM(length(content)),0) AS bytes FROM editorial_images WHERE tenant=?',a.tenant).bytes;
 check(used+png.length<=256*1024*1024,'The editorial image allowance is full. Contact the hosting administrator.',413);
 const id=randomUUID();s.run('INSERT INTO editorial_images VALUES (?,?,?)',a.tenant,id,png);return {id};
}
export async function readPng(req,width,height){
 const expected=width*height*4;
 check(req.headers['content-type']==='application/octet-stream','Choose a raster image.',415);
 const data=Buffer.alloc(expected);let size=0;
 for await(const part of req){check(size+part.length<=expected,'Image is too large.',413);part.copy(data,size);size+=part.length;}
 check(size===expected,'Incomplete image.');
 return pixelsToPng(data,width,height);
}
export function pixelsToPng(data,width,height){
 check(data.length===width*height*4,'Incomplete image.');
 const scan=Buffer.alloc(height*(1+width*4));for(let y=0;y<height;y++)data.copy(scan,y*(1+width*4)+1,y*width*4,(y+1)*width*4);
 const chunk=(key,buf)=>{const out=Buffer.alloc(buf.length+12);out.writeUInt32BE(buf.length);out.write(key,4);buf.copy(out,8);out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4);return out;};
 const head=Buffer.alloc(13);head.writeUInt32BE(width);head.writeUInt32BE(height,4);head[8]=8;head[9]=6;
 const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);
 return png;
}
