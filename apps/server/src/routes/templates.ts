import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { requireAuth } from '../auth/middleware.js';
import { TEMPLATES, getTemplate } from '../templates/templates.js';
import { z } from 'zod';

const ApplyTemplate = z.object({
    projectId: z.string().uuid().optional(),
    projectName: z.string().min(1).max(120).optional(),
    connectionId: z.string().uuid().optional(),
    workflowName: z.string().min(1).max(120).optional(),
});

export async function templateRoutes(app: FastifyInstance) {
    // List all templates
    app.get('/templates', async () => {
        return { templates: TEMPLATES.map((t) => t.summary) };
    });

    // Apply a template — either into an existing project, or create a new project
    app.post('/templates/:id/apply', { preHandler: requireAuth }, async (req, reply) => {
        const { id } = req.params as { id: string };
        const parsed = ApplyTemplate.safeParse(req.body);
        if (!parsed.success) {
            return reply.code(400).send({ error: 'validation_failed', details: parsed.error.flatten() });
        }
        const tpl = getTemplate(id);
        if (!tpl) return reply.code(404).send({ error: 'template_not_found' });

        const userId = req.user!.sub;
        let projectId = parsed.data.projectId;

        if (projectId) {
            // Verify ownership
            const owner = await pool.query(
                'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
                [projectId, userId]
            );
            if (!owner.rows[0]) return reply.code(403).send({ error: 'forbidden' });
        } else {
            // Create a new project
            const projectName =
                parsed.data.projectName?.trim() || tpl.summary.name;
            const inserted = await pool.query(
                'INSERT INTO projects (name, description, user_id) VALUES ($1, $2, $3) RETURNING id',
                [projectName, tpl.summary.description, userId]
            );
            projectId = inserted.rows[0].id;
        }

        // Build workflow definition from template
        const def = tpl.build(parsed.data.connectionId);
        const workflowName = parsed.data.workflowName?.trim() || `${tpl.summary.name} flow`;

        const wf = await pool.query(
            'INSERT INTO workflows (project_id, name, definition) VALUES ($1, $2, $3) RETURNING *',
            [projectId, workflowName, JSON.stringify(def)]
        );

        return reply.code(201).send({
            workflow: wf.rows[0],
            projectId,
        });
    });
}