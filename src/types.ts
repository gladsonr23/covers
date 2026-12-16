export type FitMode = 'cover' | 'contain';
export type PhotoFilter =
  | { type: 'duotone'; shadow: string; highlight: string; amount?: number }
  | { type: 'grain'; amount: number }
  | { type: 'contrast'; amount: number }
  | { type: 'vignette'; amount: number }
  | { type: 'mosaic'; amount: number };
export type PixelPhotoFilter = Exclude<PhotoFilter, { type: 'mosaic' }>;

export type AdjustmentTarget =
  | { type: 'photo-filter'; filter: 'mosaic' }
  | { type: 'overlay'; property: 'noise'; scale?: number };
export interface Adjustment {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
  target: AdjustmentTarget;
}

export interface Field { id: string; label: string; defaultValue: string; type?: 'text' | 'color'; }
export interface RectLayer { type: 'rect'; fill: string; x?: number; y?: number; w?: number; h?: number; }
export interface GradientLayer { type: 'gradient'; x: number; y: number; w: number; h: number; from: string; to: string; angle?: number; }
export interface PhotoLayer { type: 'photo'; x: number; y: number; w: number; h: number; radius?: number; fit?: FitMode; filters?: PhotoFilter[]; }
export interface ImageLayer { type: 'image'; src: string; x: number; y: number; w: number; h: number; rotation?: number; }
export interface TextLayer { type: 'text'; content: string; fontFamily: string; size: number; weight: number; color: string; align: CanvasTextAlign; letterSpacing?: number; lineHeight?: number; x: number; y: number; maxWidth?: number; autoShrink?: boolean; }
export interface OverlayLayer { type: 'overlay'; noise?: number; vignette?: number; }
export type Layer = RectLayer | GradientLayer | PhotoLayer | ImageLayer | TextLayer | OverlayLayer;
export interface Template { id: string; name: string; width: number; height: number; layers: Layer[]; fields: Field[]; adjustments?: Adjustment[]; }
export interface PhotoTransform { zoom: number; x: number; y: number; }
