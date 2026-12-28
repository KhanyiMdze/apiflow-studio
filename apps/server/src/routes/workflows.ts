import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { requireAuth } from '../auth/middleware.js';
import { z } from 'zod';

const CreateWorkflow = z.object({
    project_id: z.string().uuid(),
    name: z.string().min(1).max(120),
});

const RenameWorkflow = z.object({
    name: z.string().min(1).max(120),
});

export async function workflowRoutes(app: FastifyInstance) {
    app.post('/workflows', { preHandler: requireAuth }, async (req, reply) => {
        const parsed = CreateWorkflow.safeParse(req.body);
        if (!parsed.success) {
            return reply.code(400).send({ error: 'validation_failed', details: parsed.error.flatten() });
        }
        const { project_id, name } = parsed.data;

        const owner = await pool.query(
            'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
            [project_id, req.user!.sub]
        );
        if (!owner.rows[0]) return reply.code(403).send({ error: 'forbidden' });

        const { rows } = await pool.query(
            'INSERT INTO workflows (project_id, name) VALUES ($1, $2) RETURNING *',
            [project_id, name]
        );
        return reply.code(201).send(rows[0]);
    });

    app.get('/projects/:projectId/workflows', { preHandler: requireAuth }, async (req, reply) => {
        const { projectId } = req.params as { projectId: string };
        const owner = await pool.query(
            'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
            [projectId, req.user!.sub]
        );
        if (!owner.rows[0]) return reply.code(404).send({ error: 'not_found' });

        const { rows } = await pool.query(
            `SELECT w.id, w.name, w.created_at, w.updated_at,
              COALESCE(jsonb_array_length(COALESCE(w.definition->'nodes', '[]'::jsonb)), 0)::int AS node_count,
              COALESCE(jsonb_array_length(COALESCE(w.definition->'edges', '[]'::jsonb)), 0)::int AS edge_count
       FROM workflows w
       WHERE w.project_id = $1
       ORDER BY w.updated_at DESC`,
            [projectId]
        );
        return { workflows: rows };
    });

    app.get('/workflows/:id', { preHandler: requireAuth }, async (req, reply) => {
        const { id } = req.params as { id: string };
        const { rows } = await pool.query(
            `SELECT w.* FROM workflows w
       JOIN projects p ON p.id = w.project_id
       WHERE w.id = $1 AND p.user_id = $2`,
            [id, req.user!.sub]
        );
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });
        return rows[0];
    });

    app.put('/workflows/:id', { preHandler: requireAuth }, async (req, reply) => {
        const { id } = req.params as { id: string };
        const { definition } = req.body as { definition: unknown };
        const { rows } = await pool.query(
            `UPDATE workflows w SET definition = $1, updated_at = NOW()
       FROM projects p
       WHERE w.id = $2 AND w.project_id = p.id AND p.user_id = $3
       RETURNING w.*`,
            [JSON.stringify(definition), id, req.user!.sub]
        );
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });
        return rows[0];
    });

    app.patch('/workflows/:id', { preHandler: requireAuth }, async (req, reply) => {
        const { id } = req.params as { id: string };
        const parsed = RenameWorkflow.safeParse(req.body);
        if (!parsed.success) {
            return reply.code(400).send({ error: 'validation_failed', details: parsed.error.flatten() });
        }
        const { rows } = await pool.query(
            `UPDATE workflows w SET name = $1, updated_at = NOW()
       FROM projects p
       WHERE w.id = $2 AND w.project_id = p.id AND p.user_id = $3
       RETURNING w.*`,
            [parsed.data.name, id, req.user!.sub]
        );
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });
        return rows[0];
    });

    app.delete('/workflows/:id', { preHandler: requireAuth }, async (req, reply) => {
        const { id } = req.params as { id: string };
        const { rowCount } = await pool.query(
            `DELETE FROM workflows w
       USING projects p
       WHERE w.id = $1 AND w.project_id = p.id AND p.user_id = $2`,
            [id, req.user!.sub]
        );
        if (!rowCount) return reply.code(404).send({ error: 'not_found' });
        return { deleted: true };
    });
}