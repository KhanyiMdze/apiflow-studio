import { pool } from './pool.js';

const migrations: string[] = [
    `
        CREATE TABLE IF NOT EXISTS projects (
                                                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name TEXT NOT NULL,
            description TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
    `,
    `
        CREATE TABLE IF NOT EXISTS workflows (
                                                 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            definition JSONB NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
    `,
    `
        CREATE TABLE IF NOT EXISTS connections (
                                                   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name TEXT NOT NULL,
            connector_type TEXT NOT NULL,
            config JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
    `,
    `
        ALTER TABLE connections
            ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE,
            ADD COLUMN IF NOT EXISTS host TEXT,
            ADD COLUMN IF NOT EXISTS port INT DEFAULT 5432,
            ADD COLUMN IF NOT EXISTS database_name TEXT,
            ADD COLUMN IF NOT EXISTS username TEXT,
            ADD COLUMN IF NOT EXISTS encrypted_password TEXT;
    `,
    `
        CREATE TABLE IF NOT EXISTS deployments (
                                                   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
            method TEXT NOT NULL,
            path TEXT NOT NULL,
            enabled BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (method, path)
            );
    `,
    `
        CREATE TABLE IF NOT EXISTS execution_logs (
                                                      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            deployment_id UUID REFERENCES deployments(id) ON DELETE SET NULL,
            correlation_id TEXT,
            outcome TEXT NOT NULL,
            duration_ms INT,
            error_summary TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
    `,
    `
        CREATE TABLE IF NOT EXISTS users (
                                             id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            display_name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user',
            active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
    `,
    `
  ALTER TABLE projects ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
  `,
    // Added after the tables above exist: ensure `connections.user_id` FK is valid
    // (in the earlier ALTER above, `users` may not exist yet on a fresh DB, so this
    // migration is intentionally placed after the `users` table creation.)
    `
  ALTER TABLE connections
    ADD COLUMN IF NOT EXISTS user_id UUID,
    ADD COLUMN IF NOT EXISTS host TEXT,
    ADD COLUMN IF NOT EXISTS port INT DEFAULT 5432,
    ADD COLUMN IF NOT EXISTS database_name TEXT,
    ADD COLUMN IF NOT EXISTS username TEXT,
    ADD COLUMN IF NOT EXISTS encrypted_password TEXT;
  `,
];

export async function migrate() {
    for (const sql of migrations) {
        await pool.query(sql);
    }
    console.log('[migrate] database schema ready');
}