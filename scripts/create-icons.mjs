import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

function chunk(type, data) {
  const tag = Buffer.from(type);
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length);
  tag.copy(result, 4);
  data.copy(result, 8);
  result.writeUInt32BE(crc32(Buffer.concat([tag, data])), result.length - 4);
  return result;
}

function pointInPolygon(x, y, vertices) {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [a, b] = vertices[i];
    const [c, d] = vertices[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) inside = !inside;
  }
  return inside;
}

for (const size of [192, 512]) {
  const stride = size * 4 + 1;
  const data = Buffer.alloc(stride * size);
  const mark = [[20,28],[34,28],[48,58],[62,28],[76,28],[48,76]];
  const star = [[48,12],[51,18],[57,21],[51,24],[48,30],[45,24],[39,21],[45,18]];
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const px = (x + .5) * 96 / size;
    const py = (y + .5) * 96 / size;
    const dx = px - Math.max(24, Math.min(72, px));
    const dy = py - Math.max(24, Math.min(72, py));
    const color = pointInPolygon(px, py, mark) ? [220,179,115,255]
      : pointInPolygon(px, py, star) ? [255,243,217,255]
        : dx * dx + dy * dy <= 23 * 23 ? [16,27,53,255] : [0,0,0,0];
    data.set(color, y * stride + 1 + 4 * x);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size);
  header.writeUInt32BE(size, 4);
  header.set([8, 6], 8);
  const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(data)), chunk('IEND', Buffer.alloc(0))]);
  writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), png);
}
