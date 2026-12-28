import { Pool } from 'pg';
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

const envPath = existsSync(resolve(process.cwd(), '.env'))
    ? resolve(process.cwd(), '.env')
    : resolve(process.cwd(), '../../.env');

config({ path: envPath });

if (!process.env.DATABASE_URL) {
    throw new Error(`DATABASE_URL not set. Checked: ${envPath}`);
}

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
    console.error('Unexpected PG pool error', err);
});