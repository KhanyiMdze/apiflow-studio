import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { z } from 'zod';

const CreateWorkflow = z.object({
    project_id: z.string().uuid(),
    name: z.string().min(1).max(120),
});

export async function workflowRoutes(app: FastifyInstance) {
    app.post('/workflows', async (req, reply) => {
        const parsed = CreateWorkflow.safeParse(req.body);
        if (!parsed.success) {
            return reply.code(400).send({ error: 'validation_failed', details: parsed.error.flatten() });
        }
        const { project_id, name } = parsed.data;
        const { rows } = await pool.query(
            'INSERT INTO workflows (project_id, name) VALUES ($1, $2) RETURNING *',
            [project_id, name]
        );
        return reply.code(201).send(rows[0]);
    });

    app.get('/workflows/:id', async (req, reply) => {
        const { id } = req.params as { id: string };
        const { rows } = await pool.query('SELECT * FROM workflows WHERE id = $1', [id]);
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });
        return rows[0];
    });

    app.put('/workflows/:id', async (req, reply) => {
        const { id } = req.params as { id: string };
        const { definition } = req.body as { definition: unknown };
        const { rows } = await pool.query(
            'UPDATE workflows SET definition = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
            [JSON.stringify(definition), id]
        );
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });
        return rows[0];
    });
}