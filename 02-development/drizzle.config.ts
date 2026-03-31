import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema/*',
  out: './src/db/migrations',
  driver: 'd1',
  dbCredentials: {
    dbName: 'cat-tracker-db',
    wranglerConfigPath: './wrangler.toml',
  },
  verbose: true,
  strict: true,
});
