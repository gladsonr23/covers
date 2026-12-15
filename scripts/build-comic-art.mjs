import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'public', 'brand', 'comic-city.svg');

function mulberry32(seed) {
  return () => {
    let value = seed += 0x6d2b79f5;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

const random = mulberry32(0x50524553);
const speckles = Array.from({ length: 74 }, () => {
  const x = (random() * 1200).toFixed(1);
  const y = (random() * 218).toFixed(1);
  const radius = (0.6 + random() * 1.8).toFixed(1);
  const tone = random() > 0.55 ? '#8CCBD8' : '#1B0F1C';
  const opacity = (0.12 + random() * 0.2).toFixed(2);
  return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${tone}" opacity="${opacity}"/>`;
}).join('');

const buildings = [];
let x = -12;
while (x < 1212) {
  const width = 42 + Math.floor(random() * 48);
  const height = 68 + Math.floor(random() * 108);
  const top = 220 - height;
  buildings.push(`<path d="M${x} ${top + 8}V${top}h${Math.round(width * 0.28)}v${-Math.round(height * 0.05)}h${Math.round(width * 0.18)}v${Math.round(height * 0.05)}h${Math.round(width * 0.54)}v${height - 8}z" fill="#2B1D14"/>`);

  const columns = Math.max(2, Math.floor((width - 14) / 13));
  const rows = Math.max(2, Math.floor((height - 19) / 17));
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (random() < 0.44) continue;
      const wx = x + 7 + column * 13;
      const wy = top + 12 + row * 17;
      const lit = random() > 0.42;
      const fill = lit ? '#F5CF1C' : '#1B0F1C';
      const opacity = lit ? (0.7 + random() * 0.3).toFixed(2) : '0.8';
      buildings.push(`<rect x="${wx}" y="${wy}" width="5" height="8" fill="${fill}" opacity="${opacity}"/>`);
    }
  }

  if (random() > 0.76) {
    const antennaX = x + Math.round(width * 0.64);
    buildings.push(`<path d="M${antennaX} ${top}v-12m-4 5h8" stroke="#2B1D14" stroke-width="2"/>`);
  }
  x += width + 3 + Math.floor(random() * 9);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="240" viewBox="0 0 1200 240" role="img" aria-label="A small vintage comic city skyline">
<rect width="1200" height="240" fill="#2A7BA3"/>
<g>${speckles}</g>
<g fill="none" stroke="#8CCBD8" stroke-width="1" opacity="0.14"><path d="M21 40h138m62 11h93m112-24h90m58 45h119m75-38h94m74 56h80m58-42h91M47 139h77m174-25h120m95 59h115m84-39h84m77 53h126"/></g>
<g>${buildings.join('')}</g>
<path d="M0 221h1200" stroke="#1B0F1C" stroke-width="3"/>
<rect y="226" width="1200" height="14" fill="#F5CF1C"/>
</svg>`;

await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, svg);
console.log(`Generated deterministic comic skyline at ${path.relative(root, output)}.`);
