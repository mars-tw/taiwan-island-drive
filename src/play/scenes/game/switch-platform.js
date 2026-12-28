import { railway } from '../../toys/rail.js';

export const packs = ['coach', 'party'], via = 'train';
export const create = ctx => railway(ctx, 'switch-platform');
