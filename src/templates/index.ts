import type { Template } from '../types';
import { blackSquare } from './black-square';
import { duotone } from './duotone';
export const templates: Template[] = [blackSquare, duotone];
export const getTemplate = (id: string) => templates.find(template => template.id === id);
