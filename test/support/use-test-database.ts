import { testDatabaseUrl } from './test-database';

// Runs in every test worker before the app is imported. ConfigModule gives
// variables already in process.env priority over the .env file.
process.env.DATABASE_URL = testDatabaseUrl();
process.env.NODE_ENV = 'test';
