import { PageAfter } from './orders.repository';

/**
 * The cursor is the (createdAt, id) of the last row of a page, encoded as
 * base64url so clients treat it as an opaque string.
 */
export function encodeCursor({ createdAt, id }: PageAfter): string {
  return Buffer.from(`${createdAt.toISOString()}|${id}`).toString('base64url');
}

/** Returns null for anything that was not produced by encodeCursor. */
export function decodeCursor(cursor: string): PageAfter | null {
  const [iso, id, ...rest] = Buffer.from(cursor, 'base64url')
    .toString('utf8')
    .split('|');
  if (!iso || !id || rest.length > 0) return null;

  const createdAt = new Date(iso);
  if (Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, id };
}
