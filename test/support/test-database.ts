import 'dotenv/config';

/**
 * The e2e tests wipe tables, so they refuse to run against a database whose
 * name does not end in "_test".
 */
export function testDatabaseUrl(): string {
  const url =
    process.env.TEST_DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5433/cargo_orders_test';

  const name = new URL(url).pathname.slice(1);
  if (!name.endsWith('_test')) {
    throw new Error(
      `TEST_DATABASE_URL points to "${name}". The e2e tests delete data, so the database name must end in "_test".`,
    );
  }
  return url;
}
