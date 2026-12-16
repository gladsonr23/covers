import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const brandDir = path.join(root, 'public', 'brand');
const previewsDir = path.join(brandDir, 'previews');
const fontDir = path.join(root, 'node_modules', '@fontsource', 'inter', 'files');
const semibold = opentype.parse(fs.readFileSync(path.join(fontDir, 'inter-latin-600-normal.woff')));
const medium = opentype.parse(fs.readFileSync(path.join(fontDir, 'inter-latin-500-normal.woff')));

const colors = {
  darkBackground: '#0C0B0A',
  lightBackground: '#F2E4BD',
  paper: '#F2E4BD',
  ink: '#1B0F1C',
  tomato: '#E1342A',
  darkPaper: '#EFE9E2',
  amber: '#F2A65A',
};
const palettes = {
  dark: {
    background: colors.darkBackground,
    text: colors.darkPaper,
    stem: colors.darkPaper,
    record: colors.darkPaper,
    groove: colors.darkBackground,
    highlight: colors.darkBackground,
    label: colors.amber,
    spindle: colors.darkBackground,
  },
  light: {
    background: colors.lightBackground,
    text: colors.ink,
    stem: colors.ink,
    record: colors.ink,
    groove: colors.lightBackground,
    highlight: colors.lightBackground,
    label: colors.tomato,
    spindle: colors.lightBackground,
  },
};

const geometry = {
  stemX: 14,
  stemY: 26,
  stemWidth: 11,
  stemHeight: 70,
  stemRadius: 5.5,
  ringX: 44,
  ringY: 48,
  recordRadius: 22,
  grooveRadii: [18.5, 15.5, 12.5],
  labelRadius: 8,
  spindleRadius: 1.8,
};

fs.mkdirSync(brandDir, { recursive: true });
fs.mkdirSync(previewsDir, { recursive: true });

function outlinedText(font, value, x, baseline, size, letterSpacing, fill) {
  const glyphs = font.stringToGlyphs(value);
  const scale = size / font.unitsPerEm;
  let cursor = x;
  const paths = glyphs.map((glyph, index) => {
    const next = glyphs[index + 1];
    const data = glyph.getPath(cursor, baseline, size).toPathData(3);
    cursor += glyph.advanceWidth * scale;
    if (next) cursor += (font.getKerningValue(glyph, next) ?? 0) * scale + letterSpacing;
    return `<path d="${data}" fill="${fill}"/>`;
  });
  return { markup: paths.join(''), width: cursor - x };
}

function pMarkMarkup(palette) {
  const grooves = geometry.grooveRadii
    .map(radius => `<circle cx="${geometry.ringX}" cy="${geometry.ringY}" r="${radius}"/>`)
    .join('');
  return `<rect x="${geometry.stemX}" y="${geometry.stemY}" width="${geometry.stemWidth}" height="${geometry.stemHeight}" rx="${geometry.stemRadius}" fill="${palette.stem}"/>
    <circle cx="${geometry.ringX}" cy="${geometry.ringY}" r="${geometry.recordRadius}" fill="${palette.record}"/>
    <g fill="none" stroke="${palette.groove}" stroke-opacity="0.55" stroke-width="0.9">${grooves}</g>
    <path d="M34.6 44.58 L25.21 41.16 A20 20 0 0 1 29.86 33.86 L36.93 40.93 A10 10 0 0 0 34.6 44.58 Z" fill="${palette.highlight}" fill-opacity="0.3"/>
    <path d="M53.4 51.42 L62.79 54.84 A20 20 0 0 1 58.14 62.14 L51.07 55.07 A10 10 0 0 0 53.4 51.42 Z" fill="${palette.highlight}" fill-opacity="0.3"/>
    <circle cx="${geometry.ringX}" cy="${geometry.ringY}" r="${geometry.labelRadius}" fill="${palette.label}"/>
    <circle cx="${geometry.ringX}" cy="${geometry.ringY}" r="${geometry.spindleRadius}" fill="${palette.spindle}"/>`;
}

function lockupContents(palette) {
  const text = outlinedText(semibold, 'ressed', 74, 70, 80, -3, palette.text);
  return `${pMarkMarkup(palette)}${text.markup}`;
}

function lockupSvg(palette) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="110" viewBox="0 0 340 110" role="img" aria-label="Pressed">${lockupContents(palette)}</svg>`;
}

function markSvg(palette) {
  const markup = pMarkMarkup(palette);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="61" height="82" viewBox="10 20 61 82" role="img" aria-label="Pressed p mark">${markup}</svg>`;
}

