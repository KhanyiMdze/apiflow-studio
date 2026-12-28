import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { validateWorkflow, type WorkflowDefinition } from '../runtime/validate.js';
import { executeWorkflow } from '../runtime/execute.js';

export async function runtimeRoutes(app: FastifyInstance) {
    // Validate a workflow
    app.post('/workflows/:id/validate', async (req, reply) => {
        const { id } = req.params as { id: string };
        const { rows } = await pool.query('SELECT definition FROM workflows WHERE id = $1', [id]);
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });
        const def = rows[0].definition as WorkflowDefinition;
        const errors = validateWorkflow(def);
        return { valid: errors.length === 0, errors };
    });

    // Test-run a workflow directly (without publishing)
    app.post('/workflows/:id/test', async (req, reply) => {
        const { id } = req.params as { id: string };
        const body = (req.body as { params?: Record<string, unknown>; body?: unknown }) ?? {};
        const { rows } = await pool.query('SELECT definition FROM workflows WHERE id = $1', [id]);
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });

        const def = rows[0].definition as WorkflowDefinition;
        const errors = validateWorkflow(def);
        if (errors.length) return reply.code(400).send({ error: 'invalid_workflow', errors });

        const inputNode = def.nodes.find((n) => n.data.nodeType === 'HTTP_INPUT');
        const method = inputNode?.data.config?.method ?? 'GET';
        const path = inputNode?.data.config?.path ?? '/';

        const started = Date.now();
        const result = await executeWorkflow(def, {
            method,
            path,
            params: body.params ?? {},
            headers: {},
            body: body.body ?? {},
            query: {},
        });
        const duration = Date.now() - started;

        await pool.query(
            'INSERT INTO execution_logs (outcome, duration_ms, error_summary) VALUES ($1, $2, $3)',
            [result.status < 400 ? 'success' : 'error', duration, result.status >= 400 ? JSON.stringify(result.body) : null]
        );

        return { ...result, durationMs: duration };
    });

    // Publish workflow as a live endpoint
    app.post('/workflows/:id/publish', async (req, reply) => {
        const { id } = req.params as { id: string };
        const { rows } = await pool.query('SELECT definition FROM workflows WHERE id = $1', [id]);
        if (!rows[0]) return reply.code(404).send({ error: 'not_found' });

        const def = rows[0].definition as WorkflowDefinition;
        const errors = validateWorkflow(def);
        if (errors.length) return reply.code(400).send({ error: 'invalid_workflow', errors });

        const inputNode = def.nodes.find((n) => n.data.nodeType === 'HTTP_INPUT');
        const method = (inputNode?.data.config?.method ?? 'GET').toUpperCase();
        const path = inputNode?.data.config?.path ?? '/';

        try {
            await pool.query(
                'INSERT INTO deployments (workflow_id, method, path, enabled) VALUES ($1, $2, $3, TRUE)',
                [id, method, path]
            );
        } catch {
            await pool.query(
                'UPDATE deployments SET workflow_id = $1, enabled = TRUE WHERE method = $2 AND path = $3',
                [id, method, path]
            );
        }
        return { published: true, method, path };
    });

    // Public runtime handler for deployed endpoints
    app.all('/runtime/:method/*', async (req, reply) => {
        const { method } = req.params as { method: string };
        const wildcard = (req.params as Record<string, string>)['*'] ?? '';
        const path = '/' + wildcard;

        const { rows } = await pool.query(
            'SELECT d.id AS deployment_id, w.definition FROM deployments d JOIN workflows w ON w.id = d.workflow_id WHERE d.method = $1 AND d.path = $2 AND d.enabled = TRUE LIMIT 1',
            [method.toUpperCase(), path]
        );
        if (!rows[0]) return reply.code(404).send({ error: 'endpoint_not_found', method, path });

        const def = rows[0].definition as WorkflowDefinition;
        const started = Date.now();
        const result = await executeWorkflow(def, {
            method: method.toUpperCase(),
            path,
            params: req.params as Record<string, unknown>,
            headers: req.headers as Record<string, string>,
            body: req.body ?? {},
            query: req.query as Record<string, unknown>,
        });
        const duration = Date.now() - started;

        await pool.query(
            'INSERT INTO execution_logs (deployment_id, outcome, duration_ms, error_summary) VALUES ($1, $2, $3, $4)',
            [rows[0].deployment_id, result.status < 400 ? 'success' : 'error', duration, result.status >= 400 ? JSON.stringify(result.body) : null]
        );

        return reply.code(result.status).headers(result.headers).send(result.body);
    });
}