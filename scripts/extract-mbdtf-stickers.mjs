import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const sourcePath = process.argv[2];
if (!sourcePath) {
  console.error('Usage: node scripts/extract-mbdtf-stickers.mjs <cover-image> [output-directory]');
  process.exit(1);
}

const outputDirectory = path.resolve(process.argv[3] ?? 'public/stickers/mbdtf');
const padding = 12;
const outputScale = 3;
const stickers = [
  { id: 'runaway-lettering', name: 'Runaway', category: 'Lettering', box: [12, 64, 141, 81], keepPolygon: [[8, 65], [148, 103], [140, 144], [6, 107]] },
  { id: 'pianist-on-piano-upper', name: 'Pianist on piano', category: 'Illustration', box: [112, 15, 165, 270], exclude: [[112, 60, 37, 105], [248, 164, 29, 120]] },
  { id: 'upper-left-double-slash', name: 'Double slash', category: 'Accent', box: [34, 7, 31, 38] },
  { id: 'upper-left-dash-lines', name: 'Dash lines', category: 'Accent', box: [97, 46, 51, 27] },
  { id: 'runaway-speed-lines', name: 'Runaway speed lines', category: 'Accent', box: [17, 122, 84, 40], exclude: [[89, 122, 13, 14]] },
  { id: 'left-side-slashes', name: 'Left-side slashes', category: 'Accent', box: [12, 177, 75, 94] },
  { id: 'lightning-bolt-left', name: 'Lightning bolt', category: 'Illustration', box: [322, 36, 42, 108] },
  { id: 'dark-fantasy-lettering', name: 'Dark Fantasy', category: 'Lettering', box: [368, 14, 220, 58] },
  { id: 'cloud', name: 'Cloud', category: 'Illustration', box: [380, 74, 131, 78] },
  { id: 'lightning-bolt-upper', name: 'Lightning bolt', category: 'Illustration', box: [589, 2, 62, 96] },
  { id: 'gorgeous-lettering', name: 'Gorgeous', category: 'Lettering', box: [675, 52, 176, 36] },
  { id: 'crowned-bottle', name: 'Crowned bottle', category: 'Illustration', box: [720, 78, 110, 111], keepPolygon: [[727, 111], [736, 89], [748, 82], [764, 87], [780, 99], [789, 112], [798, 130], [807, 146], [813, 158], [811, 170], [800, 180], [786, 185], [769, 176], [752, 161], [739, 143], [731, 127]], exclude: [[762, 77, 24, 7]] },
  { id: 'dagger-with-motion-lines', name: 'Dagger with motion lines', category: 'Illustration', box: [798, 32, 146, 72], exclude: [[798, 52, 30, 27], [798, 78, 22, 29], [834, 28, 36, 30]] },
  { id: 'x-mark-upper-middle', name: 'X mark', category: 'Accent', box: [693, 19, 31, 31] },
  { id: 'x-mark-upper-right', name: 'X mark', category: 'Accent', box: [835, 20, 31, 38] },
  { id: 'x-mark-far-right', name: 'X mark', category: 'Accent', box: [945, 87, 26, 32] },
  { id: 'x-mark-right-middle', name: 'X mark', category: 'Accent', box: [954, 179, 27, 30] },
  { id: 'hell-of-a-life-lettering', name: 'Hell of a Life', category: 'Lettering', box: [248, 164, 191, 124] },
  { id: 'flames', name: 'Flames', category: 'Illustration', box: [447, 145, 133, 163], exclude: [[566, 145, 18, 45]] },
  { id: 'american-flag', name: 'American flag', category: 'Illustration', box: [603, 183, 184, 121] },
  { id: 'power-lettering', name: 'Power', category: 'Lettering', box: [790, 110, 173, 125], keepPolygon: [[796, 183], [920, 111], [945, 112], [963, 135], [958, 171], [824, 232], [805, 225], [796, 204]], exclude: [[790, 188, 9, 44]] },
  { id: 'chain-and-pendant', name: 'Chain and pendant', category: 'Illustration', box: [772, 193, 198, 239], keepPolygon: [[814, 298], [828, 276], [850, 252], [870, 220], [900, 194], [935, 193], [960, 208], [951, 241], [927, 275], [899, 312], [873, 337], [879, 382], [863, 416], [839, 430], [805, 425], [777, 400], [773, 365], [780, 327]], exclude: [[800, 257, 27, 29], [883, 325, 27, 28], [877, 392, 31, 37]] },
  { id: 'x-mark-right-of-pendant', name: 'X mark', category: 'Accent', box: [883, 325, 27, 28] },
  { id: 'necklace-side-curl', name: 'Small curl', category: 'Accent', box: [877, 392, 31, 37] },
  { id: 'x-mark-below-power', name: 'X mark', category: 'Accent', box: [800, 257, 27, 29] },
  { id: 'star-large-left', name: 'Large star', category: 'Accent', box: [17, 296, 49, 55] },
  { id: 'all-of-the-lights-lettering', name: 'All of the Lights', category: 'Lettering', box: [45, 298, 194, 107], keepPolygons: [[[45, 298], [198, 298], [198, 344], [45, 344]], [[45, 347], [239, 347], [239, 401], [45, 401]]], exclude: [[45, 298, 49, 50]] },
  { id: 'star-large-right', name: 'Large star', category: 'Accent', box: [230, 276, 65, 63] },
  { id: 'small-star-above-lights', name: 'Small star', category: 'Accent', box: [184, 277, 25, 31] },
  { id: 'small-star-below-lights', name: 'Small star', category: 'Accent', box: [263, 336, 27, 38] },
  { id: 'spotlight', name: 'Spotlight', category: 'Illustration', box: [37, 414, 223, 119] },
  { id: 'small-star-near-spotlight', name: 'Small star', category: 'Accent', box: [23, 398, 25, 31] },
  { id: 'survive-in-america-lettering', name: 'Who Will Survive in America', category: 'Lettering', box: [42, 558, 197, 130], exclude: [[185, 553, 55, 68], [211, 636, 33, 50], [205, 657, 35, 34], [185, 680, 55, 40]] },
  { id: 'survival-zigzag-left', name: 'Zigzag', category: 'Accent', box: [17, 528, 29, 133] },
  { id: 'survival-zigzag-right', name: 'Zigzag', category: 'Accent', box: [247, 536, 44, 117] },
  { id: 'lower-left-loop', name: 'Lower-left looping line', category: 'Accent', box: [13, 695, 72, 309], exclude: [[60, 913, 20, 55]] },
  { id: 'so-appalled-lettering', name: 'So Appalled', category: 'Lettering', box: [36, 770, 166, 228], keepPolygon: [[38, 955], [148, 772], [192, 787], [86, 970]] },
  { id: 'pianist-at-piano-lower', name: 'Pianist at piano', category: 'Illustration', box: [183, 784, 119, 233] },
  { id: 'devil-head', name: 'Devil head', category: 'Illustration', box: [346, 738, 49, 64] },
  { id: 'devil-in-a-new-dress-lettering', name: 'Devil in a New Dress', category: 'Lettering', box: [395, 755, 225, 88] },
  { id: 'dress', name: 'Dress', category: 'Illustration', box: [335, 802, 64, 90] },
  { id: 'monster-ornamental-wave', name: 'Monster ornamental wave', category: 'Accent', box: [742, 722, 192, 71], keepPolygon: [[743, 735], [755, 728], [775, 729], [799, 745], [822, 761], [842, 769], [861, 762], [879, 745], [900, 734], [920, 731], [933, 738], [932, 752], [918, 763], [899, 771], [880, 781], [858, 789], [835, 786], [813, 775], [794, 763], [774, 752], [755, 749]] },
  { id: 'monster-lettering', name: 'Monster', category: 'Lettering', box: [642, 764, 224, 92], keepPolygon: [[647, 771], [666, 764], [866, 797], [864, 849], [644, 831]], exclude: [[646, 837, 30, 18]] },
  { id: 'monster-character', name: 'Monster character', category: 'Illustration', box: [618, 831, 151, 168] },
  { id: 'mbdtf-lettering', name: 'MBDTF', category: 'Lettering', box: [309, 864, 320, 155] },
  { id: 'lost-in-the-world-lettering', name: 'Lost in the World', category: 'Lettering', box: [720, 430, 204, 94] },
  { id: 'globe', name: 'Globe', category: 'Illustration', box: [718, 512, 207, 204], keepCircle: { x: 821, y: 612, r: 96 } },
  { id: 'heart', name: 'Heart', category: 'Accent', box: [907, 583, 74, 48] },
  { id: 'blame-game-lettering', name: 'Blame Game', category: 'Lettering', box: [977, 571, 47, 193] },
  { id: 'ornate-medallion', name: 'Ornate medallion', category: 'Illustration', box: [912, 368, 66, 111] },
  { id: 'upper-right-question-curl', name: 'Question curl', category: 'Accent', box: [964, 295, 41, 66] },
  { id: 'right-side-curl-upper', name: 'Right-side curl', category: 'Accent', box: [735, 325, 36, 46], exclude: [[766, 357, 8, 14]] },
  { id: 'right-side-curl-lower', name: 'Right-side curl', category: 'Accent', box: [736, 371, 31, 49] },
  { id: 'right-of-medallion-curl', name: 'Right-side curl', category: 'Accent', box: [947, 360, 49, 61] },
  { id: 'between-title-and-globe-curl', name: 'Right-side curl', category: 'Accent', box: [918, 516, 36, 40] },
  { id: 'x-mark-globe-side', name: 'X mark', category: 'Accent', box: [917, 659, 34, 34] },
  { id: 'small-curl-below-globe', name: 'Small curl', category: 'Accent', box: [797, 704, 40, 34] },
  { id: 'bottom-right-zigzag', name: 'Bottom-right zigzag', category: 'Accent', box: [830, 814, 128, 103], keepPolygon: [[842, 890], [837, 868], [850, 850], [867, 850], [880, 839], [896, 839], [909, 826], [926, 817], [947, 816], [948, 838], [929, 856], [910, 863], [893, 876], [874, 888], [858, 900]] },
  { id: 'x-mark-near-bottom-center', name: 'X mark', category: 'Accent', box: [879, 786, 25, 29] },
  { id: 'x-mark-above-bottom-decor', name: 'X mark', category: 'Accent', box: [861, 714, 31, 31] },
  { id: 'x-mark-below-monster', name: 'X mark', category: 'Accent', box: [913, 782, 31, 31] },
  { id: 'x-mark-far-right-lower', name: 'X mark', category: 'Accent', box: [987, 789, 31, 31] },
  { id: 'x-mark-lower-right', name: 'X mark', category: 'Accent', box: [963, 850, 34, 36] },
  { id: 'double-leaf-lower-right', name: 'Double leaf mark', category: 'Accent', box: [914, 725, 63, 56], keepPolygon: [[914, 743], [921, 734], [941, 725], [962, 727], [976, 735], [970, 753], [954, 771], [937, 780], [918, 768]], exclude: [[933, 719, 42, 8]] },
];

