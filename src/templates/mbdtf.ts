import type { Template } from '../types';

export const mbdtf: Template = {
  id: 'mbdtf',
  name: 'MBDTF',
  width: 3000,
  height: 3000,
  fields: [],
  adjustments: [
    {
      id: 'mosaic',
      label: 'Mosaic blur',
      min: 0,
      max: 120,
      step: 1,
      defaultValue: 0,
      unit: 'px',
      target: { type: 'photo-filter', filter: 'mosaic' }
    }
  ],
  layers: [
    { type: 'rect', fill: '#ED1B3B' },
    { type: 'overlay', noise: 0.035 },
    { type: 'rect', fill: '#E5BE5A', x: 720, y: 720, w: 1560, h: 1560 },
    { type: 'photo', x: 752, y: 752, w: 1496, h: 1496, fit: 'cover', filters: [{ type: 'mosaic', amount: 0 }] },
    { type: 'image', src: '/brand/parental-advisory.png', x: 2500, y: 2620, w: 400, h: 280 }
  ]
};
