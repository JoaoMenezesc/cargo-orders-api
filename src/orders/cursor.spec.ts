import { decodeCursor, encodeCursor } from './cursor';

describe('cursor', () => {
  it('round-trips the position of the last row', () => {
    const position = {
      createdAt: new Date('2026-12-19T22:15:00.123Z'),
      id: '0f8c5a0e-6a4b-4c8e-9d36-2f1b7c9e4a11',
    };

    expect(decodeCursor(encodeCursor(position))).toEqual(position);
  });

  it('is URL safe', () => {
    const cursor = encodeCursor({ createdAt: new Date(), id: 'a'.repeat(36) });
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it.each([
    ['garbage', 'not-a-cursor'],
    ['no separator', Buffer.from('2026-12-19').toString('base64url')],
    ['bad date', Buffer.from('yesterday|abc').toString('base64url')],
    [
      'extra part',
      Buffer.from('2026-12-19T00:00:00Z|a|b').toString('base64url'),
    ],
  ])('rejects %s', (_, cursor) => {
    expect(decodeCursor(cursor)).toBeNull();
  });
});
