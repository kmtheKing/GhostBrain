import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
// Small uncompressed ZIP writer: generated documents are genuine OOXML fixtures.
function zip(entries) {
  const parts = [], directory = [];
  let offset = 0;
  for (const [name, value] of Object.entries(entries)) {
    const filename = Buffer.from(name), data = Buffer.from(value), crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(filename.length, 26);
    parts.push(local, filename, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(filename.length, 28); central.writeUInt32LE(offset, 42);
    directory.push(central, filename); offset += local.length + filename.length + data.length;
  }
  const central = Buffer.concat(directory), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(Object.keys(entries).length, 8); end.writeUInt16LE(Object.keys(entries).length, 10); end.writeUInt32LE(central.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, central, end]);
}
function pdf(text) {
  const stream = `BT /F1 12 Tf 72 720 Td (${text.replace(/[()\\]/g, '\\$&')}) Tj ET`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`];
  let result = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((obj, i) => { offsets.push(Buffer.byteLength(result)); result += `${i + 1} 0 obj\n${obj}\nendobj\n`; });
  const xref = Buffer.byteLength(result);
  result += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(result);
}
export function createFixtures(root, repo) {
  fs.mkdirSync(root, { recursive: true });
  const files = {
    'Policy_A.md': '# Policy A\n\nPolicy A notice period is exactly 37 calendar days. Policy A approval code is BLUE-ORCHID-72.\n',
    'Distractor.md': '# Garden\n\nThe garden contains lavender and rosemary. This document does not describe employment policies.\n',
  };
  files['Sized.md'] = '# Size Fixture\n\n'.padEnd(4301, 'x');
  const prefix = 'Truncation probe policy: '.padEnd(900, 'padding ');
  files['LongPolicy.md'] = (prefix + 'The zephyr clearance code is AMBER-KITE-93. ').padEnd(1500, 'z');
  const docText = 'Expense reimbursement ceiling is exactly 823 dollars.';
  const document = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${docText}</w:t></w:r></w:p></w:body></w:document>`;
  files['Expense.docx'] = zip({ '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>', '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>', 'word/document.xml': document, 'padding.txt': 'p'.repeat(17000) });
  files['Travel.pdf'] = pdf('Travel advance limit is exactly 619 dollars.');
  const require = createRequire(path.join(repo, 'apps/desktop/package.json'));
  const xlsx = require('xlsx'), wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet([['Item', 'Days'], ['Annual leave entitlement', 29]]), 'Benefits');
  files['Benefits.xlsx'] = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const manifest = Object.entries(files).map(([name, content]) => {
    const target = path.join(root, name); fs.writeFileSync(target, content);
    return { name, bytes: fs.statSync(target).size };
  });
  return { manifest, truncation: { fact: 'AMBER-KITE-93', factOffset: files['LongPolicy.md'].indexOf('The zephyr'), chars: files['LongPolicy.md'].length } };
}
