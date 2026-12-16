import type { Template } from '../types';
import { mbdtf } from './mbdtf';
import { duotone } from './duotone';
export const templates: Template[] = [mbdtf, duotone];
export const getTemplate = (id: string) => templates.find(template => template.id === id);
