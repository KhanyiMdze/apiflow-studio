import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { requireAuth } from '../auth/middleware.js';
import { z } from 'zod';

const CreateProject = z.object({
    name: z.string().min(1).max(120),
    description: z.string().max(500).optional(),
});

export async function projectRoutes(app: FastifyInstance) {
    app.get('/projects', { preHandler: requireAuth }, async (req) => {
        const { rows } = await pool.query(
            `SELECT p.id, p.name, p.description, p.created_at, p.updated_at,
              COALESCE(w.workflow_count, 0)::int AS workflow_count
       FROM projects p
       LEFT JOIN (
         SELECT project_id, COUNT(*) AS workflow_count
         FROM workflows GROUP BY project_id
       ) w ON w.project_id = p.id
       WHERE p.user_id = $1
       ORDER BY p.created_at DESC`,
            [req.user!.sub]
        );
        return { projects: rows };
    });

    app.post('/projects', { preHandler: requireAuth }, async (req, reply) => {
        const parsed = CreateProject.safeParse(req.body);
        if (!parsed.success) {
            return reply.code(400).send({ error: 'validation_failed', details: parsed.error.flatten() });
        }
        const { name, description } = parsed.data;
        const { rows } = await pool.query(
            'INSERT INTO projects (name, description, user_id) VALUES ($1, $2, $3) RETURNING *',
            [name, description ?? null, req.user!.sub]
        );
        return reply.code(201).send(rows[0]);
    });

    app.get('/projects/:id', { preHandler: requireAuth }, async (req, reply) => {
        const { id } = req.params as { id: string };
        const { rows } = await pool.query(
            `SELECT p.id, p.name, p.description, p.created_at, p.updated_at
       FROM projects p
       WHERE p.id = $1 AND p.user_id = $2`,
            [id, req.user!.sub]
        );
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });

        const workflows = await pool.query(
            `SELECT w.id, w.name, w.created_at, w.updated_at,
              COALESCE(jsonb_array_length(COALESCE(w.definition->'nodes', '[]'::jsonb)), 0)::int AS node_count,
              COALESCE(jsonb_array_length(COALESCE(w.definition->'edges', '[]'::jsonb)), 0)::int AS edge_count
       FROM workflows w
       WHERE w.project_id = $1
       ORDER BY w.updated_at DESC`,
            [id]
        );

        const deployments = await pool.query(
            `SELECT d.id, d.method, d.path, d.enabled, d.created_at, w.name AS workflow_name
       FROM deployments d
       JOIN workflows w ON w.id = d.workflow_id
       WHERE w.project_id = $1
       ORDER BY d.created_at DESC`,
            [id]
        );

        return {
            project: rows[0],
            workflows: workflows.rows,
            deployments: deployments.rows,
        };
    });

    app.delete('/projects/:id', { preHandler: requireAuth }, async (req, reply) => {
        const { id } = req.params as { id: string };
        const { rowCount } = await pool.query(
            'DELETE FROM projects WHERE id = $1 AND user_id = $2',
            [id, req.user!.sub]
        );
        if (!rowCount) return reply.code(404).send({ error: 'not_found' });
        return { deleted: true };
    });
}