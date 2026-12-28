import { getHeapStatistics } from 'node:v8';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check, HttpError } from './validation.mjs';

const types = new Map([
  ['application/pdf','pdf'],
  ['application/msword','doc'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document','docx'],
]);
const signatures = {pdf:Buffer.from('%PDF-'),doc:Buffer.from('d0cf11e0a1b11ae1','hex'),docx:Buffer.from('504b0304','hex')};
// The same reader also serves separate, size-restricted mentor and library uploads.
const attachmentBytes = 5 * 1024 * 1024;
export function syllabusBudget() {
  // Leave headroom for the parser, UTF-8 decoding, JSON and database copies.
  const heap = getHeapStatistics();
  return Math.floor(Math.min(process.availableMemory(), heap.heap_size_limit - heap.used_heap_size) / 12);
}
const worker = fileURLToPath(new URL('./syllabus-reader.mjs',import.meta.url));
const dependencies = fileURLToPath(new URL('../node_modules',import.meta.url));
const manifest = fileURLToPath(new URL('../package.json',import.meta.url));
let busy = false;

function readDocument(bytes,format,syllabus) {
  return new Promise((resolve,reject) => {
    const args = ['--permission','--allow-fs-read='+worker,'--allow-fs-read='+dependencies,'--allow-fs-read='+manifest,
      '--max-old-space-size=128',worker,format];
    const child = execFile(process.execPath,args,{windowsHide:true,env:{SystemRoot:process.env.SystemRoot || ''},
      timeout:15000,killSignal:'SIGKILL',maxBuffer:syllabus?Math.max(1,syllabusBudget()):24*1024*1024,encoding:'utf8'},(error,output) => {
      if (error) {
        // Valid scans may be attached with owner-supplied reading text.
        if(syllabus && format==='pdf' && error.code===3)return resolve({text:''});
        const messages = {3:'This document has no readable text. For scans, run text recognition (OCR) first.',
          5:'This document is too large to process. Upload a smaller document.'};
        return reject(new HttpError(422,messages[error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' ? 5 : error.code] || 'This document could not be read. Check that it opens without a password, or paste the syllabus text.'));
      }
      try { resolve({text:JSON.parse(output)}); }
      catch { reject(new HttpError(422,'Unable to read the document text.')); }
    });
    child.stdin.on('error',() => {}); // A rejected document can exit before the input pipe closes.
    child.stdin.end(bytes);
  });
}

export async function importSyllabus(req,keepFile=false,syllabus=false) {
  const format = types.get(req.headers['content-type']?.toLowerCase());
  check(format,'Choose a PDF, DOC or DOCX file.',415);
  const maxBytes=syllabus?syllabusBudget():attachmentBytes;
  const tooLarge=syllabus?'Insufficient memory to read this document safely. Try again later or split the file.':'Choose a file of 5 MB or less.';
  check(Number(req.headers['content-length'] || 0) <= maxBytes,tooLarge,413);
  check(!busy,'Another syllabus is being imported. Please try again shortly.',429);
  busy = true;
  try {
    const parts = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      check(size <= maxBytes && (!syllabus || size <= syllabusBudget()),tooLarge,413);
      parts.push(chunk);
    }
    const bytes = Buffer.concat(parts);
    const signature = signatures[format];
    check(bytes.subarray(0,signature.length).equals(signature),'The document contents do not match the selected file type.',415);
    const result=await readDocument(bytes,format,syllabus);
    return keepFile?{text:result.text,bytes,format}:result;
  } finally { busy = false; }
}
