import { afterEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../templates';
import { fitTextSize } from './text';
import { applyFilters } from './filters';
import type { TextLayer } from '../types';

describe('template registry', () => {
  it('contains unique ids and valid text field references', () => {
    expect(new Set(templates.map(t => t.id)).size).toBe(templates.length);
    for (const template of templates) for (const layer of template.layers) if (layer.type === 'text') {
      for (const [, field] of layer.content.matchAll(/\{(\w+)\}/g)) expect(template.fields.some(f => f.id === field)).toBe(true);
    }
  });

  it('replaces Black Square with MBDTF and exposes a zero-default mosaic adjustment', () => {
    const mbdtf = templates.find(template => template.id === 'mbdtf');
    expect(templates.some(template => template.id === 'black-square')).toBe(false);
    expect(mbdtf?.name).toBe('MBDTF');
    expect([mbdtf?.width, mbdtf?.height]).toEqual([3000, 3000]);
    expect(mbdtf?.adjustments).toContainEqual({
      id: 'mosaic',
      label: 'Mosaic blur',
      min: 0,
      max: 120,
      step: 1,
      defaultValue: 0,
      unit: 'px',
      target: { type: 'photo-filter', filter: 'mosaic' }
    });
    expect(mbdtf?.layers.some(layer => layer.type === 'photo' && layer.filters?.some(filter => filter.type === 'mosaic' && filter.amount === 0))).toBe(true);
  });

  it('places a Parental Advisory badge in the lower-right of MBDTF artwork', () => {
    const mbdtf = templates.find(template => template.id === 'mbdtf');
    expect(mbdtf?.layers).toContainEqual({ type: 'image', src: '/brand/parental-advisory.png', x: 2500, y: 2620, w: 400, h: 280 });
  });
});

describe('filters', () => {
  it('maps black and white pixels to duotone endpoints', () => {
    class TestImageData { constructor(public data: Uint8ClampedArray, public width: number, public height: number) {} }
    vi.stubGlobal('ImageData', TestImageData);
    const input = new TestImageData(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1) as unknown as ImageData;
    const output = applyFilters(input, [{ type: 'duotone', shadow: '#ff0000', highlight: '#0000ff' }]);
    expect([...output.data]).toEqual([255, 0, 0, 255, 0, 0, 255, 255]);
  });
  afterEach(() => vi.unstubAllGlobals());
});

describe('auto-shrink text', () => {
  it('reduces the font until text fits the available width', () => {
    const ctx = { font: '', measureText: (s: string) => ({ width: s.length * Number.parseInt(ctx.font.match(/(\d+)px/)?.[1] ?? '1', 10) * 0.6 }) } as unknown as CanvasRenderingContext2D;
    const layer: TextLayer = { type: 'text', content: '', fontFamily: 'Inter', size: 40, weight: 400, color: '#fff', align: 'left', x: 0, y: 0, maxWidth: 120, autoShrink: true };
    expect(fitTextSize(ctx, 'SUPERCALIFRAGILISTIC', layer)).toBeLessThan(40);
    expect(fitTextSize(ctx, 'OK', layer)).toBe(40);
  });
});
