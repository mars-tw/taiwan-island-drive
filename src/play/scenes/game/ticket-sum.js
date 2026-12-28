import { lessonBoard } from '../../toys/lesson-board.js';

export const packs = ['coach', 'party'], via = 'train';
export const create = ctx => lessonBoard(ctx, 'ticket-sum', 'ticket-roll');
