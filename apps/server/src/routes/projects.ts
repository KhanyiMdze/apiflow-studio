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
            'SELECT id, name, description, created_at, updated_at FROM projects WHERE user_id = $1 ORDER BY created_at DESC',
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
            'SELECT * FROM projects WHERE id = $1 AND user_id = $2',
            [id, req.user!.sub]
        );
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });
        return rows[0];
    });
}