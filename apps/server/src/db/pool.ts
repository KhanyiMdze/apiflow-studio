import { Pool } from 'pg';
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

const envPath = existsSync(resolve(process.cwd(), '.env'))
    ? resolve(process.cwd(), '.env')
    : resolve(process.cwd(), '../../.env');

config({ path: envPath });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
    throw new Error(`DATABASE_URL not set. Checked: ${envPath}`);
}

const needsSsl = /[?&]sslmode=require/i.test(databaseUrl) || databaseUrl.includes('neon.tech');

export const pool = new Pool({
    connectionString: databaseUrl,
    ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

pool.on('error', (err) => {
    console.error('Unexpected PG pool error', err);
});