function faviconSvg(theme) {
  const background = theme === 'dark' ? colors.darkBackground : colors.lightBackground;
  const stem = theme === 'dark' ? colors.darkPaper : colors.ink;
  const record = theme === 'dark' ? colors.darkPaper : colors.ink;
  const groove = theme === 'dark' ? colors.darkBackground : colors.lightBackground;
  const label = theme === 'dark' ? colors.amber : colors.tomato;
  const spindle = theme === 'dark' ? colors.darkBackground : colors.lightBackground;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" role="img" aria-label="Pressed vinyl p icon">
    <rect width="64" height="64" rx="14" fill="${background}"/>
    <rect x="12" y="14" width="10" height="40" rx="5" fill="${stem}"/>
    <circle cx="35" cy="29" r="17" fill="${record}"/>
    <circle cx="35" cy="29" r="12.5" fill="none" stroke="${groove}" stroke-opacity="0.55" stroke-width="1.4"/>
    <circle cx="35" cy="29" r="7" fill="${label}"/>
    <circle cx="35" cy="29" r="1.8" fill="${spindle}"/>
  </svg>`;
}

function appIconSvg(size) {
  const markHeight = size * 0.8;
  const markWidth = markHeight * (61 / 82);
  const x = (size - markWidth) / 2;
  const y = (size - markHeight) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="100%" height="100%" fill="${colors.darkBackground}"/><svg x="${x}" y="${y}" width="${markWidth}" height="${markHeight}" viewBox="10 20 61 82" preserveAspectRatio="xMidYMid meet">${pMarkMarkup(palettes.dark)}</svg></svg>`;
}

function ogImageSvg() {
  const scale = 600 / 340;
  const logoX = (1200 - 600) / 2;
  const logoY = 175;
  const tagline = 'Press your own.';
  const taglineSize = 36;
  const taglineWidth = medium.getAdvanceWidth(tagline, taglineSize, { kerning: true });
  const taglineX = (1200 - taglineWidth) / 2;
  const taglinePaths = outlinedText(medium, tagline, taglineX, 448, taglineSize, 0, colors.paper);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="${colors.darkBackground}"/><g transform="translate(${logoX} ${logoY}) scale(${scale})">${lockupContents(palettes.dark)}</g>${taglinePaths.markup}</svg>`;
}

async function writePng(filePath, svg, background) {
  await sharp(Buffer.from(svg)).flatten({ background }).png({ compressionLevel: 9 }).toFile(filePath);
}

async function writePreviews() {
  for (const size of [16, 32, 128]) {
    for (const [theme, background, palette] of [
      ['dark', colors.darkBackground, palettes.dark],
      ['light', colors.lightBackground, palettes.light],
    ]) {
      const lockup = lockupSvg(palette);
      const lockupWidth = Math.round(size * 340 / 110);
      await sharp(Buffer.from(lockup)).resize(lockupWidth, size).flatten({ background }).png({ compressionLevel: 9 })
        .toFile(path.join(previewsDir, `lockup-${size}-${theme}.png`));

      const markHeight = size * 0.8;
      const markWidth = size;
      const mark = markSvg(palette);
      const x = Math.round((size - markHeight * 61 / 82) / 2);
      const y = Math.round((size - markHeight) / 2);
      const markLayer = await sharp(Buffer.from(mark)).resize(Math.round(markHeight * 61 / 82), Math.round(markHeight)).png().toBuffer();
      await sharp({ create: { width: size, height: size, channels: 3, background } })
        .composite([{ input: markLayer, left: x, top: y }]).png({ compressionLevel: 9 })
        .toFile(path.join(previewsDir, `mark-${size}-${theme}.png`));
    }
  }
}

await fs.promises.writeFile(path.join(brandDir, 'logo-wordmark-dark.svg'), lockupSvg(palettes.dark));
await fs.promises.writeFile(path.join(brandDir, 'logo-wordmark-light.svg'), lockupSvg(palettes.light));
await fs.promises.writeFile(path.join(brandDir, 'logo-mark.svg'), markSvg(palettes.dark));
await fs.promises.writeFile(path.join(brandDir, 'favicon-dark.svg'), faviconSvg('dark'));
await fs.promises.writeFile(path.join(brandDir, 'favicon-light.svg'), faviconSvg('light'));
await fs.promises.writeFile(path.join(brandDir, 'favicon.svg'), faviconSvg('dark'));
await writePng(path.join(brandDir, 'apple-touch-icon.png'), appIconSvg(180), colors.darkBackground);
await writePng(path.join(brandDir, 'icon-192.png'), appIconSvg(192), colors.darkBackground);
await writePng(path.join(brandDir, 'icon-512.png'), appIconSvg(512), colors.darkBackground);
await writePng(path.join(brandDir, 'og-image.png'), ogImageSvg(), colors.darkBackground);
await writePreviews();

const xHeight = semibold.tables.os2.sxHeight;
const xHeightTop = 70 - (xHeight / semibold.unitsPerEm) * 80;
console.log(`Generated the vinyl-record Pressed logo. Inter 600 x-height top is ${xHeightTop.toFixed(2)}.`);
