import type { Template } from '../types';
export const blackSquare: Template = {
  id: 'black-square', name: 'Black Square', width: 3000, height: 3000,
  fields: [{ id: 'title', label: 'Corner text', defaultValue: 'A quieter kind of loud' }],
  layers: [
    { type: 'rect', fill: '#101110' },
    { type: 'photo', x: 240, y: 240, w: 2520, h: 2520, radius: 8, fit: 'cover' },
    { type: 'overlay', vignette: 0.72 },
    { type: 'text', content: '{title}', fontFamily: 'Inter', size: 58, weight: 500, color: '#f4f1e9', align: 'left', letterSpacing: 9, lineHeight: 1.2, x: 240, y: 2680, maxWidth: 2500, autoShrink: true }
  ]
};
