import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { requireAuth } from '../auth/middleware.js';
import { buildProjectOpenApi } from '../openapi/projectOpenApi.js';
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

    // ─────────────────────────────────────────────────────────
    // Per-project OpenAPI documentation
    // ─────────────────────────────────────────────────────────

    // GET /api/projects/:id/openapi.json
    app.get('/projects/:id/openapi.json', async (req, reply) => {
        const { id } = req.params as { id: string };

        const project = await pool.query(
            'SELECT id, name, description FROM projects WHERE id = $1',
            [id]
        );
        if (!project.rows[0]) return reply.code(404).send({ error: 'not_found' });

        const deployments = await pool.query(
            `SELECT d.id, d.method, d.path, d.enabled, d.created_at, w.name AS workflow_name
       FROM deployments d
       JOIN workflows w ON w.id = d.workflow_id
       WHERE w.project_id = $1
       ORDER BY d.path ASC, d.method ASC`,
            [id]
        );

        const origin = `${req.protocol}://${req.headers.host}`;
        const doc = buildProjectOpenApi({
            project: project.rows[0],
            deployments: deployments.rows,
            serverUrl: origin,
        });

        const safeName = project.rows[0].name.replace(/[^a-zA-Z0-9-_]+/g, '-').toLowerCase();
        reply.header('Content-Type', 'application/json');
        reply.header('Content-Disposition', `attachment; filename="${safeName}-openapi.json"`);
        return doc;
    });

    // GET /api/projects/:id/openapi.yaml
    app.get('/projects/:id/openapi.yaml', async (req, reply) => {
        const { id } = req.params as { id: string };

        const project = await pool.query(
            'SELECT id, name, description FROM projects WHERE id = $1',
            [id]
        );
        if (!project.rows[0]) return reply.code(404).send({ error: 'not_found' });

        const deployments = await pool.query(
            `SELECT d.id, d.method, d.path, d.enabled, d.created_at, w.name AS workflow_name
       FROM deployments d
       JOIN workflows w ON w.id = d.workflow_id
       WHERE w.project_id = $1
       ORDER BY d.path ASC, d.method ASC`,
            [id]
        );

        const origin = `${req.protocol}://${req.headers.host}`;
        const doc = buildProjectOpenApi({
            project: project.rows[0],
            deployments: deployments.rows,
            serverUrl: origin,
        });

        const safeName = project.rows[0].name.replace(/[^a-zA-Z0-9-_]+/g, '-').toLowerCase();
        reply.header('Content-Type', 'application/x-yaml');
        reply.header('Content-Disposition', `attachment; filename="${safeName}-openapi.yaml"`);
        return jsonToYaml(doc);
    });

    // GET /api/projects/:id/docs — HTML page rendering Swagger UI in-page
    app.get('/projects/:id/docs', async (req, reply) => {
        const { id } = req.params as { id: string };

        const project = await pool.query(
            'SELECT id, name, description FROM projects WHERE id = $1',
            [id]
        );
        if (!project.rows[0]) return reply.code(404).send({ error: 'not_found' });

        const specUrl = `/api/projects/${id}/openapi.json`;
        const title = `${project.rows[0].name} — API Docs`;

        reply.header('Content-Type', 'text/html; charset=utf-8');
        return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
    <style>
      body { margin: 0; background: #0d1420; color: #e2e8f0; }
      .swagger-ui .topbar { display: none; }
      .swagger-ui .info .title { color: #e2e8f0; }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script>
      window.onload = () => {
        window.ui = SwaggerUIBundle({
          url: ${JSON.stringify(specUrl)},
          dom_id: '#swagger-ui',
          deepLinking: true,
          presets: [SwaggerUIBundle.presets.apis],
          layout: 'BaseLayout',
        });
      };
    </script>
  </body>
</html>`;
    });
}

// ─────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────

function escapeHtml(s: string): string {
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Minimal JSON → YAML serializer (covers the OpenAPI shapes we generate)
function jsonToYaml(obj: unknown, indent = 0): string {
    const pad = '  '.repeat(indent);

    if (obj === null || obj === undefined) return 'null';
    if (typeof obj === 'boolean' || typeof obj === 'number') return String(obj);
    if (typeof obj === 'string') {
        if (/[:#\[\]{}&*!|>'"%@`,\n]/.test(obj) || obj === '') {
            return JSON.stringify(obj);
        }
        return obj;
    }
    if (Array.isArray(obj)) {
        if (obj.length === 0) return '[]';
        return obj
            .map((item) => {
                if (item !== null && typeof item === 'object') {
                    return `${pad}-\n${jsonToYaml(item, indent + 1)}`;
                }
                return `${pad}- ${jsonToYaml(item)}`;
            })
            .join('\n');
    }
    if (typeof obj === 'object') {
        const entries = Object.entries(obj as Record<string, unknown>);
        if (entries.length === 0) return '{}';
        return entries
            .map(([k, v]) => {
                if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
                    return `${pad}${k}:\n${jsonToYaml(v, indent + 1)}`;
                }
                if (Array.isArray(v)) {
                    if (v.length === 0) return `${pad}${k}: []`;
                    return `${pad}${k}:\n${jsonToYaml(v, indent + 1)}`;
                }
                return `${pad}${k}: ${jsonToYaml(v)}`;
            })
            .join('\n');
    }
    return String(obj);
}