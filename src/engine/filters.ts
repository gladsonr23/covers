import type { PixelPhotoFilter } from '../types';

function rgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
  const value = Number.parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function applyFilters(image: ImageData, filters: PixelPhotoFilter[], seed = 42): ImageData {
  const data = new Uint8ClampedArray(image.data);
  const w = image.width, h = image.height;
  for (const filter of filters) {
    if (filter.type === 'duotone') {
      const shadow = rgb(filter.shadow), highlight = rgb(filter.highlight), amount = filter.amount ?? 1;
      for (let i = 0; i < data.length; i += 4) {
        const lum = (0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!) / 255;
        const t = Math.max(0, Math.min(1, lum));
        for (let c = 0; c < 3; c++) data[i + c] = data[i + c]! * (1 - amount) + (shadow[c]! * (1 - t) + highlight[c]! * t) * amount;
      }
    } else if (filter.type === 'contrast') {
      const amount = filter.amount, factor = (259 * (amount + 255)) / (255 * (259 - amount));
      for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) data[i + c] = factor * (data[i + c]! - 128) + 128;
    } else if (filter.type === 'grain') {
      let state = seed >>> 0;
      for (let i = 0; i < data.length; i += 4) {
        state = (state * 1664525 + 1013904223) >>> 0;
        const n = ((state / 4294967296) - 0.5) * filter.amount;
        for (let c = 0; c < 3; c++) data[i + c] = data[i + c]! + n;
      }
    } else if (filter.type === 'vignette') {
      const amount = Math.max(0, Math.min(1, filter.amount));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const nx = (x / Math.max(1, w - 1) - 0.5) * 2, ny = (y / Math.max(1, h - 1) - 0.5) * 2;
        const factor = 1 - Math.max(0, (nx * nx + ny * ny - 0.15) / 1.85) * amount;
        const i = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) data[i + c] = data[i + c]! * factor;
      }
    }
  }
  return new ImageData(data, w, h);
}

export function hexToRgb(hex: string): [number, number, number] { return rgb(hex); }
