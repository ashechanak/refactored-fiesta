import { crc32 } from 'node:zlib';

const xml = value => String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/[<>&"']/g, part => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
})[part]);

export function csv(headers, rows) {
  const safe = value => {
    let text = String(value ?? '');
    if (typeof value === 'string' && /^[\s\uFEFF]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return '\ufeff' + [headers, ...rows].map(row => row.map(safe).join(',')).join('\r\n') + '\r\n';
}

export function zip(files) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [filename, content] of Object.entries(files)) {
    const name = Buffer.from(filename);
    const body = Buffer.from(content);
    const checksum = crc32(body);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(33, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(body.length, 22);
    local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50);
    entry.writeUInt16LE(20, 4);
    local.copy(entry, 6, 4, 28);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, name, body);
    central.push(entry, name);
    offset += local.length + name.length + body.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const sheetNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNs = 'http://schemas.openxmlformats.org/package/2006';
const column = index => String.fromCharCode(65 + index);

function worksheet(headers, rows) {
  const data = [headers, ...rows].map((row, index) => {
    const cells = row.map((value, cellIndex) => {
      const reference = column(cellIndex) + (index + 1);
      if (typeof value === 'number') return `<c r="${reference}"><v>${value}</v></c>`;
      return `<c r="${reference}" t="inlineStr"${index ? '' : ' s="1"'}><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
    }).join('');
    return `<row r="${index + 1}">${cells}</row>`;
  }).join('');
  const widths = headers.map((header, index) => {
    const max = rows.reduce((result, row) => Math.max(result, String(row[index] ?? '').length), header.length);
    return `<col min="${index + 1}" max="${index + 1}" width="${Math.min(54, Math.max(13, max + 3))}" customWidth="1"/>`;
  }).join('');
  return `<worksheet xmlns="${sheetNs}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${column(headers.length - 1)}${rows.length + 1}"/></worksheet>`;
}

export function xlsx(headers,rows) {
  return workbook([{name:'Register',headers,rows}]);
}

export function workbook(sheets) {
  const files={};
  let overrides='',names='',links='';
  for (const [i,sheet] of sheets.entries()) {
    const id=i+1,path='worksheets/sheet'+id+'.xml';
    files['xl/'+path]=worksheet(sheet.headers,sheet.rows);
    overrides+='<Override PartName="/xl/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    names+='<sheet name="'+xml(sheet.name)+'" sheetId="'+id+'" r:id="rId'+id+'"/>';
    links+='<Relationship Id="rId'+id+'" Type="'+relNs+'/worksheet" Target="'+path+'"/>';
  }
  return zip({
    ...files,
    '[Content_Types].xml': `<Types xmlns="${packageNs}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${packageNs}/relationships"><Relationship Id="rId1" Type="${relNs}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${sheetNs}" xmlns:r="${relNs}"><sheets>${names}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageNs}/relationships">${links}<Relationship Id="styles" Type="${relNs}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<styleSheet xmlns="${sheetNs}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF222E49"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  });
}

const icsText = value => String(value ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, part => '\\' + part);
function fold(line) {
  const parts = [];
  let segment = '';
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 75) {
      parts.push(segment);
      segment = ' ';
      bytes = 1;
    }
    segment += char;
    bytes += size;
  }
  return [...parts, segment].join('\r\n');
}

function utcTime(day, time, zone) {
  const guessed = Date.parse(`${day}T${time}:00Z`);
  const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  let actual = guessed;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const local = Object.fromEntries(formatter.formatToParts(actual).map(({ type, value }) => [type, value]));
    const offset = Date.parse(`${local.year}-${local.month}-${local.day}T${local.hour}:${local.minute}:00Z`) - actual;
    actual = guessed - offset;
  }
  return new Date(actual).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

export function ics(sessions, zone) {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aptilore//Timetable//EN', 'CALSCALE:GREGORIAN',
    ...sessions.map(row => ['BEGIN:VEVENT', `UID:${row.id}@aptilore.com`, `DTSTAMP:${stamp}`,
      `DTSTART:${utcTime(row.date, row.starts, zone)}`, `DTEND:${utcTime(row.date, row.ends, zone)}`,
      `SUMMARY:${icsText(row.batch + (row.label ? ' – ' + row.label : ''))}`, `LOCATION:${icsText(row.room)}`,
      `STATUS:${row.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT'].map(fold).join('\r\n')),
    'END:VCALENDAR', ''].join('\r\n');
}
