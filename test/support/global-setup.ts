import { execFileSync } from 'node:child_process';
import { testDatabaseUrl } from './test-database';

/** Runs once before all e2e files: brings the test database schema up to date. */
export default function globalSetup(): void {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    stdio: 'inherit',
  });
}
