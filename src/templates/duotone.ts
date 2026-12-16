import type { Template } from '../types';
export const duotone: Template = {
  id: 'duotone', name: 'Duotone', width: 3000, height: 3000,
  adjustments: [
    { id: 'grain', label: 'Film grain', min: 0, max: 35, step: 1, defaultValue: 12, unit: '%', target: { type: 'overlay', property: 'noise', scale: 0.01 } }
  ],
  fields: [
    { id: 'title', label: 'Title', defaultValue: 'AFTER HOURS' },
    { id: 'subtitle', label: 'Subtitle', defaultValue: 'A collection of little moments' },
    { id: 'shadow', label: 'Shadow color', defaultValue: '#fa4f88', type: 'color' },
    { id: 'highlight', label: 'Highlight color', defaultValue: '#365de7', type: 'color' }
  ],
  layers: [
    { type: 'rect', fill: '#1c1930' },
    { type: 'photo', x: 0, y: 0, w: 3000, h: 3000, fit: 'cover', filters: [{ type: 'duotone', shadow: '#fa4f88', highlight: '#365de7' }, { type: 'contrast', amount: 18 }, { type: 'vignette', amount: 0.26 }] },
    { type: 'gradient', x: 0, y: 1700, w: 3000, h: 1300, from: 'rgba(12,12,20,0)', to: 'rgba(12,12,20,0.84)', angle: 90 },
    { type: 'overlay', noise: 0.12 },
    { type: 'text', content: '{title}', fontFamily: 'Inter', size: 190, weight: 800, color: '#fffaf6', align: 'left', letterSpacing: 3, lineHeight: 1, x: 210, y: 2360, maxWidth: 2580, autoShrink: true },
    { type: 'text', content: '{subtitle}', fontFamily: 'Inter', size: 66, weight: 400, color: '#eeeaf0', align: 'left', letterSpacing: 1, lineHeight: 1.25, x: 220, y: 2605, maxWidth: 2500, autoShrink: true }
  ]
};
