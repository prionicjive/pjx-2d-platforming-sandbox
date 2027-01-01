import { describe, expect, it } from 'vitest';
import { BODY } from '../player/player';
import { parseLevel } from './level';
import firstRoom from './rooms/first-room.json';

const valid = {
  format: 'pjx-level', version: 1, name: 'Tiny', legend: { '.': 'empty', '#': 'solid' }, spawn: { x: 1, y: 1 }, rows: ['..', '##'],
};

describe('parseLevel', () => {
  it('reads tiles, and treats everything outside as solid', () => {
    const level = parseLevel(valid);
    expect([level.isSolid(0, 0), level.isSolid(1, 1), level.isSolid(-1, 0), level.isSolid(0, 9)]).toEqual([false, true, true, true]);
  });

  it.each([
    ['another kind of file', { format: 'png' }, 'not a level file'],
    ['a newer version', { version: 2 }, 'version 2'],
    ['uneven rows', { rows: ['..', '###'] }, 'row 2 is not 2 tiles wide'],
    ['an unknown symbol', { rows: ['.?'] }, '"?" in row 1'],
    ['a tile type it does not know', { legend: { '.': 'empty', '#': 'lava' } }, '"#" in row 2'],
    ['a spawn point outside', { spawn: { x: 5, y: 1 } }, 'outside the room'],
  ])('explains what is wrong with %s', (_, change, message) => {
    expect(() => parseLevel({ ...valid, ...change })).toThrow(message);
  });
});

it('starts the first room in the open, on the ground', () => {
  const level = parseLevel(firstRoom);
  const { x, y } = level.spawn;
  const body = { left: x - BODY.width / 2, right: x + BODY.width / 2, top: y - BODY.height, bottom: y };
  expect(level.hitsSolid(body)).toBe(false);
  expect(level.hitsSolid({ ...body, bottom: y + 0.1 })).toBe(true);
});
