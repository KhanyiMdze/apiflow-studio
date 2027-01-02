import type { FastifyInstance } from 'fastify';
import { Pool } from 'pg';
import { pool } from '../db/pool.js';
import { requireAuth } from '../auth/middleware.js';
import { encryptSecret, decryptSecret } from '../secrets/crypto.js';
import { z } from 'zod';

const CreateConnection = z.object({
  name: z.string().min(1).max(120),
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535).default(5432),
  database_name: z.string().min(1),
  username: z.string().min(1),
  password: z.string().min(1),
});

// Auto-enable TLS for known managed-Postgres hosts.
// Neon in particular rejects non-SSL connections with:
//   "connection is insecure (try using `sslmode=require`)"
function isCloudPostgresHost(host: string): boolean {
  if (typeof host !== 'string') return false;
  const h = host.toLowerCase();
  return (
    h.includes('neon.tech') ||
    h.includes('rds.amazonaws.com') ||
    h.includes('supabase.co') ||
    h.includes('.database.azure.com') ||
    h.includes('.postgres.database.azure.com') ||
    h.includes('cockroachlabs.cloud') ||
    h.includes('railway.app') ||
    h.includes('render.com')
  );
}

function buildPoolConfig(
  host: string,
  port: number,
  database: string,
  user: string,
  password: string
) {
  const sslRequired = isCloudPostgresHost(host);
  return {
    host,
    port,
    database,
    user,
    password,
    connectionTimeoutMillis: 5000,
    ...(sslRequired ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

export async function connectionRoutes(app: FastifyInstance) {
  app.get('/connections', { preHandler: requireAuth }, async (req) => {
    const { rows } = await pool.query(
      `SELECT id, name, connector_type, host, port, database_name, username, created_at
       FROM connections WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user!.sub]
    );
    return { connections: rows };
  });

  app.post('/connections', { preHandler: requireAuth }, async (req, reply) => {
    const parsed = CreateConnection.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'validation_failed', details: parsed.error.flatten() });
    }
    const c = parsed.data;

    // Test connection before saving — now SSL-aware
    const tester = new Pool(buildPoolConfig(c.host, c.port, c.database_name, c.username, c.password));
    try {
      await tester.query('SELECT 1');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return reply.code(400).send({ error: 'connection_failed', message: msg });
    } finally {
      await tester.end().catch(() => undefined);
    }

    const enc = encryptSecret(c.password);
    const { rows } = await pool.query(
      `INSERT INTO connections
         (name, connector_type, user_id, host, port, database_name, username, encrypted_password)
       VALUES ($1, 'postgresql', $2, $3, $4, $5, $6, $7)
       RETURNING id, name, host, port, database_name, username, created_at`,
      [c.name, req.user!.sub, c.host, c.port, c.database_name, c.username, enc]
    );
    return reply.code(201).send(rows[0]);
  });

  app.post('/connections/:id/test', { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const { rows } = await pool.query(
      `SELECT host, port, database_name, username, encrypted_password
       FROM connections WHERE id = $1 AND user_id = $2`,
      [id, req.user!.sub]
    );
    if (!rows[0]) return reply.code(404).send({ error: 'not_found' });

    const c = rows[0];
    const tester = new Pool(
      buildPoolConfig(c.host, c.port, c.database_name, c.username, decryptSecret(c.encrypted_password))
    );
    try {
      await tester.query('SELECT 1');
      return { ok: true };
    } catch (err) {
      return reply
        .code(400)
        .send({ ok: false, message: err instanceof Error ? err.message : String(err) });
    } finally {
      await tester.end().catch(() => undefined);
    }
  });

  app.delete('/connections/:id', { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const { rowCount } = await pool.query(
      'DELETE FROM connections WHERE id = $1 AND user_id = $2',
      [id, req.user!.sub]
    );
    if (!rowCount) return reply.code(404).send({ error: 'not_found' });
    return { deleted: true };
  });
}
