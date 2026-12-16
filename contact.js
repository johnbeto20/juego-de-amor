// Hoja de contactos del atlas final para verificación
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

async function main() {
  const atlas = JSON.parse(fs.readFileSync('sprites/atlas.json', 'utf8'));
  const img = sharp('sprites/atlas.png');
  const names = Object.keys(atlas.frames);
  const CELL = 230, COLS = 7;
  const W = COLS * CELL, H = Math.ceil(names.length / COLS) * CELL;
  const comp = [];
  for (let i = 0; i < names.length; i++) {
    const f = atlas.frames[names[i]];
    const buf = await sharp('sprites/atlas.png')
      .extract({ left: f.x, top: f.y, width: f.w, height: f.h })
      .resize({ fit: 'contain', width: CELL - 10, height: CELL - 34, background: { r: 70, g: 70, b: 70, alpha: 1 } })
      .png().toBuffer();
    const cx = (i % COLS) * CELL, cy = Math.floor(i / COLS) * CELL;
    comp.push({ input: buf, left: cx + 5, top: cy + 28 });
    comp.push({ input: await sharp(Buffer.from(`<svg width="${CELL}" height="26"><rect width="${CELL}" height="26" fill="yellow"/><text x="6" y="18" font-size="13" font-family="monospace">${names[i]}</text></svg>`)).png().toBuffer(), left: cx, top: cy });
  }
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 25, g: 25, b: 25, alpha: 1 } } })
    .composite(comp).jpeg({ quality: 82 }).toFile('sprites/contact_final.jpg');
  console.log('ok');
}
main().catch(e => { console.error(e.message); process.exit(1); });