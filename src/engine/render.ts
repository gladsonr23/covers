import type { Layer, PhotoTransform, Template } from '../types';
import { applyFilters } from './filters';
import { fitTextSize, wrapText } from './text';

export interface PhotoInput { image: CanvasImageSource; width: number; height: number; transform?: PhotoTransform; }
const resolve = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');
const templateImages = new Map<string, HTMLImageElement>();
const templateImageLoads = new Map<string, Promise<void>>();

function loadTemplateImage(src: string): Promise<void> {
  if (templateImages.has(src)) return Promise.resolve();
  const currentLoad = templateImageLoads.get(src);
  if (currentLoad) return currentLoad;
  const loading = new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => { templateImages.set(src, image); resolve(); };
    image.onerror = () => { templateImageLoads.delete(src); reject(new Error(`Could not load template image ${src}.`)); };
    image.src = src;
  });
  templateImageLoads.set(src, loading);
  return loading;
}

export async function loadTemplateResources(template: Template): Promise<void> {
  const fonts = new Set(template.layers.flatMap(l => l.type === 'text' ? [`${l.weight} ${l.size}px "${l.fontFamily}"`] : []));
  const images = new Set(template.layers.flatMap(layer => layer.type === 'image' ? [layer.src] : []));
  await Promise.all([
    ...[...fonts].map(font => document.fonts.load(font)),
    ...[...images].map(loadTemplateImage)
  ]);
}

export const loadTemplateFonts = loadTemplateResources;

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 0) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

function drawPhoto(ctx: CanvasRenderingContext2D, layer: Extract<Layer, {type:'photo'}>, photo: PhotoInput | null, renderScale: number) {
  if (!photo) return;
  ctx.save(); roundedRect(ctx, layer.x, layer.y, layer.w, layer.h, layer.radius); ctx.clip();
  const base = layer.fit === 'contain' ? Math.min(layer.w / photo.width, layer.h / photo.height) : Math.max(layer.w / photo.width, layer.h / photo.height);
  const photoScale = base * (photo.transform?.zoom ?? 1), dw = photo.width * photoScale, dh = photo.height * photoScale;
  const dx = layer.x + (layer.w - dw) / 2 + (photo.transform?.x ?? 0) * layer.w;
  const dy = layer.y + (layer.h - dh) / 2 + (photo.transform?.y ?? 0) * layer.h;
  const filters = layer.filters ?? [];
  const pixelFilters = filters.filter(filter => filter.type !== 'mosaic');
  const mosaicAmount = Math.max(0, ...filters.filter((filter): filter is Extract<typeof filter, { type: 'mosaic' }> => filter.type === 'mosaic').map(filter => filter.amount));
  if (pixelFilters.length || mosaicAmount > 0) {
    const outputWidth = Math.max(1, Math.round(layer.w * renderScale));
    const outputHeight = Math.max(1, Math.round(layer.h * renderScale));
    const temp = document.createElement('canvas');
    temp.width = outputWidth;
    temp.height = outputHeight;
    const tc = temp.getContext('2d');
    if (!tc) throw new Error('The photo effect canvas is unavailable.');
    tc.drawImage(photo.image, (dx - layer.x) * renderScale, (dy - layer.y) * renderScale, dw * renderScale, dh * renderScale);
    if (pixelFilters.length) tc.putImageData(applyFilters(tc.getImageData(0, 0, temp.width, temp.height), pixelFilters), 0, 0);

    let processed = temp;
    if (mosaicAmount > 0) {
      const blockPixels = mosaicAmount * renderScale;
      const mosaic = document.createElement('canvas');
      mosaic.width = Math.max(1, Math.ceil(outputWidth / blockPixels));
      mosaic.height = Math.max(1, Math.ceil(outputHeight / blockPixels));
      const mosaicContext = mosaic.getContext('2d');
      if (!mosaicContext) throw new Error('The mosaic photo canvas is unavailable.');
      mosaicContext.imageSmoothingEnabled = true;
      mosaicContext.drawImage(temp, 0, 0, temp.width, temp.height, 0, 0, mosaic.width, mosaic.height);
      processed = mosaic;
    }
    ctx.save();
    if (mosaicAmount > 0) ctx.imageSmoothingEnabled = false;
    ctx.drawImage(processed, layer.x, layer.y, layer.w, layer.h);
    ctx.restore();
  } else ctx.drawImage(photo.image, dx, dy, dw, dh);
  ctx.restore();
}

