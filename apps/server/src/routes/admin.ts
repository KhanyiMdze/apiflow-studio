import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { requireAdmin } from '../auth/middleware.js';

export async function adminRoutes(app: FastifyInstance) {
    // List all users with project & workflow counts
    app.get('/admin/users', { preHandler: requireAdmin }, async () => {
        const { rows } = await pool.query(`
      SELECT
        u.id, u.email, u.display_name, u.role, u.active, u.created_at,
        COALESCE(p.project_count, 0)::int AS project_count,
        COALESCE(w.workflow_count, 0)::int AS workflow_count
      FROM users u
      LEFT JOIN (
        SELECT user_id, COUNT(*) AS project_count FROM projects GROUP BY user_id
      ) p ON p.user_id = u.id
      LEFT JOIN (
        SELECT pr.user_id, COUNT(w.id) AS workflow_count
        FROM projects pr
        LEFT JOIN workflows w ON w.project_id = pr.id
        GROUP BY pr.user_id
      ) w ON w.user_id = u.id
      ORDER BY u.created_at DESC
    `);
        return { users: rows };
    });

    // Enable / disable a user
    app.patch('/admin/users/:id/toggle', { preHandler: requireAdmin }, async (req, reply) => {
        const { id } = req.params as { id: string };
        if (id === req.user!.sub) {
            return reply.code(400).send({ error: 'cannot_toggle_self', message: 'You cannot disable your own admin account' });
        }
        const { rows } = await pool.query(
            'UPDATE users SET active = NOT active WHERE id = $1 RETURNING id, email, active',
            [id]
        );
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });
        return rows[0];
    });

    // Delete a user (not yourself)
    app.delete('/admin/users/:id', { preHandler: requireAdmin }, async (req, reply) => {
        const { id } = req.params as { id: string };
        if (id === req.user!.sub) {
            return reply.code(400).send({ error: 'cannot_delete_self', message: 'You cannot delete your own admin account' });
        }
        const { rowCount } = await pool.query('DELETE FROM users WHERE id = $1', [id]);
        if (!rowCount) return reply.code(404).send({ error: 'not_found' });
        return { deleted: true };
    });

    // Simple stats
    app.get('/admin/stats', { preHandler: requireAdmin }, async () => {
        const [{ rows: u }, { rows: p }, { rows: w }, { rows: e }] = await Promise.all([
            pool.query('SELECT COUNT(*)::int AS count FROM users'),
            pool.query('SELECT COUNT(*)::int AS count FROM projects'),
            pool.query('SELECT COUNT(*)::int AS count FROM workflows'),
            pool.query('SELECT COUNT(*)::int AS count FROM execution_logs'),
        ]);
        return {
            users: u[0].count,
            projects: p[0].count,
            workflows: w[0].count,
            executions: e[0].count,
        };
    });
}