import { validateEnv } from './env';

const DATABASE_URL =
  'postgresql://postgres:postgres@localhost:5433/cargo_orders';

describe('validateEnv', () => {
  it('fills in defaults and turns PORT into a number', () => {
    expect(validateEnv({ DATABASE_URL, PORT: '8080' })).toEqual({
      NODE_ENV: 'development',
      PORT: 8080,
      DATABASE_URL,
    });
  });

  it('refuses to start without DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('refuses a database URL that is not PostgreSQL', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: 'mysql://root@localhost/app' }),
    ).toThrow(/DATABASE_URL/);
  });
});