export function renderTemplate(template: Template, values: Record<string, string>, photo: PhotoInput | null, ctx: CanvasRenderingContext2D, scale = 1): void {
  const c = ctx.canvas;
  ctx.save(); ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, template.width, template.height);
  // Canvas dimensions are pixel-scaled; use logical template coordinates.
  const target = c as HTMLCanvasElement;
  if (target.width !== template.width * scale || target.height !== template.height * scale) { target.width = Math.round(template.width * scale); target.height = Math.round(template.height * scale); ctx.setTransform(scale, 0, 0, scale, 0, 0); }
  for (const layer of template.layers) {
    if (layer.type === 'rect') { ctx.fillStyle = layer.fill; ctx.fillRect(layer.x ?? 0, layer.y ?? 0, layer.w ?? template.width, layer.h ?? template.height); }
    else if (layer.type === 'gradient') {
      const g = ctx.createLinearGradient(layer.x, layer.y, layer.angle === 90 ? layer.x : layer.x + layer.w, layer.angle === 90 ? layer.y + layer.h : layer.y);
      g.addColorStop(0, layer.from); g.addColorStop(1, layer.to); ctx.fillStyle = g; ctx.fillRect(layer.x, layer.y, layer.w, layer.h);
    } else if (layer.type === 'photo') drawPhoto(ctx, layer, photo, scale);
    else if (layer.type === 'image') {
      const image = templateImages.get(layer.src);
      if (!image) throw new Error(`Template image was not preloaded: ${layer.src}`);
      if (layer.rotation) {
        ctx.save();
        ctx.translate(layer.x + layer.w / 2, layer.y + layer.h / 2);
        ctx.rotate(layer.rotation * Math.PI / 180);
        ctx.drawImage(image, -layer.w / 2, -layer.h / 2, layer.w, layer.h);
        ctx.restore();
      } else ctx.drawImage(image, layer.x, layer.y, layer.w, layer.h);
    } else if (layer.type === 'text') {
      const content = resolve(layer.content, values); const maxWidth = layer.maxWidth ?? template.width;
      const size = fitTextSize(ctx, content, layer, maxWidth);
      ctx.font = `${layer.weight} ${size}px "${layer.fontFamily}"`; ctx.fillStyle = layer.color; ctx.textAlign = layer.align;
      ctx.textBaseline = 'top';
      const lines = wrapText(ctx, content, maxWidth), step = size * (layer.lineHeight ?? 1.2);
      lines.forEach((line, index) => {
        if (layer.letterSpacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${layer.letterSpacing}px`;
        ctx.fillText(line, layer.x, layer.y + index * step, maxWidth);
      });
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    } else if (layer.type === 'overlay') {
      if (layer.vignette) {
        const g = ctx.createRadialGradient(template.width / 2, template.height / 2, template.width * 0.2, template.width / 2, template.height / 2, template.width * 0.72);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${layer.vignette})`); ctx.fillStyle = g; ctx.fillRect(0, 0, template.width, template.height);
      }
      if (layer.noise) {
        const noise = document.createElement('canvas'); noise.width = 256; noise.height = 256;
        const nc = noise.getContext('2d')!, data = nc.createImageData(256, 256);
        let state = 42; for (let i = 0; i < data.data.length; i += 4) { state = (state * 1664525 + 1013904223) >>> 0; const v = (state >>> 24); data.data[i] = data.data[i + 1] = data.data[i + 2] = v; data.data[i + 3] = Math.round(layer.noise * 255); }
        nc.putImageData(data, 0, 0); ctx.fillStyle = ctx.createPattern(noise, 'repeat')!; ctx.fillRect(0, 0, template.width, template.height);
      }
    }
  }
  ctx.restore();
}