const clamp = value => Math.max(0, Math.min(1, value));
const { data: source, info } = await sharp(sourcePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
if (info.width !== 1024 || info.height !== 1024) {
  console.warn(`Source is ${info.width}x${info.height}; sticker regions are mapped for the supplied 1024x1024 reference.`);
}

for (let y = 0; y < info.height; y++) {
  for (let x = 0; x < info.width; x++) {
    const index = (y * info.width + x) * 4;
    const r = source[index], g = source[index + 1], b = source[index + 2];
    const inCenterArtwork = x >= 299 && x <= 721 && y >= 299 && y <= 721;
    const inAdvisory = x >= 860 && x <= 1003 && y >= 913 && y <= 1002;
    if (inCenterArtwork || inAdvisory) {
      source[index + 3] = 0;
      continue;
    }

    const greenRatio = g / Math.max(r, 1);
    const greenBlueDistance = g - b;
    const redGreenDistance = r - g;
    const alpha = Math.min(
      clamp((greenRatio - 0.2) / 0.38),
      clamp((greenBlueDistance - 8) / 65),
      clamp((155 - redGreenDistance) / 45)
    );
    source[index + 3] = Math.round(source[index + 3] * alpha);
  }
}

await fs.mkdir(outputDirectory, { recursive: true });
const manifest = [];
const composites = [];
const cellWidth = 260, cellHeight = 210, columns = 4;

const expectedPngs = new Set([...stickers.map(sticker => `${sticker.id}.png`), 'contact-sheet.png']);
for (const entry of await fs.readdir(outputDirectory, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.toLowerCase().endsWith('.png') && !expectedPngs.has(entry.name)) {
    await fs.unlink(path.join(outputDirectory, entry.name));
  }
}

function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    const crosses = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / ((yj - yi) || Number.EPSILON) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

for (let index = 0; index < stickers.length; index++) {
  const sticker = stickers[index];
  const [left, top, width, height] = sticker.box;
  const cropped = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const globalX = left + x, globalY = top + y;
    const sourceIndex = (globalY * info.width + globalX) * 4;
    const targetIndex = (y * width + x) * 4;
    let alpha = source[sourceIndex + 3];
    if (sticker.exclude?.some(([ex, ey, ew, eh]) => globalX >= ex && globalX < ex + ew && globalY >= ey && globalY < ey + eh)) alpha = 0;
    if (sticker.keepPolygon && !pointInPolygon(globalX, globalY, sticker.keepPolygon)) alpha = 0;
    if (sticker.keepPolygons && !sticker.keepPolygons.some(polygon => pointInPolygon(globalX, globalY, polygon))) alpha = 0;
    if (sticker.keepCircle) {
      const { x: cx, y: cy, r } = sticker.keepCircle;
      if ((globalX - cx) ** 2 + (globalY - cy) ** 2 > r ** 2) alpha = 0;
    }
    for (let channel = 0; channel < 3; channel++) cropped[targetIndex + channel] = source[sourceIndex + channel];
    cropped[targetIndex + 3] = alpha;
  }

  if (sticker.id === 'all-of-the-lights-lettering') {
    const replacementLetter = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g fill="none" stroke="#F5A34A" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 42 C21 32 25 16 28 8 C29 5 31 5 32 9 L44 42"/><path d="M22 28 Q31 26 39 28"/></g></svg>`);
    const redrawn = await sharp(cropped, { raw: { width, height, channels: 4 } })
      .composite([{ input: replacementLetter, left: 0, top: 0 }])
      .raw()
      .toBuffer();
    redrawn.copy(cropped);
  }

  let minX = width, minY = height, maxX = -1, maxY = -1, visiblePixels = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const alpha = cropped[(y * width + x) * 4 + 3];
    if (alpha > 20) {
      visiblePixels++;
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
  }
  if (maxX < 0) throw new Error(`No source-colored doodle found for ${sticker.id}. Check its crop.`);

  const trimmedWidth = maxX - minX + 1, trimmedHeight = maxY - minY + 1;
  const trimmed = Buffer.alloc(trimmedWidth * trimmedHeight * 4);
  for (let y = 0; y < trimmedHeight; y++) {
    const from = ((minY + y) * width + minX) * 4;
    cropped.copy(trimmed, y * trimmedWidth * 4, from, from + trimmedWidth * 4);
  }
  const upscaled = await sharp(trimmed, { raw: { width: trimmedWidth, height: trimmedHeight, channels: 4 } })
    .resize({ width: trimmedWidth * outputScale, height: trimmedHeight * outputScale, fit: 'fill', kernel: 'lanczos3' })
    .sharpen({ sigma: 0.55, m1: 0.35, m2: 0.55, x1: 2, y2: 10, y3: 20 })
    .png()
    .toBuffer();
  const png = await sharp({
    create: {
      width: (trimmedWidth + padding * 2) * outputScale,
      height: (trimmedHeight + padding * 2) * outputScale,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  }).composite([{ input: upscaled, left: padding * outputScale, top: padding * outputScale }]).png().toBuffer();
  const file = `${sticker.id}.png`;
  const fullPath = path.join(outputDirectory, file);
  await fs.writeFile(fullPath, png);
  const metadata = await sharp(png).metadata();
  manifest.push({
    id: sticker.id,
    name: sticker.name,
    category: sticker.category,
    src: `/stickers/mbdtf/${file}`,
    width: metadata.width,
    height: metadata.height,
    visiblePixels
  });

  const row = Math.floor(index / columns), column = index % columns;
  const thumb = await sharp(png).resize(216, 150, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const x = column * cellWidth + Math.round((cellWidth - 216) / 2);
  const y = row * cellHeight + 10;
  composites.push({ input: thumb, left: x, top: y });
}

await fs.writeFile(path.join(outputDirectory, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
const rows = Math.ceil(stickers.length / columns);
const sheetWidth = columns * cellWidth, sheetHeight = rows * cellHeight;
const backgroundSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetWidth}" height="${sheetHeight}"><rect width="100%" height="100%" fill="#21191f"/>${stickers.map((sticker, index) => {
  const x = Math.floor(index / columns) >= 0 ? (index % columns) * cellWidth : 0;
  const y = Math.floor(index / columns) * cellHeight;
  const safeName = sticker.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<rect x="${x + 5}" y="${y + 5}" width="${cellWidth - 10}" height="${cellHeight - 10}" rx="8" fill="#2b2229" stroke="#62503c"/><text x="${x + 14}" y="${y + cellHeight - 18}" fill="#f2e4bd" font-family="Arial,sans-serif" font-size="13">${safeName}</text>`;
}).join('')}</svg>`;
const sheet = await sharp(Buffer.from(backgroundSvg)).composite(composites).png().toBuffer();
await fs.writeFile(path.join(outputDirectory, 'contact-sheet.png'), sheet);
console.log(`Wrote ${manifest.length} transparent stickers to ${outputDirectory}`);
