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
  darkBackground: '#0B0806',
  lightBackground: '#F1E4C3',
  bone: '#F1E4C3',
  ink: '#0B0806',
  ruby: '#B3122B',
};
const palettes = {
  dark: { background: colors.darkBackground, text: colors.bone, stem: colors.bone, ring: 'url(#metallic-gold)', dot: colors.ruby },
  light: { background: colors.lightBackground, text: colors.ink, stem: colors.ink, ring: 'url(#metallic-gold)', dot: colors.ruby },
};
const goldDefinition = '<linearGradient id="metallic-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7A5A12"/><stop offset="24%" stop-color="#D9B650"/><stop offset="48%" stop-color="#FFF1B8"/><stop offset="72%" stop-color="#B8902A"/><stop offset="100%" stop-color="#6B4E0E"/></linearGradient>';

const geometry = {
  stemX: 14,
  stemY: 26,
  stemWidth: 11,
  stemHeight: 70,
  stemRadius: 5.5,
  ringX: 44,
  ringY: 48,
  ringRadius: 16.5,
  ringStroke: 11,
  dotRadius: 3.5,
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

function pMarkMarkup(palette, { dot = true, ringStroke = geometry.ringStroke, stemWidth = geometry.stemWidth } = {}) {
  const stemX = geometry.stemX + geometry.stemWidth - stemWidth;
  const stemRadius = stemWidth / 2;
  return `<rect x="${stemX}" y="${geometry.stemY}" width="${stemWidth}" height="${geometry.stemHeight}" rx="${stemRadius}" fill="${palette.stem}"/>
    <circle cx="${geometry.ringX}" cy="${geometry.ringY}" r="${geometry.ringRadius}" fill="none" stroke="${palette.ring}" stroke-width="${ringStroke}"/>
    ${dot ? `<circle cx="${geometry.ringX}" cy="${geometry.ringY}" r="${geometry.dotRadius}" fill="${palette.dot}"/>` : ''}`;
}

function lockupContents(palette) {
  const text = outlinedText(semibold, 'ressed', 74, 70, 80, -3, palette.text);
  return `${pMarkMarkup(palette)}${text.markup}`;
}

function lockupSvg(palette) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="110" viewBox="0 0 340 110" role="img" aria-label="Pressed"><defs>${goldDefinition}</defs>${lockupContents(palette)}</svg>`;
}

function markSvg(palette, { dot = true, ringStroke = geometry.ringStroke, stemWidth = geometry.stemWidth } = {}) {
  const markup = pMarkMarkup(palette, { dot, ringStroke, stemWidth });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="61" height="82" viewBox="10 20 61 82" role="img" aria-label="Pressed p mark"><defs>${goldDefinition}</defs>${markup}</svg>`;
}

function faviconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="61" height="82" viewBox="10 20 61 82" role="img" aria-label="Pressed p mark"><defs>${goldDefinition}</defs>${pMarkMarkup(palettes.dark, { dot: false, ringStroke: 13, stemWidth: 13 })}</svg>`;
}

function appIconSvg(size) {
  const markHeight = size * 0.8;
  const markWidth = markHeight * (61 / 82);
  const x = (size - markWidth) / 2;
  const y = (size - markHeight) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="100%" height="100%" fill="${colors.darkBackground}"/><svg x="${x}" y="${y}" width="${markWidth}" height="${markHeight}" viewBox="10 20 61 82" preserveAspectRatio="xMidYMid meet"><defs>${goldDefinition}</defs>${pMarkMarkup(palettes.dark)}</svg></svg>`;
}

function ogImageSvg() {
  const scale = 600 / 340;
  const logoX = (1200 - 600) / 2;
  const logoY = 175;
  const tagline = 'Press your own.';
  const taglineSize = 36;
  const taglineWidth = medium.getAdvanceWidth(tagline, taglineSize, { kerning: true });
  const taglineX = (1200 - taglineWidth) / 2;
  const taglinePaths = outlinedText(medium, tagline, taglineX, 448, taglineSize, 0, colors.bone);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs>${goldDefinition}</defs><rect width="1200" height="630" fill="${colors.darkBackground}"/><g transform="translate(${logoX} ${logoY}) scale(${scale})">${lockupContents(palettes.dark)}</g>${taglinePaths.markup}</svg>`;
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
await fs.promises.writeFile(path.join(brandDir, 'favicon.svg'), faviconSvg());
await writePng(path.join(brandDir, 'apple-touch-icon.png'), appIconSvg(180), colors.darkBackground);
await writePng(path.join(brandDir, 'icon-192.png'), appIconSvg(192), colors.darkBackground);
await writePng(path.join(brandDir, 'icon-512.png'), appIconSvg(512), colors.darkBackground);
await writePng(path.join(brandDir, 'og-image.png'), ogImageSvg(), colors.darkBackground);
await writePreviews();

const xHeight = semibold.tables.os2.sxHeight;
const xHeightTop = 70 - (xHeight / semibold.unitsPerEm) * 80;
console.log(`Generated Pressed logos. Ring top/bottom are 26/70, and Inter 600 x-height top is ${xHeightTop.toFixed(2)}.`);
