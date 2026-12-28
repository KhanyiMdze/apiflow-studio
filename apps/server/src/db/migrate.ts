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
        ALTER TABLE projects ADD COLUMN IF NOT EXISTS user_id UUID;
    `,
    `
        ALTER TABLE connections
            ADD COLUMN IF NOT EXISTS user_id UUID,
            ADD COLUMN IF NOT EXISTS host TEXT,
            ADD COLUMN IF NOT EXISTS port INT DEFAULT 5432,
            ADD COLUMN IF NOT EXISTS database_name TEXT,
            ADD COLUMN IF NOT EXISTS username TEXT,
            ADD COLUMN IF NOT EXISTS encrypted_password TEXT;
    `,
    `
  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'projects_user_id_fkey'
    ) THEN
      ALTER TABLE projects
        ADD CONSTRAINT projects_user_id_fkey
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'connections_user_id_fkey'
    ) THEN
      ALTER TABLE connections
        ADD CONSTRAINT connections_user_id_fkey
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
  END $$;
  `,
];

export async function migrate() {
    for (const sql of migrations) {
        await pool.query(sql);
    }
    console.log('[migrate] database schema ready');
}