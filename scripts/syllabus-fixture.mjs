import {zip} from '../src/exports.mjs';

// Exceeds both the old character limit and the old parser stdout buffer.
export const fullText = 'Fictional syllabus unit one. ' + 'Circles and triangles. '.repeat(12000) + 'Final exercise.';
export function longWord(text=fullText,padding=0) {
  return zip({
    '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml':' '.repeat(padding)+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+text+'</w:t></w:r></w:p></w:body></w:document>'
  });
}

export function longPdf() {
  const pages=15;
  const objects=['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count '+pages+' /Kids ['+Array.from({length:pages},(_,i)=>(4+2*i)+' 0 R').join(' ')+'] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  for(let i=1;i<=pages;i++){
    const stream='BT /F1 10 Tf 12 TL 30 780 Td\n'+'(Fictional syllabus: lines, angles and triangles.) Tj T*\n'.repeat(55)+'(Review page '+i+') Tj ET\n';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 810] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(objects.length+2)+' 0 R >>',
      '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
  }
  let pdf='%PDF-1.4\n',xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
  for(const [index,obj] of objects.entries()){
    xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
    pdf+=(index+1)+' 0 obj\n'+obj+'\nendobj\n';
  }
  return Buffer.from(pdf+xref+'trailer\n<< /Root 1 0 R /Size '+(objects.length+1)+' >>\nstartxref\n'+pdf.length+'\n%%EOF\n');
}
