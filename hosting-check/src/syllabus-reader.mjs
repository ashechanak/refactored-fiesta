import { getDocumentProxy } from 'unpdf';
import WordExtractor from 'word-extractor';
import yauzl from 'yauzl';

// The upload handler runs each parser in a short-lived, memory-limited process.
const limit = 30000;
function rejectDocument(code) { throw Object.assign(new Error(),{exitCode:code}); }

async function readPdf(bytes) {
  const pdf = await getDocumentProxy(new Uint8Array(bytes),{isEvalSupported:false,useSystemFonts:false,verbosity:0});
  try {
    if (pdf.numPages > 250) rejectDocument(5);
    const pages = [];
    let length = 0;
    for (let n=1; n<=pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const {items} = await page.getTextContent();
      const lines = items.filter(item => typeof item.str === 'string').map(item => item.str + (item.hasEOL ? '\n' : ' '));
      const text = lines.join('').trim();
      length += text.length;
      if (length > limit) rejectDocument(4);
      if (text) pages.push(text);
      page.cleanup();
    }
    return pages.join('\n\n');
  } finally { await pdf.loadingTask.destroy(); }
}

function checkWordArchive(bytes) {
  return new Promise((resolve,reject) => {
    yauzl.fromBuffer(bytes,{lazyEntries:true},(error,zip) => {
      if (error) return reject(error);
      let size = 0;
      let hasDocument = false;
      zip.on('error',reject);
      zip.on('end',() => hasDocument ? resolve() : reject(new Error('Missing document body')));
      zip.on('entry',entry => {
        size += entry.uncompressedSize;
        if (zip.entryCount > 2000 || size > 24 * 1024 * 1024 || entry.generalPurposeBitFlag & 1) {
          zip.close();
          return reject(Object.assign(new Error(),{exitCode:5}));
        }
        if (entry.fileName === 'word/document.xml') hasDocument = true;
        zip.readEntry();
      });
      zip.readEntry();
    });
  });
}

async function readWord(bytes,format) {
  if (format === 'docx') await checkWordArchive(bytes);
  const doc = await new WordExtractor().extract(bytes);
  const options = {filterUnicode:false};
  return [doc.getBody(options),doc.getFootnotes(options),doc.getEndnotes(options)].filter(value=>value.trim()).join('\n\n');
}

try {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  const format = process.argv[2];
  const result = format === 'pdf' ? await readPdf(bytes) : await readWord(bytes,format);
  const text = result.replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').trim();
  if (!text) rejectDocument(3);
  if (text.length > limit) rejectDocument(4);
  process.stdout.write(JSON.stringify(text));
} catch (error) { process.exitCode = error.exitCode || 2; }
