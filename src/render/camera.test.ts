import { expect, it } from 'vitest';
import { clampView } from './camera';

it('never shows past the edge of the room, and centers small rooms', () => {
  expect([clampView(2, 20, 44), clampView(22, 20, 44), clampView(43, 20, 44), clampView(3, 60, 44)]).toEqual([10, 22, 34, 22]);
});
