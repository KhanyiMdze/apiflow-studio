import { Pool } from 'pg';
import { pool } from '../db/pool.js';
import { decryptSecret } from '../secrets/crypto.js';
import type { WorkflowDefinition, WorkflowNode } from './validate.js';

export type ExecutionResult = {
    status: number;
    headers: Record<string, string>;
    body: unknown;
    trace: string[];
};

const MAX_STEPS = 50;

// Template regex — only `{` needs escaping, `}` does not
const TEMPLATE_RE = /\{\{\s*([\w.]+)\s*}}/g;

function replaceTemplate(str: string, ctx: Record<string, unknown>): string {
    return str.replace(TEMPLATE_RE, (_match: string, path: string) => {
        const parts = path.split('.');
        let cur: unknown = ctx;
        for (const p of parts) {
            if (cur && typeof cur === 'object' && p in (cur as Record<string, unknown>)) {
                cur = (cur as Record<string, unknown>)[p];
            } else {
                return '';
            }
        }
        return typeof cur === 'string' ? cur : JSON.stringify(cur);
    });
}

function deepTemplate(value: unknown, ctx: Record<string, unknown>): unknown {
    if (typeof value === 'string') {
        const exactMatch = value.match(/^\{\{\s*([\w.]+)\s*}}$/);
        if (exactMatch) {
            // Exact template match: return raw typed value (array, object, number, etc.)
            const parts = exactMatch[1].split('.');
            let cur: unknown = ctx;
            for (const p of parts) {
                if (cur && typeof cur === 'object' && p in (cur as Record<string, unknown>)) {
                    cur = (cur as Record<string, unknown>)[p];
                } else {
                    return '';
                }
            }
            return cur;
        }
        return replaceTemplate(value, ctx);
    }
    if (Array.isArray(value)) return value.map((v) => deepTemplate(v, ctx));
    if (value && typeof value === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            out[k] = deepTemplate(v, ctx);
        }
        return out;
    }
    return value;
}

export async function executeWorkflow(
    def: WorkflowDefinition,
    request: {
        method: string;
        path: string;
        params: Record<string, unknown>;
        headers: Record<string, string>;
        body: unknown;
        query: Record<string, unknown>;
    }
): Promise<ExecutionResult> {
    const trace: string[] = [];

    const outgoing = new Map<string, string[]>();
    for (const e of def.edges ?? []) {
        if (!outgoing.has(e.source)) outgoing.set(e.source, []);
        outgoing.get(e.source)!.push(e.target);
    }

    const nodeById = new Map<string, WorkflowNode>();
    for (const n of def.nodes ?? []) nodeById.set(n.id, n);

    const start = def.nodes.find((n) => n.data.nodeType === 'HTTP_INPUT');
    if (!start) {
        return {
            status: 500,
            headers: { 'content-type': 'application/json' },
            body: { error: 'no_http_input' },
            trace,
        };
    }

    const ctx: Record<string, unknown> = {
        request: {
            method: request.method,
            path: request.path,
            params: request.params,
            query: request.query,
            headers: request.headers,
            body: request.body,
        },
    };

    let current: string | undefined = start.id;
    let steps = 0;

    while (current !== undefined && steps < MAX_STEPS) {
        steps++;
        const node = nodeById.get(current);
        if (!node) break;

        const nodeType = node.data.nodeType;
        const config = node.data.config ?? {};
        trace.push(`${nodeType}(${node.id})`);

        if (nodeType === 'HTTP_INPUT') {
            // request already in ctx
        } else if (nodeType === 'POSTGRESQL') {
            const sql = config.query ?? '';
            if (!sql.trim()) {
                trace.push('ERROR: empty SQL query');
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: { error: 'execution_failed', message: 'Empty SQL query', trace },
                    trace,
                };
            }

            const connectionId = config.connectionId ?? '';
            if (!connectionId) {
                trace.push('ERROR: no connection selected');
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: { error: 'execution_failed', message: 'PostgreSQL node missing connectionId', trace },
                    trace,
                };
            }

            let externalPool: Pool | null = null;
            try {
                const { rows: connRows } = await pool.query(
                    `SELECT host, port, database_name, username, encrypted_password
                     FROM connections WHERE id = $1`,
                    [connectionId]
                );
                const conn = connRows[0];
                if (!conn) {
                    trace.push('ERROR: connection not found');
                    return {
                        status: 500,
                        headers: { 'content-type': 'application/json' },
                        body: { error: 'execution_failed', message: 'Connection not found', trace },
                        trace,
                    };
                }

                const sslRequired =
                    typeof conn.host === 'string' &&
                    (conn.host.includes('neon.tech') ||
                        conn.host.includes('rds.amazonaws.com') ||
                        conn.host.includes('supabase.co'));

                externalPool = new Pool({
                    host: conn.host,
                    port: conn.port,
                    database: conn.database_name,
                    user: conn.username,
                    password: decryptSecret(conn.encrypted_password),
                    connectionTimeoutMillis: 5000,
                    ...(sslRequired ? { ssl: { rejectUnauthorized: false } } : {}),
                });

                let params: unknown[] = [];
                if (config.params?.trim()) {
                    const substituted = replaceTemplate(config.params, ctx);
                    const parsed: unknown = JSON.parse(substituted);
                    if (Array.isArray(parsed)) params = parsed;
                }

                const result = await externalPool.query(sql, params);
                ctx.rows = result.rows;
                ctx.rowCount = result.rowCount;
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                trace.push(`ERROR: ${msg}`);
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: { error: 'execution_failed', message: msg, trace },
                    trace,
                };
            } finally {
                if (externalPool) await externalPool.end().catch(() => undefined);
            }
        } else if (nodeType === 'TRANSFORM') {
            try {
                const mappingRaw = (config.mapping ?? '{}').replace(/\r?\n/g, ' ');
                const mappingJson = JSON.parse(mappingRaw);
                ctx.transformed = deepTemplate(mappingJson, ctx);
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                trace.push(`ERROR: ${msg}`);
                return {
                    status: 400,
                    headers: { 'content-type': 'application/json' },
                    body: {
                        error: 'transform_invalid_json',
                        message: `Transform node has invalid JSON: ${msg}`,
                        hint: 'Mapping should be valid JSON like {"count": "{{rowCount}}", "products": "{{rows}}"}',
                        received: config.mapping,
                        trace,
                    },
                    trace,
                };
            }
        } else if (nodeType === 'HTTP_RESPONSE') {
            const status = Number(config.status ?? 200);
            let body: unknown = config.body ?? '{}';
            if (typeof body === 'string') {
                const cleaned = body.replace(/\r?\n/g, ' ');
                try {
                    const parsed = JSON.parse(cleaned);
                    body = deepTemplate(parsed, ctx);
                } catch {
                    body = replaceTemplate(cleaned, ctx);
                }
            } else {
                body = deepTemplate(body, ctx);
            }
            return {
                status: Number.isFinite(status) ? status : 200,
                headers: { 'content-type': 'application/json' },
                body,
                trace,
            };
        }

        current = outgoing.get(current)?.[0];
    }

    return {
        status: 500,
        headers: { 'content-type': 'application/json' },
        body: { error: 'no_response_reached', trace },
        trace,
    };
}