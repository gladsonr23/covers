import type { TextLayer } from '../types';

export function fitTextSize(ctx: CanvasRenderingContext2D, text: string, layer: TextLayer, maxWidth = layer.maxWidth ?? Infinity, maxHeight = Infinity): number {
  let size = layer.size;
  if (!layer.autoShrink) return size;
  const words = text.split(/\s+/);
  const fits = (candidate: number) => {
    ctx.font = `${layer.weight} ${candidate}px "${layer.fontFamily}"`;
    const lines: string[] = []; let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line);
    return lines.every(l => ctx.measureText(l).width <= maxWidth) && lines.length * candidate * (layer.lineHeight ?? 1.2) <= maxHeight;
  };
  while (size > 8 && !fits(size)) size -= 1;
  return size;
}

export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []; let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
